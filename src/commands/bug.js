
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(process.cwd(), "data");
const REPORT_FILE = path.join(DATA_DIR, "bug-reports.jsonl");

async function bugCommand({ args = [], sender, reply }) {
  const report = args.join(" ").trim();

  if (!report) {
    return reply(
      "🐞 *BUG REPORT*\n\n" +
      "مسئلے کی تفصیل لکھیں:\n" +
      ".bug menu command is not working"
    );
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const record = {
      id: Date.now(),
      sender: String(sender || "unknown"),
      report,
      date: new Date().toISOString(),
      status: "NEW"
    };

    fs.appendFileSync(
      REPORT_FILE,
      JSON.stringify(record) + "\n",
      "utf8"
    );

    await reply(
      "✅ *BUG REPORT RECEIVED*\n\n" +
      "آپ کی رپورٹ محفوظ ہوگئی ہے۔\n" +
      `🆔 Report ID: ${record.id}\n` +
      "📌 Status: NEW\n\n" +
      "شکریہ!"
    );

  } catch (error) {
    console.error("Bug Report Error:", error);
    await reply("❌ رپورٹ محفوظ نہیں ہو سکی۔");
  }
}

module.exports = bugCommand;
