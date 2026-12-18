import { describe, expect, it } from "vitest";
import { z } from "zod";

import type { AppConfig } from "../src/config.js";
import type { DiscordClient } from "../src/discord.js";
import { voiceStateBody } from "../src/new-operations.js";
import type { StateStore } from "../src/state.js";
import { LEGACY_TOOL_NAMES, TOOL_GROUPS, groupedInventory } from "../src/tool-groups.js";
import { groupAnnotations, operationFields } from "../src/tool-router.js";
import { registerTools } from "../src/tools.js";

type Handler = (args: Record<string, unknown>, extra: unknown) => Promise<{ content: { type: string; text: string }[] }>;
interface Published {
  config: { inputSchema: Record<string, z.ZodType>; annotations?: Record<string, unknown>; description?: string };
  handler: Handler;
}

const GUILD = "123456789012345678";
const CHANNEL = "234567890123456789";
const MESSAGE = "345678901234567890";

function fakeClient(requests: string[]): DiscordClient {
  return {
    policy: {
      assertGuild: () => undefined,
      assertUser: () => undefined,
      assertBulkSize: () => undefined,
      issueConfirmation: (base: string) => `confirm:${base}`,
      assertWrite: () => {
        throw new Error("write blocked in test");
      }
    },
    assertChannelGuild: async () => undefined,
    assertScopedRoute: async () => undefined,
    request: async (method: string, route: string) => {
      requests.push(`${method} ${route}`);
      return { ok: true };
    }
  } as unknown as DiscordClient;
}

function surface(legacyTools = false) {
  const published = new Map<string, Published>();
  const server = {
    registerTool: (name: string, config: Published["config"], handler: Handler) => {
      published.set(name, { config, handler });
    }
  };
  const requests: string[] = [];
  const collector = registerTools({
    server: server as never,
    client: fakeClient(requests),
    config: { legacyTools } as AppConfig,
    store: {} as StateStore
  });
  return { published, collector, requests };
}

function textOf(result: { content: { type: string; text: string }[] }): unknown {
  return JSON.parse(result.content[0]?.text ?? "null");
}

describe("grouped tool surface", () => {
  it("publishes 15 grouped tools and no legacy names by default", () => {
    const { published } = surface();
    expect([...published.keys()].sort()).toEqual(TOOL_GROUPS.map((group) => group.name).sort());
    expect(published.size).toBe(15);
    const inventory = groupedInventory();
    expect(inventory.mcpTools).toBe(15);
    expect(inventory.schemaDeclaredOperations).toBeGreaterThan(168);
  });

  it("re-publishes every pre-0.2.0 tool when legacy tools are enabled", () => {
    const { published } = surface(true);
    for (const name of LEGACY_TOOL_NAMES) expect(published.has(name)).toBe(true);
    expect(published.size).toBe(15 + LEGACY_TOOL_NAMES.length);
  });

  it("covers every legacy tool with at least one grouped action", () => {
    const routed = new Set(TOOL_GROUPS.flatMap((group) => group.operations.map((operation) => operation.tool)));
    const uncovered = LEGACY_TOOL_NAMES.filter((name) => !routed.has(name) && name !== "discord_set_channel_permission");
    expect(uncovered).toEqual([]);
  });

  it("maps every legacy action of multi-action handlers", () => {
    const { collector } = surface();
    for (const name of LEGACY_TOOL_NAMES) {
      const actionSchema = collector.get(name).config.inputSchema?.action;
      if (!(actionSchema instanceof z.ZodEnum)) continue;
      const mapped = TOOL_GROUPS.flatMap((group) => group.operations)
        .filter((operation) => operation.tool === name)
        .map((operation) => operation.legacyAction);
      for (const value of actionSchema.options) expect(mapped, `${name}.${String(value)}`).toContain(value);
    }
  });

  it("only lists fields that the internal handler accepts", () => {
    const { collector } = surface();
    for (const group of TOOL_GROUPS) {
      for (const operation of group.operations) {
        expect(() => operationFields(operation, collector.get(operation.tool))).not.toThrow();
      }
    }
  });

  it("documents every parameter and sets annotations", () => {
    const { published } = surface();
    for (const [name, tool] of published) {
      expect(tool.config.description?.length ?? 0, name).toBeGreaterThan(200);
      for (const [field, schema] of Object.entries(tool.config.inputSchema)) {
        expect(schema.description?.length ?? 0, `${name}.${field}`).toBeGreaterThan(10);
      }
      expect(tool.config.annotations?.openWorldHint).toBe(true);
    }
    const server = TOOL_GROUPS.find((group) => group.name === "discord_server")!;
    expect(groupAnnotations(server)).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    const messages = TOOL_GROUPS.find((group) => group.name === "discord_messages")!;
    expect(groupAnnotations(messages)).toMatchObject({ readOnlyHint: false, destructiveHint: true });
  });
});

