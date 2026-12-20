# Thee Discord MCP

[![CI](https://github.com/TheETR/Thee-Discord-MCP/actions/workflows/ci.yml/badge.svg)](https://github.com/TheETR/Thee-Discord-MCP/actions/workflows/ci.yml) [![TheeDiscordMCP MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/TheETR/Thee-Discord-MCP/badges/score.svg)](https://glama.ai/mcp/servers/TheETR/Thee-Discord-MCP)

A safety-gated Discord administration MCP server built on Discord's official REST API. It combines broad guild management, dry-run planning, local resource tracking, audit reasons, and explicit safeguards around high-impact actions without turning every related operation into a separate tool.

## What it manages

- Guild settings, roles, role order, and member role assignment
- Categories, text/announcement/voice/stage/forum/media channels, ordering, and permission overwrites
- Forum tags, posting guidelines, sorting, and layout
- Messages: list, send, edit, delete, pin, unpin, and bulk delete
- Message inspection, full JSON payloads, announcement crossposts, current paginated pins, and complete reaction cleanup
- Members: list/search, timeout, kick, ban, and unban
- Guild previews, role member counts, prune previews and guarded execution, bulk bans, integrations, incident actions, vanity URLs, and voice regions
- Reactions, invites, scheduled events, and forum/thread membership
- Public, private, and joined-private thread archives; threads created from messages; join/leave and member inspection
- Webhook lifecycle and execution with token/URL redaction
- Voice member inspection, moves, disconnects, server mute, and server deaf
- Stage instances, soundboard sounds, polls, and indexed message search
- Guild stickers with validated multipart uploads
- Guild templates, widgets, and guild or global application commands
- Application emojis and linked-role metadata schemas
- Optional one-to-one DMs restricted to an explicit user allowlist and disabled by default
- Membership Screening rule reads and guarded updates
- AutoMod rules, onboarding, welcome screen, emojis, and audit-log reads
- Idempotent JSON blueprints with a dry-run planner, snapshot-bound approvals, and restart-aware execution journals
- Bot and application profile management, including avatar and banner data URIs
- Bot nickname, Stage speaker requests, sticker packs and sticker lookup, command permission reads, SKUs, entitlements and subscriptions, Activity instances, and editing or deleting messages a webhook sent
- Message replies, forwards and file uploads, single-role add/remove, member timeouts, user lookups and leaving a server
- A tightly scoped raw REST escape hatch for new Discord endpoints and guild-owned resources

There are **15 MCP tools exposing 201 schema-declared operations**. Each tool covers one area of Discord and takes an `action` that selects the operation, so a client loads a small, well-described tool list instead of one tool per endpoint. Every action's fields are documented in the schema, including which actions need them, and an action rejects fields it does not use. The smoke test calculates and locks both inventory totals so documentation drift fails validation.

| Tool | Access | Actions |
|---|---|---|
| `discord_server` | read-only | `get_health`, `check_release_readiness`, `search_capabilities`, `list_permission_names`, `get_guild`, `get_preview`, `export_snapshot`, `get_audit_log`, `list_channels`, `find_channels`, `list_roles`, `get_role`, `get_role_member_counts`, `get_member`, `list_members`, `search_members`, `list_bans`, `get_ban`, `get_prune_count`, `list_voice_regions`, `list_integrations`, `get_vanity_url`, `get_user`, `list_bot_guilds`, `get_gateway_info` |
| `discord_message_history` | read-only | `list`, `get`, `list_pins`, `search`, `list_reaction_users`, `list_poll_voters` |
| `discord_messages` | read/write, some destructive | `send`, `reply`, `forward`, `send_file`, `edit`, `delete`, `bulk_delete`, `crosspost`, `pin`, `unpin`, `add_reaction`, `remove_own_reaction`, `remove_user_reaction`, `clear_reactions`, `clear_emoji_reactions`, `create_poll`, `end_poll` |
| `discord_channels` | read/write, some destructive | `get`, `upsert`, `delete`, `reorder`, `list_permissions`, `set_permission`, `delete_permission`, `follow_announcement`, `trigger_typing`, `set_voice_status`, `list_channel_invites`, `list_guild_invites`, `get_invite`, `create_invite`, `delete_invite` |
| `discord_threads` | read/write, some destructive | `list_active`, `list_archived`, `list_archived_private`, `list_joined_private`, `create`, `create_from_message`, `modify`, `delete`, `get_member`, `list_members`, `join`, `leave`, `add_member`, `remove_member` |
| `discord_roles` | read/write, some destructive | `upsert`, `delete`, `reorder`, `update_member_roles`, `add_member_role`, `remove_member_role` |
| `discord_moderation` | read/write, some destructive | `modify_member`, `kick`, `ban`, `unban`, `bulk_ban`, `begin_prune`, `modify_incident_actions`, `get_voice_state`, `move_voice`, `disconnect_voice`, `set_server_mute`, `set_server_deaf`, `timeout_member`, `remove_timeout`, `get_bot_voice_state`, `set_stage_voice_state` |
| `discord_guild_settings` | read/write, some destructive | `modify_guild`, `set_bot_nickname`, `get_widget_settings`, `get_widget`, `modify_widget_settings`, `get_widget_image_url`, `list_templates`, `get_template`, `create_template`, `sync_template`, `modify_template`, `delete_template`, `leave_guild`, `delete_integration` |
| `discord_community` | read/write, some destructive | `list_automod_rules`, `get_automod_rule`, `create_automod_rule`, `modify_automod_rule`, `delete_automod_rule`, `get_onboarding`, `update_onboarding`, `get_welcome_screen`, `update_welcome_screen`, `get_membership_screening`, `update_membership_screening` |
| `discord_expressions` | read/write, some destructive | `list_emojis`, `get_emoji`, `create_emoji`, `modify_emoji`, `delete_emoji`, `list_stickers`, `get_sticker`, `list_sticker_packs`, `get_sticker_pack`, `get_standard_sticker`, `create_sticker`, `modify_sticker`, `delete_sticker`, `list_default_sounds`, `list_sounds`, `get_sound`, `create_sound`, `modify_sound`, `delete_sound`, `play_sound`, `list_app_emojis`, `get_app_emoji`, `create_app_emoji`, `modify_app_emoji`, `delete_app_emoji` |
| `discord_events` | read/write, some destructive | `list_events`, `get_event`, `create_event`, `modify_event`, `delete_event`, `list_event_subscribers`, `get_stage`, `start_stage`, `modify_stage`, `end_stage` |
| `discord_integrations` | read/write, some destructive | `list_commands`, `get_command`, `upsert_command`, `modify_command`, `delete_command`, `bulk_overwrite_commands`, `list_command_permissions`, `get_command_permissions`, `get_application`, `modify_application`, `get_bot_profile`, `modify_bot_profile`, `get_role_connection_metadata`, `update_role_connection_metadata`, `list_skus`, `list_entitlements`, `get_entitlement`, `consume_entitlement`, `create_test_entitlement`, `delete_test_entitlement`, `list_sku_subscriptions`, `get_sku_subscription`, `get_activity_instance`, `list_channel_webhooks`, `list_guild_webhooks`, `get_webhook`, `create_webhook`, `modify_webhook`, `delete_webhook`, `execute_webhook`, `get_webhook_message`, `edit_webhook_message`, `delete_webhook_message` |
| `discord_blueprints` | read/write | `plan`, `apply` |
| `discord_direct_messages` | read/write, some destructive | `open`, `list`, `get`, `send`, `edit`, `delete` |
| `discord_raw_request` | read/write, some destructive | single request |

Upgrading from 0.1.x? See [Migrating to 0.2.0](docs/MIGRATION_0.2.md). Setting `DISCORD_LEGACY_TOOLS=true` publishes the 49 pre-0.2.0 tool names again for existing clients.

Every guild call is limited to IDs in `DISCORD_ALLOWED_GUILD_IDS`. Direct messages have a separate `DISCORD_ALLOWED_USER_IDS` boundary, are empty by default, and verify the one-to-one DM recipient before every read or write. The raw escape hatch remains guild-scoped; it canonicalizes paths before authorization, verifies indirect guild/channel IDs in request bodies, and never becomes a general Discord request proxy.

`discord_server` with `action: "search_capabilities"` reports or searches the grouped operation families without contacting Discord, so a client can discover a narrow capability without loading a separate tool for every endpoint. Three static MCP resources expose the capability index, safety model, and public-release checklist at `discord://capabilities`, `discord://safety`, and `discord://public-release`. The committed [machine-readable capability inventory](docs/capabilities.json) is generated from the real MCP handshake and records each tool's actions, schema size, schema digest, annotations, and resource count; CI fails if it drifts. Empty `204 No Content` responses are normalized to `{ "ok": true }`; webhook credentials and uploaded data URIs are redacted from previews and tool results.

## Coverage at a glance

| Surface | Grouped capabilities |
|---|---|
| Guild operations | Preview, settings, roles and counts, bans and bulk bans, prune preview/run, integrations, incidents, regions, vanity URL, audit log |
| Channels and threads | All guild channel types, ordering, overwrites, announcement follows, typing, voice status, public/private archives, membership |
| Messages | History, lookup, search, structured send/edit, crosspost, current pins, bulk delete, reactions, polls |
| Community configuration | AutoMod, Membership Screening, onboarding, welcome screen, scheduled events, invites, widgets |
| Voice and expressions | Voice-member control, Stage instances, soundboard, guild/application emojis, stickers |
| Applications and integrations | Guild/global commands, linked-role metadata, webhooks, templates, bot and application profiles |
| Controlled outreach | Allowlisted one-to-one DM open/read/send/edit/delete; disabled until recipient IDs are configured |
| Repeatable operations | Snapshots, dry-run plans, idempotent blueprints, scoped raw guild REST |

## Safety modes

| Mode | Reads | Ordinary create/update | Privileged writes | Destructive writes |
|---|---:|---:|---:|---:|
| `read-only` | yes | no | no | no |
| `safe-write` | yes | yes | no | no |
| `full` | yes | yes | one-time dry-run confirmation | destructive opt-in and one-time dry-run confirmation |

The default is `read-only`. Permission overwrites, role permission changes, guild security settings, and blueprints containing those fields are privileged writes: they require `full` mode and a payload-bound confirmation returned by the matching dry-run, but not the separate destructive opt-in. Confirmations are held only in process memory, expire after `DISCORD_CONFIRMATION_TTL_SECONDS` (five minutes by default), are consumed before the Discord request begins, and become invalid after a server restart. Blueprint approval also binds to the exact planned actions and a stable live-guild precondition snapshot, so drift requires a new dry-run. Blueprint application never deletes unmanaged resources.

## 1. Create the Discord operator

Create a dedicated application in the Discord Developer Portal, add a bot, and invite it only to the server you want to manage. Never use a personal/user token.

For the full tool set, the bot may need:

- View Channels, Read Message History, Send Messages, Add Reactions, Manage Messages, Manage Threads
- Manage Channels, Manage Roles
- Moderate Members, Kick Members, Ban Members
- Move Members, Mute Members, Deafen Members
- Manage Guild, View Audit Log, Create Events, Manage Events
- Pin Messages and Set Voice Channel Status for the corresponding features
- Speak, Use Soundboard, and Use External Sounds for soundboard playback
- Create Instant Invite, Manage Webhooks, Create Guild Expressions, and Manage Guild Expressions only if you use related operations

Indexed guild-message search additionally requires the privileged **Message Content** intent in the Discord Developer Portal. Without it, Discord returns `Missing Access`; other read tools continue to work.

`Administrator` is convenient but not required or recommended. Discord role hierarchy still applies: the operator can manage only roles and members below its highest role.

## 2. Install and configure

Requires Node.js 20.19 or newer and pnpm.

```powershell
git clone https://github.com/TheETR/Thee-Discord-MCP.git
cd Thee-Discord-MCP
pnpm install
Copy-Item .env.example .env
```

Open `.env` locally and set:

```dotenv
DISCORD_BOT_TOKEN=your_dedicated_bot_token
DISCORD_ALLOWED_GUILD_IDS=123456789012345678
DISCORD_ALLOWED_USER_IDS=
DISCORD_MODE=read-only
DISCORD_CONFIRMATION_TTL_SECONDS=300
DISCORD_REQUEST_TIMEOUT_MS=15000
DISCORD_REQUEST_RETRIES=3
DISCORD_LEGACY_TOOLS=false
```

Leave `DISCORD_ALLOWED_USER_IDS` empty unless the bot should communicate with specific users. Add only comma-separated Discord user IDs whose one-to-one DM access you intend to permit. Group DMs and arbitrary recipients are rejected.

Do not paste the token into messages, issue reports, or committed files. To copy a Discord server ID, enable Developer Mode in Discord, right-click the server, and choose **Copy Server ID**.

Build and verify:

```powershell
pnpm check
```

## 3. Connect an MCP client

Add the server to your MCP client configuration. An editable example is included as `mcp.config.example.toml`:

```toml
[mcp_servers.thee-discord]
command = "node"
args = ["C:/path/to/Thee-Discord-MCP/dist/index.js"]
cwd = "C:/path/to/Thee-Discord-MCP"
startup_timeout_sec = 20
tool_timeout_sec = 120
```

Restart the client and export a snapshot before making changes. Review the channels, roles, forums, and permission overwrites while the server is still in `read-only` mode.

For a public bot release, call `discord_server` with `action: "check_release_readiness"` and an allowlisted `guildId`. It verifies the current token/application identity, public-install setting, legal URLs, install scopes, command registration, visible Message Content flags, guild membership, and the bot's role permissions. It intentionally reports member-flow acceptance and Server Profile traits as manual checks. The result applies only to the application authenticated by the active token; it cannot inspect a separate product bot.

Once the snapshot looks right, set `DISCORD_MODE=safe-write`, restart the MCP server, and apply ordinary changes. Keep destructive mode disabled until a specific deletion or moderation action is needed.

## Blueprint workflow

`examples/elalem.blueprint.json` provides an English ELALEM support and community layout with restrained category styling, a welcome message, two forum templates, tags, staff privacy, and practical channel names.

See `docs/ELALEM.md` for the live-server handoff, current user-facing channel copy, and the remaining boundaries that require Discord's UI or another bot runtime.

See `docs/API_COVERAGE.md` for the full capability map, safety model, and deliberate boundaries.

Recommended flow:

1. `discord_server` with `action: "export_snapshot"`
2. Adjust the blueprint to preserve intentional existing resources.
3. `discord_blueprints` with `action: "plan"`, or `action: "apply"` with `dryRun: true`.
4. Review every planned action.
5. Switch to `safe-write` and run `discord_blueprints` with `action: "apply"` and `dryRun: false`.
6. Export another snapshot and verify the result.

Blueprint channel mentions use `{{channel:key}}`; they are resolved to real clickable Discord mentions when a message is sent.

The blueprint deliberately performs no deletion. Existing channels or roles with different names are left alone unless their tracked key points to them. Review duplicate or obsolete resources separately before removing anything.

Actual blueprint runs persist a versioned journal before the first Discord write and around every planned action. The journal records precondition, plan, and blueprint digests; per-action pending/running/completed/failed state; returned resource IDs; recovery ancestry; and a final applied-plan digest. Version-1 state files migrate to version 2 on their next save. A retry of the same interrupted blueprint is linked as a recovery attempt, while deterministic message nonces plus a recent-message lookup reduce duplicate guide posts after an uncertain interruption. Discord has no multi-resource transaction or rollback, so inspect failed journals and rerun the same blueprint after correcting the cause.

## Destructive operations

To permit a specific destructive action temporarily:

```dotenv
DISCORD_MODE=full
DISCORD_ENABLE_DESTRUCTIVE=true
```

Run the exact operation with `dryRun: true`, review the plan, then copy its `expectedConfirmation` into `confirm` before it expires. The token is single-use—even a failed downstream Discord request requires a fresh dry-run—and is bound to an operation-specific base such as `DELETE CHANNEL <id>`. High-fan-out operations such as bulk bans and pruning also include a digest derived from the exact target set, so a confirmation cannot authorize a different batch. Irreversible announcement crossposts and linked-role metadata replacement use the same full-mode gate. Return to `safe-write` or `read-only` afterward.

The raw REST tool treats every non-GET request as destructive. Its one-time confirmation includes a SHA-256-derived digest of the exact request body, so a confirmation for one payload cannot authorize another. Absolute URLs, fragments, control characters, encoded path separators, dot segments, duplicate slashes, cross-guild body references, and unverified channel references are rejected before the request is sent.

## Discord platform boundaries

The server uses a bot token only. It does not automate user-only endpoints, self-bots, account sessions, or unsupported client APIs. For example, Discord's Server Profile **Traits** field is visible in the desktop client but its profile endpoint rejects bot tokens with `Bots cannot use this endpoint`; that field must currently be changed by a signed-in server administrator in Discord.

See [Discord API Coverage](docs/API_COVERAGE.md) for named surfaces and deliberate omissions, [Security Review and Roadmap](docs/SECURITY_REVIEW.md) for threat boundaries and remaining hardening work, and [ELALEM Server Handoff](docs/ELALEM.md) for the live server layout and runtime boundaries.

## Development

```powershell
pnpm typecheck
pnpm test
pnpm build
```

The server uses stdio, so stdout is reserved for MCP protocol traffic; operational messages go to stderr. Discord rate limits, transient timeouts, and retryable server failures are handled by `@discordjs/rest`. Each network attempt is bounded by `DISCORD_REQUEST_TIMEOUT_MS` (15 seconds by default), and `DISCORD_REQUEST_RETRIES` controls the bounded retry count (three by default).

## License

MIT
