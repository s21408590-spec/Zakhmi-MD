// GitHub destination: src/commands/sticker.js

const {
  downloadMediaMessage
} = require("@whiskeysockets/baileys");

const fs = require("fs");
const os = require("os");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");
const ffmpegPath = require("ffmpeg-static");
if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath);

const MAX_VIDEO_SECONDS = 30;
const SOUND_SECONDS = 10;
const NORMAL_VIDEO_SECONDS = 8;

function tempFile(extension) {
  return path.join(
    os.tmpdir(),
    `shahzad-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${extension}`
  );
}

function runFFmpeg(input, output, options) {
  return new Promise((resolve, reject) => {
    const command = ffmpeg(input);

    command
      .outputOptions(options)
      .on("end", resolve)
      .on("error", reject)
      .save(output);
  });
}

function unwrapMessageContent(message) {
  let content = message || {};
  // WhatsApp can wrap media in ephemeral and view-once containers.
  for (let i = 0; i < 8; i += 1) {
    const next =
      content.ephemeralMessage?.message ||
      content.viewOnceMessage?.message ||
      content.viewOnceMessageV2?.message ||
      content.viewOnceMessageV2Extension?.message ||
      content.documentWithCaptionMessage?.message;
    if (!next) break;
    content = next;
  }
  return content;
}

function getQuotedMessage(msg, chat) {
  const current = unwrapMessageContent(msg.message);
  const context =
    current.extendedTextMessage?.contextInfo ||
    current.imageMessage?.contextInfo ||
    current.videoMessage?.contextInfo;

  if (!context?.quotedMessage) {
    return {
      ...msg,
      message: current
    };
  }

  return {
    key: {
      remoteJid: chat,
      id: context.stanzaId,
      participant: context.participant,
      fromMe: false
    },
    message: unwrapMessageContent(context.quotedMessage)
  };
}

async function downloadSource(sock, sourceMessage) {
  const buffer = await downloadMediaMessage(
    sourceMessage,
    "buffer",
    {},
    {
      logger: console,
      reuploadRequest: sock.updateMediaMessage
    }
  );

  if (!buffer || !buffer.length) {
    throw new Error("Downloaded media is empty");
  }

  return buffer;
}

function checkVideoAudio(input) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(input, (error, metadata) => {
      if (error) return reject(error);

      const audio = (metadata.streams || []).some(
        stream => stream.codec_type === "audio"
      );

      resolve({
        hasAudio: audio,
        duration: Number(metadata.format?.duration || 0)
      });
    });
  });
}

// Normal image / animated video sticker
async function createNormalSticker({
  sock,
  chat,
  msg,
  sourceMessage,
  media,
  reply
}) {
  const isImage = Boolean(media.imageMessage);
  const isVideo = Boolean(media.videoMessage);

  if (!isImage && !isVideo) {
    return reply(
      "📸 Reply to an image or video and type .sticker"
    );
  }

  if (
    isVideo &&
    Number(media.videoMessage.seconds || 0) >
      NORMAL_VIDEO_SECONDS
  ) {
    return reply(
      "❌ For a normal animated sticker, keep the video at 8 seconds or less."
    );
  }

  const input = tempFile(isImage ? "jpg" : "mp4");
  const output = tempFile("webp");

  try {
    await reply("⏳ Your sticker is being prepared...");

    const buffer = await downloadSource(sock, sourceMessage);

    fs.writeFileSync(input, buffer);

    const options = isVideo
      ? [
          "-vcodec libwebp",
          "-vf fps=15,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:-1:-1:color=0x00000000",
          "-loop 0",
          "-an",
          "-vsync 0",
          "-q:v 70"
        ]
      : [
          "-vcodec libwebp",
          "-vf scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:-1:-1:color=0x00000000",
          "-frames:v 1",
          "-an",
          "-q:v 80"
        ];

    await runFFmpeg(input, output, options);

    if (!fs.existsSync(output)) {
      throw new Error("Sticker output was not created");
    }

    const stickerBuffer = fs.readFileSync(output);

    await sock.sendMessage(
      chat,
      {
        sticker: stickerBuffer
      },
      {
        quoted: msg
      }
    );

  } catch (error) {
    console.error("Normal Sticker Error:", error);

    await reply(
      "❌ The sticker could not be created. Send the image or video again."
    );

  } finally {
    for (const file of [input, output]) {
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file);
      } catch (error) {
        console.error("Temporary cleanup:", error.message);
      }
    }
  }
}

