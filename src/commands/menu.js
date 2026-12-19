
const config = require("../config");
const fs = require("fs");
const path = require("path");
const os = require("os");

const MENU_IMAGE = path.join(
  __dirname, "..", "..", "design_02_panel_2.png"
);

function uptimeText() {
  const s = Math.floor(process.uptime());
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${m}m ${s % 60}s`;
}

function section(title, commands) {
  return [
    "",
    `╭─〔 ${title} 〕`,
    ...commands.map(x => `│ ${x}`),
    "╰──────────────"
  ].join("\n");
}

async function menuCommand({
  sock, chat, reply, settings, commandCount = 0
}) {
  const prefix = settings?.prefix || config.PREFIX || ".";
  const mode = String(
    settings?.bot_mode || config.DEFAULT_MODE || "PUBLIC"
  ).toUpperCase();

  const text = [
    `👑 *${config.BOT_NAME}* 🇵🇰`,
    "",
    "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    "✨ Welcome to SHAHZAD MD ✨",
    "",
    "━━━━━━━━━━━━━━━━━━",
    "📊 *SYSTEM INFO*",
    "━━━━━━━━━━━━━━━━━━",
    `🤖 BOT NAME : ${config.BOT_NAME}`,
    `👑 OWNER : ${config.OWNER_NAME}`,
    `⏱️ UPTIME : ${uptimeText()}`,
    `🌐 MODE : ${mode}`,
    `⚙️ PREFIX : ${prefix}`,
    `📦 VERSION : ${config.VERSION}`,
    `📊 COMMANDS USED : ${commandCount}`,
    `💻 PLATFORM : ${os.platform()}`,
    `🧠 RAM : ${(process.memoryUsage().rss / 1048576).toFixed(1)} MB`,
    `🟢 STATUS : ACTIVE`,
    "",
    "━━━━━━━━━━━━━━━━━━",
    "           ✦ MAIN MENU ✦",
    "━━━━━━━━━━━━━━━━━━",

    section("👑 GENERAL MENU", [
      `${prefix}menu`,
      `${prefix}help`,
      `${prefix}ping`,
      `${prefix}alive`,
      `${prefix}time`,
      `${prefix}date`,
      `${prefix}joke`,
      `${prefix}shayari`,
      `${prefix}fact`,
      `${prefix}quote`,
      `${prefix}dice`,
      `${prefix}coin`
    ]),

    section("🎵 MUSIC & VIDEO", [
      `${prefix}play song name`,
      `${prefix}song song name`,
      `${prefix}play video song name`,
      `${prefix}playvideo song name`,
      `${prefix}video song name`,
      `${prefix}movie movie name`
    ]),

    section("🎨 MEDIA MENU", [
      `${prefix}sticker`,
      `${prefix}s`,
      `${prefix}soundsticker`,
      `${prefix}media`,
      `${prefix}mediainfo`,
      `${prefix}vv`
    ]),

    section("👥 GROUP MENU", [
      `${prefix}tagall`,
      `${prefix}hidetag`,
      `${prefix}admins`,
      `${prefix}groupinfo`,
      `${prefix}kick`,
      `${prefix}promote`,
      `${prefix}demote`,
      `${prefix}mute`,
      `${prefix}unmute`
    ]),

    section("⚙️ GROUP SETTINGS", [
      `${prefix}antilink on`,
      `${prefix}antilink off`,
      `${prefix}welcome on`,
      `${prefix}welcome off`,
      `${prefix}react on`,
      `${prefix}react off`,
      `${prefix}funnyreact on`,
      `${prefix}funnyreact off`
    ]),

    section("🤖 AI & SUPPORT", [
      `${prefix}ai question`,
      `${prefix}bug details`
    ]),

    section("🧰 TEXT TOOLS", [
      `${prefix}upper text`,
      `${prefix}lower text`,
      `${prefix}reverse text`,
      `${prefix}trim text`,
      `${prefix}count text`,
      `${prefix}encode text`,
      `${prefix}decode text`,
      `${prefix}uuid`,
      `${prefix}random`,
      `${prefix}calc 10+10`
    ]),

    section("👑 OWNER MENU", [
      `${prefix}owner`,
      `${prefix}owner status`,
      `${prefix}owner health`,
      `${prefix}mode public`,
      `${prefix}mode private`,
      `${prefix}forward`
    ]),

    "",
    "━━━━━━━━━━━━━━━━━━",
    "📢 *OFFICIAL CHANNEL*",
    config.CHANNEL_URL,
    "",
    "💚 Powered by SHAHZAD ZAKHMI 007",
    "━━━━━━━━━━━━━━━━━━",
    "_Enjoy using SHAHZAD MD BOT_"
  ].join("\n");

  try {
    if (sock && chat && fs.existsSync(MENU_IMAGE)) {
      await sock.sendMessage(chat, {
        image: fs.readFileSync(MENU_IMAGE),
        caption: text
      });
    } else {
      await reply(text);
    }
  } catch (error) {
    console.error("Menu image error:", error.message);
    await reply(text);
  }
}

module.exports = menuCommand;
