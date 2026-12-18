
const config = require("../config");
const { getMode } = require("../store");

async function pingCommand({ reply }) {
  const start = Date.now();

  await reply(
    "🏓 *PONG!*\n\n" +
    "✅ Shahzad MD Bot is online.\n" +
    `⚡ Status: Active\n` +
    `🌐 Mode: ${getMode()}\n` +
    `🤖 Bot: ${config.BOT_NAME}\n` +
    `📦 Version: ${config.VERSION}\n` +
    `🕒 Timezone: ${config.TIMEZONE}\n` +
    `⏱️ Check: ${Date.now() - start} ms`
  );
}

module.exports = pingCommand;
