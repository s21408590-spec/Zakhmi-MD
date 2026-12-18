const config = require("../config");
const os = require("os");
const fs = require("fs");
const path = require("path");

const localDpPath = path.join(process.cwd(), "design_02_panel_2.png");

function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}

async function menuCommand({ sock, chat, reply, settings, commandCount }) {
  const uptime = formatUptime(process.uptime());
  const mode = String(settings?.bot_mode || config.DEFAULT_MODE || "PUBLIC").toUpperCase();
  const prefix = settings?.prefix || config.PREFIX;
  const botName = settings?.bot_name || config.BOT_NAME;
  const count = Number.isFinite(commandCount) ? commandCount : 0;
  const now = new Intl.DateTimeFormat("en-PK", {
    timeZone: config.TIMEZONE,
    dateStyle: "medium",
    timeStyle: "medium"
  }).format(new Date());

  const menuText = `
╭━━━〔 ⚡ SHAHZAD ZAKHMI 007 〕━━━╮
┃ 🤖 BOT      : ${botName}
┃ 👑 OWNER    : ${config.OWNER_NAME}
┃ ⏱️ UPTIME   : ${uptime}
┃ 📚 COMMANDS : ${count} registered
┃ 🌐 MODE     : ${mode}
┃ ⚙️ PREFIX   : ${prefix}
┃ 🕒 TIME     : ${now}
┃ 💻 PLATFORM : ${os.platform()}
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🌟 GENERAL 〕━━╮
┃ ${prefix}menu  ${prefix}help
┃ ${prefix}ping  ${prefix}alive
┃ ${prefix}bug <details>
╰━━━━━━━━━━━━━━━━━━╯

╭━━〔 ⚙️ BOT SETTINGS 〕━━╮
┃ ${prefix}mode public
┃ ${prefix}mode private
┃ ${prefix}status  ${prefix}health
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 👥 GROUP MANAGEMENT 〕━━╮
┃ ${prefix}groupinfo  ${prefix}admins
┃ ${prefix}tagall / ${prefix}tag\n┃ ${prefix}hidetag
┃ ${prefix}kick / ${prefix}k\n┃ ${prefix}promote
┃ ${prefix}demote  ${prefix}mute
┃ ${prefix}unmute
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🛡️ PROTECTION 〕━━╮
┃ ${prefix}antilink on/off
┃ ${prefix}welcome on/off
┃ ${prefix}react on/off\n┃ ${prefix}funnyreact on/off
╰━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎨 MEDIA & STICKERS 〕━━╮
┃ ${prefix}sticker
┃ ${prefix}soundsticker
┃ ${prefix}media  ${prefix}mediainfo
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🎵 MUSIC & MOVIES 〕━━╮
┃ ${prefix}play <song name>
┃ ${prefix}play video <name>
┃ ${prefix}movie <movie name>
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 🤖 AI & EXTRA 〕━━╮
┃ ${prefix}ai <question>
┃ ${prefix}owner
╰━━━━━━━━━━━━━━━━━━╯

╭━━〔 📢 SHAHZAD ZAKHMI 〕━━╮
┃ ${config.CHANNEL_URL}
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

_ℹ️ Uptime is this process's real running time. Command count is the number of unique command names currently registered in this build._
`;

  if (config.DP_URL) {
    await sock.sendMessage(chat, {
      image: { url: config.DP_URL },
      caption: menuText
    });
    return;
  }
  if (fs.existsSync(localDpPath)) {
    await sock.sendMessage(chat, {
      image: fs.readFileSync(localDpPath),
      caption: menuText
    });
    return;
  }
  await reply(menuText);
}

module.exports = menuCommand;
