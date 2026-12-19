const config = require("../config");
const fs = require("fs");
const path = require("path");

const AUDIO_DIR = path.join(__dirname, "media", "me");
const MENU_VOICE = path.join(AUDIO_DIR, "AUD-20261212-WA0052.mp3");

function uptimeText() {
  const total = Math.floor(process.uptime());
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${m}m ${s}s`;
}

function category(title, rows) {
  return [`╭─〔 ${title} 〕`, ...rows.map(row => `│ ${row}`), "╰────────────"].join("\n");
}

async function menuCommand({ sock, chat, reply, settings, commandCount = 0 }) {
  const prefix = settings?.prefix || config.PREFIX || ".";
  const mode = String(settings?.bot_mode || config.DEFAULT_MODE || "PUBLIC").toUpperCase();
  const text = [
    `👑 *${config.BOT_NAME || "SHAHZAD MD"}* 👑`,
    `🤖 Bot: ${config.BOT_NAME || "SHAHZAD MD"}`,
    `👑 Owner: ${config.OWNER_NAME || "SHAHZAD ZAKHMI 007"}`,
    `⏱️ Uptime: ${uptimeText()}`,
    `🌐 Mode: ${mode}`,
    `⚙️ Prefix: ${prefix}`,
    `📊 Commands used: ${commandCount}`,
    `🕒 Time: ${new Intl.DateTimeFormat("en-PK", { timeZone: config.TIMEZONE || "Asia/Karachi", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).format(new Date())}`,
    "",
    category("⚡ GENERAL", [
      `👑 ${prefix}menu`, `🏓 ${prefix}ping`, `💚 ${prefix}alive`,
      `🕒 ${prefix}time`, `📅 ${prefix}date`, `😄 ${prefix}joke`,
      `✒️ ${prefix}shayari`, `🧠 ${prefix}fact`, `🎲 ${prefix}dice`,
      `🪙 ${prefix}coin`
    ]),
    category("🎙️ VOICE", [
      `🎤 ${prefix}me`, `❤️ ${prefix}love @member`, `👑 ${prefix}owner`
    ]),
    category("⚙️ SETTINGS", [
      `🌍 ${prefix}mode public`, `🔒 ${prefix}mode private`,
      `📊 ${prefix}status`, `🩺 ${prefix}health`
    ]),
    category("👥 GROUP", [
      `📣 ${prefix}tagall`, `🫥 ${prefix}hidetag`,
      `👮 ${prefix}admins`, `ℹ️ ${prefix}groupinfo`,
      `🥾 ${prefix}kick`, `⬆️ ${prefix}promote`, `⬇️ ${prefix}demote`,
      `🔇 ${prefix}mute`, `🔊 ${prefix}unmute`,
      `🔗 ${prefix}antilink on/off`, `🌸 ${prefix}welcome on/off`,
      `✨ ${prefix}react on/off`, `😂 ${prefix}funnyreact on/off`
    ]),
    category("🎨 MEDIA", [
      `🖼️ ${prefix}sticker`, `🔊 ${prefix}soundsticker`,
      `🗂️ ${prefix}media`, `ℹ️ ${prefix}mediainfo`
    ]),
    category("🎵 MUSIC & MOVIE", [
      `🎧 ${prefix}play song name`, `🎬 ${prefix}play video song name`,
      `🍿 ${prefix}movie name`
    ]),
    category("🤖 AI & SUPPORT", [
      `🧠 ${prefix}ai question`, `🐞 ${prefix}bug details`
    ]),
    category("🧰 TEXT TOOLS", [
      `🔠 ${prefix}upper text`, `🔡 ${prefix}lower text`,
      `↩️ ${prefix}reverse text`, `🔢 ${prefix}count text`,
      `🔐 ${prefix}encode text`, `🔓 ${prefix}decode text`,
      `🆔 ${prefix}uuid`, `🎯 ${prefix}random`
    ]),
    config.CHANNEL_URL ? `📢 Channel: ${config.CHANNEL_URL}` : "",
    "_Use group moderation commands only when you have permission. View-once media is not bypassed._"
  ].filter(Boolean).join("\n");

  await reply(text);

  if (sock && chat && fs.existsSync(MENU_VOICE)) {
    try {
      await sock.sendMessage(chat, {
        audio: fs.readFileSync(MENU_VOICE),
        mimetype: "audio/mpeg",
        ptt: false
      });
    } catch (error) {
      console.error("Menu voice failed:", error.message);
    }
  }
}

module.exports = menuCommand;
