
async function groupCommand({
  sock,
  chat,
  msg,
  args = [],
  command,
  isGroup,
  isAdmin,
  isBotAdmin,
  reply
}) {
  if (!isGroup) {
    return reply("❌ Use this command in a group only.");
  }

  const action = (command || "").toLowerCase();
  const metadata = await sock.groupMetadata(chat);
  const participants = metadata.participants || [];

  if (["tagall", "hidetag", "kick", "promote",
       "demote", "mute", "unmute"].includes(action)) {
    if (!isAdmin) {
      return reply("❌ Only a group admin can use this command.");
    }
  }

  if (["kick", "promote", "demote", "mute", "unmute"].includes(action)
      && !isBotAdmin) {
    return reply("❌ Make the bot a group admin first.");
  }

  if (action === "groupinfo") {
    return reply(
      `📢 *${metadata.subject}*\n` +
      `👥 Members: ${participants.length}\n` +
      `📝 Description: ${metadata.desc || "Not set"}`
    );
  }

  if (action === "admins") {
    const admins = participants
      .filter(p => p.admin)
      .map(p => "@" + p.id.split("@")[0]);

    return sock.sendMessage(chat, {
      text: "👑 *GROUP ADMINS*\n\n" + admins.join("\n"),
      mentions: participants
        .filter(p => p.admin)
        .map(p => p.id)
    });
  }

  if (action === "tagall" || action === "hidetag") {
    const mentions = participants.map(p => p.id);
    const text = args.join(" ") || "Attention Everyone!";

    return sock.sendMessage(chat, {
      text: `📢 ${text}\n\n` +
        mentions.map(id => "@" + id.split("@")[0]).join(" "),
      mentions
    });
  }

  if (["kick", "promote", "demote"].includes(action)) {
    const target = msg.message?.extendedTextMessage
      ?.contextInfo?.participant;

    if (!target) {
      return reply("❌ Reply to the member's message and run the command.");
    }

    if (target === sock.user.id) {
      return reply("❌ This action cannot be done on the bot's own account.");
    }

    const operation = {
      kick: "remove",
      promote: "promote",
      demote: "demote"
    }[action];

    await sock.groupParticipantsUpdate(chat, [target], operation);
    return reply("✅ Group action completed.");
  }

  if (action === "mute" || action === "unmute") {
    const announcement = action === "mute";
    await sock.groupSettingUpdate(
      chat,
      announcement ? "announcement" : "not_announcement"
    );

    return reply(
      announcement
        ? "🔒 Only admins can send messages."
        : "🔓 All members can send messages."
    );
  }

  return reply("❌ Unknown group command.");
}

module.exports = groupCommand;
