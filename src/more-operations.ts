import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import type { DiscordClient } from "./discord.js";
import { parseDataUri, runWrite } from "./extra-tools.js";
import { jsonResult } from "./results.js";

const Snowflake = z.string().regex(/^\d{17,20}$/);
const JsonObject = z.record(z.string(), z.unknown());
const DryRun = z.boolean().default(true);
const Reason = z.string().max(400).optional();

/** Largest decoded attachment accepted by send_file (Discord's default bot upload limit is 10 MiB). */
export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
export const ATTACHMENT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/pdf",
  "application/zip",
  "audio/mpeg",
  "audio/ogg",
  "video/mp4"
] as const;

/** Longest timeout Discord accepts: 28 days. */
export const MAX_TIMEOUT_MINUTES = 28 * 24 * 60;

/**
 * Internal handlers added after the 0.2.0 regrouping. Like new-operations.ts they are only
 * reachable through grouped tool actions.
 */
export const MORE_OPERATION_TOOLS = [
  "internal_user_get",
  "internal_bot_guilds",
  "internal_gateway_info",
  "internal_message_reply",
  "internal_message_forward",
  "internal_message_file",
  "internal_member_role",
  "internal_member_timeout",
  "internal_bot_voice_state",
  "internal_leave_guild",
  "internal_sticker_lookup",
  "internal_entitlement",
  "internal_sku_subscriptions",
  "internal_activity_instance"
] as const;

async function currentApplicationId(client: DiscordClient): Promise<string> {
  const application = await client.request<{ id?: string }>("GET", "/oauth2/applications/@me");
  const id = String(application.id ?? "");
  if (!/^\d{17,20}$/.test(id)) throw new Error("Discord returned an invalid current application ID.");
  return id;
}

function required<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new Error(`${name} is required for this action.`);
  return value;
}

function isAllowedGuild(client: DiscordClient, guildId: string): boolean {
  try {
    client.policy.assertGuild(guildId);
    return true;
  } catch {
    return false;
  }
}

/** Keep only allowlisted guilds; the names of other guilds the bot is in stay hidden. */
export function splitBotGuilds(guilds: unknown, isAllowed: (id: string) => boolean) {
  const list = Array.isArray(guilds) ? (guilds as { id?: unknown }[]) : [];
  const allowlisted = list.filter((guild) => typeof guild.id === "string" && isAllowed(guild.id));
  return { allowlisted, otherGuildCount: list.length - allowlisted.length };
}

/** Body for a reply that quotes `messageId` without failing if it was deleted meanwhile. */
export function replyBody(input: { guildId: string; channelId: string; messageId: string; content?: string; body?: Record<string, unknown> }) {
  const payload = { ...(input.body ?? {}), ...(input.content === undefined ? {} : { content: input.content }) };
  if (Object.keys(payload).length === 0) throw new Error("reply requires content or a non-empty body.");
  return {
    ...payload,
    message_reference: { message_id: input.messageId, channel_id: input.channelId, guild_id: input.guildId, fail_if_not_exists: false }
  };
}

/** Body that forwards (message_reference type 1) a message into another channel. */
export function forwardBody(input: { guildId: string; channelId: string; messageId: string }) {
  return { message_reference: { type: 1, message_id: input.messageId, channel_id: input.channelId, guild_id: input.guildId } };
}

/** ISO timestamp that ends a timeout `minutes` from `now`. */
export function timeoutUntil(minutes: number, now: Date = new Date()): string {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_TIMEOUT_MINUTES) {
    throw new Error(`durationMinutes must be between 1 and ${MAX_TIMEOUT_MINUTES}.`);
  }
  return new Date(now.getTime() + minutes * 60_000).toISOString();
}

