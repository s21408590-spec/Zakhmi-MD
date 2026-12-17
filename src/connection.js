
const path = require("path");
const fs = require("fs");
const pino = require("pino");

const logger = require("./utils/logger");

const SESSION_DIR = path.join(process.cwd(), "data", "session");

fs.mkdirSync(SESSION_DIR, { recursive: true });

let socket = null;
let reconnectTimer = null;
let connecting = false;
let reconnectEnabled = true;
let onNewSocket = null;
let baileys = null;
let soundCodecReady = false;
let connectionStatus = "starting";

async function loadBaileys() {
  if (!baileys) {
    baileys = await import("@whiskeysockets/baileys");
  }

  if (!soundCodecReady) {
    const soundSticker = await import("wa-sound-sticker");
    soundSticker.installSoundStickerCodec(baileys.proto);
    soundCodecReady = true;
  }

  return baileys;
}

async function connectWhatsApp(callback) {
  if (callback) onNewSocket = callback;

  if (connecting) return socket;
  if (!reconnectEnabled) return null;

  connecting = true;

  try {
    const {
      default: makeWASocket,
      useMultiFileAuthState,
      fetchLatestBaileysVersion,
      DisconnectReason
    } = await loadBaileys();

    const { state, saveCreds } =
      await useMultiFileAuthState(SESSION_DIR);

    const { version } = await fetchLatestBaileysVersion();

    const newSocket = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      printQRInTerminal: false,
      browser: ["SHAHZAD-MD", "Chrome", "1.0.0"],
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false
    });

    socket = newSocket;
    connectionStatus = "connecting";

    newSocket.ev.on("creds.update", saveCreds);

    newSocket.ev.on("connection.update", (update) => {
      if (update.connection === "connecting") {
        connectionStatus = "connecting";
      }

      if (update.connection === "open") {
        connectionStatus = "connected";
        logger.info("SHAHZAD MD connected to WhatsApp");
      }

      if (update.connection === "close") {
        connectionStatus = "disconnected";

        const statusCode =
          update.lastDisconnect?.error?.output?.statusCode;

        const loggedOut =
          statusCode === DisconnectReason.loggedOut;

        logger.warn("WhatsApp connection closed", {
          statusCode,
          loggedOut
        });

        if (socket === newSocket) socket = null;

        if (loggedOut) {
          reconnectEnabled = false;
          connectionStatus = "logged_out";
          logger.error("WhatsApp logged out. Pair again after clearing old session.");
          return;
        }

        scheduleReconnect();
      }
    });

    if (typeof onNewSocket === "function") {
      onNewSocket(newSocket);
    }

    return newSocket;

  } catch (error) {
    connectionStatus = "error";

    logger.error("WhatsApp connection error", {
      error: error.stack || error.message
    });

    scheduleReconnect();
    return null;

  } finally {
    connecting = false;
  }
}

function scheduleReconnect() {
  if (!reconnectEnabled || reconnectTimer) return;

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectWhatsApp();
  }, 5000);
}

async function requestPairingCode(phoneNumber) {
  if (!socket) {
    throw new Error("WhatsApp socket is not ready. Please try again shortly.");
  }

  if (socket.authState?.creds?.registered) {
    throw new Error("This WhatsApp session is already paired.");
  }

  if (typeof socket.requestPairingCode !== "function") {
    throw new Error("Pairing code is not supported by the installed Baileys version.");
  }

  return socket.requestPairingCode(phoneNumber);
}

function getConnectionStatus() {
  return connectionStatus;
}

function isPaired() {
  return Boolean(socket?.authState?.creds?.registered);
}

function stopWhatsApp() {
  reconnectEnabled = false;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  if (socket?.ws) socket.ws.close();

  socket = null;
  connectionStatus = "stopped";
}

module.exports = connectWhatsApp;
module.exports.requestPairingCode = requestPairingCode;
module.exports.getConnectionStatus = getConnectionStatus;
module.exports.isPaired = isPaired;
module.exports.stopWhatsApp = stopWhatsApp;
