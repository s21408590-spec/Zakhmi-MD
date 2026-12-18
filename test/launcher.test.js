const test = require("node:test");
const assert = require("node:assert");
const { createLauncher } = require("../src/launcher");

function make(overrides = {}) {
  const calls = [];
  const rec = name => async () => { calls.push(name); };
  const quiet = { log() {}, error() {} };
  let exitCode;
  const launcher = createLauncher({
    startWeb: rec("startWeb"),
    stopWeb: rec("stopWeb"),
    startWorker: rec("startWorker"),
    stopWorker: rec("stopWorker"),
    closeQueues: rec("closeQueues"),
    closeRedis: rec("closeRedis"),
    closeDatabase: rec("closeDatabase"),
    exit: code => { exitCode = code; },
    log: quiet,
    ...overrides
  });
  return { launcher, calls, code: () => exitCode };
}

test("starts web before worker", async () => {
  const { launcher, calls } = make();
  await launcher.start();
  assert.deepStrictEqual(calls, ["startWeb", "startWorker"]);
});

test("shutdown order, shared connections closed once, exit 0", async () => {
  const { launcher, calls, code } = make();
  await launcher.shutdown("SIGTERM");
  await launcher.shutdown("SIGINT");
  assert.deepStrictEqual(calls, [
    "stopWeb", "stopWorker", "closeQueues", "closeRedis", "closeDatabase"
  ]);
  assert.strictEqual(code(), 0);
});

test("a failing step does not skip later steps and exits 1", async () => {
  const { launcher, calls, code } = make({
    stopWeb: async () => { throw new Error("boom"); }
  });
  await launcher.shutdown("SIGTERM");
  assert.deepStrictEqual(calls, [
    "stopWorker", "closeQueues", "closeRedis", "closeDatabase"
  ]);
  assert.strictEqual(code(), 1);
});

test("startup failure shuts down and exits 1", async () => {
  const { launcher, calls, code } = make({
    startWorker: async () => { throw new Error("no redis"); }
  });
  const origErr = console.error;
  console.error = () => {};
  await launcher.start();
  console.error = origErr;
  assert.ok(calls.includes("closeDatabase"));
  assert.strictEqual(code(), 1);
});
