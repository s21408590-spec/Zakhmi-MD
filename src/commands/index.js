const config = require('../config');
const ping = require('./ping');
const menu = require('./menu');
const owner = require('./owner');
const group = require('./group');
const sticker = require('./sticker');
const media = require('./media');
const music = require('./music');
const movie = require('./movie');
const ai = require('./ai');
const bug = require('./bug');
const { meCommand, loveCommand } = require('./me');
const { updateSettings } = require('../db/repositories/settings');

const commands = { ping, menu, owner, group, sticker, media, music, movie, ai, bug, me: meCommand, love: loveCommand };
const groupCommands = ['tagall', 'hidetag', 'admins', 'groupinfo', 'kick', 'promote', 'demote', 'mute', 'unmute'];
const aliases = {
  p: 'ping', m: 'menu', help: 'menu', alive: 'ping',
  sound: 'soundsticker', simage: 'sticker', s: 'sticker', as: 'soundsticker',
  play: 'music', song: 'music', video: 'music', playvideo: 'music', playaudio: 'music', audio: 'music'
};
const REACTION = {
  menu: '👑', ping: '🏓', alive: '💚', mode: '⚙️', owner: '👑', status: '📊', health: '🩺',
  tagall: '📣', hidetag: '🫥', admins: '👮', groupinfo: 'ℹ️', kick: '🥾', promote: '⬆️', demote: '⬇️', mute: '🔇', unmute: '🔊',
  sticker: '🖼️', soundsticker: '🔊', media: '🗂️', mediainfo: 'ℹ️', music: '🎵', movie: '🍿', ai: '🧠', bug: '🐞', me: '🎤', love: '❤️'
};
async function react(context, name) {
  const { sock, chat, msg } = context;
  const emoji = REACTION[name];
  if (!emoji || !sock || !chat || !msg?.key?.id) return;
  try { await sock.sendMessage(chat, { react: { text: emoji, key: msg.key } }); }
  catch (error) { console.warn('Command reaction failed:', error.message); }
}
async function handleMode(context, args) {
  const { isOwner, visitorId, settings, reply } = context;
  if (!isOwner) return reply('⛔ This command can only be used from your own linked WhatsApp account.');
  const requestedMode = String(args[0] || '').toLowerCase();
  if (!['public', 'private'].includes(requestedMode)) return reply(`⚙️ MODE SETTINGS\n\n.mode public\n.mode private\n\nCurrent mode: ${settings?.bot_mode || 'public'}`);
  if (!visitorId) return reply('❌ Your session information is not available.');
  try {
    await updateSettings(visitorId, { bot_mode: requestedMode });
    return reply(requestedMode === 'public' ? '🌍 Public mode is on.' : '🔒 Private mode is on.');
  } catch (error) { console.error('Mode update error:', error.message); return reply('❌ The mode could not be saved. Please try again.'); }
}
async function handleCommand(context) {
  const { text, reply } = context;
  const prefix = context.prefix || config.PREFIX || '.';
  if (!text || !text.startsWith(prefix)) return false;
  const parts = text.trim().slice(prefix.length).trim().split(/\s+/).filter(Boolean);
  const input = (parts.shift() || '').toLowerCase();
  const args = parts;
  const name = aliases[input] || input;
  if (!name) return false;
  try {
    if (name === 'ping') await ping(context);
    else if (name === 'mode') await handleMode(context, args);
    else if (name === 'menu') await menu(context);
    else if (name === 'me') await meCommand(context);
    else if (name === 'love') await loveCommand(context);
    else if (['owner', 'status', 'health'].includes(name)) await owner({ ...context, args: name === 'owner' ? args : [name, ...args] });
    else if (groupCommands.includes(name)) await group({ ...context, command: name, args });
    else if (['sticker', 'soundsticker'].includes(name)) await sticker({ ...context, command: name });
    else if (['media', 'mediainfo'].includes(name)) await media({ ...context, command: name });
    else if (name === 'music') {
      let mediaMode = 'audio';
      const mediaArgs = [...args];
      if (input === 'video' || input === 'playvideo' || (input === 'play' && String(mediaArgs[0] || '').toLowerCase() === 'video')) {
        mediaMode = 'video';
        if (String(mediaArgs[0] || '').toLowerCase() === 'video') mediaArgs.shift();
        if (String(mediaArgs[0] || '').toLowerCase() === 'song') mediaArgs.shift();
      } else {
        if (['play', 'song', 'playaudio', 'audio'].includes(input) && String(mediaArgs[0] || '').toLowerCase() === 'song') mediaArgs.shift();
        if (String(mediaArgs[0] || '').toLowerCase() === 'audio') mediaArgs.shift();
      }
      await music({ ...context, args: mediaArgs, mediaMode });
    }
    else if (name === 'movie') await movie({ ...context, args });
    else if (name === 'ai') await ai({ ...context, args });
    else if (name === 'bug') await bug({ ...context, args });
    else return false;
    await react(context, name);
    return true;
  } catch (error) {
    console.error('Command Error:', error);
    await reply('❌ Something went wrong while running the command.');
    return false;
  }
}
module.exports = { commands, aliases, handleCommand };
