
const config = require("../config");
const { getMode } = require("../store");
const {
  getText,
  isOwner
} = require("../utils/helpers");

const {
  handleCommand
} = require("../commands");

function unwrapMessage(message) {
  let content = message;

  while (content) {
    if (content.ephemeralMessage) {
      content = content.ephemeralMessage.message;
      continue;
    }

    if (content.viewOnceMessage) {
      content = content.viewOnceMessage.message;
      continue;
    }

    if (content.viewOnceMessageV2) {
      content = content.viewOnceMessageV2.message;
      continue;
    }

    break;
  }

  return content || {};
}

async function messageHandler(sock, update) {
  try {
    const msg = update.messages?.[0];

    if (!msg || !msg.message) return;
    if (msg.key?.fromMe) return;

    const chat = msg.key?.remoteJid;

    if (!chat || chat === "status@broadcast") return;

    const senderJid =
      msg.key?.participant || chat;

    const sender = senderJid.split("@")[0];
    const owner = isOwner(sender);

    // Private mode: only owner commands are allowed.
    if (getMode() === "PRIVATE" && !owner) {
      return;
    }

    const content = unwrapMessage(msg.message);
    const text = getText(content);

    if (!text) return;

    const prefix = config.PREFIX || ".";

    if (!text.startsWith(prefix)) return;

    const reply = async (message) => {
      return sock.sendMessage(
        chat,
        { text: String(message) },
        { quoted: msg }
      );
    };

    await handleCommand({
      text,
      sender,
      reply,
      isOwner: owner
    });

  } catch (error) {
    console.error("Message Handler Error:", error);
  }
}

module.exports = messageHandler;
