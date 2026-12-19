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

const commands = {
  ping, menu, owner, group, sticker, media, music, movie, ai, bug,
  me: meCommand, love: loveCommand
};

const groupCommands = new Set([
  "tagall", "hidetag", "admins", "groupinfo", "kick", "promote",
  "demote", "mute", "unmute", "antilink", "welcome", "react",
  "funnyreact"
]);

const aliases = {
  p: "ping", m: "menu", help: "menu", alive: "ping",
  sound: "soundsticker", simage: "sticker", s: "sticker",
  as: "soundsticker", play: "music", song: "music",
  video: "music", playvideo: "music", playaudio: "music",
  audio: "music", poetry: "shayari", fliptext: "flip"
};

const REACTION = {
  menu: "👑", ping: "🏓", alive: "💚", mode: "⚙️", owner: "👑",
  status: "📊", health: "🩺", tagall: "📣", hidetag: "🫥",
  admins: "👮", groupinfo: "ℹ️", kick: "🥾", promote: "⬆️",
  demote: "⬇️", mute: "🔇", unmute: "🔊", antilink: "🔗",
  welcome: "🌸", react: "✨", funnyreact: "😂", sticker: "🖼️",
  soundsticker: "🔊", media: "🗂️", mediainfo: "ℹ️",
  music: "🎵", movie: "🍿", ai: "🧠", bug: "🐞",
  me: "🎤", love: "❤️"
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
    console.warn("Command reaction failed:", error.message);
  }
}

async function handleMode(context, args) {
  const { isOwner, visitorId, settings, reply } = context;
  if (!isOwner) {
    return reply("⛔ یہ کمانڈ صرف بوٹ اونر استعمال کر سکتا ہے۔");
  }

  const requestedMode = String(args[0] || "").toLowerCase();
  if (!["public", "private"].includes(requestedMode)) {
    return reply(
      `⚙️ MODE SETTINGS\n\n.mode public\n.mode private\n\nCurrent mode: ${settings?.bot_mode || "public"}`
    );
  }

  if (!visitorId) {
    return reply("❌ Session information is unavailable.");
  }

  try {
    await updateSettings(visitorId, { bot_mode: requestedMode });
    return reply(
      requestedMode === "public"
        ? "🌍 Public mode آن ہو گیا ہے۔"
        : "🔒 Private mode آن ہو گیا ہے۔ اب صرف اونر کمانڈز استعمال کر سکتا ہے۔"
    );
  } catch (error) {
    console.error("Mode update error:", error.stack || error);
    return reply("❌ Mode محفوظ نہیں ہو سکا۔");
  }
}

async function handleCommand(context) {
  const { text, reply } = context;
  const prefix = context.prefix || config.PREFIX || ".";
  if (!text || !text.startsWith(prefix)) return false;

  const parts = text.trim().slice(prefix.length).trim().split(/\s+/).filter(Boolean);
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
      await menu({ ...context, commandCount: getCommandCount() });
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
      await group({ ...context, command: name, args });
    } else if (["sticker", "soundsticker"].includes(name)) {
      await sticker({ ...context, command: name });
    } else if (["media", "mediainfo"].includes(name)) {
      await media({ ...context, command: name });
    } else if (name === "music") {
      let mediaMode = "audio";
      const mediaArgs = [...args];
      if (
        input === "video" || input === "playvideo" ||
        (input === "play" && String(mediaArgs[0] || "").toLowerCase() === "video")
      ) {
        mediaMode = "video";
        if (String(mediaArgs[0] || "").toLowerCase() === "video") mediaArgs.shift();
        if (String(mediaArgs[0] || "").toLowerCase() === "song") mediaArgs.shift();
      } else {
        if (["play", "song", "playaudio", "audio"].includes(input) &&
            String(mediaArgs[0] || "").toLowerCase() === "song") mediaArgs.shift();
        if (String(mediaArgs[0] || "").toLowerCase() === "audio") mediaArgs.shift();
      }
      await music({ ...context, args: mediaArgs, mediaMode });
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
    console.error("Command Error:", error.stack || error);
    try {
      await reply("❌ کمانڈ چلاتے ہوئے مسئلہ آیا۔ Railway Runtime Logs چیک کریں۔");
    } catch (replyError) {
      console.error("Command error reply failed:", replyError.message);
    }
    return false;
  }
}

module.exports = {
  commands,
  aliases,
  handleCommand,
  getCommandCount
};
