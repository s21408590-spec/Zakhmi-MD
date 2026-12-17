
const config = require("../config");

function normalizeNumber(number = "") {
  return String(number).replace(/\D/g, "");
}

function isOwner(number = "") {
  const sender = normalizeNumber(number);
  const owner = normalizeNumber(config.OWNER_NUMBER);

  return Boolean(owner && sender === owner);
}

function getText(message) {
  if (!message) return "";

  return (
    message.conversation ||
    message.extendedTextMessage?.text ||
    message.imageMessage?.caption ||
    message.videoMessage?.caption ||
    message.documentMessage?.caption ||
    message.buttonsResponseMessage?.selectedButtonId ||
    message.listResponseMessage?.singleSelectReply?.selectedRowId ||
    message.templateButtonReplyMessage?.selectedId ||
    ""
  ).trim();
}

function getMessageType(message) {
  if (!message) return "unknown";

  if (message.imageMessage) return "image";
  if (message.videoMessage) return "video";
  if (message.audioMessage) return "audio";
  if (message.documentMessage) return "document";
  if (message.stickerMessage) return "sticker";
  if (message.conversation || message.extendedTextMessage) {
    return "text";
  }

  return "unknown";
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}

function getPrefix() {
  return config.PREFIX || ".";
}

module.exports = {
  normalizeNumber,
  isOwner,
  getText,
  getMessageType,
  formatUptime,
  getPrefix
};
