const { updateSettings } = require("../db/repositories/settings");

const TOGGLE_COMMANDS = new Set(["antilink", "welcome", "react", "funnyreact"]);

function currentGroupSettings(settings, chat) {
  const root = settings?.settings && typeof settings.settings === "object"
    ? settings.settings
    : {};
  const groups = root.groups && typeof root.groups === "object"
    ? root.groups
    : {};
  return groups[chat] && typeof groups[chat] === "object" ? groups[chat] : {};
}

async function updateGroupToggle(context, action, args) {
  const { visitorId, settings, chat, isAdmin, isOwner, reply } = context;
  const value = String(args[0] || "").toLowerCase();
  if (!visitorId) return reply("❌ Session settings are unavailable.");
  if (!isAdmin && !isOwner) return reply("⛔ صرف گروپ ایڈمن یہ سیٹنگ بدل سکتا ہے۔");
  if (!["on", "off"].includes(value)) {
    return reply(`استعمال: .${action} on یا .${action} off`);
  }

  const root = settings?.settings && typeof settings.settings === "object"
    ? { ...settings.settings }
    : {};
  const groups = root.groups && typeof root.groups === "object"
    ? { ...root.groups }
    : {};
  const groupSettings = { ...(groups[chat] || {}) };
  groupSettings[action] = value === "on";
  groups[chat] = groupSettings;
  root.groups = groups;

  await updateSettings(visitorId, { settings: root });
  return reply(
    `${value === "on" ? "✅" : "🔕"} *${action.toUpperCase()} ${value.toUpperCase()}*\n` +
    `یہ سیٹنگ صرف اسی گروپ کے لیے محفوظ کر دی گئی ہے۔`
  );
}

async function groupCommand({
  sock, chat, msg, args = [], command, isGroup, isAdmin,
  isBotAdmin, isOwner, visitorId, settings, reply
}) {
  if (!isGroup) return reply("❌ یہ کمانڈ صرف گروپ میں استعمال کریں۔");

  const action = String(command || "").toLowerCase();
  if (TOGGLE_COMMANDS.has(action)) {
    try {
      return await updateGroupToggle({
        visitorId, settings, chat, isAdmin, isOwner, reply
      }, action, args);
    } catch (error) {
      console.error("Group toggle error:", error.message);
      return reply("❌ سیٹنگ محفوظ نہیں ہو سکی۔ دوبارہ کوشش کریں۔");
    }
  }

  const metadata = await sock.groupMetadata(chat);
  const participants = metadata.participants || [];

  if (["tagall", "hidetag", "kick", "promote", "demote", "mute", "unmute"].includes(action)) {
    if (!isAdmin && !isOwner) return reply("❌ صرف گروپ ایڈمن یہ کمانڈ استعمال کر سکتا ہے۔");
  }
  if (["kick", "promote", "demote", "mute", "unmute"].includes(action) && !isBotAdmin) {
    return reply("❌ پہلے بوٹ کو گروپ ایڈمن بنائیں۔");
  }

  if (action === "groupinfo") {
    return reply(
      `📢 *${metadata.subject}*\n👥 Members: ${participants.length}\n📝 Description: ${metadata.desc || "Not set"}`
    );
  }
  if (action === "admins") {
    const admins = participants.filter(p => p.admin).map(p => "@" + p.id.split("@")[0]);
    return sock.sendMessage(chat, {
      text: "👑 *GROUP ADMINS*\n\n" + admins.join("\n"),
      mentions: participants.filter(p => p.admin).map(p => p.id)
    }, { quoted: msg });
  }
  if (action === "tagall" || action === "hidetag") {
    const mentions = participants.map(p => p.id);
    const label = args.join(" ") || "Attention Everyone!";
    return sock.sendMessage(chat, {
      text: `📢 ${label}\n\n` + mentions.map(id => "┃ @" + id.split("@")[0]).join("\\n"),
      mentions
    }, { quoted: msg });
  }
  if (["kick", "promote", "demote"].includes(action)) {
    const target = msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target) return reply("❌ ممبر کے میسج پر ریپلائی کرکے کمانڈ دیں۔");
    if (target === sock.user?.id) return reply("❌ بوٹ خود یہ کارروائی نہیں کر سکتا۔");
    const operation = { kick: "remove", promote: "promote", demote: "demote" }[action];
    await sock.groupParticipantsUpdate(chat, [target], operation);
    return reply("✅ Group action completed.");
  }
  if (action === "mute" || action === "unmute") {
    await sock.groupSettingUpdate(chat, action === "mute" ? "announcement" : "not_announcement");
    return reply(action === "mute" ? "🔒 صرف ایڈمن میسج کر سکتے ہیں۔" : "🔓 تمام ممبرز میسج کر سکتے ہیں۔");
  }
  return reply("❌ Unknown group command.");
}

module.exports = groupCommand;
