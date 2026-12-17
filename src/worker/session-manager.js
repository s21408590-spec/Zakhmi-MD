
const { query } = require("../db/pool");

const {
  acquireWorkerLease,
  releaseWorkerLease
} = require("../db/repositories/worker-leases");

async function claimSession(sessionId, workerId) {
  if (!sessionId || !workerId) {
    throw new Error("Session ID and Worker ID are required.");
  }

  const sessionResult = await query(
    `SELECT
       ws.id,
       ws.visitor_id,
       ws.status,
       v.status AS visitor_status
     FROM whatsapp_sessions ws
     JOIN visitors v ON v.id = ws.visitor_id
     WHERE ws.id = $1
     LIMIT 1`,
    [sessionId]
  );

  const session = sessionResult.rows[0];

  if (!session || session.visitor_status !== "active") {
    return {
      claimed: false,
      reason: "SESSION_NOT_AVAILABLE"
    };
  }

  if (session.status === "logged_out") {
    return {
      claimed: false,
      reason: "SESSION_LOGGED_OUT"
    };
  }

  const lease = await acquireWorkerLease(sessionId, workerId);

  if (!lease) {
    return {
      claimed: false,
      reason: "SESSION_OWNED_BY_ANOTHER_WORKER"
    };
  }

  return {
    claimed: true,
    sessionId: session.id,
    visitorId: session.visitor_id,
    workerId: lease.worker_id,
    lockedUntil: lease.locked_until
  };
}

async function releaseSession(sessionId, workerId) {
  return releaseWorkerLease(sessionId, workerId);
}

module.exports = {
  claimSession,
  releaseSession
};
