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
  "unmute"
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

async function handleMode(context, args) {
  const {
    isOwner,
    visitorId,
    settings,
    reply
  } = context;

  if (!isOwner) {
    return reply(
      "⛔ یہ کمانڈ صرف آپ کے اپنے WhatsApp Bot اکاؤنٹ سے چل سکتی ہے۔"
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
      `موجودہ موڈ: ${settings?.bot_mode || "public"}`
    );
  }

  if (!visitorId) {
    return reply(
      "❌ صارف کی Session معلومات دستیاب نہیں ہیں۔"
    );
  }

  try {
    await updateSettings(visitorId, {
      bot_mode: requestedMode
    });

    return reply(
      requestedMode === "public"
        ? "🌍 Public Mode آن ہوگیا۔ اب دوسرے لوگ بھی آپ کا Bot استعمال کر سکتے ہیں۔"
        : "🔒 Private Mode آن ہوگیا۔ اب صرف آپ کا اپنا WhatsApp اکاؤنٹ کمانڈ استعمال کر سکے گا۔"
    );

  } catch (error) {
    console.error("Mode update error:", error.message);

    return reply(
      "❌ Mode محفوظ نہیں ہوسکا۔ دوبارہ کوشش کریں۔"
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

    return false;

  } catch (error) {
    console.error(
      "Command Error:",
      error
    );

    await reply(
      "❌ کمانڈ چلانے میں خرابی آگئی۔"
    );

    return false;
  }
}

module.exports = {
  commands,
  aliases,
  handleCommand
};
