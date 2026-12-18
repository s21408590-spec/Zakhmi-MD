const test = require("node:test");
const assert = require("node:assert");
const path = require("path");

process.env.DATABASE_URL =
  process.env.DATABASE_URL || "postgres://u:p@127.0.0.1:1/none";

// Stub the slow commands before the command router loads them. The stubs
// behave like the real ones: one processing message, then one result.
function stub(file, impl) {
  const resolved = require.resolve(path.join("../src/commands", file));
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports: impl
  };
}

const counters = { sticker: 0, music: 0 };

stub("sticker", async ({ reply }) => {
  counters.sticker += 1;
  await reply("⏳ Your sticker is being prepared...");
  await reply("✅ sticker done");
});

stub("music", async ({ reply }) => {
  counters.music += 1;
  await reply("🎵 Searching for and preparing the audio, please wait...");
  await reply("❌ This media is not available.");
});

const dedupe = require("../src/handlers/dedupe");
const messageHandler = require("../src/handlers/message");

// Minimal Redis fake with the same atomic SET ... EX n NX semantics.
function fakeRedis() {
  const store = new Map();
  return {
    store,
    async set(key, value, ...opts) {
      const nx = opts.includes("NX");
      if (nx && store.has(key)) return null;
      store.set(key, value);
      return "OK";
    },
    async exists(key) {
      return store.has(key) ? 1 : 0;
    }
  };
}

function fakeSock() {
  const sent = [];
  return {
    sent,
    user: { id: "923001234567:5@s.whatsapp.net" },
    sendMessage: async (jid, content, options) => {
      sent.push({ jid, content, options });
      return { key: { id: options?.messageId } };
    }
  };
}

function incoming(id, text, extra = {}) {
  return {
    type: "notify",
    messages: [
      {
        key: {
          id,
          remoteJid: "923009999999@s.whatsapp.net",
          fromMe: false,
          ...extra.key
        },
        message: { conversation: text }
      }
    ]
  };
}

const ctx = { sessionId: "session-A", phoneNumber: "923001234567" };

test.beforeEach(() => {
  dedupe.setRedisClient(fakeRedis());
  dedupe.resetLocalState();
  counters.sticker = 0;
  counters.music = 0;
});

function textsOf(sock) {
  return sock.sent.map(s => s.content.text || s.content.caption || "");
}

test("same message delivered three times runs .menu once", async () => {
  const sock = fakeSock();
  const event = incoming("MSG1", ".menu");

  await messageHandler(sock, event, ctx);
  await messageHandler(sock, event, ctx);
  await messageHandler(sock, event, ctx);

  assert.strictEqual(sock.sent.length, 1);
  assert.match(textsOf(sock)[0], /SHAHZAD MD/);
});

test("concurrent duplicate deliveries run the command once", async () => {
  const sock = fakeSock();
  const event = incoming("MSG-RACE", ".menu");

  await Promise.all([
    messageHandler(sock, event, ctx),
    messageHandler(sock, event, ctx),
    messageHandler(sock, event, ctx)
  ]);

  assert.strictEqual(sock.sent.length, 1);
});

test("different message IDs are all processed", async () => {
  const sock = fakeSock();

  await messageHandler(sock, incoming("A1", ".menu"), ctx);
  await messageHandler(sock, incoming("A2", ".menu"), ctx);
  await messageHandler(sock, incoming("A3", ".ping"), ctx);

  assert.strictEqual(sock.sent.length, 3);
});

test("same message ID in two sessions is not blocked", async () => {
  const a = fakeSock();
  const b = fakeSock();

  await messageHandler(a, incoming("SHARED", ".ping"), { sessionId: "s1" });
  await messageHandler(b, incoming("SHARED", ".ping"), { sessionId: "s2" });

  assert.strictEqual(a.sent.length, 1);
  assert.strictEqual(b.sent.length, 1);
});

