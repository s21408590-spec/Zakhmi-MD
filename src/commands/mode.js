
const { setMode, getMode } = require("../store");

async function modeCommand({ args, isOwner, reply }) {
  if (!isOwner) {
    return reply("⛔ یہ کمانڈ صرف بوٹ کا مالک استعمال کر سکتا ہے۔");
  }

  const requestedMode = String(args[0] || "").toLowerCase();

  if (requestedMode === "public") {
    setMode("PUBLIC");

    return reply(
      "🌍 *SHAHZAD MD BOT*\n\n" +
      "✅ Public Mode آن ہو گیا ہے۔\n" +
      "اب تمام صارفین بوٹ استعمال کر سکتے ہیں۔"
    );
  }

  if (requestedMode === "private") {
    setMode("PRIVATE");

    return reply(
      "🔒 *SHAHZAD MD BOT*\n\n" +
      "✅ Private Mode آن ہو گیا ہے۔\n" +
      "اب صرف بوٹ کا مالک کمانڈز استعمال کر سکتا ہے۔"
    );
  }

  return reply(
    "⚙️ *MODE SETTINGS*\n\n" +
    "`.mode public` — Public Mode\n" +
    "`.mode private` — Private Mode\n\n" +
    `موجودہ موڈ: *${getMode()}*`
  );
}

module.exports = modeCommand;
