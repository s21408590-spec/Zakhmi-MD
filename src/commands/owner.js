const config = require('../config');
const { getMode } = require('../store');
const os = require('os');
const fs = require('fs');
const path = require('path');

const OWNER_VOICE = path.join(__dirname, 'media', 'me', 'AUD-20261212-WA0051.mp3');

async function ownerCommand({ args = [], isOwner, reply, sock, chat, msg }) {
  if (!isOwner) return reply('⛔ یہ کمانڈ صرف بوٹ اونر استعمال کر سکتا ہے۔');
  const command = String(args[0] || 'voice').toLowerCase();

  if (command === 'status') {
    const memory = process.memoryUsage();
    return reply(
      '╭─〔 👑 OWNER STATUS 〕\n' +
      `│ 🤖 Bot: ${config.BOT_NAME}\n` +
      `│ 👑 Owner: ${config.OWNER_NAME}\n` +
      `│ 🌐 Mode: ${getMode()}\n` +
      `│ 📦 Version: ${config.VERSION}\n` +
      `│ 💻 Platform: ${os.platform()}\n` +
      `│ 🧠 RAM: ${(memory.rss / 1024 / 1024).toFixed(1)} MB\n` +
      '╰────────────'
    );
  }

  if (command === 'health') {
    return reply(`✅ SHAHZAD MD HEALTH\nNode: ${process.version}\nMode: ${getMode()}\nUptime: ${Math.floor(process.uptime())} seconds`);
  }

  if (command === 'help') {
    return reply('👑 OWNER COMMANDS\n.owner\n.owner status\n.owner health');
  }

  if (fs.existsSync(OWNER_VOICE)) {
    await sock.sendMessage(chat, {
      audio: fs.readFileSync(OWNER_VOICE),
      mimetype: 'audio/mpeg',
      ptt: false
    }, { quoted: msg });
  } else {
    await reply('👑 Owner voice file not found. Check src/commands/media/me/AUD-20261212-WA0051.mp3');
  }
}

module.exports = ownerCommand;
