
const pino = require("pino");

const { createAuthStore } = require("./auth-store");

const {
  updateSessionStatus
} = require("../db/repositories/sessions");

const logger = pino({ level: "silent" });

async function connectWhatsAppSession({
  sessionId,
  phoneNumber,
  onPairingCode,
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

  const auth = await createAuthStore(sessionId);

  const socket = makeWASocket({
    auth: auth.state,
    logger,
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  let pairingRequested = false;
  let closed = false;

  socket.ev.on("creds.update", async () => {
    try {
      await auth.saveCreds();
    } catch (error) {
      console.error("Auth save failed:", error.message);
    }
  });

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

      if (update.connection === "open") {
        await updateSessionStatus(
          sessionId,
          "connected"
        );

        if (typeof onStatus === "function") {
          await onStatus("connected");
        }
      }

      if (update.connection === "close") {
        closed = true;

        await updateSessionStatus(
          sessionId,
          "disconnected"
        );

        if (typeof onStatus === "function") {
          await onStatus("disconnected");
        }
      }

      if (update.connection === "connecting") {
        await updateSessionStatus(
          sessionId,
          "connecting"
        );
      }
    } catch (error) {
      console.error(
        "WhatsApp connection event error:",
        error.message
      );

      if (typeof onStatus === "function") {
        await onStatus("error");
      }
    }
  });

  return {
    socket,

    isClosed: () => closed,

    close: async () => {
      if (!closed) {
        closed = true;
        socket.end(undefined);
      }
    }
  };
}

module.exports = {
  connectWhatsAppSession
};
