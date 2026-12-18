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
const { runExtraCommand } = require("./extras");

const {
  updateSettings
} = require("../db/repositories/settings");

const commands = {
  ping,
  mode,
  menu,
  owner,
  group,
  sticker,
  media,
  music,
  movie,
  ai,
  bug
};

const groupCommands = [
  "tagall",
  "hidetag",
  "admins",
  "groupinfo",
  "kick",
  "promote",
  "demote",
  "mute",
  "unmute",
  "antilink",
  "welcome",
  "react"
];

const aliases = {
  p: "ping",
  m: "menu",
  help: "menu",
  alive: "ping",

  sound: "soundsticker",
  simage: "sticker",
  s: "sticker",
  as: "soundsticker",
  k: "kick",

  play: "music",
  song: "music",
  video: "music",
  playvideo: "music",
  playaudio: "music",
  audio: "music",
  uptime: "ping",
  runtime: "ping",
  poetry: "poetry"
};

async function handleMode(context, args) {
  const {
    isOwner,
    visitorId,
    settings,
    reply
  } = context;

  if (!isOwner) {
    return reply(
      "⛔ This command can only be used from your own linked WhatsApp account."
    );
  }

  const requestedMode = String(
    args[0] || ""
  ).toLowerCase();

  if (
    requestedMode !== "public" &&
    requestedMode !== "private"
  ) {
    return reply(
      "⚙️ MODE SETTINGS\n\n" +
      ".mode public\n" +
      ".mode private\n\n" +
      `Current mode: ${settings?.bot_mode || "public"}`
    );
  }

  if (!visitorId) {
    return reply(
      "❌ Your session information is not available."
    );
  }

  try {
    await updateSettings(visitorId, {
      bot_mode: requestedMode
    });

    return reply(
      requestedMode === "public"
        ? "🌍 Public mode is on. Other people can now use your bot."
        : "🔒 Private mode is on. Only your own WhatsApp account can use commands."
    );

  } catch (error) {
    console.error("Mode update error:", error.message);

    return reply(
      "❌ The mode could not be saved. Please try again."
    );
  }
}

async function handleCommand(context) {
  const {
    text,
    reply
  } = context;

  const prefix =
    context.prefix ||
    config.PREFIX ||
    ".";

  if (!text || !text.startsWith(prefix)) {
    return false;
  }

  const parts = text
    .trim()
    .slice(prefix.length)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const input = (parts.shift() || "").toLowerCase();

  let args = parts;

  const name = aliases[input] || input;

  try {
    if (!name) return false;

    // Ping
    if (name === "ping") {
      await ping({
        ...context,
        reply
      });

      return true;
    }

    // Per-user mode
    if (name === "mode") {
      await handleMode(context, args);
      return true;
    }

    // Menu
    if (name === "menu") {
      await menu(context);
      return true;
    }

    // Owner commands
    if (
      ["owner", "status", "health"].includes(name)
    ) {
      await owner({
        ...context,
        args:
          name === "owner"
            ? args
            : [name, ...args]
      });

      return true;
    }

    // Group commands
    if (groupCommands.includes(name)) {
      await group({
        ...context,
        command: name,
        args
      });

      return true;
    }

    // Sticker commands
    if (
      ["sticker", "soundsticker"].includes(name)
    ) {
      await sticker({
        ...context,
        command: name
      });

      return true;
    }

    // Media commands
    if (
      name === "media" ||
      name === "mediainfo"
    ) {
      await media({
        ...context,
        command: name
      });

      return true;
    }

    // Music and video commands
    if (name === "music") {
      let mediaMode = "audio";
      let mediaArgs = [...args];

      if (
        input === "video" ||
        input === "playvideo"
      ) {
        mediaMode = "video";

        if (
          String(mediaArgs[0] || "").toLowerCase() === "song"
        ) {
          mediaArgs.shift();
        }

      } else if (
        input === "play" &&
        String(mediaArgs[0] || "").toLowerCase() === "video"
      ) {
        mediaMode = "video";
        mediaArgs.shift();

        if (
          String(mediaArgs[0] || "").toLowerCase() === "song"
        ) {
          mediaArgs.shift();
        }

      } else {
        mediaMode = "audio";

        if (
          ["play", "song", "playaudio", "audio"].includes(input) &&
          String(mediaArgs[0] || "").toLowerCase() === "song"
        ) {
          mediaArgs.shift();
        }

        if (
          String(mediaArgs[0] || "").toLowerCase() === "audio"
        ) {
          mediaArgs.shift();
        }
      }

      await music({
        ...context,
        args: mediaArgs,
        mediaMode
      });

      return true;
    }

    // Movie
    if (name === "movie") {
      await movie({
        ...context,
        args
      });

      return true;
    }

    // AI
    if (name === "ai") {
      await ai({
        ...context,
        args
      });

      return true;
    }

    // Bug report
    if (name === "bug") {
      await bug({
        ...context,
        args
      });

      return true;
    }

    // Safe utility, fun, text and personal audio commands imported from the companion bot.
    const extraHandled = await runExtraCommand({
      ...context,
      command: name,
      args,
      prefix
    });
    if (extraHandled) return true;

    return false;

  } catch (error) {
    console.error(
      "Command Error:",
      error
    );

    await reply(
      "❌ Something went wrong while running the command."
    );

    return false;
  }
}

function getCommandCount() {
  const names = new Set([
    ...Object.keys(commands).filter(name => name !== "group"),
    ...Object.keys(aliases),
    ...groupCommands,
    "soundsticker", "s", "as", "k",
    "status",
    "health",
    "mediainfo", "time", "date", "joke", "shayari", "poetry", "quote", "fact", "dice", "coin", "flip", "count", "upper", "lower", "reverse", "trim", "encode", "base64", "decode", "uuid", "random", "me"
  ]);
  return names.size;
}

module.exports = {
  commands,
  aliases,
  handleCommand,
  getCommandCount
};
