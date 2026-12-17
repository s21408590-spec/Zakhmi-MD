
require("dotenv").config();

function required(name, fallback = "") {
  return process.env[name]?.trim() || fallback;
}

function normalizeNumber(number) {
  return String(number || "").replace(/\D/g, "");
}

const config = {
  BOT_NAME: required("BOT_NAME", "SHAHZAD MD"),
  OWNER_NAME: required("OWNER_NAME", "Shahzad Zakhmi 007"),
  PREFIX: required("BOT_PREFIX", "."),
  VERSION: required("BOT_VERSION", "1.0.0"),

  OWNER_NUMBER: normalizeNumber(
    required("OWNER_NUMBER")
  ),

  DEFAULT_MODE: required("DEFAULT_MODE", "PUBLIC").toUpperCase(),

  TIMEZONE: required("TIMEZONE", "Asia/Karachi"),

  CHANNEL_URL: required("OFFICIAL_CHANNEL_URL"),
  CHANNEL_JID: required("CHANNEL_JID"),

  DP_URL: required("OFFICIAL_DP_URL"),

  SESSION_ID: required("SESSION_ID"),

  PORT: Number(required("PORT", "3000"))
};

if (!["PUBLIC", "PRIVATE"].includes(config.DEFAULT_MODE)) {
  config.DEFAULT_MODE = "PUBLIC";
}

if (!Number.isInteger(config.PORT) || config.PORT < 1 || config.PORT > 65535) {
  config.PORT = 3000;
}

module.exports = config;
