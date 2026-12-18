require("dotenv").config();

const { Worker } = require("bullmq");
const redis = require("../queue/redis");

const {
  claimSession,
  renewSessionLease,
  releaseSession
} = require("./session-manager");

const {
  connectWhatsAppSession
} = require("./whatsapp-connection");

const {
  updateSessionStatus,
  getSessionById
} = require("../db/repositories/sessions");

const { closeDatabase } = require("../db/pool");
const { getSettings } = require("../db/repositories/settings");
const messageHandler = require("../handlers/message");

const workerId =
  process.env.WORKER_ID || `worker-${process.pid}`;

const concurrency = Math.max(
  1,
  Math.min(
    Number(process.env.WORKER_CONCURRENCY || 5),
    20
  )
);

const activeSessions = new Map();

let shuttingDown = false;

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runSession(sessionId) {
  // A retry for the same session replaces the running socket so the user
  // gets a fresh pairing code instead of a second parallel socket.
  const running = activeSessions.get(sessionId);

  if (running) {
    await running.stop();

    for (let i = 0; i < 50 && activeSessions.has(sessionId); i++) {
      await wait(100);
    }
  }

  const claim = await claimSession(sessionId, workerId);

  if (!claim.claimed) {
    console.log(
      `Session not claimed: ${sessionId} (${claim.reason})`
    );

    return claim;
  }

  let currentConnection = null;
  let leaseLost = false;
  let heartbeatBusy = false;
  let reconnectAttempt = 0;
  let stopped = false;

  const heartbeat = setInterval(async () => {
    if (heartbeatBusy || shuttingDown) return;

    heartbeatBusy = true;

    try {
      const renewed = await renewSessionLease(
        sessionId,
        workerId
      );

      if (!renewed) {
        leaseLost = true;

        if (currentConnection) {
          await currentConnection.close();
        }
      }
    } catch (error) {
      console.error(
        `Lease renewal failed for ${sessionId}:`,
        error.message
      );
    } finally {
      heartbeatBusy = false;
    }
  }, 20000);

  activeSessions.set(sessionId, {
    stop: async () => {
      stopped = true;

      if (currentConnection) {
        await currentConnection.close();
      }
    },
    close: async () => {
      if (currentConnection) {
        await currentConnection.close();
      }
    }
  });

  try {
    const session = await getSessionById(sessionId);

    if (!session) {
      throw new Error("WhatsApp session was not found.");
    }

    while (!shuttingDown && !leaseLost && !stopped) {
      reconnectAttempt += 1;

      console.log(
        `Connecting session ${sessionId}; attempt ${reconnectAttempt}`
      );

      currentConnection = await connectWhatsAppSession({
        sessionId,
        visitorId: claim.visitorId,
        phoneNumber: session.phone_number,
        workerId,

        onPairingCode: async (code) => {
          await redis.publish(
            "shahzad:pairing-code",
            JSON.stringify({
              sessionId,
              visitorId: claim.visitorId,
              code,
              createdAt: new Date().toISOString()
            })
          );
        },

        onMessage: async (update) => {
          if (shuttingDown || leaseLost) return;

          try {
            await messageHandler(
              currentConnection.socket,
              update,
              {
                sessionId,
                visitorId: claim.visitorId,
                phoneNumber: session.phone_number
              }
            );
          } catch (error) {
            console.error(
              "Message processing failed:",
              error.message
            );
          }
        },

        onGroupParticipantsUpdate: async (event) => {
          if (shuttingDown || leaseLost || event?.action !== "add") return;
          const groupSettings = await getSettings(claim.visitorId);
          const enabled = groupSettings?.settings?.groups?.[event.id]?.welcome === true;
          if (!enabled) return;

          const members = Array.isArray(event.participants) ? event.participants : [];
          if (!members.length) return;
          const mentions = members.map(member =>
            typeof member === "string" ? member : member.id
          ).filter(Boolean);
          if (!mentions.length) return;

          await currentConnection.socket.sendMessage(event.id, {
            text: `╭━━〔 🌸 WELCOME 〕━━╮\n` +
              mentions.map(jid => `┃ خوش آمدید @${jid.split("@")[0]}!`).join("\n") +
              `\n╰━━━━━━━━━━━━━━━━╯\nSHAHZAD MD BOT`,
            mentions
          });
        },

        onStatus: async (status) => {
          if (status === "connected") {
            reconnectAttempt = 0;
          }
        }
      });

      if (stopped) {
        await currentConnection.close();
      }

      const result =
        await currentConnection.waitUntilClosed();

      currentConnection = null;

      if (shuttingDown || leaseLost || stopped) break;

      if (result.loggedOut) {
        console.log(`Session logged out: ${sessionId}`);
        break;
      }

      if (reconnectAttempt >= 8) {
        throw new Error(
          "Reconnect limit reached for this session."
        );
      }

      const delay = Math.min(
        2000 * Math.pow(2, reconnectAttempt - 1),
        30000
      );

      await wait(delay);
    }

    if (leaseLost) {
      throw new Error("Worker session lease was lost.");
    }

    return {
      success: true,
      sessionId,
      stopped: true
    };

  } catch (error) {
    console.error(
      `Session worker error (${sessionId}):`,
      error.message
    );

    try {
      await updateSessionStatus(
        sessionId,
        "error",
        workerId
      );
    } catch (statusError) {
      console.error(
        "Could not update session status:",
        statusError.message
      );
    }

    throw error;

  } finally {
    clearInterval(heartbeat);

    if (currentConnection) {
      await currentConnection.close();
    }

    activeSessions.delete(sessionId);

    await releaseSession(sessionId, workerId);
  }
}

