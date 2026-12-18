/**
 * The public MCP surface: 15 grouped tools. Each grouped action routes to an internal
 * handler (the pre-0.2.0 tool implementations plus the operations added in 0.2.0), so
 * the safety checks live in exactly one place.
 */

import { OPERATION_FIELDS } from "./operation-fields.js";

export type OperationKind = "read" | "write" | "destructive";

export interface OperationSpec {
  /** Value of the grouped tool's `action` field. */
  action: string;
  /** Internal handler (pre-0.2.0 tool name or internal_* operation). */
  tool: string;
  /** Value passed as the internal handler's own `action`, when it has one. */
  legacyAction?: string;
  kind: OperationKind;
  summary: string;
  /** Restrict the fields this action accepts (defaults to every field of the internal handler). */
  fields?: string[];
  /** Fields this action requires in addition to the internal handler's required fields. */
  requires?: string[];
}

export interface ToolGroupSpec {
  name: string;
  title: string;
  description: string;
  operations: OperationSpec[];
}

const op = (
  action: string,
  tool: string,
  legacyAction: string | undefined,
  kind: OperationKind,
  summary: string,
  extra: Pick<OperationSpec, "fields" | "requires"> = {}
): OperationSpec => ({ action, tool, ...(legacyAction === undefined ? {} : { legacyAction }), kind, summary, ...extra });

const WRITE_FLOW =
  "Writes default to dryRun=true and only return the planned request. If the preview contains expectedConfirmation, repeat the identical call with dryRun=false and confirm set to that one-time string (it expires after a few minutes). DISCORD_MODE=read-only rejects every write; privileged changes need DISCORD_MODE=full, and destructive ones also need DISCORD_ENABLE_DESTRUCTIVE=true.";

