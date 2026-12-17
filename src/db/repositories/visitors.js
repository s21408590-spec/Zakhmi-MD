
const { query } = require("../pool");

async function createVisitor() {
  const result = await query(
    `INSERT INTO visitors (status)
     VALUES ('active')
     RETURNING id, status, created_at`,
    []
  );

  return result.rows[0];
}

async function getVisitorById(visitorId) {
  const result = await query(
    `SELECT id, status, created_at, last_seen_at
     FROM visitors
     WHERE id = $1
     LIMIT 1`,
    [visitorId]
  );

  return result.rows[0] || null;
}

async function updateLastSeen(visitorId) {
  const result = await query(
    `UPDATE visitors
     SET last_seen_at = NOW()
     WHERE id = $1 AND status = 'active'
     RETURNING id, last_seen_at`,
    [visitorId]
  );

  return result.rows[0] || null;
}

async function deactivateVisitor(visitorId) {
  const result = await query(
    `UPDATE visitors
     SET status = 'disabled',
         last_seen_at = NOW()
     WHERE id = $1
     RETURNING id, status`,
    [visitorId]
  );

  return result.rows[0] || null;
}

module.exports = {
  createVisitor,
  getVisitorById,
  updateLastSeen,
  deactivateVisitor
};
