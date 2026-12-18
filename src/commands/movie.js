const axios = require("axios");

async function movieCommand({ args = [], reply }) {
  const query = args.join(" ").trim();

  if (!query) {
    return reply(
      "🎬 Write the movie name.\n" +
      "Example: .movie Avatar"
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
      `🔎 Name: ${query}\n\n` +
      `▶️ Where to watch legally:\n${watchUrl}\n\n` +
      `🎞️ Official trailer:\n${trailerUrl}\n\n` +
      `OMDB_API_KEY is required for movie details.`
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
        `❌ "${query}" was not found.\n\n` +
        `Search again:\n${watchUrl}`
      );
    }

    return reply(
      `🎬 *${movie.Title || query}* (${movie.Year || "N/A"})\n\n` +
      `⭐ IMDb: ${movie.imdbRating || "N/A"}\n` +
      `🎭 Genre: ${movie.Genre || "N/A"}\n` +
      `🎥 Director: ${movie.Director || "N/A"}\n` +
      `👥 Cast: ${movie.Actors || "N/A"}\n\n` +
      `📖 ${movie.Plot || "No description available."}\n\n` +
      `▶️ Legal watch options:\n${watchUrl}\n\n` +
      `🎞️ Official trailer:\n${trailerUrl}`
    );
  } catch (error) {
    console.error("Movie search error:", error.response?.data || error.message);
    return reply("❌ Movie information could not be retrieved. Try again later.");
  }
}

module.exports = movieCommand;
