import { describe, expect, it } from "vitest";

import type { AppConfig } from "../src/config.js";
import type { DiscordClient } from "../src/discord.js";
import { MAX_TIMEOUT_MINUTES, forwardBody, replyBody, splitBotGuilds, timeoutUntil } from "../src/more-operations.js";
import type { StateStore } from "../src/state.js";
import { registerTools } from "../src/tools.js";

type Handler = (args: Record<string, unknown>, extra: unknown) => Promise<{ content: { type: string; text: string }[] }>;

const GUILD = "123456789012345678";
const CHANNEL = "234567890123456789";
const MESSAGE = "345678901234567890";
const USER = "456789012345678901";
const ROLE = "567890123456789012";

function surface(response: unknown = { ok: true }) {
  const handlers = new Map<string, Handler>();
  const requests: string[] = [];
  const client = {
    policy: {
      assertGuild: (id: string) => {
        if (id !== GUILD) throw new Error("not allowlisted");
      },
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
      return response;
    }
  } as unknown as DiscordClient;
  registerTools({
    server: { registerTool: (name: string, _config: unknown, handler: Handler) => handlers.set(name, handler) } as never,
    client,
    config: { legacyTools: false } as AppConfig,
    store: {} as StateStore
  });
  const call = async (tool: string, args: Record<string, unknown>) =>
    JSON.parse((await handlers.get(tool)!(args, {})).content[0]?.text ?? "null") as Record<string, unknown>;
  return { call, requests };
}

describe("helpers for the operations added after the regrouping", () => {
  it("hides servers that are not allowlisted", () => {
    const result = splitBotGuilds([{ id: GUILD, name: "Northwatch Keep" }, { id: "999999999999999999", name: "Other" }], (id) => id === GUILD);
    expect(result.allowlisted).toEqual([{ id: GUILD, name: "Northwatch Keep" }]);
    expect(result.otherGuildCount).toBe(1);
    expect(splitBotGuilds("not a list", () => true)).toEqual({ allowlisted: [], otherGuildCount: 0 });
  });

  it("builds reply and forward references", () => {
    expect(replyBody({ guildId: GUILD, channelId: CHANNEL, messageId: MESSAGE, content: "hi" })).toEqual({
      content: "hi",
      message_reference: { message_id: MESSAGE, channel_id: CHANNEL, guild_id: GUILD, fail_if_not_exists: false }
    });
    expect(() => replyBody({ guildId: GUILD, channelId: CHANNEL, messageId: MESSAGE })).toThrow(/content/);
    expect(forwardBody({ guildId: GUILD, channelId: CHANNEL, messageId: MESSAGE }).message_reference.type).toBe(1);
  });

  it("limits timeouts to Discord's 28 days", () => {
    expect(timeoutUntil(60, new Date("2026-01-01T00:00:00.000Z"))).toBe("2026-01-01T01:00:00.000Z");
    expect(() => timeoutUntil(0)).toThrow();
    expect(() => timeoutUntil(MAX_TIMEOUT_MINUTES + 1)).toThrow();
  });
});

describe("new grouped actions", () => {
  it("previews a file upload without sending it", async () => {
    const { call, requests } = surface();
    const result = await call("discord_messages", {
      action: "send_file",
      guildId: GUILD,
      channelId: CHANNEL,
      fileName: "notes.txt",
      fileDataUri: `data:text/plain;base64,${Buffer.from("Rowan's notes").toString("base64")}`,
      content: "Session notes"
    });
    expect(result.dryRun).toBe(true);
    expect(result.files).toEqual([{ name: "notes.txt", contentType: "text/plain", byteLength: 13 }]);
    expect(requests).toEqual([]);
  });

  it("asks for a confirmation before giving a member a role", async () => {
    const { call, requests } = surface();
    const result = await call("discord_roles", { action: "add_member_role", guildId: GUILD, userId: USER, roleId: ROLE });
    expect(result.route).toBe(`/guilds/${GUILD}/members/${USER}/roles/${ROLE}`);
    expect(result.expectedConfirmation).toBe(`confirm:ADD MEMBER ROLE ${GUILD}/${USER}/${ROLE}`);
    expect(requests).toEqual([]);
  });

  it("only lists allowlisted servers the bot is in", async () => {
    const { call } = surface([{ id: GUILD }, { id: "999999999999999999" }]);
    const result = await call("discord_server", { action: "list_bot_guilds" });
    expect(result).toEqual({ allowlisted: [{ id: GUILD }], otherGuildCount: 1 });
  });

  it("refuses an entitlement that belongs to another server", async () => {
    const { call } = surface({ id: "1", guild_id: "999999999999999999" });
    await expect(call("discord_integrations", { action: "get_entitlement", guildId: GUILD, entitlementId: "111111111111111111" }))
      .rejects.toThrow();
  });
});
