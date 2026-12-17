
const config = require("../config");
const { getMode } = require("../store");
const { getText, isOwner } = require("../utils/helpers");
const { handleCommand } = require("../commands");

async function messageHandler(sock, update) {
  try {
    const msg = update.messages?.[0];

    if (!msg || !msg.message || msg.key?.fromMe) return;

    const chat = msg.key?.remoteJid;

    if (!chat || chat === "status@broadcast") return;

    const senderJid = msg.key?.participant || chat;
    const sender = senderJid.split("@")[0];
    const ownerStatus = isOwner(sender);

    if (getMode() === "PRIVATE" && !ownerStatus) return;

    let content = msg.message;

    while (
      content?.ephemeralMessage ||
      content?.viewOnceMessage ||
      content?.viewOnceMessageV2
    ) {
      content =
        content.ephemeralMessage?.message ||
        content.viewOnceMessage?.message ||
        content.viewOnceMessageV2?.message;
    }

    const text = getText(content || {});

    if (!text.startsWith(config.PREFIX)) return;

    const isGroup = chat.endsWith("@g.us");

    let isAdmin = false;
    let isBotAdmin = false;

    if (isGroup) {
      const metadata = await sock.groupMetadata(chat);
      const participants = metadata.participants || [];

      const senderParticipant = participants.find(
        p => p.id === senderJid
      );

      const botId = sock.user?.id?.split(":")[0];
      const botParticipant = participants.find(
        p => p.id.split("@")[0].split(":")[0] === botId
      );

      isAdmin = Boolean(senderParticipant?.admin);
      isBotAdmin = Boolean(botParticipant?.admin);
    }

    const reply = async message => {
      return sock.sendMessage(
        chat,
        { text: String(message) },
        { quoted: msg }
      );
    };

    await handleCommand({
      sock,
      chat,
      msg,
      sender,
      text,
      reply,
      isOwner: ownerStatus,
      isGroup,
      isAdmin,
      isBotAdmin
    });

  } catch (error) {
    console.error("Message Handler Error:", error);
  }
}

module.exports = messageHandler;
