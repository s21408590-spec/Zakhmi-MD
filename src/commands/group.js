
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
    return reply("❌ یہ کمانڈ صرف گروپ میں استعمال کریں۔");
  }

  const action = (command || "").toLowerCase();
  const metadata = await sock.groupMetadata(chat);
  const participants = metadata.participants || [];

  if (["tagall", "hidetag", "kick", "promote",
       "demote", "mute", "unmute"].includes(action)) {
    if (!isAdmin) {
      return reply("❌ یہ کمانڈ صرف گروپ ایڈمن استعمال کر سکتا ہے۔");
    }
  }

  if (["kick", "promote", "demote", "mute", "unmute"].includes(action)
      && !isBotAdmin) {
    return reply("❌ پہلے بوٹ کو گروپ ایڈمن بنائیں۔");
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
      return reply("❌ مطلوبہ ممبر کے پیغام کو Reply کرکے کمانڈ چلائیں۔");
    }

    if (target === sock.user.id) {
      return reply("❌ یہ عمل بوٹ کے اپنے اکاؤنٹ پر نہیں کیا جا سکتا۔");
    }

    const operation = {
      kick: "remove",
      promote: "promote",
      demote: "demote"
    }[action];

    await sock.groupParticipantsUpdate(chat, [target], operation);
    return reply("✅ گروپ کی کارروائی مکمل ہوگئی۔");
  }

  if (action === "mute" || action === "unmute") {
    const announcement = action === "mute";
    await sock.groupSettingUpdate(
      chat,
      announcement ? "announcement" : "not_announcement"
    );

    return reply(
      announcement
        ? "🔒 صرف ایڈمنز میسج کر سکتے ہیں۔"
        : "🔓 تمام ممبرز میسج کر سکتے ہیں۔"
    );
  }

  return reply("❌ نامعلوم گروپ کمانڈ۔");
}

module.exports = groupCommand;
