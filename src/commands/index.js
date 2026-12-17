const config = require("../config");

const ping = require("./ping");
const mode = require("./mode");
const menu = require("./menu");
const owner = require("./owner");
const group = require("./group");
const sticker = require("./sticker");
const media = require("./media");
const music = require("./music");
const movie = require("./movie");
const ai = require("./ai");
const bug = require("./bug");

const commands = {
  ping, mode, menu, owner, group, sticker, media, music, movie, ai, bug
};

const groupCommands = [
  "tagall", "hidetag", "admins", "groupinfo",
  "kick", "promote", "demote", "mute", "unmute"
];

const aliases = {
  p: "ping",
  m: "menu",
  help: "menu",
  alive: "ping",
  sound: "soundsticker",
  simage: "sticker",
  play: "music",
  song: "music",
  video: "music",
  playvideo: "music",
  playaudio: "music",
  audio: "music"
};

async function handleCommand(context) {
  const { text, reply, isOwner } = context;

  if (!text || !text.startsWith(config.PREFIX)) return false;

  const parts = text.trim()
    .slice(config.PREFIX.length)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const input = (parts.shift() || "").toLowerCase();
  const args = parts;
  const name = aliases[input] || input;

  try {
    if (name === "ping") {
      await ping({ reply });
      return true;
    }

    if (name === "mode") {
      await mode({ args, isOwner, reply });
      return true;
    }

    if (name === "menu") {
      await menu(context);
      return true;
    }

    if (["owner", "status", "health"].includes(name)) {
      await owner({
        ...context,
        args: name === "owner" ? args : [name, ...args]
      });
      return true;
    }

    if (groupCommands.includes(name)) {
      await group({ ...context, command: name, args });
      return true;
    }

    if (["sticker", "soundsticker", "sound"].includes(name)) {
      await sticker({ ...context, command: name });
      return true;
    }

    if (name === "media" || name === "mediainfo") {
      await media({ ...context, command: name });
      return true;
    }

    if (name === "music") {
      const mediaMode =
        ["video", "playvideo"].includes(input) ||
        (input === "play" && String(args[0] || "").toLowerCase() === "video")
          ? "video"
          : "audio";

      await music({ ...context, args, mediaMode });
      return true;
    }

    if (name === "movie") {
      await movie({ ...context, args });
      return true;
    }

    if (name === "ai") {
      await ai({ ...context, args });
      return true;
    }

    if (name === "bug") {
      await bug({ ...context, args });
      return true;
    }

    return false;
  } catch (error) {
    console.error("Command Error:", error);
    await reply("❌ کمانڈ چلانے میں خرابی آگئی۔");
    return false;
  }
}

module.exports = { commands, aliases, handleCommand };
