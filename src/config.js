
require("dotenv").config();

function normalizeNumber(number = "") {
  return String(number).replace(/\D/g, "");
}

const config = {
  BOT_NAME: process.env.BOT_NAME || "SHAHZAD MD",

  OWNER_NAME:
    process.env.OWNER_NAME || "Shahzad Zakhmi 007",

  DASHBOARD_NAME:
    process.env.DASHBOARD_NAME || "SHAHZAD MD",

  PREFIX: process.env.BOT_PREFIX || ".",

  VERSION: process.env.BOT_VERSION || "007 V2.0",

  OWNER_NUMBER: normalizeNumber(
    process.env.OWNER_NUMBER || ""
  ),

  DEFAULT_MODE:
    (process.env.DEFAULT_MODE || "PUBLIC").toUpperCase(),

  TIMEZONE:
    process.env.TIMEZONE || "Asia/Karachi",

  // OFFICIAL WHATSAPP CHANNEL
  CHANNEL_URL:
    process.env.OFFICIAL_CHANNEL_URL ||
    "https://whatsapp.com/channel/0029Vb9kgmeld7nQ2BCcte22",

  CHANNEL_JID:
    process.env.CHANNEL_JID ||
    "120363412390960714@newsletter",

  // BOT PROFILE PICTURE
  DP_URL:
    process.env.OFFICIAL_DP_URL || "",

  // SESSION
  SESSION_ID:
    process.env.SESSION_ID || "",

  // SERVER
  PORT:
    Number(process.env.PORT || 3000),

  LOG_LEVEL:
    process.env.LOG_LEVEL || "info"
};

module.exports = config;
