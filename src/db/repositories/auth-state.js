
const { query } = require("../pool");

async function getAuthValue(sessionId, authKey) {
  const result = await query(
    `SELECT encrypted_value
     FROM whatsapp_auth_state
     WHERE session_id = $1 AND auth_key = $2
     LIMIT 1`,
    [sessionId, authKey]
  );

  return result.rows[0]?.encrypted_value || null;
}

async function saveAuthValue(sessionId, authKey, encryptedValue) {
  await query(
    `INSERT INTO whatsapp_auth_state
       (session_id, auth_key, encrypted_value, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (session_id, auth_key)
     DO UPDATE SET
       encrypted_value = EXCLUDED.encrypted_value,
       updated_at = NOW()`,
    [sessionId, authKey, encryptedValue]
  );
}

async function deleteAuthValue(sessionId, authKey) {
  await query(
    `DELETE FROM whatsapp_auth_state
     WHERE session_id = $1 AND auth_key = $2`,
    [sessionId, authKey]
  );
}

async function deleteAllAuthValues(sessionId) {
  await query(
    `DELETE FROM whatsapp_auth_state
     WHERE session_id = $1`,
    [sessionId]
  );
}

module.exports = {
  getAuthValue,
  saveAuthValue,
  deleteAuthValue,
  deleteAllAuthValues
};