export function registerMoreOperations(args: { server: McpServer; client: DiscordClient }) {
  const { server, client } = args;

  server.registerTool(
    "internal_user_get",
    { inputSchema: { userId: Snowflake } },
    async ({ userId }) => jsonResult(await client.request("GET", `/users/${userId}`))
  );

  server.registerTool(
    "internal_bot_guilds",
    { inputSchema: {} },
    async () => jsonResult(splitBotGuilds(
      await client.request("GET", "/users/@me/guilds?with_counts=true"),
      (id) => isAllowedGuild(client, id)
    ))
  );

  server.registerTool(
    "internal_gateway_info",
    { inputSchema: {} },
    async () => jsonResult(await client.request("GET", "/gateway/bot"))
  );

  server.registerTool(
    "internal_message_reply",
    {
      inputSchema: {
        guildId: Snowflake,
        channelId: Snowflake,
        messageId: Snowflake,
        content: z.string().max(2000).optional(),
        body: JsonObject.optional(),
        reason: Reason,
        dryRun: DryRun
      }
    },
    async ({ guildId, channelId, messageId, content, body, reason, dryRun }) => {
      await client.assertChannelGuild(channelId, guildId);
      return runWrite(client, {
        method: "POST",
        route: `/channels/${channelId}/messages`,
        operation: "reply to message",
        body: replyBody({ guildId, channelId, messageId, ...(content === undefined ? {} : { content }), ...(body === undefined ? {} : { body }) }),
        dryRun,
        ...(reason === undefined ? {} : { reason })
      });
    }
  );

  server.registerTool(
    "internal_message_forward",
    {
      inputSchema: {
        guildId: Snowflake,
        channelId: Snowflake,
        messageId: Snowflake,
        targetChannelId: Snowflake,
        reason: Reason,
        dryRun: DryRun
      }
    },
    async ({ guildId, channelId, messageId, targetChannelId, reason, dryRun }) => {
      await client.assertChannelGuild(channelId, guildId);
      await client.assertChannelGuild(targetChannelId, guildId);
      return runWrite(client, {
        method: "POST",
        route: `/channels/${targetChannelId}/messages`,
        operation: "forward message",
        body: forwardBody({ guildId, channelId, messageId }),
        dryRun,
        ...(reason === undefined ? {} : { reason })
      });
    }
  );

  server.registerTool(
    "internal_message_file",
    {
      inputSchema: {
        guildId: Snowflake,
        channelId: Snowflake,
        fileDataUri: z.string().max(Math.ceil((MAX_ATTACHMENT_BYTES * 4) / 3) + 200),
        fileName: z.string().trim().min(1).max(100).regex(/^[\w .-]+$/),
        content: z.string().max(2000).optional(),
        body: JsonObject.optional(),
        reason: Reason,
        dryRun: DryRun
      }
    },
    async ({ guildId, channelId, fileDataUri, fileName, content, body, reason, dryRun }) => {
      await client.assertChannelGuild(channelId, guildId);
      const parsed = parseDataUri(fileDataUri, ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES);
      return runWrite(client, {
        method: "POST",
        route: `/channels/${channelId}/messages`,
        operation: "send message with file",
        body: { ...(body ?? {}), ...(content === undefined ? {} : { content }) },
        files: [{ data: parsed.data, name: fileName, contentType: parsed.mimeType }],
        dryRun,
        ...(reason === undefined ? {} : { reason })
      });
    }
  );

  server.registerTool(
    "internal_member_role",
    {
      inputSchema: {
        guildId: Snowflake,
        action: z.enum(["add", "remove"]),
        userId: Snowflake,
        roleId: Snowflake,
        reason: Reason,
        confirm: z.string().optional(),
        dryRun: DryRun
      }
    },
    async ({ guildId, action, userId, roleId, reason, confirm, dryRun }) => {
      client.policy.assertGuild(guildId);
      return runWrite(client, {
        method: action === "add" ? "PUT" : "DELETE",
        route: `/guilds/${guildId}/members/${userId}/roles/${roleId}`,
        operation: `${action} member role`,
        dryRun,
        risk: "privileged",
        confirm,
        expectedConfirmation: `${action.toUpperCase()} MEMBER ROLE ${guildId}/${userId}/${roleId}`,
        ...(reason === undefined ? {} : { reason })
      });
    }
  );

  server.registerTool(
    "internal_member_timeout",
    {
      inputSchema: {
        guildId: Snowflake,
        action: z.enum(["timeout", "remove"]),
        userId: Snowflake,
        durationMinutes: z.number().int().min(1).max(MAX_TIMEOUT_MINUTES).optional(),
        reason: Reason,
        confirm: z.string().optional(),
        dryRun: DryRun
      }
    },
    async ({ guildId, action, userId, durationMinutes, reason, confirm, dryRun }) => {
      client.policy.assertGuild(guildId);
      const route = `/guilds/${guildId}/members/${userId}`;
      if (action === "remove") {
        return runWrite(client, {
          method: "PATCH",
          route,
          operation: "remove member timeout",
          body: { communication_disabled_until: null },
          dryRun,
          ...(reason === undefined ? {} : { reason })
        });
      }
      const minutes = required(durationMinutes, "durationMinutes");
      return runWrite(client, {
        method: "PATCH",
        route,
        operation: "time out member",
        body: { communication_disabled_until: timeoutUntil(minutes) },
        dryRun,
        risk: "privileged",
        confirm,
        expectedConfirmation: `TIMEOUT MEMBER ${guildId}/${userId} ${minutes} MINUTES`,
        ...(reason === undefined ? {} : { reason })
      });
    }
  );

  server.registerTool(
    "internal_bot_voice_state",
    { inputSchema: { guildId: Snowflake } },
    async ({ guildId }) => {
      client.policy.assertGuild(guildId);
      return jsonResult(await client.request("GET", `/guilds/${guildId}/voice-states/@me`));
    }
  );

  server.registerTool(
    "internal_leave_guild",
    { inputSchema: { guildId: Snowflake, confirm: z.string().optional(), dryRun: DryRun } },
    async ({ guildId, confirm, dryRun }) => {
      client.policy.assertGuild(guildId);
      return runWrite(client, {
        method: "DELETE",
        route: `/users/@me/guilds/${guildId}`,
        operation: "leave guild",
        dryRun,
        destructive: true,
        confirm,
        expectedConfirmation: `LEAVE GUILD ${guildId}`
      });
    }
  );

  server.registerTool(
    "internal_sticker_lookup",
    { inputSchema: { action: z.enum(["sticker", "pack"]), stickerId: Snowflake.optional(), packId: Snowflake.optional() } },
    async ({ action, stickerId, packId }) => {
      if (action === "sticker") return jsonResult(await client.request("GET", `/stickers/${required(stickerId, "stickerId")}`));
      return jsonResult(await client.request("GET", `/sticker-packs/${required(packId, "packId")}`));
    }
  );

  server.registerTool(
    "internal_entitlement",
    {
      inputSchema: {
        guildId: Snowflake,
        action: z.enum(["get", "consume", "create_test", "delete_test"]),
        entitlementId: Snowflake.optional(),
        skuId: Snowflake.optional(),
        userId: Snowflake.optional(),
        confirm: z.string().optional(),
        dryRun: DryRun
      }
    },
    async ({ guildId, action, entitlementId, skuId, userId, confirm, dryRun }) => {
      client.policy.assertGuild(guildId);
      const applicationId = await currentApplicationId(client);
      const root = `/applications/${applicationId}/entitlements`;
      if (action === "create_test") {
        const owner = userId === undefined
          ? { owner_id: guildId, owner_type: 1 }
          : { owner_id: userId, owner_type: 2 };
        return runWrite(client, {
          method: "POST",
          route: root,
          operation: "create test entitlement",
          body: { sku_id: required(skuId, "skuId"), ...owner },
          dryRun
        });
      }
      const selected = required(entitlementId, "entitlementId");
      const route = `${root}/${selected}`;
      const entitlement = await client.request<{ guild_id?: string | null }>("GET", route);
      if (entitlement.guild_id !== guildId) throw new Error("This entitlement does not belong to the selected guild.");
      if (action === "get") return jsonResult(entitlement);
      if (action === "consume") {
        return runWrite(client, {
          method: "POST",
          route: `${route}/consume`,
          operation: "consume entitlement",
          dryRun,
          destructive: true,
          confirm,
          expectedConfirmation: `CONSUME ENTITLEMENT ${selected}`
        });
      }
      return runWrite(client, {
        method: "DELETE",
        route,
        operation: "delete test entitlement",
        dryRun,
        destructive: true,
        confirm,
        expectedConfirmation: `DELETE TEST ENTITLEMENT ${selected}`
      });
    }
  );

  server.registerTool(
    "internal_sku_subscriptions",
    {
      inputSchema: {
        skuId: Snowflake,
        subscriptionId: Snowflake.optional(),
        userId: Snowflake.optional(),
        limit: z.number().int().min(1).max(100).default(50),
        before: Snowflake.optional(),
        after: Snowflake.optional()
      }
    },
    async ({ skuId, subscriptionId, userId, limit, before, after }) => {
      const root = `/skus/${skuId}/subscriptions`;
      if (subscriptionId !== undefined) return jsonResult(await client.request("GET", `${root}/${subscriptionId}`));
      const query = new URLSearchParams({ user_id: required(userId, "userId"), limit: String(limit) });
      if (before) query.set("before", before);
      if (after) query.set("after", after);
      return jsonResult(await client.request("GET", `${root}?${query}`));
    }
  );

  server.registerTool(
    "internal_activity_instance",
    { inputSchema: { instanceId: z.string().trim().min(1).max(64).regex(/^[\w-]+$/) } },
    async ({ instanceId }) => {
      const applicationId = await currentApplicationId(client);
      return jsonResult(await client.request("GET", `/applications/${applicationId}/activity-instances/${encodeURIComponent(instanceId)}`));
    }
  );
}
