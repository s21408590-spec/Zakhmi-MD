
const {
  downloadMediaMessage
} = require("@whiskeysockets/baileys");

const fs = require("fs");
const path = require("path");
const os = require("os");
const ffmpeg = require("fluent-ffmpeg");

function convertToWebp(input, output) {
  return new Promise((resolve, reject) => {
    ffmpeg(input)
      .outputOptions([
        "-vcodec libwebp",
        "-vf scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:-1:-1:color=0x00000000",
        "-loop 0",
        "-an",
        "-vsync 0"
      ])
      .toFormat("webp")
      .save(output)
      .on("end", resolve)
      .on("error", reject);
  });
}

async function stickerCommand({
  sock,
  chat,
  msg,
  command,
  reply
}) {
  const action = (command || "sticker").toLowerCase();
  const quoted = msg.message?.extendedTextMessage
    ?.contextInfo?.quotedMessage;

  const sourceMessage = quoted
    ? {
        key: {
          remoteJid: chat,
          id: msg.message.extendedTextMessage.contextInfo.stanzaId,
          participant: msg.message.extendedTextMessage.contextInfo.participant
        },
        message: quoted
      }
    : msg;

  const media = sourceMessage.message || {};

  const isImage = Boolean(media.imageMessage);
  const isVideo = Boolean(media.videoMessage);
  const isAudio = Boolean(media.audioMessage);

  if (action === "soundsticker" || action === "sound") {
    if (!isAudio) {
      return reply("🔊 آڈیو یا وائس نوٹ کو Reply کرکے .soundsticker لکھیں۔");
    }

    const audio = await downloadMediaMessage(
      sourceMessage,
      "buffer",
      {},
      { logger: console, reuploadRequest: sock.updateMediaMessage }
    );

    return sock.sendMessage(chat, {
      audio,
      mimetype: media.audioMessage.mimetype || "audio/ogg; codecs=opus",
      ptt: true
    }, { quoted: msg });
  }

  if (!isImage && !isVideo) {
    return reply("📸 تصویر یا مختصر ویڈیو کو Reply کرکے .sticker لکھیں۔");
  }

  if (isVideo && (media.videoMessage.seconds || 0) > 8) {
    return reply("❌ اسٹیکر کے لیے ویڈیو 8 سیکنڈ یا اس سے کم رکھیں۔");
  }

  const input = path.join(os.tmpdir(), `shahzad-${Date.now()}.input`);
  const output = path.join(os.tmpdir(), `shahzad-${Date.now()}.webp`);

  try {
    const buffer = await downloadMediaMessage(
      sourceMessage,
      "buffer",
      {},
      { logger: console, reuploadRequest: sock.updateMediaMessage }
    );

    fs.writeFileSync(input, buffer);

    await convertToWebp(input, output);

    await sock.sendMessage(chat, {
      sticker: fs.readFileSync(output)
    }, { quoted: msg });

  } catch (error) {
    console.error("Sticker Error:", error);
    await reply("❌ اسٹیکر نہیں بن سکا۔ FFmpeg انسٹالیشن چیک کریں۔");
  } finally {
    if (fs.existsSync(input)) fs.unlinkSync(input);
    if (fs.existsSync(output)) fs.unlinkSync(output);
  }
}

module.exports = stickerCommand;
