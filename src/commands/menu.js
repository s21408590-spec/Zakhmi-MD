const config = require("../config");

function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}

function box(title, lines) {
  return [
    `╭─〔 ${title} 〕`,
    ...lines.map(line => `│ ${line}`),
    "╰────────────"
  ].join("\n");
}

async function menuCommand({ reply, settings, commandCount }) {
  const prefix = settings?.prefix || config.PREFIX || ".";
  const botName = settings?.bot_name || config.BOT_NAME || "SHAHZAD ZAKHMI 007";
  const owner = config.OWNER_NAME || "SHAHZAD MD";
  const mode = String(settings?.bot_mode || config.DEFAULT_MODE || "PUBLIC").toUpperCase();
  const count = Number.isFinite(commandCount) ? commandCount : 0;
  const uptime = formatUptime(process.uptime());

  const now = new Intl.DateTimeFormat("en-PK", {
    timeZone: config.TIMEZONE || "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  }).format(new Date());

  // Keep the first screen compact. WhatsApp automatically folds the
  // remaining text under "Read more" when the message is long enough.
  const sections = [
    box("⚡ GENERAL", [
      `📖 ${prefix}menu`,
      `🏓 ${prefix}ping`,
      `🐞 ${prefix}bug <details>`
    ]),
    box("⚙️ BOT SETTINGS", [
      `🌍 ${prefix}mode public`,
      `🔒 ${prefix}mode private`,
      `📊 ${prefix}status`,
      `🩺 ${prefix}health`
    ]),
    box("👥 GROUP", [
      `📋 ${prefix}groupinfo`,
      `👮 ${prefix}admins`,
      `📣 ${prefix}tagall`,
      `🫥 ${prefix}hidetag`,
      `🥾 ${prefix}kick`,
      `⬆️ ${prefix}promote`,
      `⬇️ ${prefix}demote`,
      `🔇 ${prefix}mute`,
      `🔊 ${prefix}unmute`
    ]),
    box("🛡️ PROTECTION", [
      `🔗 ${prefix}antilink on/off`,
      `👋 ${prefix}welcome on/off`,
      `💗 ${prefix}react on/off`
    ]),
    box("🎨 MEDIA & STICKERS", [
      `🖼️ ${prefix}sticker (reply to image/video)`,
      `🔊 ${prefix}soundsticker (reply to video with sound)`,
      `🗂️ ${prefix}media`,
      `ℹ️ ${prefix}mediainfo`
    ]),
    box("🎵 MUSIC & MOVIES", [
      `🎧 ${prefix}play <song name>`,
      `🎬 ${prefix}play video <name>`,
      `🍿 ${prefix}movie <movie name>`
    ]),
    box("🤖 AI & OWNER", [
      `🧠 ${prefix}ai <question>`,
      `👑 ${prefix}owner`
    ])
  ];

  const menuText = [
    `⚡ 👑 *${botName}* 👑 ⚡`,
    "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
    "",
    `🤖 BOT: ${botName}`,
    `👑 OWNER: ${owner}`,
    `⏱️ UPTIME: ${uptime}`,
    `📚 COMMANDS: ${count} registered`,
    `🌐 MODE: ${mode}`,
    `⚙️ PREFIX: ${prefix}`,
    `🕒 TIME: ${now}`,
    "",
    ...sections,
    "",
    config.CHANNEL_URL ? `📢 CHANNEL: ${config.CHANNEL_URL}` : "",
    "_ہر کمانڈ الگ لائن میں ہے۔ مزید کمانڈز دیکھنے کے لیے Read more کھولیں۔_"
  ].filter(Boolean).join("\n");

  return reply(menuText);
}

module.exports = menuCommand;
