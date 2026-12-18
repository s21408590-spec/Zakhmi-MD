
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(process.cwd(), "data");
const REPORT_FILE = path.join(DATA_DIR, "bug-reports.jsonl");

async function bugCommand({ args = [], sender, reply }) {
  const report = args.join(" ").trim();

  if (!report) {
    return reply(
      "🐞 *BUG REPORT*\n\n" +
      "Describe the problem:\n" +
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
      "Your report has been saved.\n" +
      `🆔 Report ID: ${record.id}\n` +
      "📌 Status: NEW\n\n" +
      "Thank you!"
    );

  } catch (error) {
    console.error("Bug Report Error:", error);
    await reply("❌ The report could not be saved.");
  }
}

module.exports = bugCommand;
