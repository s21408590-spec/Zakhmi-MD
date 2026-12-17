const config = require("../config");
const os = require("os");

const startTime = Date.now();

async function menuCommand({ sock, chat, reply }) {
  const uptime = Math.floor((Date.now() - startTime) / 1000);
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
┃ .kick  (reply)
┃ .promote (reply)
┃ .demote (reply)
┃ .mute
┃ .unmute
╰━━━━━━━━━━━━━━━━╯

╭━━〔 STICKERS & MEDIA 〕━━╮
┃ .sticker (reply to image/video)
┃ .soundsticker (reply to video)
┃ .media (reply to media)
┃ .mediainfo (reply to media)
╰━━━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 MUSIC & VIDEO 〕━━╮
┃ .play song name
┃ .song song name
┃ .play song song name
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

_نوٹ: میڈیا کمانڈز صرف ایسے مواد کے لیے استعمال کریں جسے ڈاؤن لوڈ/شیئر کرنے کی آپ کو اجازت ہو۔_

${config.CHANNEL_URL ? `📢 WhatsApp Channel: ${config.CHANNEL_URL}` : ""}
_إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ_
`;

  if (config.DP_URL) {
    await sock.sendMessage(chat, {
      image: { url: config.DP_URL },
      caption: menuText
    });
  } else {
    await reply(menuText);
  }
}

module.exports = menuCommand;
