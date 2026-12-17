
require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");

const connectWhatsApp = require("./connection");
const messageHandler = require("./handlers/message");
const config = require("./config");
const store = require("./store");
const logger = require("./utils/logger");

const app = express();

let server;
let isShuttingDown = false;
const pairingAttempts = new Map();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "20kb" }));

// Website files
app.use(express.static(path.join(__dirname, "../public")));

function passwordMatches(received) {
  const expected = process.env.DASHBOARD_PASSWORD || "";

  if (!expected || typeof received !== "string") return false;

  const a = Buffer.from(received);
  const b = Buffer.from(expected);

  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function pairingRateLimit(req, res, next) {
  const key = req.ip || "unknown";
  const now = Date.now();
  const record = pairingAttempts.get(key);

  if (record && now - record.startedAt < 15 * 60 * 1000) {
    if (record.count >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please wait 15 minutes."
      });
    }

    record.count += 1;
  } else {
    pairingAttempts.set(key, {
      startedAt: now,
      count: 1
    });
  }

  next();
}

// Public bot status
app.get("/api/status", (req, res) => {
  res.json({
    bot: config.BOT_NAME,
    version: config.VERSION,
    mode: store.getMode(),
    whatsapp: connectWhatsApp.getConnectionStatus(),
    paired: connectWhatsApp.isPaired()
  });
});

// Protected pairing code request
app.post("/api/pair", pairingRateLimit, async (req, res) => {
  try {
    const { phoneNumber, password } = req.body || {};

    if (!passwordMatches(password)) {
      return res.status(401).json({
        success: false,
        message: "Incorrect dashboard password."
      });
    }

    const number = String(phoneNumber || "").replace(/\D/g, "");

    if (!/^[1-9][0-9]{7,14}$/.test(number)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid phone number with country code, digits only."
      });
    }

    if (connectWhatsApp.isPaired()) {
      return res.status(409).json({
        success: false,
        message: "Bot is already paired with a WhatsApp account."
      });
    }

    const code = await connectWhatsApp.requestPairingCode(number);

    logger.info("A WhatsApp pairing code was requested.");

    return res.json({
      success: true,
      code,
      message: "Enter this code in WhatsApp Linked Devices."
    });

  } catch (error) {
    logger.error("Pairing code request failed", {
      error: error.message
    });

    return res.status(500).json({
      success: false,
      message: error.message || "Could not create pairing code."
    });
  }
});

// Railway health check: HTTP service health, not WhatsApp pairing state
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    whatsapp: connectWhatsApp.getConnectionStatus()
  });
});

function attachSocketEvents(socket) {
  socket.ev.on("messages.upsert", async (update) => {
    try {
      await messageHandler(socket, update);
    } catch (error) {
      logger.error("Message handler error", {
        error: error.stack || error.message
      });
    }
  });
}

async function startServer() {
  return new Promise((resolve, reject) => {
    server = app.listen(config.PORT, "0.0.0.0", () => {
      logger.info(`SHAHZAD MD website listening on port ${config.PORT}`);
      resolve();
    });

    server.once("error", reject);
  });
}

async function startBot() {
  await startServer();
  await connectWhatsApp(attachSocketEvents);

  logger.info(`${config.BOT_NAME} startup completed.`);
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.warn(`Shutting down: ${signal}`);

  connectWhatsApp.stopWhatsApp();

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  process.exit(0);
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (error) => {
  logger.error("Unhandled rejection", {
    error: error?.stack || String(error)
  });
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception", {
    error: error.stack || error.message
  });

  shutdown("UNCAUGHT_EXCEPTION");
});

startBot().catch((error) => {
  logger.error("Startup failed", {
    error: error.stack || error.message
  });
});
