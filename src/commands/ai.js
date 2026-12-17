
const axios = require("axios");

async function aiCommand({ args = [], reply }) {
  const question = args.join(" ").trim();

  if (!question) {
    return reply("🤖 اپنا سوال لکھیں۔ مثال: .ai پاکستان کی تاریخ بتاؤ");
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return reply("⚠️ OPENAI_API_KEY ابھی .env میں سیٹ نہیں ہے۔");
  }

  try {
    await reply("🤖 AI آپ کے سوال کا جواب تیار کر رہا ہے...");

    const response = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "You are Shahzad MD Bot's helpful assistant. Reply clearly and concisely in the user's language."
          },
          {
            role: "user",
            content: question
          }
        ],
        temperature: 0.7,
        max_tokens: 1000
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        timeout: 60000
      }
    );

    const answer =
      response.data.choices?.[0]?.message?.content;

    if (!answer) {
      return reply("❌ AI سے جواب موصول نہیں ہوا۔");
    }

    await reply("🤖 *SHAHZAD MD AI*\n\n" + answer);

  } catch (error) {
    console.error("AI Error:", error.response?.data || error.message);
    await reply("❌ AI سروس میں مسئلہ ہے۔ API Key اور انٹرنیٹ چیک کریں۔");
  }
}

module.exports = aiCommand;
