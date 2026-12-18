const pino = require("pino");

const { createAuthStore } = require("./auth-store");

const {
  updateSessionStatus
} = require("../db/repositories/sessions");

const logger = pino({ level: "silent" });

// One live socket per session in this process. A second socket on the same
// credentials makes WhatsApp deliver every message to both, so every command
// would run twice.
const liveSockets = new Map();

function endSocket(socket) {
  try {
    socket.ev.removeAllListeners();
    socket.end(undefined);
  } catch (error) {
    console.error("Socket close error:", error.message);
  }
}

async function connectWhatsAppSession({
  sessionId,
  phoneNumber,
  workerId,
  onPairingCode,
  onMessage,
  onStatus
}) {
  if (!sessionId) {
    throw new Error("WhatsApp session ID is required.");
  }

  if (
    phoneNumber &&
    !/^[1-9][0-9]{7,14}$/.test(phoneNumber)
  ) {
    throw new Error("Invalid WhatsApp phone number.");
  }

  const baileys = await import("@whiskeysockets/baileys");

  const makeWASocket =
    baileys.default || baileys.makeWASocket;

  const DisconnectReason =
    baileys.DisconnectReason ||
    baileys.default?.DisconnectReason;

  if (typeof makeWASocket !== "function") {
    throw new Error(
      "Baileys socket function is unavailable."
    );
  }

  const auth = await createAuthStore(sessionId);

  const previous = liveSockets.get(sessionId);

  if (previous) {
    console.log(
      `Replacing existing socket for session ${sessionId}`
    );
    liveSockets.delete(sessionId);
    endSocket(previous);
  }

  const socket = makeWASocket({
    auth: auth.state,
    logger,

    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false,

    browser: [
      "SHAHZAD MD",
      "Chrome",
      "1.0.0"
    ]
  });

  liveSockets.set(sessionId, socket);

  let closed = false;
  let pairingRequested = false;
  let resolveClosed;

  const closedPromise = new Promise(resolve => {
    resolveClosed = resolve;
  });

  // Save WhatsApp authentication data.
  socket.ev.on("creds.update", async () => {
    try {
      await auth.saveCreds();
    } catch (error) {
      console.error(
        "Auth save failed:",
        error.message
      );
    }
  });

  // Receive incoming WhatsApp messages.
  socket.ev.on("messages.upsert", async (update) => {
    try {
      if (closed) return;

      if (!update || !Array.isArray(update.messages)) {
        return;
      }

      if (typeof onMessage !== "function") {
        return;
      }

      // Ignore historical sync messages.
      if (update.type !== "notify") {
        return;
      }

      await onMessage(update);

    } catch (error) {
      console.error(
        "Incoming message event error:",
        error.message
      );
    }
  });

  // Connection and pairing events.
  socket.ev.on("connection.update", async (update) => {
    try {
      if (
        update.qr &&
        phoneNumber &&
        !auth.state.creds.registered &&
        !pairingRequested
      ) {
        pairingRequested = true;

        try {
          const code = await socket.requestPairingCode(
            phoneNumber
          );

          if (typeof onPairingCode === "function") {
            await onPairingCode(code);
          }

        } catch (error) {
          pairingRequested = false;
          throw error;
        }
      }

      if (update.connection === "connecting") {
        await updateSessionStatus(
          sessionId,
          "connecting",
          workerId
        );

        if (typeof onStatus === "function") {
          await onStatus("connecting");
        }
      }

      if (update.connection === "open") {
        await updateSessionStatus(
          sessionId,
          "connected",
          workerId
        );

        if (typeof onStatus === "function") {
          await onStatus("connected");
        }
      }

      if (update.connection === "close") {
        closed = true;

        if (liveSockets.get(sessionId) === socket) {
          liveSockets.delete(sessionId);
        }

        const statusCode =
          update.lastDisconnect?.error?.output?.statusCode;

        const loggedOut =
          DisconnectReason?.loggedOut !== undefined &&
          statusCode === DisconnectReason.loggedOut;

        const status = loggedOut
          ? "logged_out"
          : "disconnected";

        await updateSessionStatus(
          sessionId,
          status,
          workerId
        );

        if (typeof onStatus === "function") {
          await onStatus(status);
        }

        resolveClosed({
          status,
          statusCode,
          loggedOut
        });
      }

    } catch (error) {
      console.error(
        "WhatsApp connection event error:",
        error.message
      );

      if (typeof onStatus === "function") {
        try {
          await onStatus("error");
        } catch {}
      }
    }
  });

  return {
    socket,

    waitUntilClosed: () => closedPromise,

    isClosed: () => closed,

    close: async () => {
      if (closed) return;

      closed = true;

      if (liveSockets.get(sessionId) === socket) {
        liveSockets.delete(sessionId);
      }

      resolveClosed({
        status: "disconnected",
        forced: true,
        loggedOut: false
      });

      try {
        socket.end(undefined);
      } catch (error) {
        console.error(
          "Socket close error:",
          error.message
        );
      }
    }
  };
}

module.exports = {
  connectWhatsAppSession
};
