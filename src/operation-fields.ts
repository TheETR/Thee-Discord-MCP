/**
 * Per-action field lists for grouped tools whose internal handler serves several actions.
 * Without them every action would advertise every field of its handler, which makes the
 * published schema noisy ("messageId optional for send"). `fields` lists what the action
 * reads; `requires` lists what it cannot run without. Keys are `group.action`.
 */

export interface OperationFieldSpec {
  fields: string[];
  requires?: string[];
}

const W = ["reason", "dryRun"];
const WC = ["reason", "confirm", "dryRun"];
const DC = ["dryRun"];
const DCC = ["confirm", "dryRun"];

export const OPERATION_FIELDS: Record<string, OperationFieldSpec> = {
  // discord_server
  "discord_server.check_release_readiness": { fields: ["guildId"], requires: ["guildId"] },
  "discord_server.get_preview": { fields: ["guildId"] },
  "discord_server.list_channels": { fields: ["guildId"] },
  "discord_server.find_channels": { fields: ["guildId", "query", "channelType", "parentId"] },
  "discord_server.list_roles": { fields: ["guildId"] },
  "discord_server.get_role": { fields: ["guildId", "roleId"], requires: ["roleId"] },
  "discord_server.get_role_member_counts": { fields: ["guildId"] },
  "discord_server.search_members": { fields: ["guildId", "query", "limit"], requires: ["query"] },
  "discord_server.list_bans": { fields: ["guildId", "limit", "before", "after"] },
  "discord_server.get_ban": { fields: ["guildId", "userId"], requires: ["userId"] },
  "discord_server.get_prune_count": { fields: ["guildId", "days", "includeRoleIds"] },
  "discord_server.list_voice_regions": { fields: ["guildId"] },
  "discord_server.list_integrations": { fields: ["guildId"] },
  "discord_server.get_vanity_url": { fields: ["guildId"] },

  // discord_message_history
  "discord_message_history.get": { fields: ["guildId", "channelId", "messageId"], requires: ["messageId"] },
  "discord_message_history.list_pins": { fields: ["guildId", "channelId", "limit", "before"] },
  "discord_message_history.list_reaction_users": {
    fields: ["guildId", "channelId", "messageId", "emoji", "reactionType", "limit", "after"],
    requires: ["emoji"]
  },
  "discord_message_history.list_poll_voters": {
    fields: ["guildId", "channelId", "messageId", "answerId", "limit", "after"],
    requires: ["messageId", "answerId"]
  },

  // discord_messages
  "discord_messages.send": { fields: ["guildId", "channelId", "content", "body", ...WC] },
  "discord_messages.edit": { fields: ["guildId", "channelId", "messageId", "content", "body", ...WC], requires: ["messageId"] },
  "discord_messages.delete": { fields: ["guildId", "channelId", "messageId", ...WC], requires: ["messageId"] },
  "discord_messages.bulk_delete": { fields: ["guildId", "channelId", "messageIds", ...WC], requires: ["messageIds"] },
  "discord_messages.crosspost": { fields: ["guildId", "channelId", "messageId", ...WC], requires: ["messageId"] },
  "discord_messages.pin": { fields: ["guildId", "channelId", "messageId", ...WC], requires: ["messageId"] },
  "discord_messages.unpin": { fields: ["guildId", "channelId", "messageId", ...WC], requires: ["messageId"] },
  "discord_messages.add_reaction": { fields: ["guildId", "channelId", "messageId", "emoji", ...DC], requires: ["emoji"] },
  "discord_messages.remove_own_reaction": { fields: ["guildId", "channelId", "messageId", "emoji", ...DC], requires: ["emoji"] },
  "discord_messages.remove_user_reaction": {
    fields: ["guildId", "channelId", "messageId", "emoji", "userId", ...DCC],
    requires: ["emoji", "userId"]
  },
  "discord_messages.clear_reactions": { fields: ["guildId", "channelId", "messageId", ...DCC] },
  "discord_messages.clear_emoji_reactions": { fields: ["guildId", "channelId", "messageId", "emoji", ...DCC], requires: ["emoji"] },
  "discord_messages.create_poll": {
    fields: ["guildId", "channelId", "question", "answers", "durationHours", "allowMultiselect", "content", ...DC],
    requires: ["question", "answers"]
  },
  "discord_messages.end_poll": { fields: ["guildId", "channelId", "messageId", ...DCC], requires: ["messageId"] },

  // discord_channels
  "discord_channels.get": { fields: ["guildId", "channelId"] },
  "discord_channels.list_permissions": { fields: ["guildId", "channelId"] },
  "discord_channels.set_permission": {
    fields: ["guildId", "channelId", "targetId", "targetType", "allow", "deny", ...WC],
    requires: ["targetId", "targetType"]
  },
  "discord_channels.delete_permission": { fields: ["guildId", "channelId", "targetId", ...WC], requires: ["targetId"] },
  "discord_channels.follow_announcement": { fields: ["guildId", "channelId", "targetChannelId", ...DC], requires: ["targetChannelId"] },
  "discord_channels.trigger_typing": { fields: ["guildId", "channelId", ...DC] },
  "discord_channels.set_voice_status": { fields: ["guildId", "channelId", "status", ...DC] },

  // discord_threads
  "discord_threads.list_active": { fields: ["guildId"] },
  "discord_threads.list_archived": { fields: ["guildId", "forumId", "limit", "before"], requires: ["forumId"] },
  "discord_threads.list_archived_private": { fields: ["guildId", "forumId", "limit", "before"], requires: ["forumId"] },
  "discord_threads.list_joined_private": { fields: ["guildId", "forumId", "limit", "before"], requires: ["forumId"] },
  "discord_threads.create": { fields: ["guildId", "forumId", "body", ...W], requires: ["forumId", "body"] },
  "discord_threads.create_from_message": {
    fields: ["guildId", "forumId", "messageId", "body", ...W],
    requires: ["forumId", "messageId", "body"]
  },
  "discord_threads.modify": { fields: ["guildId", "threadId", "body", ...W], requires: ["threadId", "body"] },
  "discord_threads.delete": { fields: ["guildId", "threadId", ...WC], requires: ["threadId"] },
  "discord_threads.get_member": { fields: ["guildId", "threadId", "userId"], requires: ["threadId", "userId"] },
  "discord_threads.list_members": { fields: ["guildId", "threadId", "limit"], requires: ["threadId"] },
  "discord_threads.join": { fields: ["guildId", "threadId", ...DC], requires: ["threadId"] },
  "discord_threads.leave": { fields: ["guildId", "threadId", ...DC], requires: ["threadId"] },
  "discord_threads.add_member": { fields: ["guildId", "threadId", "userId", ...DC], requires: ["threadId", "userId"] },
  "discord_threads.remove_member": { fields: ["guildId", "threadId", "userId", ...DCC], requires: ["threadId", "userId"] },

  // discord_moderation
  "discord_moderation.modify_member": { fields: ["guildId", "userId", "body", ...WC] },
  "discord_moderation.kick": { fields: ["guildId", "userId", ...WC] },
  "discord_moderation.ban": { fields: ["guildId", "userId", "deleteMessageSeconds", ...WC] },
  "discord_moderation.unban": { fields: ["guildId", "userId", ...WC] },
  "discord_moderation.bulk_ban": { fields: ["guildId", "userIds", "deleteMessageSeconds", ...WC], requires: ["userIds"] },
  "discord_moderation.begin_prune": { fields: ["guildId", "days", "includeRoleIds", "computePruneCount", ...WC] },
  "discord_moderation.modify_incident_actions": { fields: ["guildId", "invitesDisabledUntil", "dmsDisabledUntil", ...WC] },
  "discord_moderation.get_voice_state": { fields: ["guildId", "userId"] },
  "discord_moderation.move_voice": { fields: ["guildId", "userId", "targetChannelId", ...WC], requires: ["targetChannelId"] },
  "discord_moderation.disconnect_voice": { fields: ["guildId", "userId", ...WC] },
  "discord_moderation.set_server_mute": { fields: ["guildId", "userId", "enabled", ...WC], requires: ["enabled"] },
  "discord_moderation.set_server_deaf": { fields: ["guildId", "userId", "enabled", ...WC], requires: ["enabled"] },

  // discord_guild_settings
  "discord_guild_settings.get_widget_settings": { fields: ["guildId"] },
  "discord_guild_settings.get_widget": { fields: ["guildId"] },
  "discord_guild_settings.modify_widget_settings": { fields: ["guildId", "enabled", "channelId", ...W] },
  "discord_guild_settings.get_widget_image_url": { fields: ["guildId", "style"] },
  "discord_guild_settings.list_templates": { fields: ["guildId"] },
  "discord_guild_settings.get_template": { fields: ["guildId", "code"], requires: ["code"] },
  "discord_guild_settings.create_template": { fields: ["guildId", "name", "description", ...W], requires: ["name"] },
  "discord_guild_settings.sync_template": { fields: ["guildId", "code", ...W], requires: ["code"] },
  "discord_guild_settings.modify_template": { fields: ["guildId", "code", "name", "description", ...W], requires: ["code"] },
  "discord_guild_settings.delete_template": { fields: ["guildId", "code", ...WC], requires: ["code"] },
  "discord_guild_settings.delete_integration": { fields: ["guildId", "integrationId", ...WC], requires: ["integrationId"] },

  // discord_community
  "discord_community.list_automod_rules": { fields: ["guildId"] },
  "discord_community.create_automod_rule": { fields: ["guildId", "body", ...WC], requires: ["body"] },
  "discord_community.modify_automod_rule": { fields: ["guildId", "ruleId", "body", ...WC], requires: ["ruleId", "body"] },
  "discord_community.delete_automod_rule": { fields: ["guildId", "ruleId", ...WC], requires: ["ruleId"] },
  "discord_community.get_onboarding": { fields: ["guildId"] },
  "discord_community.update_onboarding": { fields: ["guildId", "body", ...WC], requires: ["body"] },
  "discord_community.get_welcome_screen": { fields: ["guildId"] },
  "discord_community.update_welcome_screen": { fields: ["guildId", "body", ...W], requires: ["body"] },
  "discord_community.get_membership_screening": { fields: ["guildId"] },
  "discord_community.update_membership_screening": {
    fields: ["guildId", "enabled", "description", "rules", "label", "required", ...WC]
  },

  // discord_expressions
  "discord_expressions.list_emojis": { fields: ["guildId"] },
  "discord_expressions.create_emoji": { fields: ["guildId", "body", ...WC], requires: ["body"] },
  "discord_expressions.modify_emoji": { fields: ["guildId", "emojiId", "body", ...WC], requires: ["emojiId", "body"] },
  "discord_expressions.delete_emoji": { fields: ["guildId", "emojiId", ...WC], requires: ["emojiId"] },
  "discord_expressions.list_stickers": { fields: ["guildId"] },
  "discord_expressions.get_sticker": { fields: ["guildId", "stickerId"], requires: ["stickerId"] },
  "discord_expressions.create_sticker": {
    fields: ["guildId", "name", "description", "tags", "fileDataUri", ...W],
    requires: ["name", "tags", "fileDataUri"]
  },
  "discord_expressions.modify_sticker": { fields: ["guildId", "stickerId", "name", "description", "tags", ...W], requires: ["stickerId"] },
  "discord_expressions.delete_sticker": { fields: ["guildId", "stickerId", ...WC], requires: ["stickerId"] },
  "discord_expressions.list_default_sounds": { fields: ["guildId"] },
  "discord_expressions.list_sounds": { fields: ["guildId"] },
  "discord_expressions.get_sound": { fields: ["guildId", "soundId"], requires: ["soundId"] },
  "discord_expressions.create_sound": {
    fields: ["guildId", "name", "soundDataUri", "volume", "emojiId", "emojiName", ...W],
    requires: ["name", "soundDataUri"]
  },
  "discord_expressions.modify_sound": {
    fields: ["guildId", "soundId", "name", "volume", "emojiId", "emojiName", ...W],
    requires: ["soundId"]
  },
  "discord_expressions.delete_sound": { fields: ["guildId", "soundId", ...WC], requires: ["soundId"] },
  "discord_expressions.play_sound": { fields: ["guildId", "channelId", "soundId", "sourceGuildId", ...W], requires: ["channelId", "soundId"] },
  "discord_expressions.list_app_emojis": { fields: [] },
  "discord_expressions.get_app_emoji": { fields: ["emojiId"], requires: ["emojiId"] },
  "discord_expressions.create_app_emoji": { fields: ["name", "imageDataUri", ...DC], requires: ["name", "imageDataUri"] },
  "discord_expressions.modify_app_emoji": { fields: ["emojiId", "name", ...DC], requires: ["emojiId", "name"] },
  "discord_expressions.delete_app_emoji": { fields: ["emojiId", ...DCC], requires: ["emojiId"] },

  // discord_events
  "discord_events.list_events": { fields: ["guildId", "withUserCount"] },
  "discord_events.get_event": { fields: ["guildId", "eventId", "withUserCount"], requires: ["eventId"] },
  "discord_events.create_event": { fields: ["guildId", "body", ...W], requires: ["body"] },
  "discord_events.modify_event": { fields: ["guildId", "eventId", "body", ...W], requires: ["eventId", "body"] },
  "discord_events.delete_event": { fields: ["guildId", "eventId", ...WC], requires: ["eventId"] },
  "discord_events.list_event_subscribers": { fields: ["guildId", "eventId", "limit", "before", "after"], requires: ["eventId"] },
  "discord_events.get_stage": { fields: ["guildId", "channelId"] },
  "discord_events.start_stage": {
    fields: ["guildId", "channelId", "topic", "privacyLevel", "sendStartNotification", "scheduledEventId", ...W],
    requires: ["topic"]
  },
  "discord_events.modify_stage": { fields: ["guildId", "channelId", "topic", "privacyLevel", ...W] },
  "discord_events.end_stage": { fields: ["guildId", "channelId", ...WC] },
  "discord_channels.list_channel_invites": { fields: ["guildId", "channelId"], requires: ["channelId"] },
  "discord_channels.list_guild_invites": { fields: ["guildId"] },
  "discord_channels.get_invite": { fields: ["guildId", "code"], requires: ["code"] },
  "discord_channels.create_invite": { fields: ["guildId", "channelId", "body", ...W], requires: ["channelId"] },
  "discord_channels.delete_invite": { fields: ["guildId", "code", ...WC], requires: ["code"] },

  // discord_integrations
  "discord_integrations.list_commands": { fields: ["scope", "guildId", "withLocalizations"] },
  "discord_integrations.get_command": { fields: ["scope", "guildId", "commandId"], requires: ["commandId"] },
  "discord_integrations.upsert_command": { fields: ["scope", "guildId", "body", ...DC], requires: ["body"] },
  "discord_integrations.modify_command": { fields: ["scope", "guildId", "commandId", "body", ...DC], requires: ["commandId", "body"] },
  "discord_integrations.delete_command": { fields: ["scope", "guildId", "commandId", ...DCC], requires: ["commandId"] },
  "discord_integrations.bulk_overwrite_commands": { fields: ["scope", "guildId", "commands", ...DCC], requires: ["commands"] },
  "discord_integrations.get_command_permissions": { fields: ["guildId", "commandId"], requires: ["commandId"] },
  "discord_integrations.get_application": { fields: [] },
  "discord_integrations.modify_application": { fields: ["body", ...WC], requires: ["body"] },
  "discord_integrations.get_bot_profile": { fields: [] },
  "discord_integrations.modify_bot_profile": { fields: ["body", ...WC], requires: ["body"] },
  "discord_integrations.get_role_connection_metadata": { fields: [] },
  "discord_integrations.update_role_connection_metadata": { fields: ["metadata", ...DCC], requires: ["metadata"] },
  "discord_integrations.list_channel_webhooks": { fields: ["guildId", "channelId"], requires: ["channelId"] },
  "discord_integrations.list_guild_webhooks": { fields: ["guildId"] },
  "discord_integrations.get_webhook": { fields: ["guildId", "webhookId"], requires: ["webhookId"] },
  "discord_integrations.create_webhook": { fields: ["guildId", "channelId", "name", ...WC], requires: ["channelId", "name"] },
  "discord_integrations.modify_webhook": { fields: ["guildId", "webhookId", "body", ...WC], requires: ["webhookId", "body"] },
  "discord_integrations.delete_webhook": { fields: ["guildId", "webhookId", ...WC], requires: ["webhookId"] },
  "discord_integrations.execute_webhook": { fields: ["guildId", "webhookId", "token", "body", ...DC], requires: ["webhookId", "body"] },
  "discord_integrations.get_webhook_message": {
    fields: ["guildId", "webhookId", "token", "messageId", "threadId"],
    requires: ["webhookId", "token", "messageId"]
  },
  "discord_integrations.edit_webhook_message": {
    fields: ["guildId", "webhookId", "token", "messageId", "threadId", "body", ...DC],
    requires: ["webhookId", "messageId", "body"]
  },
  "discord_integrations.delete_webhook_message": {
    fields: ["guildId", "webhookId", "token", "messageId", "threadId", ...DCC],
    requires: ["webhookId", "messageId"]
  },

  // discord_direct_messages
  "discord_direct_messages.open": { fields: ["userId", ...DC] },
  "discord_direct_messages.list": { fields: ["userId", "channelId", "limit", "before", "after", "around"], requires: ["channelId"] },
  "discord_direct_messages.get": { fields: ["userId", "channelId", "messageId"], requires: ["channelId", "messageId"] },
  "discord_direct_messages.send": { fields: ["userId", "channelId", "body", ...DC], requires: ["channelId", "body"] },
  "discord_direct_messages.edit": { fields: ["userId", "channelId", "messageId", "body", ...DC], requires: ["channelId", "messageId", "body"] },
  "discord_direct_messages.delete": { fields: ["userId", "channelId", "messageId", ...DCC], requires: ["channelId", "messageId"] },

  // added after the regrouping
  "discord_moderation.timeout_member": { fields: ["guildId", "userId", "durationMinutes", ...WC], requires: ["durationMinutes"] },
  "discord_moderation.remove_timeout": { fields: ["guildId", "userId", ...W] },
  "discord_expressions.get_sticker_pack": { fields: ["packId"], requires: ["packId"] },
  "discord_expressions.get_standard_sticker": { fields: ["stickerId"], requires: ["stickerId"] },
  "discord_integrations.get_entitlement": { fields: ["guildId", "entitlementId"], requires: ["entitlementId"] },
  "discord_integrations.consume_entitlement": { fields: ["guildId", "entitlementId", ...DCC], requires: ["entitlementId"] },
  "discord_integrations.create_test_entitlement": { fields: ["guildId", "skuId", "userId", ...DC], requires: ["skuId"] },
  "discord_integrations.delete_test_entitlement": { fields: ["guildId", "entitlementId", ...DCC], requires: ["entitlementId"] },
  "discord_integrations.list_sku_subscriptions": { fields: ["skuId", "userId", "limit", "before", "after"], requires: ["userId"] },
  "discord_integrations.get_sku_subscription": { fields: ["skuId", "subscriptionId"], requires: ["subscriptionId"] },

  // discord_blueprints
  "discord_blueprints.plan": { fields: ["guildId", "blueprint"] }
};
