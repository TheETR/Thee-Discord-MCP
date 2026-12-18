# Changelog

This project follows Semantic Versioning. Public release notes describe externally observable behavior, safety boundaries, and migration requirements.

## 0.2.0

### Changed

- The MCP surface is now 15 grouped tools (`discord_server`, `discord_message_history`, `discord_messages`, `discord_channels`, `discord_threads`, `discord_roles`, `discord_moderation`, `discord_guild_settings`, `discord_community`, `discord_expressions`, `discord_events`, `discord_integrations`, `discord_blueprints`, `discord_direct_messages`, `discord_raw_request`) instead of 49. Each selects its operation with `action`; safety checks, dry-run defaults and confirmation strings are unchanged. See [Migrating to 0.2.0](docs/MIGRATION_0.2.md).
- Tool descriptions say when to use each tool and which tool to use instead, every parameter is documented with the actions that need it, and tools carry read-only and destructive hints.
- An action now rejects fields it does not use and reports missing required fields before contacting Discord.
- `discord_members` is split into `get_member` and `list_members`; `discord_set_channel_permission` is folded into `discord_channels` `set_permission`.
- Action names start with a verb: `get_health`, `check_release_readiness`, `search_capabilities`, `list_permission_names`, `get_audit_log` and `get_widget_image_url`. Invite actions live in `discord_channels`.
- `list_sticker_packs` no longer needs a `guildId`.
- Dependencies updated: MCP SDK 1.32, discord-api-types 0.38.64, dotenv 18, zod 4.6, vitest 5.1, tsx 4.23, @types/node 26, and `pnpm/setup` v3 in CI.

### Added

- `DISCORD_LEGACY_TOOLS=true` publishes the 49 pre-0.2.0 tool names again for existing clients.
- New operations (201 in total, up from 168): `discord_server` `get_user`, `list_bot_guilds` (allowlisted servers only) and `get_gateway_info`; `discord_messages` `reply`, `forward` and `send_file`; `discord_roles` `add_member_role` and `remove_member_role`; `discord_moderation` `timeout_member`, `remove_timeout` and `get_bot_voice_state`; `discord_guild_settings` `leave_guild`; `discord_expressions` `get_sticker_pack` and `get_standard_sticker`; `discord_integrations` `get_entitlement`, `consume_entitlement`, `create_test_entitlement`, `delete_test_entitlement`, `list_sku_subscriptions`, `get_sku_subscription` and `get_activity_instance`; `discord_community` `get_automod_rule`; `discord_expressions` `get_emoji` and `list_sticker_packs`; `discord_guild_settings` `set_bot_nickname`; `discord_moderation` `set_stage_voice_state`; `discord_integrations` `list_command_permissions`, `get_command_permissions`, `list_skus`, `list_entitlements`, `get_webhook_message`, `edit_webhook_message` and `delete_webhook_message`.
- Public-release readiness audit for the application authenticated by the active bot token.
- Searchable grouped capability discovery and three static MCP resources.
- Handshake-generated capability inventory with schema sizes, SHA-256 schema digests, annotations, and CI drift detection.
- Configurable bounded Discord request timeout and retry policy.
- Blueprint execution journals, restart-aware recovery, and deterministic message nonces.
- CodeQL, Dependabot configuration, and tag-driven GitHub release evidence with checksums and a CycloneDX SBOM.

### Fixed

- Public-release readiness now requests the current bot's guild member by its Discord ID instead of the unsupported `@me` alias.

### Security

- One-time expiring confirmations bind high-impact writes to their exact payload and target set.
- Snapshot and named webhook outputs redact webhook credentials recursively.
- Blueprint state writes are confined to the package directory and reject symlink or junction escape.

## 0.1.0

- Initial public preview of the bot-token-only, allowlist-scoped Discord administration MCP server.
