
const config = require("../config");
const os = require("os");

const startTime = Date.now();

async function menuCommand({ sock, chat, reply }) {
  const uptime = Math.floor(
    (Date.now() - startTime) / 1000
  );

  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);
  const seconds = uptime % 60;

  const menuText = `
╭━━━〔 بِسْمِ اللّٰهِ 〕━━━╮
┃
┃  🤖 *${config.BOT_NAME}*
┃  👑 Owner: ${config.OWNER_NAME}
┃  ⚡ Version: ${config.VERSION}
┃  🌐 Mode: PUBLIC / PRIVATE
┃  ⏱️ Uptime: ${hours}h ${minutes}m ${seconds}s
┃  💻 Platform: ${os.platform()}
┃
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
┃ .restart
╰━━━━━━━━━━━━━━━━╯

╭━━〔 GROUP 〕━━╮
┃ .kick
┃ .add
┃ .promote
┃ .demote
┃ .mute
┃ .unmute
╰━━━━━━━━━━━━━━━━╯

╭━━〔 STICKERS 〕━━╮
┃ .sticker
┃ .simage
┃ .take
┃ .emojimix
╰━━━━━━━━━━━━━━━━╯

╭━━〔 MEDIA & MUSIC 〕━━╮
┃ .play
┃ .song
┃ .video
┃ .movie
╰━━━━━━━━━━━━━━━━━━━━╯

╭━━〔 AI & TOOLS 〕━━╮
┃ .ai
┃ .translate
┃ .weather
┃ .bug
╰━━━━━━━━━━━━━━━━━━╯

╭━━━━━━━━━━━━━━━━━━╮
┃ 📢 *OUR WHATSAPP CHANNEL*
┃ ${config.CHANNEL_URL}
┃
┃ 👑 *SHAHZAD ZAKHMI 007*
╰━━━━━━━━━━━━━━━━━━╯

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
