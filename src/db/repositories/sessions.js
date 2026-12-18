
const { query } = require("../pool");

async function createSession(visitorId, phoneNumber = null) {
  const result = await query(
    `INSERT INTO whatsapp_sessions
      (visitor_id, phone_number, status)
     VALUES ($1, $2, 'disconnected')
     ON CONFLICT (visitor_id)
     DO UPDATE SET
       phone_number = COALESCE(
         EXCLUDED.phone_number,
         whatsapp_sessions.phone_number
       ),
       updated_at = NOW()
     RETURNING *`,
    [visitorId, phoneNumber]
  );

  return result.rows[0];
}

// Called when the user asks for a new pairing code. Clears a stale "error" or
// "logged_out" state so the status page does not report the previous failure.
// Only a logged-out session loses its saved auth keys, because WhatsApp has
// already invalidated them and they cannot be reused.
async function prepareSessionForPairing(sessionId) {
  const before = await getSessionById(sessionId);

  if (!before) return null;

  if (before.status === "logged_out") {
    await query(
      `DELETE FROM whatsapp_auth_state WHERE session_id = $1`,
      [sessionId]
    );
  }

  if (before.status === "connected") return before;

  const result = await query(
    `UPDATE whatsapp_sessions
     SET status = 'pairing', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [sessionId]
  );

  return result.rows[0] || null;
}

async function getSessionByVisitorId(visitorId) {
  const result = await query(
    `SELECT *
     FROM whatsapp_sessions
     WHERE visitor_id = $1
     LIMIT 1`,
    [visitorId]
  );

  return result.rows[0] || null;
}

async function getSessionById(sessionId) {
  const result = await query(
    `SELECT *
     FROM whatsapp_sessions
     WHERE id = $1
     LIMIT 1`,
    [sessionId]
  );

  return result.rows[0] || null;
}

async function updateSessionStatus(
  sessionId,
  status,
  workerId = null
) {
  const allowedStatuses = [
    "disconnected",
    "connecting",
    "connected",
    "pairing",
    "logged_out",
    "error"
  ];

  if (!allowedStatuses.includes(status)) {
    throw new Error("Invalid WhatsApp session status.");
  }

  const result = await query(
    `UPDATE whatsapp_sessions
     SET status = $2::varchar,
         worker_id = $3,
         last_connected_at = CASE
           WHEN $2::varchar = 'connected' THEN NOW()
           ELSE last_connected_at
         END,
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [sessionId, status, workerId]
  );

  return result.rows[0] || null;
}

async function updatePhoneNumber(sessionId, phoneNumber) {
  const result = await query(
    `UPDATE whatsapp_sessions
     SET phone_number = $2,
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [sessionId, phoneNumber]
  );

  return result.rows[0] || null;
}

async function getSessionsForWorker(workerId, limit = 50) {
  const safeLimit = Math.max(
    1,
    Math.min(Number(limit) || 50, 100)
  );

  const result = await query(
    `SELECT *
     FROM whatsapp_sessions
     WHERE worker_id = $1
       AND status != 'logged_out'
     ORDER BY updated_at ASC
     LIMIT $2`,
    [workerId, safeLimit]
  );

  return result.rows;
}

module.exports = {
  createSession,
  prepareSessionForPairing,
  getSessionByVisitorId,
  getSessionById,
  updateSessionStatus,
  updatePhoneNumber,
  getSessionsForWorker
};
