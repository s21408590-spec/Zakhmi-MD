
const {
  getAuthValue,
  saveAuthValue,
  deleteAuthValue
} = require("../db/repositories/auth-state");

const { encrypt, decrypt } = require("../security/encryption");

async function createAuthStore(sessionId) {
  const baileys = await import("@whiskeysockets/baileys");

  const { initAuthCreds, BufferJSON, proto } = baileys;

  async function readValue(key) {
    const encrypted = await getAuthValue(sessionId, key);

    if (!encrypted) return null;

    return decrypt(encrypted);
  }

  async function writeValue(key, value) {
    const serialized = JSON.stringify(value, BufferJSON.replacer);
    const encrypted = encrypt(JSON.parse(serialized));

    await saveAuthValue(sessionId, key, encrypted);
  }

  async function removeValue(key) {
    await deleteAuthValue(sessionId, key);
  }

  let creds = await readValue("creds");

  if (!creds) {
    creds = initAuthCreds();
    await writeValue("creds", creds);
  }

  const keys = {
    get: async (type, ids) => {
      const result = {};

      await Promise.all(
        ids.map(async (id) => {
          const value = await readValue(`${type}-${id}`);

          if (value !== null) {
            if (type === "app-state-sync-key") {
              result[id] =
                proto.Message.AppStateSyncKeyData.fromObject(value);
            } else {
              result[id] = value;
            }
          }
        })
      );

      return result;
    },

    set: async (data) => {
      const tasks = [];

      for (const category in data) {
        for (const id in data[category]) {
          const value = data[category][id];
          const storageKey = `${category}-${id}`;

          if (value === null || value === undefined) {
            tasks.push(removeValue(storageKey));
          } else {
            tasks.push(writeValue(storageKey, value));
          }
        }
      }

      await Promise.all(tasks);
    }
  };

  return {
    state: {
      creds,
      keys
    },

    saveCreds: async () => {
      await writeValue("creds", creds);
    }
  };
}

module.exports = {
  createAuthStore
};
