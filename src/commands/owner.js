
const config = require("../config");
const { getMode } = require("../store");
const os = require("os");

async function ownerCommand({ args = [], sender, isOwner, settings, reply }) {
  if (!isOwner) {
    await reply("❌ This command is only for the bot owner.");
    return;
  }

  const command = (args[0] || "help").toLowerCase();

  if (command === "status") {
    const memory = process.memoryUsage();

    await reply(
      "╭━━〔 OWNER STATUS 〕━━╮\n" +
      `🤖 Bot: ${config.BOT_NAME}\n` +
      `👑 Owner: ${config.OWNER_NAME}\n` +
      `🌐 Mode: ${String(settings?.bot_mode || getMode()).toUpperCase()}\n` +
      `📦 Version: ${config.VERSION}\n` +
      `💻 Platform: ${os.platform()}\n` +
      `🧠 RAM: ${(memory.rss / 1024 / 1024).toFixed(2)} MB\n` +
      "╰━━━━━━━━━━━━━━━━━━╯"
    );
    return;
  }

  if (command === "health") {
    await reply(
      "✅ *SHAHZAD-MD HEALTH CHECK*\n\n" +
      "Status: Running\n" +
      `Mode: ${String(settings?.bot_mode || getMode()).toUpperCase()}\n` +
      `Node.js: ${process.version}\n` +
      "Connection: Check bot logs"
    );
    return;
  }

  if (command === "help") {
    await reply(
      "╭━━〔 OWNER COMMANDS 〕━━╮\n" +
      "┃ .owner status\n" +
      "┃ .owner health\n" +
      "┃ .owner help\n" +
      "╰━━━━━━━━━━━━━━━━━━╯"
    );
    return;
  }

  await reply("❌ Unknown owner command. Type .owner help.");
}

module.exports = ownerCommand;