describe("grouped tool routing", () => {
  it("keeps dryRun=true when the caller omits it", async () => {
    const { published, requests } = surface();
    const result = textOf(await published.get("discord_messages")!.handler({
      action: "send",
      guildId: GUILD,
      channelId: CHANNEL,
      content: "hello"
    }, {})) as Record<string, unknown>;
    expect(result.dryRun).toBe(true);
    expect(requests).toEqual([]);
  });

  it("routes reads to the right Discord endpoint", async () => {
    const { published, requests } = surface();
    await published.get("discord_message_history")!.handler({
      action: "get",
      guildId: GUILD,
      channelId: CHANNEL,
      messageId: MESSAGE
    }, {});
    expect(requests).toEqual([`GET /channels/${CHANNEL}/messages/${MESSAGE}`]);
  });

  it("splits discord_members into get_member and list_members", async () => {
    const { published, requests } = surface();
    const server = published.get("discord_server")!;
    await server.handler({ action: "get_member", guildId: GUILD, userId: MESSAGE }, {});
    await server.handler({ action: "list_members", guildId: GUILD, limit: 5 }, {});
    expect(requests[0]).toBe(`GET /guilds/${GUILD}/members/${MESSAGE}`);
    expect(requests[1]).toContain(`/guilds/${GUILD}/members?`);
    await expect(server.handler({ action: "get_member", guildId: GUILD }, {})).rejects.toThrow(/requires: userId/);
  });

  it("rejects fields that the selected action does not use", async () => {
    const { published } = surface();
    await expect(published.get("discord_messages")!.handler({
      action: "send",
      guildId: GUILD,
      channelId: CHANNEL,
      content: "hi",
      messageIds: [MESSAGE]
    }, {})).rejects.toThrow(/does not accept: messageIds/);
  });

  it("enforces per-action required fields", async () => {
    const { published } = surface();
    await expect(published.get("discord_messages")!.handler({
      action: "delete",
      guildId: GUILD,
      channelId: CHANNEL
    }, {})).rejects.toThrow(/requires: messageId/);
  });

  it("reports schema errors in readable form", async () => {
    const { published } = surface();
    await expect(published.get("discord_messages")!.handler({
      action: "send",
      guildId: "not-a-snowflake",
      channelId: CHANNEL,
      content: "hi"
    }, {})).rejects.toThrow(/Invalid arguments for discord_messages.send/);
  });

  it("previews new operations without calling Discord", async () => {
    const { published, requests } = surface();
    const nickname = textOf(await published.get("discord_guild_settings")!.handler({
      action: "set_bot_nickname",
      guildId: GUILD,
      nick: "Helper"
    }, {})) as Record<string, unknown>;
    expect(nickname).toMatchObject({ dryRun: true, method: "PATCH", route: `/guilds/${GUILD}/members/@me` });
    expect(requests).toEqual([]);
  });

  it("redacts the webhook token in webhook message previews", async () => {
    const { published } = surface();
    const preview = textOf(await published.get("discord_integrations")!.handler({
      action: "delete_webhook_message",
      guildId: GUILD,
      webhookId: CHANNEL,
      token: "secret-webhook-token-value",
      messageId: MESSAGE
    }, {}));
    expect(JSON.stringify(preview)).not.toContain("secret-webhook-token-value");
    expect(preview).toMatchObject({ dryRun: true, expectedConfirmation: expect.stringContaining("DELETE WEBHOOK MESSAGE") });
  });
});

describe("stage voice state body", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");

  it("only sends the fields that were given", () => {
    expect(voiceStateBody({ channelId: CHANNEL, suppress: false, self: false })).toEqual({ channel_id: CHANNEL, suppress: false });
    expect(voiceStateBody({ channelId: CHANNEL, requestToSpeak: true, self: true, now })).toEqual({
      channel_id: CHANNEL,
      request_to_speak_timestamp: now.toISOString()
    });
    expect(voiceStateBody({ channelId: CHANNEL, requestToSpeak: false, self: true })).toEqual({
      channel_id: CHANNEL,
      request_to_speak_timestamp: null
    });
  });

  it("refuses requestToSpeak for other members and empty updates", () => {
    expect(() => voiceStateBody({ channelId: CHANNEL, requestToSpeak: true, self: false })).toThrow(/own voice state/);
    expect(() => voiceStateBody({ channelId: CHANNEL, self: true })).toThrow(/suppress or requestToSpeak/);
  });
});
