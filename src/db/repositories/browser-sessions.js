
const crypto = require("crypto");
const { query } = require("../pool");

const SESSION_DAYS = 7;

function createRawToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function hashToken(token) {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
}

async function createBrowserSession(visitorId) {
  const token = createRawToken();
  const tokenHash = hashToken(token);

  const result = await query(
    `INSERT INTO browser_sessions
      (visitor_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 day'))
     RETURNING id, visitor_id, expires_at`,
    [visitorId, tokenHash, SESSION_DAYS]
  );

  return {
    token,
    session: result.rows[0]
  };
}

async function findBrowserSession(token) {
  if (!token || typeof token !== "string") {
    return null;
  }

  const result = await query(
    `SELECT
       browser_sessions.id,
       browser_sessions.visitor_id,
       browser_sessions.expires_at,
       visitors.status AS visitor_status
     FROM browser_sessions
     JOIN visitors
       ON visitors.id = browser_sessions.visitor_id
     WHERE browser_sessions.token_hash = $1
       AND browser_sessions.revoked_at IS NULL
       AND browser_sessions.expires_at > NOW()
       AND visitors.status = 'active'
     LIMIT 1`,
    [hashToken(token)]
  );

  return result.rows[0] || null;
}

async function revokeBrowserSession(token) {
  if (!token || typeof token !== "string") {
    return false;
  }

  const result = await query(
    `UPDATE browser_sessions
     SET revoked_at = NOW()
     WHERE token_hash = $1
       AND revoked_at IS NULL
     RETURNING id`,
    [hashToken(token)]
  );

  return result.rowCount > 0;
}

module.exports = {
  createBrowserSession,
  findBrowserSession,
  revokeBrowserSession
};