const BASE_GROUPS: ToolGroupSpec[] = [
  {
    name: "discord_server",
    title: "Inspect server",
    description:
      "Read-only overview of an allowlisted Discord server: runtime health, guild settings, channel/role/member directory, bans, audit log, integrations, prune counts, a full snapshot for backups, user profiles, the servers the bot is in and gateway limits. Use it first to discover IDs before calling a write tool, and use `search_capabilities` to search every grouped action without a network request. For message content use discord_message_history; for AutoMod, onboarding or welcome-screen reads use discord_community. Never changes anything; returns Discord's JSON for the requested object or list.",
    operations: [
      op("get_health", "discord_health", "runtime", "read", "Check the bot token, bot identity and active safety configuration (no guildId needed)."),
      op("check_release_readiness", "discord_health", "release_readiness", "read", "Audit whether the bot application is ready for public release in this guild."),
      op("search_capabilities", "discord_capabilities", undefined, "read", "Search grouped actions by keyword or family, offline."),
      op("list_permission_names", "discord_known_permissions", undefined, "read", "List permission names accepted by allow/deny and blueprints."),
      op("get_guild", "discord_get_guild", undefined, "read", "Read guild settings with approximate member and presence counts."),
      op("get_preview", "discord_guild_operations", "get_preview", "read", "Read the public guild preview."),
      op("export_snapshot", "discord_export_snapshot", undefined, "read", "Export roles, channels, AutoMod, onboarding, welcome screen and webhooks (redacted) as one backup JSON."),
      op("get_audit_log", "discord_audit_log", undefined, "read", "Read audit log entries, optionally filtered by userId or actionType."),
      op("list_channels", "discord_directory", "list_channels", "read", "List every channel and category."),
      op("find_channels", "discord_directory", "find_channels", "read", "Find channels by name query, channelType or parentId."),
      op("list_roles", "discord_directory", "list_roles", "read", "List roles with permissions and positions."),
      op("get_role", "discord_guild_operations", "get_role", "read", "Read one role by roleId."),
      op("get_role_member_counts", "discord_guild_operations", "get_role_member_counts", "read", "Count members per role."),
      op("get_member", "discord_members", undefined, "read", "Read one member by userId.", { fields: ["guildId", "userId"], requires: ["userId"] }),
      op("list_members", "discord_members", undefined, "read", "Page through members (needs the Guild Members intent).", { fields: ["guildId", "limit", "after"] }),
      op("search_members", "discord_directory", "search_members", "read", "Search members whose username or nickname starts with query."),
      op("list_bans", "discord_directory", "list_bans", "read", "Page through bans."),
      op("get_ban", "discord_directory", "get_ban", "read", "Read one ban by userId."),
      op("get_prune_count", "discord_guild_operations", "get_prune_count", "read", "Count members an inactivity prune would remove (does not prune)."),
      op("list_voice_regions", "discord_guild_operations", "list_voice_regions", "read", "List voice regions."),
      op("list_integrations", "discord_guild_operations", "list_integrations", "read", "List installed integrations."),
      op("get_vanity_url", "discord_guild_operations", "get_vanity_url", "read", "Read the vanity invite code and its uses."),
      op("get_user", "internal_user_get", undefined, "read", "Read a Discord user's public profile by userId (no guildId needed)."),
      op("list_bot_guilds", "internal_bot_guilds", undefined, "read", "List the allowlisted servers the bot is in, with member counts; other servers are only counted."),
      op("get_gateway_info", "internal_gateway_info", undefined, "read", "Read the recommended shard count and the remaining gateway session starts.")
    ]
  },
  {
    name: "discord_message_history",
    title: "Read messages",
    description:
      "Read-only access to messages in allowlisted guild channels: recent history, one message, pins, indexed search, reaction users and poll voters. Use it to find a messageId before editing, pinning or reacting with discord_messages. `search` needs the privileged Message Content intent; the other actions do not. For direct messages use discord_direct_messages. Never changes anything; returns Discord message objects or lists, newest first, paginated with before/after.",
    operations: [
      op("list", "discord_list_messages", undefined, "read", "Read recent messages in a channel (paginate with before/after)."),
      op("get", "discord_message", "get", "read", "Read one message by messageId."),
      op("list_pins", "discord_message", "list_pins", "read", "List pinned messages in a channel."),
      op("search", "discord_message_search", undefined, "read", "Search indexed guild messages by content, author, channel, mentions or attachments."),
      op("list_reaction_users", "discord_reaction", "list_users", "read", "List users who reacted with one emoji."),
      op("list_poll_voters", "discord_poll", "list_voters", "read", "List voters for one poll answer.")
    ]
  },
  {
    name: "discord_messages",
    title: "Send and manage messages",
    description:
      `Send, reply to, forward, edit, delete, bulk delete, crosspost and pin messages, attach a file, manage reactions and create or end polls in allowlisted guild channels. Use discord_message_history to read messages first, discord_direct_messages for DMs, and discord_integrations (execute_webhook) to post as a webhook. ${WRITE_FLOW} Returns the dry-run preview, or Discord's message object / {"ok": true} after a real write.`,
    operations: [
      op("send", "discord_message", "send", "write", "Send a message (content and/or body with embeds, components, message_reference)."),
      op("reply", "internal_message_reply", undefined, "write", "Reply to messageId in the same channel (quotes it; still sends if it was deleted)."),
      op("forward", "internal_message_forward", undefined, "write", "Forward messageId from channelId into targetChannelId of the same server."),
      op("send_file", "internal_message_file", undefined, "write", "Send a message with one file attachment from a base64 data URI."),
      op("edit", "discord_message", "edit", "write", "Edit one of the bot's messages."),
      op("delete", "discord_message", "delete", "destructive", "Delete one message."),
      op("bulk_delete", "discord_message", "bulk_delete", "destructive", "Delete 2-100 messages younger than 14 days."),
      op("crosspost", "discord_message", "crosspost", "destructive", "Publish an announcement-channel message to followers."),
      op("pin", "discord_message", "pin", "write", "Pin a message."),
      op("unpin", "discord_message", "unpin", "write", "Unpin a message."),
      op("add_reaction", "discord_reaction", "add", "write", "React to a message as the bot."),
      op("remove_own_reaction", "discord_reaction", "remove_own", "write", "Remove the bot's own reaction."),
      op("remove_user_reaction", "discord_reaction", "remove_user", "destructive", "Remove another user's reaction."),
      op("clear_reactions", "discord_reaction", "clear_all", "destructive", "Remove every reaction from a message."),
      op("clear_emoji_reactions", "discord_reaction", "clear_emoji", "destructive", "Remove all reactions of one emoji."),
      op("create_poll", "discord_poll", "create", "write", "Post a poll message."),
      op("end_poll", "discord_poll", "end", "destructive", "End a bot-authored poll early.")
    ]
  },
  {
    name: "discord_channels",
    title: "Manage channels",
    description:
      `Create, edit, delete and reorder channels and categories of any type, manage role/member permission overwrites and invites, follow announcement channels, show typing and set a voice-channel status. Use discord_server (list_channels) to find channel IDs and discord_threads for threads and forum posts. ${WRITE_FLOW} Permission overwrites are privileged; deleting a channel, a permission overwrite or an invite is destructive. Returns the dry-run preview, Discord's channel or invite object, or a list.`,
    operations: [
      op("get", "discord_channel_operations", "get", "read", "Read one channel."),
      op("upsert", "discord_upsert_channel", undefined, "write", "Create a channel, or modify it when channelId is given."),
      op("delete", "discord_delete_channel", undefined, "destructive", "Delete a channel or category."),
      op("reorder", "discord_reorder_channels", undefined, "write", "Bulk reorder channels and move them between categories."),
      op("list_permissions", "discord_permission_overwrite", "list", "read", "List a channel's permission overwrites."),
      op("set_permission", "discord_permission_overwrite", "upsert", "write", "Create or replace one role/member overwrite from named permissions."),
      op("delete_permission", "discord_permission_overwrite", "delete", "destructive", "Remove one overwrite."),
      op("follow_announcement", "discord_channel_operations", "follow_announcement", "write", "Follow an announcement channel into targetChannelId."),
      op("trigger_typing", "discord_channel_operations", "trigger_typing", "write", "Show the typing indicator."),
      op("set_voice_status", "discord_channel_operations", "set_voice_status", "write", "Set or clear a voice channel's status text."),
      op("list_channel_invites", "discord_invite", "list_channel", "read", "List invites for one channel."),
      op("list_guild_invites", "discord_invite", "list_guild", "read", "List every invite in the server."),
      op("get_invite", "discord_invite", "get", "read", "Read one invite by code."),
      op("create_invite", "discord_invite", "create", "write", "Create a channel invite (max age/uses in body)."),
      op("delete_invite", "discord_invite", "delete", "destructive", "Revoke an invite.")
    ]
  },
  {
    name: "discord_threads",
    title: "Manage threads and forum posts",
    description:
      `List, create, edit, archive and delete threads and forum posts, and manage thread membership. Use forumId or channelId for the parent channel and threadId for the thread itself. For ordinary channels use discord_channels; for messages inside a thread use discord_messages with the thread ID as channelId. ${WRITE_FLOW} Returns the dry-run preview, a thread object or a list with has_more for archives.`,
    operations: [
      op("list_active", "discord_forum_thread", "list_active", "read", "List active threads in the guild."),
      op("list_archived", "discord_forum_thread", "list_archived", "read", "List public archived threads of a parent channel."),
      op("list_archived_private", "discord_forum_thread", "list_archived_private", "read", "List private archived threads of a parent channel."),
      op("list_joined_private", "discord_forum_thread", "list_joined_private", "read", "List private archived threads the bot joined."),
      op("create", "discord_forum_thread", "create", "write", "Create a thread or forum post."),
      op("create_from_message", "discord_forum_thread", "create_from_message", "write", "Start a thread from an existing message."),
      op("modify", "discord_forum_thread", "modify", "write", "Rename, archive, lock or retag a thread."),
      op("delete", "discord_forum_thread", "delete", "destructive", "Delete a thread."),
      op("get_member", "discord_forum_thread", "get_member", "read", "Read one thread member."),
      op("list_members", "discord_forum_thread", "list_members", "read", "List thread members."),
      op("join", "discord_forum_thread", "join", "write", "Join a thread as the bot."),
      op("leave", "discord_forum_thread", "leave", "write", "Leave a thread as the bot."),
      op("add_member", "discord_forum_thread", "add_member", "write", "Add a member to a thread."),
      op("remove_member", "discord_forum_thread", "remove_member", "destructive", "Remove a member from a thread.")
    ]
  },
  {
    name: "discord_roles",
    title: "Manage roles",
    description:
      `Create, edit, delete and reorder roles and give or take away roles on one member, one at a time or several in one call. Role hierarchy still applies: the bot can only manage roles below its highest role. Use discord_server (list_roles, get_role) to read roles and discord_server (list_permission_names) for permission names. ${WRITE_FLOW} Changing permissions or member roles is privileged; deleting a role is destructive. Returns the dry-run preview or Discord's role object.`,
    operations: [
      op("upsert", "discord_upsert_role", undefined, "write", "Create a role, or modify it when roleId is given."),
      op("delete", "discord_delete_role", undefined, "destructive", "Delete a role."),
      op("reorder", "discord_reorder_roles", undefined, "write", "Bulk reorder roles below the bot's highest role."),
      op("update_member_roles", "discord_member_roles", undefined, "write", "Add and remove several roles on one member in one call."),
      op("add_member_role", "internal_member_role", "add", "write", "Give one role to one member."),
      op("remove_member_role", "internal_member_role", "remove", "write", "Take one role away from one member.")
    ]
  },
  {
    name: "discord_moderation",
    title: "Moderate members",
    description:
      `Moderate members of an allowlisted server: timeouts with a set duration, nickname edits, kick, ban, unban, bulk ban, inactivity prune, raid incident actions and voice/stage controls (move, disconnect, server mute/deaf, stage suppress). Use discord_server (get_member, list_bans, get_prune_count) to inspect first and discord_roles for role changes. ${WRITE_FLOW} Timeouts are privileged; kick, ban, unban, bulk ban, prune and disconnect are destructive and bounded by DISCORD_MAX_BULK_ACTIONS. Returns the dry-run preview or Discord's response.`,
    operations: [
      op("modify_member", "discord_moderate_member", "modify", "write", "Change nickname, timeout (communication_disabled_until), mute/deaf or voice channel via body."),
      op("kick", "discord_moderate_member", "kick", "destructive", "Kick a member."),
      op("ban", "discord_moderate_member", "ban", "destructive", "Ban a user, optionally deleting recent messages."),
      op("unban", "discord_moderate_member", "unban", "destructive", "Lift a ban."),
      op("bulk_ban", "discord_guild_operations", "bulk_ban", "destructive", "Ban up to the configured limit of users at once."),
      op("begin_prune", "discord_guild_operations", "begin_prune", "destructive", "Prune members inactive for N days."),
      op("modify_incident_actions", "discord_guild_operations", "modify_incident_actions", "destructive", "Pause invites or DMs until a time during a raid."),
      op("get_voice_state", "discord_voice_member", "get", "read", "Read a member's voice state."),
      op("move_voice", "discord_voice_member", "move", "write", "Move a member to another voice channel."),
      op("disconnect_voice", "discord_voice_member", "disconnect", "destructive", "Disconnect a member from voice."),
      op("set_server_mute", "discord_voice_member", "set_mute", "write", "Server mute or unmute a member."),
      op("set_server_deaf", "discord_voice_member", "set_deaf", "write", "Server deafen or undeafen a member."),
      op("timeout_member", "internal_member_timeout", "timeout", "write", "Time a member out for durationMinutes (up to 28 days)."),
      op("remove_timeout", "internal_member_timeout", "remove", "write", "End a member's timeout early."),
      op("get_bot_voice_state", "internal_bot_voice_state", undefined, "read", "Read the bot's own voice state in this server."),
      op("set_stage_voice_state", "internal_stage_voice_state", undefined, "write", "Suppress/unsuppress a stage speaker, or request to speak for the bot (omit userId).")
    ]
  },
  {
    name: "discord_guild_settings",
    title: "Configure the server",
    description:
      `Change server-wide settings: guild name, icon, verification and notification settings, the public widget, guild templates, integrations, the bot's own nickname and making the bot leave the server. Use discord_server (get_guild) to read current settings and discord_community for AutoMod, onboarding, welcome screen and rules screening. ${WRITE_FLOW} Security-related guild settings are privileged; deleting a template or integration and leaving the server are destructive. Returns the dry-run preview or Discord's updated object.`,
    operations: [
      op("modify_guild", "discord_modify_guild", undefined, "write", "Modify guild-level settings via body."),
      op("set_bot_nickname", "internal_bot_nickname", undefined, "write", "Set or clear (null) the bot's own nickname in this server."),
      op("get_widget_settings", "discord_widget", "get_settings", "read", "Read widget settings."),
      op("get_widget", "discord_widget", "get_widget", "read", "Read the public widget JSON."),
      op("modify_widget_settings", "discord_widget", "modify_settings", "write", "Enable/disable the widget or change its invite channel."),
      op("get_widget_image_url", "discord_widget", "image_url", "read", "Build a widget image URL in a given style."),
      op("list_templates", "discord_guild_template", "list", "read", "List guild templates."),
      op("get_template", "discord_guild_template", "get", "read", "Read one template by code."),
      op("create_template", "discord_guild_template", "create", "write", "Create a template from the current server."),
      op("sync_template", "discord_guild_template", "sync", "write", "Sync a template to the current server state."),
      op("modify_template", "discord_guild_template", "modify", "write", "Rename or redescribe a template."),
      op("delete_template", "discord_guild_template", "delete", "destructive", "Delete a template."),
      op("leave_guild", "internal_leave_guild", undefined, "destructive", "Make the bot leave this server; it needs a new invite to come back."),
      op("delete_integration", "discord_guild_operations", "delete_integration", "destructive", "Remove an integration and its bot/webhooks.")
    ]
  },
  {
    name: "discord_community",
    title: "Configure community safety and onboarding",
    description:
      `Read and change community features: AutoMod rules, onboarding prompts and defaults, the Community welcome screen and Membership Screening rules on the Access page. Use discord_guild_settings for general server settings and discord_moderation to act on individual members. ${WRITE_FLOW} AutoMod create/modify and onboarding/screening updates are privileged; deleting a rule is destructive. Returns the dry-run preview or Discord's configuration object.`,
    operations: [
      op("list_automod_rules", "discord_automod", "list", "read", "List AutoMod rules."),
      op("get_automod_rule", "internal_automod_rule_get", undefined, "read", "Read one AutoMod rule by ruleId."),
      op("create_automod_rule", "discord_automod", "create", "write", "Create an AutoMod rule from body."),
      op("modify_automod_rule", "discord_automod", "modify", "write", "Modify an AutoMod rule."),
      op("delete_automod_rule", "discord_automod", "delete", "destructive", "Delete an AutoMod rule."),
      op("get_onboarding", "discord_onboarding", "get", "read", "Read onboarding prompts and default channels."),
      op("update_onboarding", "discord_onboarding", "update", "write", "Replace onboarding configuration."),
      op("get_welcome_screen", "discord_welcome_screen", "get", "read", "Read the welcome screen."),
      op("update_welcome_screen", "discord_welcome_screen", "update", "write", "Modify the welcome screen."),
      op("get_membership_screening", "discord_membership_screening", "get", "read", "Read Membership Screening rules."),
      op("update_membership_screening", "discord_membership_screening", "update", "destructive", "Replace Membership Screening rules (unstable Discord endpoint).")
    ]
  },
  {
    name: "discord_expressions",
    title: "Manage emojis, stickers and sounds",
    description:
      `Manage guild emojis, guild stickers, soundboard sounds and the application's own emojis, browse Discord's standard sticker packs, look up any sticker and play a sound in voice. Uploads take base64 data URIs that are size- and type-checked before any request; data URIs are redacted from previews. ${WRITE_FLOW} Deletes are destructive. Returns the dry-run preview or Discord's emoji, sticker or sound object.`,
    operations: [
      op("list_emojis", "discord_emoji", "list", "read", "List guild emojis."),
      op("get_emoji", "internal_guild_emoji_get", undefined, "read", "Read one guild emoji by emojiId."),
      op("create_emoji", "discord_emoji", "create", "write", "Upload a guild emoji (body.image data URI)."),
      op("modify_emoji", "discord_emoji", "modify", "write", "Rename an emoji or change its roles."),
      op("delete_emoji", "discord_emoji", "delete", "destructive", "Delete a guild emoji."),
      op("list_stickers", "discord_sticker", "list", "read", "List guild stickers."),
      op("get_sticker", "discord_sticker", "get", "read", "Read one guild sticker."),
      op("list_sticker_packs", "internal_sticker_packs", undefined, "read", "List Discord's standard sticker packs."),
      op("get_sticker_pack", "internal_sticker_lookup", "pack", "read", "Read one standard sticker pack by packId."),
      op("get_standard_sticker", "internal_sticker_lookup", "sticker", "read", "Read any sticker by stickerId, including standard ones outside this server."),
      op("create_sticker", "discord_sticker", "create", "write", "Upload a sticker (fileDataUri, multipart)."),
      op("modify_sticker", "discord_sticker", "modify", "write", "Edit a sticker's name, description or tags."),
      op("delete_sticker", "discord_sticker", "delete", "destructive", "Delete a guild sticker."),
      op("list_default_sounds", "discord_soundboard", "list_default", "read", "List Discord's default soundboard sounds."),
      op("list_sounds", "discord_soundboard", "list_guild", "read", "List the guild's soundboard sounds."),
      op("get_sound", "discord_soundboard", "get", "read", "Read one soundboard sound."),
      op("create_sound", "discord_soundboard", "create", "write", "Upload a soundboard sound (soundDataUri)."),
      op("modify_sound", "discord_soundboard", "modify", "write", "Edit a sound's name, volume or emoji."),
      op("delete_sound", "discord_soundboard", "delete", "destructive", "Delete a soundboard sound."),
      op("play_sound", "discord_soundboard", "send", "write", "Play a sound in the voice channel the bot is in."),
      op("list_app_emojis", "discord_application_assets", "list_emojis", "read", "List the application's own emojis."),
      op("get_app_emoji", "discord_application_assets", "get_emoji", "read", "Read one application emoji."),
      op("create_app_emoji", "discord_application_assets", "create_emoji", "write", "Upload an application emoji."),
      op("modify_app_emoji", "discord_application_assets", "modify_emoji", "write", "Rename an application emoji."),
      op("delete_app_emoji", "discord_application_assets", "delete_emoji", "destructive", "Delete an application emoji.")
    ]
  },
  {
    name: "discord_events",
    title: "Manage scheduled events and stages",
    description:
      `Manage scheduled events and their subscribers, and live Stage instances, for an allowlisted server. Use discord_moderation (set_stage_voice_state) to manage who speaks on a stage discord_channels to create the stage or voice channel itself and to manage invites. ${WRITE_FLOW} Deleting an event and ending a stage are destructive. Returns the dry-run preview or Discord's event or stage object.`,
    operations: [
      op("list_events", "discord_scheduled_event", "list", "read", "List scheduled events (withUserCount for interest counts)."),
      op("get_event", "discord_scheduled_event", "get", "read", "Read one scheduled event."),
      op("create_event", "discord_scheduled_event", "create", "write", "Create a scheduled event from body."),
      op("modify_event", "discord_scheduled_event", "modify", "write", "Modify or start/complete/cancel an event via body.status."),
      op("delete_event", "discord_scheduled_event", "delete", "destructive", "Delete a scheduled event."),
      op("list_event_subscribers", "discord_scheduled_event", "list_users", "read", "List users interested in an event."),
      op("get_stage", "discord_stage_instance", "get", "read", "Read the live Stage instance of a stage channel."),
      op("start_stage", "discord_stage_instance", "create", "write", "Start a Stage instance with a topic."),
      op("modify_stage", "discord_stage_instance", "modify", "write", "Change a live Stage's topic or privacy."),
      op("end_stage", "discord_stage_instance", "delete", "destructive", "End a live Stage instance.")

    ]
  },
  {
    name: "discord_integrations",
    title: "Manage the bot application and webhooks",
    description:
      `Manage what belongs to the bot application and to webhooks: slash/user/message commands and their permissions, the application and bot profile, linked-role metadata, monetization (SKUs, entitlements including test entitlements, subscriptions), Activity instances, and guild webhooks including posting, editing and deleting webhook messages. Webhook tokens and URLs are never returned. Use discord_messages to post as the bot itself. ${WRITE_FLOW} Profile, command and webhook lifecycle changes are privileged; deletes are destructive. Returns the dry-run preview or Discord's object.`,
    operations: [
      op("list_commands", "discord_application_command", "list", "read", "List guild or global commands (scope)."),
      op("get_command", "discord_application_command", "get", "read", "Read one command."),
      op("upsert_command", "discord_application_command", "upsert", "write", "Create or overwrite one command by name."),
      op("modify_command", "discord_application_command", "modify", "write", "Edit one command."),
      op("delete_command", "discord_application_command", "delete", "destructive", "Delete one command."),
      op("bulk_overwrite_commands", "discord_application_command", "bulk_overwrite", "destructive", "Replace the whole command list for a scope."),
      op("list_command_permissions", "internal_command_permissions", undefined, "read", "List per-command permission overrides in this server.", { fields: ["guildId"] }),
      op("get_command_permissions", "internal_command_permissions", undefined, "read", "Read permission overrides for one command.", { requires: ["commandId"] }),
      op("get_application", "discord_current_application", "get", "read", "Read the application profile."),
      op("modify_application", "discord_current_application", "modify", "write", "Edit the application profile and install settings."),
      op("get_bot_profile", "discord_current_bot_profile", "get", "read", "Read the bot user's profile."),
      op("modify_bot_profile", "discord_current_bot_profile", "modify", "write", "Change the bot's username, avatar or banner."),
      op("get_role_connection_metadata", "discord_application_assets", "get_role_connection_metadata", "read", "Read the linked-role metadata schema."),
      op("update_role_connection_metadata", "discord_application_assets", "update_role_connection_metadata", "destructive", "Replace the linked-role metadata schema."),
      op("list_skus", "internal_skus", undefined, "read", "List the application's SKUs."),
      op("list_entitlements", "internal_entitlements", undefined, "read", "List entitlements in this server, optionally for one user."),
      op("get_entitlement", "internal_entitlement", "get", "read", "Read one entitlement of this server."),
      op("consume_entitlement", "internal_entitlement", "consume", "destructive", "Mark a one-time purchase entitlement as used."),
      op("create_test_entitlement", "internal_entitlement", "create_test", "write", "Grant a free test entitlement for skuId to this server, or to userId."),
      op("delete_test_entitlement", "internal_entitlement", "delete_test", "destructive", "Delete a test entitlement."),
      op("list_sku_subscriptions", "internal_sku_subscriptions", undefined, "read", "List one user's subscriptions to skuId."),
      op("get_sku_subscription", "internal_sku_subscriptions", undefined, "read", "Read one subscription of skuId."),
      op("get_activity_instance", "internal_activity_instance", undefined, "read", "Read a running Activity instance of this application."),
      op("list_channel_webhooks", "discord_webhook", "list_channel", "read", "List webhooks of one channel."),
      op("list_guild_webhooks", "discord_webhook", "list_guild", "read", "List every webhook in the server."),
      op("get_webhook", "discord_webhook", "get", "read", "Read one webhook."),
      op("create_webhook", "discord_webhook", "create", "write", "Create a channel webhook."),
      op("modify_webhook", "discord_webhook", "modify", "write", "Rename, re-avatar or move a webhook."),
      op("delete_webhook", "discord_webhook", "delete", "destructive", "Delete a webhook."),
      op("execute_webhook", "discord_webhook", "execute", "write", "Post a message through a webhook (needs its token)."),
      op("get_webhook_message", "internal_webhook_message", "get", "read", "Read a message the webhook sent."),
      op("edit_webhook_message", "internal_webhook_message", "edit", "write", "Edit a message the webhook sent."),
      op("delete_webhook_message", "internal_webhook_message", "delete", "destructive", "Delete a message the webhook sent.")
    ]
  },
  {
    name: "discord_blueprints",
    title: "Plan and apply server blueprints",
    description:
      `Describe a server layout (roles, categories, channels, overwrites, settings) as a version-1 JSON blueprint, compare it with the live server (plan) and apply it idempotently (apply). Apply only creates or updates resources the blueprint names and never deletes unmanaged ones; it is restart-safe through a local execution journal. Use discord_server (export_snapshot) to capture the current layout first. ${WRITE_FLOW} Plans touching permissions or guild settings are privileged. Returns the action plan, the dry-run preview with its confirmation, or the execution result.`,
    operations: [
      op("plan", "discord_plan_blueprint", undefined, "read", "Compare the blueprint with the live server and list the changes."),
      op("apply", "discord_apply_blueprint", undefined, "write", "Apply the planned changes (dry-run first).")
    ]
  },
  {
    name: "discord_direct_messages",
    title: "Send allowlisted direct messages",
    description:
      `Open, read, send, edit and delete one-to-one DMs, only with users listed in DISCORD_ALLOWED_USER_IDS (empty, so disabled, by default); group DMs and other recipients are rejected and the recipient is re-verified on every call. Use discord_messages for guild channels. ${WRITE_FLOW} Returns the dry-run preview, the DM channel, or Discord's message objects.`,
    operations: [
      op("open", "discord_dm", "open", "write", "Open (or reuse) the DM channel with an allowlisted user."),
      op("list", "discord_dm", "list", "read", "Read recent DM messages."),
      op("get", "discord_dm", "get", "read", "Read one DM message."),
      op("send", "discord_dm", "send", "write", "Send a DM."),
      op("edit", "discord_dm", "edit", "write", "Edit a DM the bot sent."),
      op("delete", "discord_dm", "delete", "destructive", "Delete a DM the bot sent.")
    ]
  },
  {
    name: "discord_raw_request",
    title: "Raw guild-scoped REST request",
    description:
      `Last-resort escape hatch for a Discord REST endpoint that no grouped action covers yet; check discord_server (search_capabilities) first. The route is canonicalized and must stay inside the allowlisted guild, its verified channels, its webhooks, invites, stage instances or this bot's guild commands; channel IDs inside the body are verified too. GET runs immediately; every other method is treated as destructive and follows this flow: ${WRITE_FLOW} Returns Discord's raw JSON.`,
    operations: [op("request", "discord_raw_guild_request", undefined, "destructive", "Send one guild-scoped REST request.")]
  }
];

