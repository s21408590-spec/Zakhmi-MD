const config = require("../config");
const os = require("os");

function fmtUptime(value) {
  const s = Math.max(0, Math.floor(value || 0));
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}
function category(title, rows) {
  return [`╭─〔 ${title} 〕`, ...rows.map(x => `│ ${x}`), "╰────────────"].join("\n");
}
async function menuCommand({ sock, chat, reply, settings, commandCount }) {
  const p = settings?.prefix || config.PREFIX || ".";
  const name = settings?.bot_name || config.BOT_NAME || "SHAHZAD ZAKHMI 007";
  const time = new Intl.DateTimeFormat("en-PK", { timeZone: config.TIMEZONE || "Asia/Karachi", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date());
  const text = [
    `⚡👑 *${name}* 👑⚡`,
    `🤖 Bot: ${name}  |  👑 Owner: ${config.OWNER_NAME || "SHAHZAD MD"}`,
    `⏱️ Uptime: ${fmtUptime(process.uptime())}  |  📚 Commands: ${commandCount || 0}`,
    `🌐 Mode: ${String(settings?.bot_mode || config.DEFAULT_MODE || "PUBLIC").toUpperCase()}  |  🕒 ${time}`,
    "",
    category("🌟 GENERAL", [`📖 ${p}menu`, `🏓 ${p}ping`, `🟢 ${p}alive`, `👤 ${p}me`, `🕒 ${p}time`, `📅 ${p}date`]),
    category("👥 GROUP", [`🏷️ ${p}tagall`, `🙈 ${p}hidetag`, `👮 ${p}admins`, `ℹ️ ${p}groupinfo`, `🥾 ${p}kick`, `⬆️ ${p}promote`, `⬇️ ${p}demote`]),
    category("🛡️ PROTECTION", [`🔗 ${p}antilink on/off`, `👋 ${p}welcome on/off`, `💗 ${p}react on/off`]),
    category("🎨 MEDIA", [`🖼️ ${p}s`, `🔊 ${p}soundsticker`, `📎 ${p}media`, `🎵 ${p}play song name`, `🎬 ${p}play video name`, `🍿 ${p}movie name`]),
    category("🎉 FUN & TEXT", [`😄 ${p}joke`, `✒️ ${p}shayari`, `💬 ${p}quote`, `🧠 ${p}fact`, `🎲 ${p}dice`, `🪙 ${p}coin`, `🔠 ${p}upper text`, `🔡 ${p}lower text`, `🔁 ${p}reverse text`]),
    "",
    "_مزید کمانڈز دیکھنے کے لیے WhatsApp کا Read more کھولیں۔_",
    config.CHANNEL_URL ? `📢 Channel: ${config.CHANNEL_URL}` : ""
  ].filter(Boolean).join("\n");
  await reply(text);
}
module.exports = menuCommand;
