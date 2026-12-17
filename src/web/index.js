
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const healthRoutes = require("./routes/health");
const pairingRoutes = require("./routes/pairing");
const dashboardRoutes = require("./routes/dashboard");
const settingsRoutes = require("./routes/settings");

const {
  startPairingEvents,
  closePairingEvents
} = require("./services/pairing-events");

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
app.use(pairingRoutes);
app.use(dashboardRoutes);
app.use(settingsRoutes);

const publicDirectory = path.join(__dirname, "../../public");

app.use(express.static(publicDirectory));

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 3000);

let server;
let shuttingDown = false;

async function startServer() {
  await startPairingEvents();

  server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`SHAHZAD MD Web Server running on port ${PORT}`);
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;
  console.log(`Stopping web server: ${signal}`);

  try {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }

    await closePairingEvents();

    const redis = require("../queue/redis");
    const { closeDatabase } = require("../db/pool");
    const { closeQueues } = require("../queue/queues");

    await closeQueues();
    await redis.quit();
    await closeDatabase();

    console.log("Web server shutdown complete.");
    process.exit(0);
  } catch (error) {
    console.error("Shutdown error:", error.message);
    process.exit(1);
  }
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", error => {
  console.error("Unhandled rejection:", error);
});

startServer().catch(error => {
  console.error("Web server startup failed:", error.message);
  process.exit(1);
});
