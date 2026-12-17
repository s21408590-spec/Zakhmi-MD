
const redis = require("../../queue/redis");

const CHANNEL = "shahzad:pairing-code";
const CODE_TTL_MS = 4 * 60 * 1000;

const pairingCodes = new Map();

let subscriber = null;
let started = false;

async function startPairingEvents() {
  if (started) return;

  subscriber = redis.duplicate();

  subscriber.on("message", (channel, message) => {
    if (channel !== CHANNEL) return;

    try {
      const event = JSON.parse(message);

      if (
        !event.visitorId ||
        typeof event.code !== "string" ||
        !event.code
      ) {
        return;
      }

      pairingCodes.set(event.visitorId, {
        code: event.code,
        expiresAt: Date.now() + CODE_TTL_MS
      });
    } catch (error) {
      console.error("Pairing event could not be read.");
    }
  });

  await subscriber.subscribe(CHANNEL);
  started = true;
}

function getPairingCode(visitorId) {
  const item = pairingCodes.get(visitorId);

  if (!item) return null;

  if (Date.now() > item.expiresAt) {
    pairingCodes.delete(visitorId);
    return null;
  }

  return item.code;
}

function clearPairingCode(visitorId) {
  pairingCodes.delete(visitorId);
}

async function closePairingEvents() {
  if (!subscriber) return;

  await subscriber.unsubscribe(CHANNEL);
  await subscriber.quit();

  subscriber = null;
  started = false;
  pairingCodes.clear();
}

module.exports = {
  startPairingEvents,
  getPairingCode,
  clearPairingCode,
  closePairingEvents
};
