
const config = require("../config");
const ping = require("./ping");
const menu = require("./menu");
const owner = require("./owner");
const group = require("./group");
const sticker = require("./sticker");
const media = require("./media");
const music = require("./music");
const movie = require("./movie");
const ai = require("./ai");
const bug = require("./bug");

const { meCommand, loveCommand } = require("./me");
const { runExtraCommand } = require("./extras");
const { updateSettings } = require("../db/repositories/settings");

const groupCommands = new Set([
  "tagall", "hidetag", "admins", "groupinfo",
  "kick", "promote", "demote", "mute", "unmute",
  "antilink", "welcome", "react", "funnyreact"
]);

const aliases = {
  p: "ping",
  m: "menu",
  help: "menu",
  alive: "ping",

  s: "sticker",
  simage: "sticker",
  sound: "soundsticker",
  as: "soundsticker",

  play: "music",
  song: "music",
  video: "music",
  playvideo: "music",
  playaudio: "music",
  audio: "music",

  poetry: "shayari",
  fliptext: "reverse",
  vv: "media"
};

const REACTION = {
  menu: "👑", ping: "🏓", alive: "💚",
  owner: "👑", status: "📊", health: "🩺",
  tagall: "📣", hidetag: "🫥", admins: "👮",
  groupinfo: "ℹ️", kick: "🥾", promote: "⬆️",
  demote: "⬇️", mute: "🔇", unmute: "🔊",
  antilink: "🔗", welcome: "🌸",
  react: "✨", funnyreact: "😂",
  sticker: "🖼️", soundsticker: "🔊",
  media: "🗂️", mediainfo: "ℹ️",
  music: "🎵", movie: "🍿", ai: "🧠",
  bug: "🐞", me: "🎤", love: "❤️"
};

let commandCount = 0;

function getCommandCount() {
  return commandCount;
}

async function react(context, name) {
  const { sock, chat, msg } = context;
  const emoji = REACTION[name];

  if (!emoji || !sock || !chat || !msg?.key?.id) return;

  try {
    await sock.sendMessage(chat, {
      react: { text: emoji, key: msg.key }
    });
  } catch (error) {
    console.warn("Command reaction:", error.message);
  }
}

async function handleMode(context, args) {
  const { isOwner, visitorId, settings, reply } = context;

  if (!isOwner) {
    return reply("⛔ صرف بوٹ اونر یہ کمانڈ استعمال کر سکتا ہے۔");
  }

  const requested = String(args[0] || "").toLowerCase();

  if (!["public", "private"].includes(requested)) {
    return reply(
      `⚙️ MODE SETTINGS\n\n.mode public\n.mode private\n\nCurrent: ${settings?.bot_mode || "public"}`
    );
  }

  if (!visitorId) {
    return reply("❌ Session information unavailable.");
  }

  try {
    await updateSettings(visitorId, {
      bot_mode: requested
    });

    return reply(
      requested === "public"
        ? "🌍 Public mode آن ہو گیا۔"
        : "🔒 Private mode آن ہو گیا۔"
    );
  } catch (error) {
    console.error("Mode update:", error);
    return reply("❌ Mode محفوظ نہیں ہو سکا۔");
  }
}

async function handleCommand(context) {
  const { text, reply } = context;
  const prefix = context.prefix || config.PREFIX || ".";

  if (!text || !text.startsWith(prefix)) return false;

  const parts = text.trim()
    .slice(prefix.length)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const input = (parts.shift() || "").toLowerCase();
  const args = parts;
  const name = aliases[input] || input;

  if (!name) return false;

  try {
    let handled = true;

    if (name === "ping") {
      await ping(context);

    } else if (name === "mode") {
      await handleMode(context, args);

    } else if (name === "menu") {
      await menu({
        ...context,
        commandCount: getCommandCount()
      });

    } else if (name === "me") {
      await meCommand(context);

    } else if (name === "love") {
      await loveCommand(context);

    } else if (["owner", "status", "health"].includes(name)) {
      await owner({
        ...context,
        args: name === "owner" ? args : [name, ...args]
      });

    } else if (groupCommands.has(name)) {
      await group({
        ...context,
        command: name,
        args
      });

    } else if (["sticker", "soundsticker"].includes(name)) {
      await sticker({
        ...context,
        command: name
      });

    } else if (["media", "mediainfo"].includes(name)) {
      await media({
        ...context,
        command: name
      });

    } else if (name === "music") {
      let mediaMode = "audio";
      const mediaArgs = [...args];

      if (["video", "playvideo"].includes(input)) {
        mediaMode = "video";
      }

      if (input === "video" || input === "playvideo") {
        if (mediaArgs[0]?.toLowerCase() === "song") {
          mediaArgs.shift();
        }
      } else if (input === "play") {
        const first = String(mediaArgs[0] || "").toLowerCase();

        if (first === "video") {
          mediaMode = "video";
          mediaArgs.shift();
        } else if (first === "song" || first === "audio") {
          mediaArgs.shift();
        }

        if (
          mediaMode === "video" &&
          String(mediaArgs[0] || "").toLowerCase() === "song"
        ) {
          mediaArgs.shift();
        }
      } else if (
        ["song", "playaudio", "audio"].includes(input) &&
        mediaArgs[0]?.toLowerCase() === "song"
      ) {
        mediaArgs.shift();
      }

      await music({
        ...context,
        args: mediaArgs,
        mediaMode
      });

    } else if (name === "movie") {
      await movie({ ...context, args });

    } else if (name === "ai") {
      await ai({ ...context, args });

    } else if (name === "bug") {
      await bug({ ...context, args });

    } else {
      handled = await runExtraCommand({
        ...context,
        command: name,
        args,
        prefix
      });
    }

    if (!handled) return false;

    commandCount += 1;
    await react(context, name);

    return true;

  } catch (error) {
    console.error(
      "Command Error:",
      error.stack || error
    );

    try {
      await reply("❌ کمانڈ میں مسئلہ آیا۔ Railway Runtime Logs چیک کریں۔");
    } catch (replyError) {
      console.error("Reply error:", replyError.message);
    }

    return false;
  }
}

module.exports = {
  handleCommand,
  getCommandCount,
  aliases
};
