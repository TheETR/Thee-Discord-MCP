# Discord API Coverage

Thee Discord MCP groups related Discord REST operations into 15 area tools, each selecting its operation with an `action` field. The current inventory is **15 MCP tools, 201 schema-declared operations, and 3 static MCP resources**. Every `action` choice counts as one operation; `discord_raw_request` counts as one. The MCP handshake calculates and verifies all totals.

## Administration surfaces

| Area | Named coverage |
|---|---|
| Guild and safety | Guild settings and preview, leaving a server, Membership Screening, onboarding, welcome screen, AutoMod, audit log, incidents, prune preview/run, bans and bulk bans, member timeouts |
| Structure | Channels, categories, ordering, permission overwrites, roles and member counts, single-role add/remove, forum tags, public/private threads |
| Community | Messages, replies, forwards, file uploads, indexed search, crossposts, reactions and cleanup, polls, current paginated pins, invites, scheduled events |
| Voice | Voice-member state, moves, disconnects, Stage speaker state, the bot's own voice state, voice status, Stage instances, soundboard, guild voice regions |
| Expressions | Guild and application emojis, stickers, sticker lookup and Nitro sticker packs, soundboard sounds |
| Integrations | Webhooks and webhook messages, integrations, guild/global application commands and their permission overrides (read), linked-role metadata, guild templates, SKUs, entitlements (including test entitlements and consumption), SKU subscriptions, Activity instances |
| Controlled DMs | One-to-one DM open/read/send/edit/delete for explicitly allowlisted recipients only |
| Operations | Snapshots, dry-run plans, journaled/recoverable idempotent blueprints, scoped raw REST |
| Bot identity | User lookup, the allowlisted servers the bot is in, gateway limits |
| Release checks | Active application identity, public install, legal URLs, OAuth scopes, command registration, Message Content flags, guild membership, and role-permission coverage |

Static resources provide progressive, read-only discovery without contacting Discord: `discord://capabilities`, `discord://safety`, and `discord://public-release`. They are immutable for the life of a process, so resource subscriptions are intentionally unnecessary.

## Safety model

- Every guild operation is restricted to `DISCORD_ALLOWED_GUILD_IDS`.
- Direct-message operations are separately restricted to `DISCORD_ALLOWED_USER_IDS`, which is empty by default; the recipient is reverified from the DM channel before every operation.
- Read-only mode blocks all writes.
- Safe-write mode permits ordinary creation and updates.
- Permission overwrites, role permission changes, guild-level security settings, and blueprints containing those fields are privileged writes. They require full mode and a one-time, expiring, payload-bound confirmation returned by the matching dry-run without enabling destructive actions.
- Role assignment, member timeouts, AutoMod creation or modification, onboarding replacement, webhook lifecycle changes, and bot/application profile changes use the same privileged gate.
- Deletions, message bulk deletion, crossposts, early poll termination, prune execution, leaving a server, consuming or deleting entitlements, bulk actions, metadata replacement, and other irreversible actions require full mode, destructive opt-in, and a one-time dry-run confirmation. Tokens are consumed before the Discord request, invalidated by restart, and bulk confirmations include a digest of the exact target set.
- Dry-run is the default for write tools.
- Privileged blueprint confirmations bind to the validated blueprint, exact action plan, and stable live-guild precondition snapshot. Actual runs journal every action and final applied-plan digest in the versioned local state file.
- Raw routes are canonicalized before authorization; ambiguous encodings, dot segments, duplicate separators, fragments, absolute URLs, and mismatched guild/channel IDs in request bodies are rejected.
- Raw-write confirmations are one-time and include a digest of the exact request body.
- Sticker, soundboard and message file uploads validate media type and decoded size before a request is sent.
- Webhook tokens and URLs are redacted from returned data.

## Deliberate boundaries

- Group DMs and arbitrary recipient discovery are not exposed. One-to-one DMs require an explicit local recipient allowlist.
- Guild prune execution and bulk bans require full mode, destructive opt-in, bulk limits, and a one-time operation-specific confirmation.
- Application-command permission overrides can be read, but not changed: Discord requires a user OAuth bearer token with a dedicated scope for writes, and the MCP stores only a bot token.
- Server Profile traits and game selections are user-only client settings. Discord's profile endpoint rejects bot tokens with `Bots cannot use this endpoint`, so they are intentionally not exposed.
- Playing a soundboard sound requires the bot to already be connected to the target voice channel and to have the required voice permissions.
- Indexed message search requires the privileged Message Content intent. Discord returns `Missing Access` when it is disabled.
- Creating a guild from a template is omitted because it escapes the configured guild boundary.
- User-account OAuth surfaces, social relationships, and user tokens are not supported. The server operates with a bot token only.
- The local blueprint state file is confined to the package directory, schema-validated on load, migrated from version 1 to version 2, rejected when directly symlinked, protected against symlink/junction parent escape during save, and replaced atomically.
- Discord hierarchy, privileged intents, rate limits, and feature availability still apply.

## Verification

`pnpm check` runs typechecking, unit tests, a production build, an MCP handshake, and a drift check against `docs/capabilities.json`. The generated artifact records all tool names, declared actions, schema byte sizes, SHA-256 schema digests, and MCP annotations.
