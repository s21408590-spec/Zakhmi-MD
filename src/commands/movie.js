const axios = require("axios");

async function movieCommand({ args = [], reply }) {
  const query = args.join(" ").trim();

  if (!query) {
    return reply(
      "🎬 فلم کا نام لکھیں۔\n" +
      "مثال: .movie Avatar"
    );
  }

  const watchUrl =
    `https://www.justwatch.com/pk/search?q=${encodeURIComponent(query)}`;
  const trailerUrl =
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " official trailer")}`;

  const apiKey = process.env.OMDB_API_KEY;

  if (!apiKey) {
    return reply(
      `🎬 *MOVIE SEARCH*\n\n` +
      `🔎 نام: ${query}\n\n` +
      `▶️ قانونی طور پر کہاں دستیاب ہے:\n${watchUrl}\n\n` +
      `🎞️ آفیشل ٹریلر:\n${trailerUrl}\n\n` +
      `فلم کی تفصیلات کے لیے OMDB_API_KEY درکار ہے۔`
    );
  }

  try {
    const response = await axios.get("https://www.omdbapi.com/", {
      params: { apikey: apiKey, t: query, plot: "short" },
      timeout: 15000
    });

    const movie = response.data;

    if (movie.Response === "False") {
      return reply(
        `❌ "${query}" نہیں ملی۔\n\n` +
        `دوبارہ تلاش کریں:\n${watchUrl}`
      );
    }

    return reply(
      `🎬 *${movie.Title || query}* (${movie.Year || "N/A"})\n\n` +
      `⭐ IMDb: ${movie.imdbRating || "N/A"}\n` +
      `🎭 Genre: ${movie.Genre || "N/A"}\n` +
      `🎥 Director: ${movie.Director || "N/A"}\n` +
      `👥 Cast: ${movie.Actors || "N/A"}\n\n` +
      `📖 ${movie.Plot || "تفصیل دستیاب نہیں۔"}\n\n` +
      `▶️ قانونی واچ آپشنز:\n${watchUrl}\n\n` +
      `🎞️ آفیشل ٹریلر:\n${trailerUrl}`
    );
  } catch (error) {
    console.error("Movie search error:", error.response?.data || error.message);
    return reply("❌ فلم کی معلومات حاصل نہیں ہو سکیں۔ کچھ دیر بعد کوشش کریں۔");
  }
}

module.exports = movieCommand;
