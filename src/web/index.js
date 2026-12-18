
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const { migrateDatabase } = require("../db/migrate");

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

app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: "draft-8",
  legacyHeaders: false
}));

app.use(healthRoutes);
app.use(pairingRoutes);
app.use(dashboardRoutes);
app.use(settingsRoutes);

app.use(express.static(
  path.join(__dirname, "../../public")
));

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 3000);

let server;

async function startServer() {
  await migrateDatabase();
  await startPairingEvents();

  server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`SHAHZAD MD running on port ${PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`Shutdown: ${signal}`);

  try {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }

    await closePairingEvents();

    const redis = require("../queue/redis");
    const { closeQueues } = require("../queue/queues");
    const { closeDatabase } = require("../db/pool");

    await closeQueues();
    await redis.quit();
    await closeDatabase();

    process.exit(0);
  } catch (error) {
    console.error("Shutdown error:", error.message);
    process.exit(1);
  }
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

startServer().catch(error => {
  console.error("Startup failed:", error);
  process.exit(1);
});
