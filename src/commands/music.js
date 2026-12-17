
const axios = require("axios");

async function musicCommand({ args = [], reply }) {
  const query = args.join(" ").trim();

  if (!query) {
    return reply("🎵 گانے کا نام لکھیں۔ مثال: .play song name");
  }

  try {
    await reply(
      `🔎 *Music Search*\n\n` +
      `🎵 Search: ${query}\n\n` +
      "گانے کی تلاش کے لیے Music API درکار ہے۔\n" +
      "API ابھی منسلک نہیں، اس لیے کوئی فرضی ڈاؤن لوڈ لنک نہیں دیا جائے گا۔"
    );
  } catch (error) {
    console.error("Music Error:", error);
    await reply("❌ میوزک سرچ میں مسئلہ آگیا۔");
  }
}

module.exports = musicCommand;
