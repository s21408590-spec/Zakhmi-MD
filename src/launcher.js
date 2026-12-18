"use strict";

// Runs the web server and the WhatsApp worker in one process, so a single
// Railway service can do both. `npm start` runs this file.

const SHUTDOWN_TIMEOUT_MS = Number(
  process.env.SHUTDOWN_TIMEOUT_MS || 25000
);

function createLauncher(deps) {
  const {
    startWeb,
    stopWeb,
    startWorker,
    stopWorker,
    closeQueues,
    closeRedis,
    closeDatabase,
    exit,
    log = console,
    timeoutMs = SHUTDOWN_TIMEOUT_MS
  } = deps;

  let shuttingDown = null;

  async function step(name, fn) {
    try {
      await fn();
    } catch (error) {
      log.error(`Shutdown step failed (${name}):`, error.message);
      return false;
    }
    return true;
  }

  // Order matters: stop taking HTTP traffic, stop WhatsApp sockets and
  // release their leases (needs PostgreSQL and Redis), then close the shared
  // connections once, last.
  function shutdown(signal, exitCode = 0) {
    if (shuttingDown) return shuttingDown;

    log.log(`Launcher shutting down: ${signal}`);

    const timer = setTimeout(() => {
      log.error(`Shutdown exceeded ${timeoutMs}ms, forcing exit.`);
      exit(1);
    }, timeoutMs);

    if (timer.unref) timer.unref();

    shuttingDown = (async () => {
      const results = [];

      results.push(await step("web", () => stopWeb()));
      results.push(await step("worker", () => stopWorker(signal)));
      results.push(await step("queues", () => closeQueues()));
      results.push(await step("redis", () => closeRedis()));
      results.push(await step("database", () => closeDatabase()));

      clearTimeout(timer);

      const clean = results.every(Boolean);
      log.log(
        clean
          ? "Launcher shutdown complete."
          : "Launcher shutdown finished with errors."
      );

      exit(clean && exitCode === 0 ? 0 : exitCode || 1);
    })();

    return shuttingDown;
  }

  async function start() {
    try {
      // The web side runs the database migration, which the worker needs,
      // so it starts first.
      await startWeb();
      await startWorker();
    } catch (error) {
      console.error("Startup failed:", error);
      await shutdown("startup-failure", 1);
    }
  }

  return { start, shutdown };
}

function main() {
  require("dotenv").config();

  const { startServer, stopWeb } = require("./web/index");
  const { startWorker, stopWorker } = require("./worker/index");
  const redis = require("./queue/redis");
  const { closeQueues } = require("./queue/queues");
  const { closeDatabase } = require("./db/pool");

  const launcher = createLauncher({
    startWeb: startServer,
    stopWeb,
    startWorker,
    stopWorker,
    closeQueues,
    closeRedis: () => redis.quit(),
    closeDatabase,
    exit: code => process.exit(code)
  });

  process.once("SIGINT", () => launcher.shutdown("SIGINT"));
  process.once("SIGTERM", () => launcher.shutdown("SIGTERM"));

  process.on("uncaughtException", error => {
    console.error("Uncaught exception:", error);
    launcher.shutdown("uncaughtException", 1);
  });

  process.on("unhandledRejection", reason => {
    console.error("Unhandled rejection:", reason);
    launcher.shutdown("unhandledRejection", 1);
  });

  launcher.start();
}

module.exports = { createLauncher };

if (require.main === module) {
  main();
}
