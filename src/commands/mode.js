
const { setMode, getMode } = require("../store");

async function modeCommand({ args, isOwner, reply }) {
  if (!isOwner) {
    return reply("⛔ Only the bot owner can use this command.");
  }

  const requestedMode = String(args[0] || "").toLowerCase();

  if (requestedMode === "public") {
    setMode("PUBLIC");

    return reply(
      "🌍 *SHAHZAD MD BOT*\n\n" +
      "✅ Public mode is on.\n" +
      "All users can now use the bot."
    );
  }

  if (requestedMode === "private") {
    setMode("PRIVATE");

    return reply(
      "🔒 *SHAHZAD MD BOT*\n\n" +
      "✅ Private mode is on.\n" +
      "Only the bot owner can now use commands."
    );
  }

  return reply(
    "⚙️ *MODE SETTINGS*\n\n" +
    "`.mode public` — Public Mode\n" +
    "`.mode private` — Private Mode\n\n" +
    `Current mode: *${getMode()}*`
  );
}

module.exports = modeCommand;