/** BASE_GROUPS with the per-action field lists from operation-fields.ts applied. */
export const TOOL_GROUPS: ToolGroupSpec[] = BASE_GROUPS.map((group) => ({
  ...group,
  operations: group.operations.map((operation) => {
    const spec = OPERATION_FIELDS[`${group.name}.${operation.action}`];
    if (spec === undefined) return operation;
    return {
      ...operation,
      fields: spec.fields,
      requires: [...new Set([...(operation.requires ?? []), ...(spec.requires ?? [])])]
    };
  })
}));

const unknownFieldKeys = Object.keys(OPERATION_FIELDS).filter(
  (key) => !BASE_GROUPS.some((group) => group.operations.some((operation) => `${group.name}.${operation.action}` === key))
);
if (unknownFieldKeys.length > 0) throw new Error(`OPERATION_FIELDS names unknown actions: ${unknownFieldKeys.join(", ")}`);

/** Pre-0.2.0 tools that are re-registered when DISCORD_LEGACY_TOOLS=true. */
export const LEGACY_TOOL_NAMES = [
  "discord_application_assets", "discord_application_command", "discord_apply_blueprint", "discord_audit_log",
  "discord_automod", "discord_capabilities", "discord_channel_operations", "discord_current_application",
  "discord_current_bot_profile", "discord_delete_channel", "discord_delete_role", "discord_directory", "discord_dm",
  "discord_emoji", "discord_export_snapshot", "discord_forum_thread", "discord_get_guild", "discord_guild_operations",
  "discord_guild_template", "discord_health", "discord_invite", "discord_known_permissions", "discord_list_messages",
  "discord_member_roles", "discord_members", "discord_membership_screening", "discord_message",
  "discord_message_search", "discord_moderate_member", "discord_modify_guild", "discord_onboarding",
  "discord_permission_overwrite", "discord_plan_blueprint", "discord_poll", "discord_raw_guild_request",
  "discord_reaction", "discord_reorder_channels", "discord_reorder_roles", "discord_scheduled_event",
  "discord_set_channel_permission", "discord_soundboard", "discord_stage_instance", "discord_sticker",
  "discord_upsert_channel", "discord_upsert_role", "discord_voice_member", "discord_webhook", "discord_welcome_screen",
  "discord_widget"
] as const;

/** Single-operation groups expose the internal schema directly, without an `action` field. */
export function isSingleOperation(group: ToolGroupSpec): boolean {
  return group.operations.length === 1;
}

export function familyName(group: ToolGroupSpec): string {
  return group.name.replace(/^discord_/, "");
}

export const capabilityFamilies: Record<string, string[]> = Object.fromEntries(
  TOOL_GROUPS.map((group) => [
    familyName(group),
    group.operations.map((operation) => (isSingleOperation(group) ? group.name : `${group.name}.${operation.action}`))
  ])
);

export function groupedInventory() {
  return {
    mcpTools: TOOL_GROUPS.length,
    schemaDeclaredOperations: TOOL_GROUPS.reduce((total, group) => total + group.operations.length, 0)
  };
}
