
const { query } = require("../pool");

async function createPairingRequest(visitorId, phoneNumber) {
  const result = await query(
    `INSERT INTO pairing_requests
      (visitor_id, phone_number, status, expires_at)
     VALUES ($1, $2, 'pending', NOW() + INTERVAL '5 minutes')
     ON CONFLICT (visitor_id)
     WHERE status = 'pending'
     DO UPDATE SET
       phone_number = EXCLUDED.phone_number,
       expires_at = NOW() + INTERVAL '5 minutes',
       updated_at = NOW()
     RETURNING id, visitor_id, phone_number, status, expires_at`,
    [visitorId, phoneNumber]
  );

  return result.rows[0];
}

async function getPairingRequest(requestId, visitorId) {
  const result = await query(
    `SELECT id, visitor_id, phone_number, status, expires_at
     FROM pairing_requests
     WHERE id = $1 AND visitor_id = $2
     LIMIT 1`,
    [requestId, visitorId]
  );

  return result.rows[0] || null;
}

async function updatePairingStatus(requestId, status) {
  const allowed = [
    "pending",
    "completed",
    "expired",
    "failed"
  ];

  if (!allowed.includes(status)) {
    throw new Error("Invalid pairing status.");
  }

  const result = await query(
    `UPDATE pairing_requests
     SET status = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, status, updated_at`,
    [requestId, status]
  );

  return result.rows[0] || null;
}

async function expireOldPairings() {
  const result = await query(
    `UPDATE pairing_requests
     SET status = 'expired', updated_at = NOW()
     WHERE status = 'pending'
       AND expires_at <= NOW()
     RETURNING id`
  );

  return result.rowCount;
}

module.exports = {
  createPairingRequest,
  getPairingRequest,
  updatePairingStatus,
  expireOldPairings
};
