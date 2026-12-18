import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { redactWebhookSecrets } from "./advanced-tools.js";
import type { DiscordClient } from "./discord.js";
import { runWrite } from "./extra-tools.js";
import { jsonResult } from "./results.js";

const Snowflake = z.string().regex(/^\d{17,20}$/);
const JsonObject = z.record(z.string(), z.unknown());
const DryRun = z.boolean().default(true);
const WebhookToken = z.string().min(20).max(300);

/**
 * Internal operation handlers added in 0.2.0. They are exposed only through the grouped
 * tools (see tool-groups.ts) and never as standalone legacy tools.
 */
export const NEW_OPERATION_TOOLS = [
  "internal_automod_rule_get",
  "internal_guild_emoji_get",
  "internal_sticker_packs",
  "internal_bot_nickname",
  "internal_stage_voice_state",
  "internal_command_permissions",
  "internal_skus",
  "internal_entitlements",
  "internal_webhook_message"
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

export function voiceStateBody(input: { channelId: string; suppress?: boolean; requestToSpeak?: boolean; self: boolean; now?: Date }) {
  if (!input.self && input.requestToSpeak !== undefined) {
    throw new Error("requestToSpeak can only be set for the bot's own voice state.");
  }
  if (input.suppress === undefined && input.requestToSpeak === undefined) {
    throw new Error("Provide suppress or requestToSpeak.");
  }
  return {
    channel_id: input.channelId,
    ...(input.suppress === undefined ? {} : { suppress: input.suppress }),
    ...(input.requestToSpeak === undefined
      ? {}
      : { request_to_speak_timestamp: input.requestToSpeak ? (input.now ?? new Date()).toISOString() : null })
  };
}

export function registerNewOperations(args: { server: McpServer; client: DiscordClient }) {
  const { server, client } = args;

  server.registerTool(
    "internal_automod_rule_get",
    { inputSchema: { guildId: Snowflake, ruleId: Snowflake } },
    async ({ guildId, ruleId }) => {
      client.policy.assertGuild(guildId);
      return jsonResult(await client.request("GET", `/guilds/${guildId}/auto-moderation/rules/${ruleId}`));
    }
  );

  server.registerTool(
    "internal_guild_emoji_get",
    { inputSchema: { guildId: Snowflake, emojiId: Snowflake } },
    async ({ guildId, emojiId }) => {
      client.policy.assertGuild(guildId);
      return jsonResult(await client.request("GET", `/guilds/${guildId}/emojis/${emojiId}`));
    }
  );

  server.registerTool(
    "internal_sticker_packs",
    { inputSchema: {} },
    async () => jsonResult(await client.request("GET", "/sticker-packs"))
  );

  server.registerTool(
    "internal_bot_nickname",
    {
      inputSchema: {
        guildId: Snowflake,
        nick: z.string().max(32).nullable(),
        reason: z.string().max(400).optional(),
        dryRun: DryRun
      }
    },
    async ({ guildId, nick, reason, dryRun }) => {
      client.policy.assertGuild(guildId);
      return runWrite(client, {
        method: "PATCH",
        route: `/guilds/${guildId}/members/@me`,
        operation: "set bot nickname",
        body: { nick },
        dryRun,
        ...(reason === undefined ? {} : { reason })
      });
    }
  );

  server.registerTool(
    "internal_stage_voice_state",
    {
      inputSchema: {
        guildId: Snowflake,
        channelId: Snowflake,
        userId: Snowflake.optional(),
        suppress: z.boolean().optional(),
        requestToSpeak: z.boolean().optional(),
        dryRun: DryRun
      }
    },
    async ({ guildId, channelId, userId, suppress, requestToSpeak, dryRun }) => {
      await client.assertChannelGuild(channelId, guildId);
      const self = userId === undefined;
      const body = voiceStateBody({
        channelId,
        self,
        ...(suppress === undefined ? {} : { suppress }),
        ...(requestToSpeak === undefined ? {} : { requestToSpeak })
      });
      return runWrite(client, {
        method: "PATCH",
        route: `/guilds/${guildId}/voice-states/${self ? "@me" : userId}`,
        operation: self ? "update bot stage voice state" : "update member stage voice state",
        body,
        dryRun
      });
    }
  );

  server.registerTool(
    "internal_command_permissions",
    { inputSchema: { guildId: Snowflake, commandId: Snowflake.optional() } },
    async ({ guildId, commandId }) => {
      client.policy.assertGuild(guildId);
      const applicationId = await currentApplicationId(client);
      const base = `/applications/${applicationId}/guilds/${guildId}/commands`;
      return jsonResult(await client.request("GET", commandId === undefined ? `${base}/permissions` : `${base}/${commandId}/permissions`));
    }
  );

  server.registerTool(
    "internal_skus",
    { inputSchema: { guildId: Snowflake } },
    async ({ guildId }) => {
      client.policy.assertGuild(guildId);
      const applicationId = await currentApplicationId(client);
      return jsonResult(await client.request("GET", `/applications/${applicationId}/skus`));
    }
  );

  server.registerTool(
    "internal_entitlements",
    {
      inputSchema: {
        guildId: Snowflake,
        userId: Snowflake.optional(),
        limit: z.number().int().min(1).max(100).default(100),
        before: Snowflake.optional(),
        after: Snowflake.optional(),
        excludeEnded: z.boolean().default(true)
      }
    },
    async ({ guildId, userId, limit, before, after, excludeEnded }) => {
      client.policy.assertGuild(guildId);
      const applicationId = await currentApplicationId(client);
      const query = new URLSearchParams({ guild_id: guildId, limit: String(limit), exclude_ended: String(excludeEnded) });
      if (userId) query.set("user_id", userId);
      if (before) query.set("before", before);
      if (after) query.set("after", after);
      return jsonResult(await client.request("GET", `/applications/${applicationId}/entitlements?${query}`));
    }
  );

  server.registerTool(
    "internal_webhook_message",
    {
      inputSchema: {
        guildId: Snowflake,
        action: z.enum(["get", "edit", "delete"]),
        webhookId: Snowflake,
        token: WebhookToken,
        messageId: Snowflake,
        threadId: Snowflake.optional(),
        body: JsonObject.optional(),
        confirm: z.string().optional(),
        dryRun: DryRun
      }
    },
    async ({ guildId, action, webhookId, token, messageId, threadId, body, confirm, dryRun }) => {
      await client.assertScopedRoute(guildId, `/webhooks/${webhookId}`);
      const query = threadId === undefined ? "" : `?thread_id=${threadId}`;
      const route = `/webhooks/${webhookId}/${encodeURIComponent(token)}/messages/${messageId}${query}`;
      const displayRoute = `/webhooks/${webhookId}/<redacted>/messages/${messageId}${query}`;
      if (action === "get") {
        return jsonResult(redactWebhookSecrets(await client.request("GET", route, { auth: false })));
      }
      if (dryRun) {
        return jsonResult({
          dryRun: true,
          method: action === "edit" ? "PATCH" : "DELETE",
          route: displayRoute,
          ...(action === "edit" ? { body: required(body, "body") } : {}),
          ...(action === "delete"
            ? { expectedConfirmation: client.policy.issueConfirmation(`DELETE WEBHOOK MESSAGE ${webhookId}/${messageId}`) }
            : {})
        });
      }
      if (action === "edit") {
        const editBody = required(body, "body");
        client.policy.assertWrite({ operation: "edit webhook message" });
        return jsonResult(redactWebhookSecrets(await client.request("PATCH", route, { body: editBody, auth: false })));
      }
      client.policy.assertWrite({
        operation: "delete webhook message",
        destructive: true,
        confirmation: confirm,
        expectedConfirmation: `DELETE WEBHOOK MESSAGE ${webhookId}/${messageId}`
      });
      await client.request("DELETE", route, { auth: false });
      return jsonResult({ ok: true });
    }
  );
}
