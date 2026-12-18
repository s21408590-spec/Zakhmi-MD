"use strict";

// Message deduplication and bot-message tracking.
//
// WhatsApp can deliver the same message more than once (reconnects, offline
// sync, linked-device echoes). Each command message is claimed with an atomic
// Redis `SET key 1 EX ttl NX`, so only the first delivery runs the command.

const crypto = require("crypto");

const DEDUPE_TTL_SECONDS = Number(
  process.env.MESSAGE_DEDUPE_TTL_SECONDS || 3600
);

const BOT_MESSAGE_TTL_SECONDS = 3600;
const LOCAL_MAX_ENTRIES = 5000;

let redisClient = null;

// key -> expiry timestamp. Used when Redis is unavailable, and as a cheap
// first check for bot-sent message IDs (which are recorded before sending).
const localKeys = new Map();

function getRedis() {
  if (redisClient) return redisClient;

  redisClient = require("../queue/redis");
  return redisClient;
}

// Tests inject a fake client; pass null to reset.
function setRedisClient(client) {
  redisClient = client;
}

function resetLocalState() {
  localKeys.clear();
}

function localClaim(key, ttlSeconds) {
  const now = Date.now();

  if (localKeys.size > LOCAL_MAX_ENTRIES) {
    for (const [k, expires] of localKeys) {
      if (expires <= now) localKeys.delete(k);
    }

    while (localKeys.size > LOCAL_MAX_ENTRIES) {
      localKeys.delete(localKeys.keys().next().value);
    }
  }

  const expires = localKeys.get(key);

  if (expires && expires > now) return false;

  localKeys.set(key, now + ttlSeconds * 1000);
  return true;
}

function commandKey(sessionId, messageId) {
  return `shahzad:cmd:${sessionId}:${messageId}`;
}

function botMessageKey(sessionId, messageId) {
  return `shahzad:bot-sent:${sessionId}:${messageId}`;
}

// Returns true only for the first caller for this session and message ID.
async function claimMessage(sessionId, messageId, logger = console) {
  if (!sessionId || !messageId) {
    // Without both IDs a duplicate cannot be recognised. Run the command
    // rather than silently dropping a legitimate message.
    return true;
  }

  const key = commandKey(sessionId, messageId);

  // The same process never needs Redis to reject its own repeat.
  if (!localClaim(key, DEDUPE_TTL_SECONDS)) return false;

  try {
    const result = await getRedis().set(
      key,
      "1",
      "EX",
      DEDUPE_TTL_SECONDS,
      "NX"
    );

    return result === "OK";
  } catch (error) {
    // Redis is down: the in-memory claim above still protects this process.
    logger.error(
      "Message dedupe unavailable, using local guard:",
      error.message
    );

    return true;
  }
}

function newBotMessageId() {
  return "3EB0" + crypto.randomBytes(9).toString("hex").toUpperCase();
}

async function markBotMessage(sessionId, messageId, logger = console) {
  if (!sessionId || !messageId) return;

  const key = botMessageKey(sessionId, messageId);

  localClaim(key, BOT_MESSAGE_TTL_SECONDS);

  try {
    await getRedis().set(key, "1", "EX", BOT_MESSAGE_TTL_SECONDS);
  } catch (error) {
    logger.error("Could not record bot message ID:", error.message);
  }
}

async function isBotMessage(sessionId, messageId) {
  if (!sessionId || !messageId) return false;

  const key = botMessageKey(sessionId, messageId);
  const expires = localKeys.get(key);

  if (expires && expires > Date.now()) return true;

  try {
    return Boolean(await getRedis().exists(key));
  } catch {
    return false;
  }
}

// Wraps sock.sendMessage once so every message the bot sends gets an ID that
// is recorded before it leaves. A copy of that message coming back as an
// outgoing event can then never be mistaken for a command typed by the owner,
// even if the reply text starts with the command prefix.
function trackOutgoing(sock, sessionId) {
  if (!sock || sock.__outgoingTracked) return sock;

  const original = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options = {}) => {
    const messageId = options.messageId || newBotMessageId();

    // Mark the requested ID before sending (for fast linked-device echoes),
    // then mark Baileys' returned ID as well in case that version generated
    // or replaced the outgoing message ID internally.
    await markBotMessage(sessionId, messageId);
    const result = await original(jid, content, { ...options, messageId });
    const actualId = result?.key?.id;
    if (actualId && actualId !== messageId) {
      await markBotMessage(sessionId, actualId);
    }
    return result;
  };

  sock.__outgoingTracked = true;
  return sock;
}

module.exports = {
  claimMessage,
  markBotMessage,
  isBotMessage,
  trackOutgoing,
  setRedisClient,
  resetLocalState,
  DEDUPE_TTL_SECONDS
};