test("duplicate across two processes is blocked by Redis SET NX", async () => {
  const sockA = fakeSock();
  const sockB = fakeSock();
  const event = incoming("MSG-X", ".ping");

  await messageHandler(sockA, event, ctx);
  // Simulate a second process: its local memory is empty, Redis is shared.
  dedupe.resetLocalState();
  await messageHandler(sockB, event, ctx);

  assert.strictEqual(sockA.sent.length + sockB.sent.length, 1);
});

test("sticker command: one processing message, one result, one action", async () => {
  const sock = fakeSock();
  const event = incoming("STK1", ".sticker");

  await messageHandler(sock, event, ctx);
  await messageHandler(sock, event, ctx);

  assert.strictEqual(counters.sticker, 1);
  assert.strictEqual(sock.sent.length, 2);
  assert.match(textsOf(sock)[0], /being prepared/);
});

test("music command: one processing message, one error, one action", async () => {
  const sock = fakeSock();
  const event = incoming("SONG1", ".song faded");

  await messageHandler(sock, event, ctx);
  await messageHandler(sock, event, ctx);
  await messageHandler(sock, event, ctx);

  assert.strictEqual(counters.music, 1);
  assert.strictEqual(sock.sent.length, 2);
});

test("bot replies are in English", async () => {
  const sock = fakeSock();

  await messageHandler(sock, incoming("EN1", ".sticker"), ctx);
  await messageHandler(sock, incoming("EN2", ".menu"), ctx);
  await messageHandler(sock, incoming("EN3", ".owner"), ctx);

  for (const text of textsOf(sock)) {
    assert.doesNotMatch(text, /[\u0600-\u06FF]/);
  }
});

test("owner can run a command from their own phone (fromMe)", async () => {
  const sock = fakeSock();

  await messageHandler(
    sock,
    incoming("OWN1", ".ping", {
      key: { fromMe: true, remoteJid: "923009999999@s.whatsapp.net" }
    }),
    ctx
  );

  assert.strictEqual(sock.sent.length, 1);
});

test("fromMe is owner even if the number comparison would fail", async () => {
  const sock = fakeSock();

  await messageHandler(
    sock,
    incoming("OWN2", ".owner help", { key: { fromMe: true } }),
    { sessionId: "session-A", phoneNumber: "" }
  );

  assert.ok(sock.sent.length >= 1);
  assert.doesNotMatch(textsOf(sock)[0], /only for the bot owner/);
});

test("bot reply that starts with the prefix does not loop", async () => {
  const sock = fakeSock();

  // The bot sends a reply that itself looks like a command.
  dedupe.trackOutgoing(sock, ctx.sessionId);
  await sock.sendMessage("923009999999@s.whatsapp.net", {
    text: ".menu"
  });

  const botId = sock.sent[0].options.messageId;
  assert.ok(botId, "outgoing message got an ID");

  // WhatsApp echoes it back as an outgoing event.
  await messageHandler(
    sock,
    incoming(botId, ".menu", { key: { fromMe: true } }),
    ctx
  );

  assert.strictEqual(sock.sent.length, 1, "no reply to its own message");
});

test("non-command messages are ignored and do not use dedupe keys", async () => {
  const sock = fakeSock();
  const redis = fakeRedis();
  dedupe.setRedisClient(redis);

  await messageHandler(sock, incoming("CHAT1", "hello there"), ctx);

  assert.strictEqual(sock.sent.length, 0);
  assert.strictEqual(redis.store.size, 0);
});

test("Redis outage falls back to the local guard and still runs once", async () => {
  const sock = fakeSock();
  dedupe.setRedisClient({
    set: async () => { throw new Error("redis down"); },
    exists: async () => { throw new Error("redis down"); }
  });
  const event = incoming("OUT1", ".ping");
  const origError = console.error;
  console.error = () => {};

  try {
    await messageHandler(sock, event, ctx);
    await messageHandler(sock, event, ctx);
  } finally {
    console.error = origError;
  }

  assert.strictEqual(sock.sent.length, 1);
});