let sessionWorker = null;

function startWorker() {
  if (sessionWorker) return sessionWorker;

  if (!process.env.REDIS_URL) {
    throw new Error("REDIS_URL is missing.");
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing.");
  }

  sessionWorker = new Worker(
    "whatsapp-sessions",

    async (job) => {
      if (job.name !== "claim-session") {
        throw new Error(`Unknown job type: ${job.name}`);
      }

      const { sessionId } = job.data || {};

      if (!sessionId) {
        throw new Error("sessionId is required.");
      }

      return runSession(sessionId);
    },

    {
      connection: redis,
      concurrency,
      lockDuration: 60000,
      stalledInterval: 30000,
      maxStalledCount: 2
    }
  );

  sessionWorker.on("completed", (job) => {
    console.log(`Session job completed: ${job.id}`);
  });

  sessionWorker.on("failed", (job, error) => {
    console.error(
      `Session job failed: ${job?.id || "unknown"}`,
      error.message
    );
  });

  sessionWorker.on("error", (error) => {
    console.error("Worker error:", error.message);
  });

  console.log(
    `SHAHZAD MD Worker started: ${workerId} (concurrency ${concurrency})`
  );

  return sessionWorker;
}

// Stops WhatsApp sessions and the queue worker. Does not close the shared
// Redis or PostgreSQL connections; the caller owns them.
async function stopWorker(signal = "stop") {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log(`Worker shutting down: ${signal}`);

  const closing = [];

  for (const session of activeSessions.values()) {
    closing.push(session.close());
  }

  await Promise.allSettled(closing);

  if (sessionWorker) {
    await sessionWorker.close();
  }
}

async function shutdown(signal) {
  try {
    await stopWorker(signal);
    await redis.quit();
    await closeDatabase();

    console.log("Worker shutdown complete.");
    process.exit(0);

  } catch (error) {
    console.error(
      "Worker shutdown error:",
      error.message
    );

    process.exit(1);
  }
}

module.exports = { startWorker, stopWorker };

// Standalone mode (npm run worker): behaves exactly as before.
if (require.main === module) {
  startWorker();

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}
