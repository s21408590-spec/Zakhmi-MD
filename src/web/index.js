
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const healthRoutes = require("./routes/health");
const {
  notFoundHandler,
  errorHandler
} = require("./middleware/error-handler");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(helmet());
app.use(express.json({ limit: "20kb" }));

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: "draft-8",
    legacyHeaders: false
  })
);

app.use(healthRoutes);

const publicDirectory = path.join(__dirname, "../../public");
app.use(express.static(publicDirectory));

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 3000);

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`SHAHZAD MD Web Server running on port ${PORT}`);
});

async function shutdown(signal) {
  console.log(`Stopping web server: ${signal}`);

  server.close(async () => {
    try {
      const redis = require("../queue/redis");
      const { closeDatabase } = require("../db/pool");
      const { closeQueues } = require("../queue/queues");

      await closeQueues();
      await redis.quit();
      await closeDatabase();
    } catch (error) {
      console.error("Shutdown error:", error.message);
    }

    process.exit(0);
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", error);
});
