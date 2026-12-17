
require("dotenv").config();

const express = require("express");
const QRCode = require("qrcode");

const connectWhatsApp = require("./connection");
const messageHandler = require("./handlers/message");
const config = require("./config");
const store = require("./store");
const logger = require("./utils/logger");

const app = express();

let sock = null;
let server = null;
let whatsappStatus = "starting";
let isShuttingDown = false;

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));

// Main health route
app.get("/", (req, res) => {
  res.status(200).json({
    bot: config.BOT_NAME,
    version: config.VERSION,
    status: whatsappStatus,
    mode: store.getMode()
  });
});

// Railway health check
app.get("/health", (req, res) => {
  const ready = whatsappStatus === "connected";

  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "starting",
    bot: config.BOT_NAME,
    whatsapp: whatsappStatus
  });
});

// Start HTTP server
function startServer() {
  return new Promise((resolve, reject) => {
    server = app.listen(config.PORT, "0.0.0.0", () => {
      logger.info(`HTTP server running on port ${config.PORT}`);
      resolve();
    });

    server.once("error", reject);
  });
}

// Attach WhatsApp events
function attachWhatsAppEvents(socket) {
  socket.ev.on("connection.update", async (update) => {
    if (update.qr) {
      try {
        const qr = await QRCode.toString(update.qr, {
          type: "terminal",
          small: true
        });

        console.log("\nScan this QR code using WhatsApp:\n");
        console.log(qr);
      } catch (error) {
        logger.error("QR generation failed", {
          error: error.message
        });
      }
    }

    if (update.connection === "connecting") {
      whatsappStatus = "connecting";
      logger.info("Connecting to WhatsApp...");
    }

    if (update.connection === "open") {
      whatsappStatus = "connected";
      logger.info("WhatsApp connected successfully!");
    }

    if (update.connection === "close") {
      whatsappStatus = "disconnected";
      logger.warn("WhatsApp connection closed");
    }
  });

  socket.ev.on("messages.upsert", async (update) => {
    try {
      await messageHandler(socket, update);
    } catch (error) {
      logger.error("Message processing failed", {
        error: error.stack || error.message
      });
    }
  });
}

// Start bot
async function startBot() {
  try {
    logger.info("================================");
    logger.info(`Starting ${config.BOT_NAME}`);
    logger.info(`Version: ${config.VERSION}`);
    logger.info("================================");

    await startServer();

    sock = await connectWhatsApp();

    attachWhatsAppEvents(sock);

    logger.info("SHAHZAD MD startup completed");
  } catch (error) {
    whatsappStatus = "error";

    logger.error("Bot startup failed", {
      error: error.stack || error.message
    });

    process.exitCode = 1;
  }
}

// Graceful shutdown
async function shutdown(signal) {
  if (isShuttingDown) return;

  isShuttingDown = true;
  whatsappStatus = "stopping";

  logger.warn(`Received ${signal}. Shutting down...`);

  try {
    if (sock?.ws) {
      sock.ws.close();
    }

    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }

    logger.info("Bot stopped safely");
    process.exit(0);
  } catch (error) {
    logger.error("Shutdown error", {
      error: error.message
    });

    process.exit(1);
  }
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (error) => {
  logger.error("Unhandled Promise Rejection", {
    error: error?.stack || String(error)
  });
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception", {
    error: error.stack || error.message
  });

  shutdown("UNCAUGHT_EXCEPTION");
});

startBot();
