const fs = require('fs');
const path = require('path');

// Audio files belong in: src/commands/media/me/
const AUDIO_DIR = path.join(__dirname, 'media', 'me');
const RESERVED = new Set([
  'AUD-20261212-WA0051.mp3', // .owner voice
  'AUD-20261212-WA0052.mp3', // .menu voice
  'PTT-20261215-WA0015.opus' // .love voice
]);

function listVoiceFiles() {
  if (!fs.existsSync(AUDIO_DIR)) return [];
  return fs.readdirSync(AUDIO_DIR)
    .filter(name => /\.(opus|mp3|m4a|ogg)$/i.test(name))
    .filter(name => !RESERVED.has(name))
    .map(name => path.join(AUDIO_DIR, name))
    .filter(file => fs.statSync(file).isFile());
}

async function meCommand({ sock, chat, msg, reply }) {
  const files = listVoiceFiles();
  if (!files.length) {
    return reply('🎙️ Voice files not found. Add your .opus/.mp3 files inside src/commands/media/me/');
  }

  // Pick a different voice from the previous one when possible.
  const previous = meCommand.lastFile;
  const choices = files.length > 1 ? files.filter(file => file !== previous) : files;
  const selected = choices[Math.floor(Math.random() * choices.length)];
  meCommand.lastFile = selected;

  const ext = path.extname(selected).toLowerCase();
  const mimetype = ext === '.mp3' ? 'audio/mpeg' : ext === '.ogg' ? 'audio/ogg; codecs=opus' : 'audio/ogg; codecs=opus';
  await sock.sendMessage(chat, {
    audio: fs.readFileSync(selected),
    mimetype,
    ptt: ext !== '.mp3'
  }, { quoted: msg });
}

async function loveCommand({ sock, chat, msg, reply }) {
  const file = path.join(AUDIO_DIR, 'PTT-20261215-WA0015.opus');
  if (!fs.existsSync(file)) {
    return reply('❤️ Love voice not found: add PTT-20261215-WA0015.opus inside src/commands/media/me/');
  }

  const mentioned = msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  const quotedParticipant = msg?.message?.extendedTextMessage?.contextInfo?.participant;
  const target = mentioned[0] || quotedParticipant;
  const number = target ? String(target).split('@')[0].split(':')[0] : '';
  const caption = number
    ? `❤️ @${number}\nتمہارے لیے ایک پیارا سا پیغام۔`
    : '❤️ کسی ممبر کو @mention کریں یا اس کے میسج پر reply کرکے .love لکھیں۔';

  if (!target) return reply(caption);
  await sock.sendMessage(chat, {
    text: caption,
    mentions: [target]
  }, { quoted: msg });
  await sock.sendMessage(chat, {
    audio: fs.readFileSync(file),
    mimetype: 'audio/ogg; codecs=opus',
    ptt: true,
    mentions: [target]
  }, { quoted: msg });
}

module.exports = { meCommand, loveCommand };
