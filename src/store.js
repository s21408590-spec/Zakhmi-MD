
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "../data");
const STORE_FILE = path.join(DATA_DIR, "settings.json");

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(
      STORE_FILE,
      JSON.stringify({ mode: "PUBLIC" }, null, 2)
    );
  }
}

function readStore() {
  ensureStore();

  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
  } catch {
    return { mode: "PUBLIC" };
  }
}

function writeStore(data) {
  ensureStore();

  fs.writeFileSync(
    STORE_FILE,
    JSON.stringify(data, null, 2)
  );
}

function getMode() {
  const data = readStore();

  return data.mode === "PRIVATE" ? "PRIVATE" : "PUBLIC";
}

function setMode(mode) {
  const normalized = String(mode).toUpperCase();

  if (!["PUBLIC", "PRIVATE"].includes(normalized)) {
    throw new Error("Mode must be PUBLIC or PRIVATE");
  }

  const data = readStore();
  data.mode = normalized;
  writeStore(data);

  return normalized;
}

module.exports = {
  readStore,
  writeStore,
  getMode,
  setMode
};
