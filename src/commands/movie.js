const axios = require("axios");

const USER_AGENT = "SHAHZAD-MD-Bot/2.1 (movie lookup)";

async function wikipediaMovie(query) {
  const search = await axios.get("https://en.wikipedia.org/w/api.php", {
    params: {
      action: "query",
      list: "search",
      srsearch: `${query} film movie`,
      srlimit: 1,
      format: "json"
    },
    headers: { "User-Agent": USER_AGENT },
    timeout: 12000
  });

  const title = search.data?.query?.search?.[0]?.title;
  if (!title) return null;

  const summary = await axios.get(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    { headers: { "User-Agent": USER_AGENT }, timeout: 12000 }
  );

  const data = summary.data || {};
  return {
    title: data.title || title,
    year: data.description || "Year not listed",
    plot: data.extract || "No public summary available.",
    page: data.content_urls?.desktop?.page ||
      `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`
  };
}

async function movieCommand({ args = [], reply }) {
  const query = args.join(" ").trim();
  if (!query) {
    return reply("🎬 Movie name لکھیں۔ مثال: .movie Pushpa");
  }

  const watchUrl = `https://www.justwatch.com/pk/search?q=${encodeURIComponent(query)}`;
  const trailerUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " official trailer")}`;
  const apiKey = process.env.OMDB_API_KEY;

  try {
    if (apiKey) {
      const response = await axios.get("https://www.omdbapi.com/", {
        params: { apikey: apiKey, t: query, plot: "short" },
        timeout: 15000
      });
      const movie = response.data;
      if (movie.Response !== "False") {
        return reply(
          `🎬 *${movie.Title || query}* (${movie.Year || "N/A"})\n\n` +
          `⭐ IMDb: ${movie.imdbRating || "N/A"}\n` +
          `🎭 Genre: ${movie.Genre || "N/A"}\n` +
          `🎥 Director: ${movie.Director || "N/A"}\n` +
          `👥 Cast: ${movie.Actors || "N/A"}\n\n` +
          `📖 ${movie.Plot || "No description available."}\n\n` +
          `▶️ Legal watch search: ${watchUrl}\n🎞️ Trailer: ${trailerUrl}`
        );
      }
    }

    // A no-key fallback returns actual title and synopsis instead of only a URL.
    const movie = await wikipediaMovie(query);
    if (!movie) {
      return reply(
        `❌ *${query}* کی معلومات نہیں ملیں۔\n\n` +
        `🔎 Search: ${watchUrl}\n🎞️ Trailer: ${trailerUrl}`
      );
    }

    return reply(
      `🎬 *${movie.title}*\n` +
      `📅 ${movie.year}\n\n` +
      `📖 ${movie.plot}\n\n` +
      `📚 معلومات: ${movie.page}\n` +
      `▶️ Legal watch search: ${watchUrl}\n` +
      `🎞️ Trailer: ${trailerUrl}\n\n` +
      `_نوٹ: OMDB_API_KEY لگانے سے IMDb rating، cast اور director بھی مل سکتے ہیں۔_`
    );
  } catch (error) {
    console.error("Movie search error:", error.response?.data || error.message);
    return reply(
      `❌ مووی کی معلومات ابھی حاصل نہیں ہو سکیں۔\n\n` +
      `🔎 Search: ${watchUrl}\n🎞️ Trailer: ${trailerUrl}`
    );
  }
}

module.exports = movieCommand;
