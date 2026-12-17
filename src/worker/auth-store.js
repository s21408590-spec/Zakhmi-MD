
const {
  getAuthValue,
  saveAuthValue,
  deleteAuthValue
} = require("../db/repositories/auth-state");

const { encrypt, decrypt } = require("../security/encryption");

async function createAuthStore(sessionId) {
  const baileys = await import("@whiskeysockets/baileys");

  const {
    initAuthCreds,
    BufferJSON,
    proto
  } = baileys;

  async function readValue(key) {
    const encrypted = await getAuthValue(sessionId, key);

    if (!encrypted) return null;

    const serialized = decrypt(encrypted);

    return JSON.parse(
      serialized,
      BufferJSON.reviver
    );
  }

  async function writeValue(key, value) {
    const serialized = JSON.stringify(
      value,
      BufferJSON.replacer
    );

    await saveAuthValue(
      sessionId,
      key,
      encrypt(serialized)
    );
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
          let value = await readValue(`${type}-${id}`);

          if (
            type === "app-state-sync-key" &&
            value
          ) {
            value =
              proto.Message.AppStateSyncKeyData.fromObject(
                value
              );
          }

          result[id] = value;
        })
      );

      return result;
    },

    set: async (data) => {
      const tasks = [];

      for (const category in data) {
        for (const id in data[category]) {
          const value = data[category][id];
          const key = `${category}-${id}`;

          if (value === null || value === undefined) {
            tasks.push(removeValue(key));
          } else {
            tasks.push(writeValue(key, value));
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
