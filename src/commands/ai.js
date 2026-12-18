
const axios = require("axios");

async function aiCommand({ args = [], reply }) {
  const question = args.join(" ").trim();

  if (!question) {
    return reply("🤖 Write your question. Example: .ai Tell me about the history of Pakistan");
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return reply("⚠️ OPENAI_API_KEY is not set yet.");
  }

  try {
    await reply("🤖 AI is preparing your answer...");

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
      return reply("❌ No answer was received from the AI.");
    }

    await reply("🤖 *SHAHZAD MD AI*\n\n" + answer);

  } catch (error) {
    console.error("AI Error:", error.response?.data || error.message);
    await reply("❌ The AI service has a problem. Check the API key and internet connection.");
  }
}

module.exports = aiCommand;
