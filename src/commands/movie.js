
const axios = require("axios");
const config = require("../config");

async function movieCommand({ args = [], reply }) {
  const query = args.join(" ").trim();

  if (!query) {
    return reply(
      "🎬 مووی کا نام لکھیں۔\nمثال: .movie Avatar"
    );
  }

  try {
    const apiKey = process.env.OMDB_API_KEY;

    if (!apiKey) {
      return reply(
        "⚠️ Movie Search API ابھی سیٹ نہیں ہے۔\n" +
        "اپنی .env فائل میں OMDB_API_KEY شامل کرنا ہوگا۔"
      );
    }

    const response = await axios.get(
      "https://www.omdbapi.com/",
      {
        params: {
          apikey: apiKey,
          t: query
        },
        timeout: 15000
      }
    );

    const movie = response.data;

    if (movie.Response === "False") {
      return reply("❌ اس نام کی مووی نہیں ملی۔");
    }

    const text =
      `🎬 *${movie.Title}*\n\n` +
      `📅 Year: ${movie.Year}\n` +
      `🎭 Genre: ${movie.Genre}\n` +
      `⭐ IMDb: ${movie.imdbRating}\n` +
      `🎥 Director: ${movie.Director}\n` +
      `👥 Actors: ${movie.Actors}\n\n` +
      `📖 Plot: ${movie.Plot}`;

    await reply(text);

  } catch (error) {
    console.error("Movie Error:", error);
    await reply("❌ مووی سرچ نہیں ہو سکی۔ دوبارہ کوشش کریں۔");
  }
}

module.exports = movieCommand;
