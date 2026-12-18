
const config = require("../config");
const os = require("os");
const fs = require("fs");
const path = require("path");

const startTime = Date.now();
const localDpPath = path.join(
  process.cwd(),
  "design_02_panel_2.png"
);

async function menuCommand({ sock, chat, reply }) {
  const uptime = Math.floor(
    (Date.now() - startTime) / 1000
  );

  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);
  const seconds = uptime % 60;

  const menuText = `
╭━━━〔 بِسْمِ اللّٰهِ 〕━━━╮
┃ 🤖 *${config.BOT_NAME}*
┃ 👑 Owner: ${config.OWNER_NAME}
┃ ⚡ Version: ${config.VERSION}
┃ ⏱️ Uptime: ${hours}h ${minutes}m ${seconds}s
┃ 💻 Platform: ${os.platform()}
╰━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 GENERAL 〕━━╮
┃ .ping
┃ .menu
┃ .help
┃ .alive
╰━━━━━━━━━━━━━━━━╯

╭━━〔 OWNER 〕━━╮
┃ .mode public
┃ .mode private
┃ .status
╰━━━━━━━━━━━━━━━━╯

╭━━〔 GROUP 〕━━╮
┃ .tagall
┃ .hidetag
┃ .groupinfo
┃ .admins
┃ .kick
┃ .promote
┃ .demote
┃ .mute
┃ .unmute
╰━━━━━━━━━━━━━━━━╯

╭━━〔 STICKERS & MEDIA 〕━━╮
┃ .sticker
┃ .soundsticker
┃ .media
┃ .mediainfo
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 MUSIC & VIDEO 〕━━╮
┃ .play song name
┃ .song song name
┃ .play video song name
┃ .playvideo song name
╰━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 MOVIES 〕━━╮
┃ .movie movie name
╰━━━━━━━━━━━━━━━━╯

╭━━〔 AI & TOOLS 〕━━╮
┃ .ai your question
┃ .bug problem details
╰━━━━━━━━━━━━━━━━━━╯

╭━━〔 OFFICIAL CHANNEL 〕━━╮
┃ Name: Shahzad Zakhmi
┃ Channel Link:
┃ ${config.CHANNEL_URL}
┃ Channel JID:
┃ ${config.CHANNEL_JID}
╰━━━━━━━━━━━━━━━━━━━━━━╯

📢 Follow Shahzad Zakhmi Official Channel

_نوٹ: میڈیا صرف اجازت یافتہ مواد کے لیے استعمال کریں۔_
_إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ_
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
