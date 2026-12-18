
const config = require("../config");

const {
  getText,
  normalizeNumber
} = require("../utils/helpers");

const {
  getSettings
} = require("../db/repositories/settings");

const {
  handleCommand
} = require("../commands");

async function messageHandler(sock, update, sessionContext = {}) {
  try {
    const messages = update?.messages || [];

    for (const msg of messages) {
      try {
        if (!msg || !msg.message) continue;

        const chat = msg.key?.remoteJid;

        if (!chat || chat === "status@broadcast") continue;

        // Unwrap ephemeral messages.
        let content = msg.message;

        while (content?.ephemeralMessage) {
          content = content.ephemeralMessage.message;
        }

        const text = getText(content || {});

        const prefix =
          sessionContext.prefix ||
          config.PREFIX ||
          ".";

        // Ignore ordinary messages sent by the bot itself,
        // but allow manually typed commands from its linked phone.
        const fromMe = Boolean(msg.key?.fromMe);

        if (!text || !text.startsWith(prefix)) {
          continue;
        }

        // For outgoing commands, the sender is the linked WhatsApp account.
        const senderJid = fromMe
          ? sock.user?.id || msg.key?.participant || ""
          : msg.key?.participant || chat;

        const sender = normalizeNumber(
          String(senderJid)
            .split("@")[0]
            .split(":")[0]
        );

        const linkedNumber = normalizeNumber(
          sessionContext.phoneNumber || ""
        );

        const ownerStatus = Boolean(
          linkedNumber && sender === linkedNumber
        );

        let settings = null;

        if (sessionContext.visitorId) {
          settings = await getSettings(
            sessionContext.visitorId
          );
        }

        const botMode = String(
          settings?.bot_mode || "public"
        ).toLowerCase();

        if (botMode === "private" && !ownerStatus) {
          continue;
        }

        const isGroup = chat.endsWith("@g.us");

        let isAdmin = false;
        let isBotAdmin = false;

        if (isGroup) {
          try {
            const metadata = await sock.groupMetadata(chat);
            const participants = metadata.participants || [];

            const normalizeJid = value =>
              String(value || "")
                .split(":")[0]
                .split("@")[0];

            const senderNumber = normalizeJid(senderJid);
            const botNumber = normalizeJid(sock.user?.id);

            const senderParticipant = participants.find(p =>
              normalizeJid(p.id) === senderNumber
            );

            const botParticipant = participants.find(p =>
              normalizeJid(p.id) === botNumber
            );

            isAdmin = Boolean(senderParticipant?.admin);
            isBotAdmin = Boolean(botParticipant?.admin);

          } catch (error) {
            console.error(
              "Group metadata error:",
              error.message
            );
          }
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
          senderJid,
          text,
          prefix,
          reply,

          isOwner: ownerStatus,
          isGroup,
          isAdmin,
          isBotAdmin,

          visitorId: sessionContext.visitorId,
          sessionId: sessionContext.sessionId,
          phoneNumber: sessionContext.phoneNumber,

          settings: settings || {
            prefix: ".",
            bot_name: config.BOT_NAME,
            bot_mode: "public"
          }
        });

      } catch (messageError) {
        console.error(
          "Single message processing error:",
          messageError.stack || messageError.message
        );
      }
    }

  } catch (error) {
    console.error(
      "Message Handler Error:",
      error.stack || error.message
    );
  }
}

module.exports = messageHandler;
