# Migrating to 0.2.0

0.2.0 replaces the 49 single-family tools with 15 grouped tools. Every old operation still exists as an `action` of a grouped tool, with the same safety checks, dry-run default and confirmation strings. Field names inside each call are unchanged, except that grouped tools reject fields the chosen action does not use.

If a client or prompt still calls the old names, set `DISCORD_LEGACY_TOOLS=true` to publish them again next to the grouped tools. Plan to remove that setting: legacy names are kept only for compatibility.

`discord_set_channel_permission` was a duplicate of the permission-overwrite upsert, so its replacement is `discord_channels` with `action: "set_permission"`, which takes `targetId`, `targetType`, `allow` and `deny`.

| Before 0.2.0 | Now |
|---|---|
| `discord_application_assets` | `discord_expressions` (list_app_emojis, get_app_emoji, create_app_emoji, modify_app_emoji, delete_app_emoji); `discord_integrations` (get_role_connection_metadata, update_role_connection_metadata) |
| `discord_application_command` | `discord_integrations` (list_commands, get_command, upsert_command, modify_command, delete_command, bulk_overwrite_commands) |
| `discord_apply_blueprint` | `discord_blueprints` (apply) |
| `discord_audit_log` | `discord_server` (get_audit_log) |
| `discord_automod` | `discord_community` (list_automod_rules, create_automod_rule, modify_automod_rule, delete_automod_rule) |
| `discord_capabilities` | `discord_server` (search_capabilities) |
| `discord_channel_operations` | `discord_channels` (get, follow_announcement, trigger_typing, set_voice_status) |
| `discord_current_application` | `discord_integrations` (get_application, modify_application) |
| `discord_current_bot_profile` | `discord_integrations` (get_bot_profile, modify_bot_profile) |
| `discord_delete_channel` | `discord_channels` (delete) |
| `discord_delete_role` | `discord_roles` (delete) |
| `discord_directory` | `discord_server` (list_channels, find_channels, list_roles, search_members, list_bans, get_ban) |
| `discord_dm` | `discord_direct_messages` (open, list, get, send, edit, delete) |
| `discord_emoji` | `discord_expressions` (list_emojis, create_emoji, modify_emoji, delete_emoji) |
| `discord_export_snapshot` | `discord_server` (export_snapshot) |
| `discord_forum_thread` | `discord_threads` (list_active, list_archived, list_archived_private, list_joined_private, create, create_from_message, modify, delete, get_member, list_members, join, leave, add_member, remove_member) |
| `discord_get_guild` | `discord_server` (get_guild) |
| `discord_guild_operations` | `discord_server` (get_preview, get_role, get_role_member_counts, get_prune_count, list_voice_regions, list_integrations, get_vanity_url); `discord_moderation` (bulk_ban, begin_prune, modify_incident_actions); `discord_guild_settings` (delete_integration) |
| `discord_guild_template` | `discord_guild_settings` (list_templates, get_template, create_template, sync_template, modify_template, delete_template) |
| `discord_health` | `discord_server` (get_health, check_release_readiness) |
| `discord_invite` | `discord_channels` (list_channel_invites, list_guild_invites, get_invite, create_invite, delete_invite) |
| `discord_known_permissions` | `discord_server` (list_permission_names) |
| `discord_list_messages` | `discord_message_history` (list) |
| `discord_member_roles` | `discord_roles` (update_member_roles) |
| `discord_members` | `discord_server` (get_member, list_members) |
| `discord_membership_screening` | `discord_community` (get_membership_screening, update_membership_screening) |
| `discord_message` | `discord_message_history` (get, list_pins); `discord_messages` (send, edit, delete, bulk_delete, crosspost, pin, unpin) |
| `discord_message_search` | `discord_message_history` (search) |
| `discord_moderate_member` | `discord_moderation` (modify_member, kick, ban, unban) |
| `discord_modify_guild` | `discord_guild_settings` (modify_guild) |
| `discord_onboarding` | `discord_community` (get_onboarding, update_onboarding) |
| `discord_permission_overwrite` | `discord_channels` (list_permissions, set_permission, delete_permission) |
| `discord_plan_blueprint` | `discord_blueprints` (plan) |
| `discord_poll` | `discord_message_history` (list_poll_voters); `discord_messages` (create_poll, end_poll) |
| `discord_raw_guild_request` | `discord_raw_request` (request) |
| `discord_reaction` | `discord_message_history` (list_reaction_users); `discord_messages` (add_reaction, remove_own_reaction, remove_user_reaction, clear_reactions, clear_emoji_reactions) |
| `discord_reorder_channels` | `discord_channels` (reorder) |
| `discord_reorder_roles` | `discord_roles` (reorder) |
| `discord_scheduled_event` | `discord_events` (list_events, get_event, create_event, modify_event, delete_event, list_event_subscribers) |
| `discord_soundboard` | `discord_expressions` (list_default_sounds, list_sounds, get_sound, create_sound, modify_sound, delete_sound, play_sound) |
| `discord_stage_instance` | `discord_events` (get_stage, start_stage, modify_stage, end_stage) |
| `discord_sticker` | `discord_expressions` (list_stickers, get_sticker, create_sticker, modify_sticker, delete_sticker) |
| `discord_upsert_channel` | `discord_channels` (upsert) |
| `discord_upsert_role` | `discord_roles` (upsert) |
| `discord_voice_member` | `discord_moderation` (get_voice_state, move_voice, disconnect_voice, set_server_mute, set_server_deaf) |
| `discord_webhook` | `discord_integrations` (list_channel_webhooks, list_guild_webhooks, get_webhook, create_webhook, modify_webhook, delete_webhook, execute_webhook) |
| `discord_welcome_screen` | `discord_community` (get_welcome_screen, update_welcome_screen) |
| `discord_widget` | `discord_guild_settings` (get_widget_settings, get_widget, modify_widget_settings, get_widget_image_url) |
| `discord_set_channel_permission` | `discord_channels` (set_permission) |
