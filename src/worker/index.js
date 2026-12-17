
require("dotenv").config();

const IORedis = require("ioredis");
const { Worker } = require("bullmq");

const {
  claimSession,
  releaseSession
} = require("./session-manager");

const workerId =
  process.env.WORKER_ID ||
  `worker-${process.pid}`;

if (!process.env.REDIS_URL) {
  throw new Error("REDIS_URL is missing.");
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing.");
}

const redis = new IORedis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true
});

const sessionWorker = new Worker(
  "whatsapp-sessions",
  async (job) => {
    if (job.name !== "claim-session") {
      throw new Error(`Unknown job type: ${job.name}`);
    }

    const { sessionId } = job.data || {};

    if (!sessionId) {
      throw new Error("sessionId is required.");
    }

    const result = await claimSession(
      sessionId,
      workerId
    );

    if (!result.claimed) {
      return result;
    }

    try {
      console.log(
        `Session lease checked: ${sessionId} on ${workerId}`
      );

      return {
        success: true,
        claimed: true,
        sessionId,
        workerId
      };
    } finally {
      await releaseSession(sessionId, workerId);
    }
  },
  {
    connection: redis,
    concurrency: Number(
      process.env.WORKER_CONCURRENCY || 5
    ),
    lockDuration: 30000
  }
);

sessionWorker.on("completed", (job) => {
  console.log(`Worker job completed: ${job.id}`);
});

sessionWorker.on("failed", (job, error) => {
  console.error(
    `Worker job failed: ${job?.id || "unknown"}`,
    error.message
  );
});

sessionWorker.on("error", (error) => {
  console.error("Worker error:", error.message);
});

console.log(`SHAHZAD MD Worker started: ${workerId}`);

async function shutdown(signal) {
  console.log(`Worker shutting down: ${signal}`);

  try {
    await sessionWorker.close();
    await redis.quit();

    const { closeDatabase } = require("../db/pool");
    await closeDatabase();
  } catch (error) {
    console.error("Worker shutdown error:", error.message);
  }

  process.exit(0);
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
