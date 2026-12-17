
const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const path = require("path");
const fs = require("fs");
const pino = require("pino");

const logger = require("./utils/logger");

const SESSION_DIR = path.join(process.cwd(), "data", "session");

let currentSocket = null;
let reconnectTimer = null;
let isConnecting = false;
let shouldReconnect = true;

fs.mkdirSync(SESSION_DIR, { recursive: true });

async function connectWhatsApp() {
  if (isConnecting) {
    return currentSocket;
  }

  isConnecting = true;

  try {
    const { state, saveCreds } =
      await useMultiFileAuthState(SESSION_DIR);

    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      printQRInTerminal: false,
      browser: ["SHAHZAD-MD", "Chrome", "1.0.0"],
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false
    });

    currentSocket = sock;

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", (update) => {
      const { connection, lastDisconnect } = update;

      if (connection === "connecting") {
        logger.info("WhatsApp connecting...");
      }

      if (connection === "open") {
        logger.info("WhatsApp connected!");
      }

      if (connection === "close") {
        const statusCode =
          lastDisconnect?.error?.output?.statusCode;

        const loggedOut =
          statusCode === DisconnectReason.loggedOut;

        logger.warn("WhatsApp connection closed", {
          statusCode,
          loggedOut
        });

        currentSocket = null;

        if (loggedOut) {
          shouldReconnect = false;
          logger.error(
            "WhatsApp logged out. Delete old session and pair again."
          );
          return;
        }

        if (shouldReconnect) {
          scheduleReconnect();
        }
      }
    });

    return sock;
  } catch (error) {
    logger.error("WhatsApp connection error", {
      error: error.stack || error.message
    });

    scheduleReconnect();
    throw error;
  } finally {
    isConnecting = false;
  }
}

function scheduleReconnect() {
  if (!shouldReconnect || reconnectTimer) return;

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;

    try {
      logger.info("Reconnecting WhatsApp...");
      await connectWhatsApp();
    } catch (error) {
      logger.error("Reconnect failed", {
        error: error.message
      });
    }
  }, 5000);
}

function stopWhatsApp() {
  shouldReconnect = false;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  if (currentSocket?.ws) {
    currentSocket.ws.close();
  }

  currentSocket = null;
}

module.exports = connectWhatsApp;
module.exports.stopWhatsApp = stopWhatsApp;