// Real WhatsApp Sound Sticker
async function createSoundSticker({
  sock,
  chat,
  msg,
  sourceMessage,
  media,
  reply
}) {
  if (!media.videoMessage) {
    return reply(
      "🔊 Reply to a video with sound and type .soundsticker"
    );
  }

  const inputDuration = Number(
    media.videoMessage.seconds || 0
  );

  if (
    inputDuration <= 0 ||
    inputDuration > MAX_VIDEO_SECONDS
  ) {
    return reply(
      "❌ The video must be between 1 and 30 seconds."
    );
  }

  const input = tempFile("mp4");
  const trimmed = tempFile("mp4");

  try {
    await reply(
      "🔊 Preparing the sound sticker, please wait..."
    );

    const buffer = await downloadSource(sock, sourceMessage);

    fs.writeFileSync(input, buffer);

    const details = await checkVideoAudio(input);

    if (!details.hasAudio) {
      return reply(
        "❌ This video has no sound. Send a video with sound."
      );
    }

    if (details.duration > MAX_VIDEO_SECONDS + 2) {
      return reply(
        "❌ The video is longer than 30 seconds."
      );
    }

    // Use first 10 seconds for the sound sticker.
    await runFFmpeg(input, trimmed, [
      "-t " + SOUND_SECONDS,
      "-map 0:v:0",
      "-map 0:a:0",
      "-c:v libx264",
      "-preset veryfast",
      "-pix_fmt yuv420p",
      "-c:a aac",
      "-b:a 64k",
      "-ac 1",
      "-movflags +faststart"
    ]);

    if (!fs.existsSync(trimmed)) {
      throw new Error("Trimmed video was not created");
    }

    // Native Sound Sticker package
    const soundSticker = await import("wa-sound-sticker");

    if (typeof soundSticker.sendSoundSticker !== "function") {
      throw new Error(
        "sendSoundSticker function is unavailable"
      );
    }

    await soundSticker.sendSoundSticker(
      sock,
      chat,
      {
        filePath: trimmed,
        useVideoAudio: true,
        fit: "cover",
        packName: "SHAHZAD MD",
        publisher: "SHAHZAD MD",
        emojis: ["🔊", "🎵"]
      }
    );

  } catch (error) {
    console.error("Sound Sticker Error:", error);

    await reply(
      "❌ The sound sticker could not be created. Check the Baileys, sound sticker package and FFmpeg installation."
    );

  } finally {
    for (const file of [input, trimmed]) {
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file);
      } catch (error) {
        console.error("Sound cleanup:", error.message);
      }
    }
  }
}

// Main command
async function stickerCommand(context) {
  const {
    sock,
    chat,
    msg,
    command,
    reply
  } = context;

  const action = (command || "sticker").toLowerCase();

  const sourceMessage = getQuotedMessage(msg, chat);
  const media = unwrapMessageContent(sourceMessage.message || {});
  sourceMessage.message = media;

  if (
    action === "soundsticker" ||
    action === "sound"
  ) {
    return createSoundSticker({
      sock,
      chat,
      msg,
      sourceMessage,
      media,
      reply
    });
  }

  return createNormalSticker({
    sock,
    chat,
    msg,
    sourceMessage,
    media,
    reply
  });
}

module.exports = stickerCommand;
