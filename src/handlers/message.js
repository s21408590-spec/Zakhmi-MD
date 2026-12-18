
const config = require("../config");
const redis = require("../queue/redis");

const {
  getText,
  normalizeNumber
} = require("../utils/helpers");

const {
  getSettings
} = require("../db/repositories/settings");

const {
  handleCommand,
  getCommandCount
} = require("../commands");

const {
  claimMessage,
  isBotMessage,
  trackOutgoing
} = require("./dedupe");

async function messageHandler(sock, update, sessionContext = {}) {
  try {
    trackOutgoing(sock, sessionContext.sessionId);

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

        // Load this visitor's settings before parsing the prefix. Previously
        // the handler always used the global prefix, so .setprefix appeared
        // to save but did not actually change command parsing.
        const visitorSettings = sessionContext.visitorId
          ? await getSettings(sessionContext.visitorId)
          : null;

        const prefix =
          sessionContext.prefix ||
          visitorSettings?.prefix ||
          config.PREFIX ||
          ".";

        // Ignore ordinary messages sent by the bot itself,
        // but allow manually typed commands from its linked phone.
        const fromMe = Boolean(msg.key?.fromMe);

        if (!text) {
          continue;
        }

        const messageId = msg.key?.id;

        // Never treat a message the bot sent itself as a command. This is
        // what prevents a reply loop when the bot's own reply starts with
        // the prefix and comes back as an outgoing event.
        if (
          fromMe &&
          await isBotMessage(sessionContext.sessionId, messageId)
        ) {
          continue;
        }

        // One execution per message per session. Atomic in Redis, so it
        // also holds if two sockets or two workers see the same message.
        const firstDelivery = await claimMessage(
          sessionContext.sessionId,
          messageId
        );

        if (!firstDelivery) {
          console.log(
            `Duplicate message ignored: ${messageId}`
          );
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

        // A message sent from the linked account itself is the owner by
        // definition; the number comparison covers other senders.
        const ownerStatus = Boolean(
          fromMe || (linkedNumber && sender === linkedNumber)
        );

        const settings = visitorSettings;

        const botMode = String(
          settings?.bot_mode || "public"
        ).toLowerCase();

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

        // Per-group automation settings are stored in this visitor's JSONB settings.
        const groupSettings = isGroup
          ? (settings?.settings?.groups?.[chat] || {})
          : {};

        // Optional automatic reactions. Ignore messages sent by this bot account.
        if (isGroup && !fromMe && (groupSettings.react === true || groupSettings.funnyreact === true)) {
          const normalReactions = ["❤️", "🔥", "✨", "💯", "😍", "🥰", "👏", "🤝", "💖", "⚡", "🌹", "👍"];
          const funnyReactions = ["😂", "🤣", "😭", "🤡", "💀", "🙈", "😹", "🤪", "😜", "🫡", "🤦", "😎"];
          const pool = groupSettings.funnyreact === true
            ? funnyReactions
            : normalReactions;
          const reaction = pool[Math.floor(Math.random() * pool.length)];
          try {
            await sock.sendMessage(chat, {
              react: { text: reaction, key: msg.key }
            });
          } catch (error) {
            console.error("Auto reaction failed:", error.message);
          }
        }

        // Anti-link: admins are exempt. First violation warns; the second
        // violation within 24 hours removes the member if the bot is an admin.
        const containsLink = /(?:https?:\/\/|www\.|chat\.whatsapp\.com\/|whatsapp\.com\/channel\/)/i.test(text);
        if (
          isGroup && groupSettings.antilink === true && containsLink &&
          !fromMe && !isAdmin
        ) {
          if (!isBotAdmin) {
            await sock.sendMessage(chat, {
              text: "⚠️ Anti-link آن ہے، لیکن کارروائی کے لیے بوٹ کو ایڈمن بنائیں۔"
            }, { quoted: msg });
            continue;
          }

          try {
            await sock.sendMessage(chat, { delete: msg.key });
            const warningKey = `shahzad:antilink:${sessionContext.sessionId}:${chat}:${sender}`;
            const warningCount = await redis.incr(warningKey);
            if (warningCount === 1) {
              await redis.expire(warningKey, 86400);
              await sock.sendMessage(chat, {
                text: `⚠️ @${sender} لنک بھیجنا منع ہے۔ یہ پہلی وارننگ ہے۔`,
                mentions: [msg.key.participant || chat]
              });
            } else {
              await sock.groupParticipantsUpdate(
                chat,
                [msg.key.participant || chat],
                "remove"
              );
              await sock.sendMessage(chat, {
                text: `⛔ @${sender} دوسری بار لنک بھیجنے پر گروپ سے ہٹا دیا گیا۔`,
                mentions: [msg.key.participant || chat]
              });
              await redis.del(warningKey);
            }
          } catch (error) {
            console.error("Anti-link action failed:", error.message);
          }
          continue;
        }

        // Group automations above run for ordinary messages too. Only now
        // apply private mode and the command prefix to command execution.
        if (botMode === "private" && !ownerStatus) continue;
        if (!text.startsWith(prefix)) continue;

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
          commandCount: getCommandCount(),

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
