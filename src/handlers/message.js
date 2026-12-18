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

async function messageHandler(
  sock,
  update,
  sessionContext = {}
) {
  try {
    const messages = update?.messages || [];

    for (const msg of messages) {
      try {
        if (!msg || !msg.message || msg.key?.fromMe) {
          continue;
        }

        const chat = msg.key?.remoteJid;

        if (!chat || chat === "status@broadcast") {
          continue;
        }

        const senderJid =
          msg.key?.participant || chat;

        const sender = normalizeNumber(
          senderJid.split("@")[0].split(":")[0]
        );

        const linkedNumber = normalizeNumber(
          sessionContext.phoneNumber || ""
        );

        // Each linked WhatsApp account owns its own bot.
        const ownerStatus = Boolean(
          linkedNumber &&
          sender === linkedNumber
        );

        // Read settings belonging to this visitor only.
        let settings = null;

        if (sessionContext.visitorId) {
          settings = await getSettings(
            sessionContext.visitorId
          );
        }

        const prefix =
          settings?.prefix ||
          config.PREFIX ||
          ".";

        const botMode = String(
          settings?.bot_mode ||
          "public"
        ).toLowerCase();

        // Private mode: only the linked account owner.
        if (
          botMode === "private" &&
          !ownerStatus
        ) {
          continue;
        }

        // Unwrap ephemeral messages only.
        // View Once messages are deliberately NOT opened.
        let content = msg.message;

        while (content?.ephemeralMessage) {
          content = content.ephemeralMessage.message;
        }

        const text = getText(content || {});

        if (!text || !text.startsWith(prefix)) {
          continue;
        }

        const isGroup = chat.endsWith("@g.us");

        let isAdmin = false;
        let isBotAdmin = false;

        if (isGroup) {
          try {
            const metadata = await sock.groupMetadata(chat);

            const participants =
              metadata.participants || [];

            const senderParticipant =
              participants.find(p => {
                const participantId = String(p.id || "")
                  .split(":")[0];

                const senderId = String(senderJid || "")
                  .split(":")[0];

                return participantId === senderId;
              });

            const botNumber = normalizeNumber(
              sock.user?.id
                ?.split(":")[0]
                ?.split("@")[0] || ""
            );

            const botParticipant =
              participants.find(p => {
                const participantNumber = normalizeNumber(
                  String(p.id || "")
                    .split(":")[0]
                    .split("@")[0]
                );

                return participantNumber === botNumber;
              });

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
            {
              text: String(message)
            },
            {
              quoted: msg
            }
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
          messageError.message
        );
      }
    }

  } catch (error) {
    console.error(
      "Message Handler Error:",
      error.message
    );
  }
}

module.exports = messageHandler;
