
const { query } = require("../pool");

async function createDefaultSettings(visitorId) {
  const result = await query(
    `INSERT INTO user_settings (visitor_id)
     VALUES ($1)
     ON CONFLICT (visitor_id) DO NOTHING
     RETURNING *`,
    [visitorId]
  );

  if (result.rows[0]) {
    return result.rows[0];
  }

  return getSettings(visitorId);
}

async function getSettings(visitorId) {
  const result = await query(
    `SELECT *
     FROM user_settings
     WHERE visitor_id = $1
     LIMIT 1`,
    [visitorId]
  );

  return result.rows[0] || null;
}

async function updateSettings(visitorId, changes) {
  const allowed = [
    "prefix",
    "bot_name",
    "bot_mode",
    "settings"
  ];

  const keys = Object.keys(changes || {});

  if (!keys.length || keys.some(key => !allowed.includes(key))) {
    throw new Error("Invalid settings fields.");
  }

  await createDefaultSettings(visitorId);

  const values = [];
  const assignments = [];

  for (const key of keys) {
    const value = changes[key];

    if (key === "prefix") {
      if (
        typeof value !== "string" ||
        value.length < 1 ||
        value.length > 5
      ) {
        throw new Error("Prefix must contain 1 to 5 characters.");
      }
    }

    if (key === "bot_name") {
      if (
        typeof value !== "string" ||
        value.trim().length < 1 ||
        value.length > 100
      ) {
        throw new Error("Invalid bot name.");
      }
    }

    if (key === "bot_mode" &&
        !["public", "private"].includes(value)) {
      throw new Error("Invalid bot mode.");
    }

    if (key === "settings" &&
        (!value || typeof value !== "object" || Array.isArray(value))) {
      throw new Error("Settings must be an object.");
    }

    values.push(
      key === "settings" ? JSON.stringify(value) : value
    );

    assignments.push(
      `"${key}" = $${values.length}${key === "settings" ? "::jsonb" : ""}`
    );
  }

  values.push(visitorId);

  const result = await query(
    `UPDATE user_settings
     SET ${assignments.join(", ")},
         updated_at = NOW()
     WHERE visitor_id = $${values.length}
     RETURNING *`,
    values
  );

  return result.rows[0] || null;
}

module.exports = {
  createDefaultSettings,
  getSettings,
  updateSettings
};
