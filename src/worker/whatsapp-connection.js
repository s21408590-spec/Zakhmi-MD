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
  onGroupParticipantsUpdate,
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

  // The multi-user worker must install the sound-sticker protobuf codec on
  // every socket process. The legacy single-user connection already did this,
  // but the production worker path previously skipped it.
  if (baileys.proto) {
    try {
      const soundSticker = await import("wa-sound-sticker");
      if (typeof soundSticker.installSoundStickerCodec === "function") {
        soundSticker.installSoundStickerCodec(baileys.proto);
      }
    } catch (error) {
      console.error("Sound-sticker codec could not be installed:", error.message);
    }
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
  let pairingTimer = null;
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

  // Request a phone-number pairing code after the socket has had time to
  // initialise. Waiting for update.qr alone is unreliable across Baileys
  // versions and was the cause of pairing pages waiting indefinitely.
  async function requestCodeOnce() {
    if (
      closed || pairingRequested || !phoneNumber ||
      auth.state.creds.registered
    ) return;

    pairingRequested = true;
    try {
      if (typeof socket.requestPairingCode !== "function") {
        throw new Error("This Baileys build does not support pairing codes.");
      }
      const code = await socket.requestPairingCode(phoneNumber);
      if (!closed && typeof onPairingCode === "function") {
        await onPairingCode(code);
      }
    } catch (error) {
      pairingRequested = false;
      console.error("Pairing code request failed:", error.message);
      try {
        await updateSessionStatus(sessionId, "error", workerId);
      } catch {}
      if (typeof onStatus === "function") {
        try { await onStatus("error"); } catch {}
      }
    }
  }

  // The short delay lets the websocket initialise before requestPairingCode.
  if (phoneNumber && !auth.state.creds.registered) {
    pairingTimer = setTimeout(requestCodeOnce, 1500);
    if (pairingTimer.unref) pairingTimer.unref();
  }

  // Group participant events (welcome messages).
  socket.ev.on("group-participants.update", async (event) => {
    if (closed || typeof onGroupParticipantsUpdate !== "function") return;
    try {
      await onGroupParticipantsUpdate(event);
    } catch (error) {
      console.error("Group participant event error:", error.message);
    }
  });

  // Connection and pairing events.
  socket.ev.on("connection.update", async (update) => {
    try {
      if (update.connection === "open" && pairingTimer) {
        clearTimeout(pairingTimer);
        pairingTimer = null;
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
        if (pairingTimer) {
          clearTimeout(pairingTimer);
          pairingTimer = null;
        }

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
      if (pairingTimer) {
        clearTimeout(pairingTimer);
        pairingTimer = null;
      }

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
