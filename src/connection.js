
const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const pino = require("pino");
const path = require("path");

const SESSION_PATH = path.join(
  process.cwd(),
  "data",
  "session"
);

async function connectWhatsApp() {
  const { state, saveCreds } =
    await useMultiFileAuthState(SESSION_PATH);

  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: ["SHAHZAD-MD", "Chrome", "1.0.0"],
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === "connecting") {
      console.log("Connecting to WhatsApp...");
    }

    if (connection === "open") {
      console.log("SHAHZAD-MD connected successfully!");
    }

    if (connection === "close") {
      const statusCode =
        lastDisconnect?.error?.output?.statusCode;

      console.log("WhatsApp connection closed:", statusCode);

      if (statusCode !== DisconnectReason.loggedOut) {
        console.log("Reconnecting...");
        setTimeout(() => {
          connectWhatsApp().catch(console.error);
        }, 5000);
      } else {
        console.log("Session logged out. Pair again.");
      }
    }
  });

  return sock;
}

module.exports = connectWhatsApp;
