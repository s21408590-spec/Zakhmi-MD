// GitHub destination: src/commands/music.js
const fs = require("fs");
const os = require("os");
const path = require("path");

const youtubedl = require("youtube-dl-exec");
const ffmpegPath = require("ffmpeg-static");

// youtube-dl-exec uses yt-dlp; ffmpeg-static supplies the merge/conversion binary.

const AUDIO_MAX_BYTES = 15 * 1024 * 1024;
const VIDEO_MAX_BYTES = 60 * 1024 * 1024;
const MAX_DURATION_SECONDS = 15 * 60;

function safeFileName(value) {
  return String(value || "SHAHZAD-MD")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "SHAHZAD-MD";
}

function getFirstSearchResult(raw) {
  let data;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    throw new Error("YouTube search returned invalid data.");
  }

  const entry = data?.entries?.find(Boolean) || data;
  if (!entry?.webpage_url && !entry?.url) {
    throw new Error("No public result was found.");
  }

  return {
    url: entry.webpage_url || entry.url,
    title: entry.title || "SHAHZAD MD Media",
    duration: Number(entry.duration || 0)
  };
}

async function searchVideo(query) {
  const raw = await youtubedl(
    `ytsearch1:${query}`,
    {
      dumpSingleJson: true,
      skipDownload: true,
      noWarnings: true,
      noPlaylist: true,
      socketTimeout: 20
    },
    { timeout: 30000 }
  );

  return getFirstSearchResult(raw);
}

async function downloadMedia(url, type, outputDir) {
  if (!ffmpegPath) {
    throw new Error("FFmpeg is not available on this server.");
  }

  const outputTemplate = path.join(outputDir, "media.%(ext)s");
  const flags = {
    output: outputTemplate,
    noPlaylist: true,
    noWarnings: true,
    noProgress: true,
    restrictFilenames: true,
    ffmpegLocation: ffmpegPath,
    maxFilesize: type === "video" ? "60M" : "15M",
    socketTimeout: 30
  };

  if (type === "video") {
    flags.format = "best[ext=mp4]/best";
    flags.mergeOutputFormat = "mp4";
  } else {
    flags.format = "bestaudio/best";
    flags.extractAudio = true;
    flags.audioFormat = "mp3";
    flags.audioQuality = "5";
  }

  await youtubedl(url, flags, { timeout: 180000 });

  const extension = type === "video" ? ".mp4" : ".mp3";
  const result = fs.readdirSync(outputDir)
    .map(name => path.join(outputDir, name))
    .find(file => file.toLowerCase().endsWith(extension));

  if (!result || !fs.existsSync(result)) {
    throw new Error(`The ${type} output file was not created.`);
  }

  const stat = fs.statSync(result);
  const limit = type === "video" ? VIDEO_MAX_BYTES : AUDIO_MAX_BYTES;

  if (stat.size > limit) {
    throw new Error(
      type === "video"
        ? "Video is larger than WhatsApp's configured 60 MB bot limit."
        : "Audio is larger than the bot's configured 15 MB limit."
    );
  }

  if (stat.size < 1024) {
    throw new Error("The downloaded media file is empty or incomplete.");
  }

  return result;
}

async function musicCommand({
  args = [],
  sock,
  chat,
  msg,
  reply,
  mediaMode
}) {
  let type = mediaMode === "video" ? "video" : "audio";
  const words = [...args];

  const first = String(words[0] || "").toLowerCase();
  if (["video", "video-song", "playvideo"].includes(first)) {
    type = "video";
    words.shift();
  } else if (["song", "audio", "audio-song", "playaudio"].includes(first)) {
    type = "audio";
    words.shift();
  }

  const query = words.join(" ").trim();

  if (!query) {
    return reply(
      "Usage:\n" +
      "🎵 .play song name  (audio)\n" +
      "🎵 .song song name  (audio)\n" +
      "🎬 .play video song name  (video)\n" +
      "🎬 .playvideo song name  (video)"
    );
  }

  if (!sock || !chat) {
    return reply("❌ The WhatsApp session is not available.");
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shahzad-media-"));

  try {
    await reply(
      type === "video"
        ? "🎬 Searching for and preparing the video, please wait..."
        : "🎵 Searching for and preparing the audio, please wait..."
    );

    const result = await searchVideo(query);

    if (result.duration > MAX_DURATION_SECONDS) {
      return reply("❌ This result is longer than 15 minutes. Search for a shorter song.");
    }

    const filePath = await downloadMedia(result.url, type, tempDir);
    const buffer = fs.readFileSync(filePath);
    const title = safeFileName(result.title);

    if (type === "video") {
      await sock.sendMessage(
        chat,
        {
          video: buffer,
          mimetype: "video/mp4",
          fileName: `${title}.mp4`,
          caption: `🎬 ${result.title}\n\nSHAHZAD MD`
        },
        { quoted: msg }
      );
    } else {
      await sock.sendMessage(
        chat,
        {
          audio: buffer,
          mimetype: "audio/mpeg",
          fileName: `${title}.mp3`,
          ptt: false
        },
        { quoted: msg }
      );
    }
  } catch (error) {
    console.error("SHAHZAD MD media error:", error?.stderr || error?.message || error);

    const detail = /ffmpeg/i.test(error.message)
      ? "FFmpeg is not installed or not available on the server."
      : /python/i.test(error.message)
        ? "The server needs Python 3.11 or newer."
        : /larger than|filesize/i.test(error.message)
          ? error.message
          : "This media is not available, or the download could not finish.";

    await reply(`❌ ${detail}\nTry a different name.`);
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (cleanupError) {
      console.error("Media temp cleanup error:", cleanupError.message);
    }
  }
}

module.exports = musicCommand;
