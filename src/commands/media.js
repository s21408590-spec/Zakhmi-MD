// GitHub destination: src/commands/media.js

const {
  downloadMediaMessage
} = require("@whiskeysockets/baileys");

async function mediaCommand({
  sock,
  chat,
  msg,
  command,
  reply
}) {
  const action = (command || "").toLowerCase();
  // .vv is an alias for re-sending ordinary quoted media; it does not bypass View Once privacy.

  const context =
    msg.message?.extendedTextMessage?.contextInfo;

  const quoted = context?.quotedMessage;

  if (!quoted) {
    return reply(
      "📁 Reply to an image, video or audio and use the command."
    );
  }

  const sourceMessage = {
    key: {
      remoteJid: chat,
      id: context.stanzaId,
      participant: context.participant
    },
    message: quoted
  };

  const media =
    quoted.imageMessage ||
    quoted.videoMessage ||
    quoted.audioMessage ||
    quoted.documentMessage;

  if (!media) {
    return reply("❌ No usable media was found in this message.");
  }

  try {
    if (action === "mediainfo") {
      return reply(
        "📁 *MEDIA INFORMATION*\n\n" +
        `Type: ${quoted.imageMessage ? "Image" :
          quoted.videoMessage ? "Video" :
          quoted.audioMessage ? "Audio" : "Document"}\n` +
        `MIME: ${media.mimetype || "Unknown"}\n` +
        `Size: ${media.fileLength || "Unknown"} bytes`
      );
    }

    const buffer = await downloadMediaMessage(
      sourceMessage,
      "buffer",
      {},
      { logger: console, reuploadRequest: sock.updateMediaMessage }
    );

    if (quoted.imageMessage) {
      return sock.sendMessage(chat, {
        image: buffer,
        caption: media.caption || ""
      }, { quoted: msg });
    }

    if (quoted.videoMessage) {
      return sock.sendMessage(chat, {
        video: buffer,
        caption: media.caption || "",
        mimetype: media.mimetype || "video/mp4"
      }, { quoted: msg });
    }

    if (quoted.audioMessage) {
      return sock.sendMessage(chat, {
        audio: buffer,
        mimetype: media.mimetype || "audio/ogg",
        ptt: Boolean(media.ptt)
      }, { quoted: msg });
    }

    if (quoted.documentMessage) {
      return sock.sendMessage(chat, {
        document: buffer,
        mimetype: media.mimetype || "application/octet-stream",
        fileName: media.fileName || "file"
      }, { quoted: msg });
    }

  } catch (error) {
    console.error("Media Error:", error);
    return reply("❌ There was a problem downloading or sending the media.");
  }
}

module.exports = mediaCommand;
