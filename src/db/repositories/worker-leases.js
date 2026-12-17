
const { query } = require("../pool");

const LEASE_SECONDS = 60;

async function acquireWorkerLease(sessionId, workerId) {
  const result = await query(
    `INSERT INTO worker_leases
       (session_id, worker_id, locked_until, updated_at)
     VALUES (
       $1,
       $2,
       NOW() + ($3 * INTERVAL '1 second'),
       NOW()
     )
     ON CONFLICT (session_id)
     DO UPDATE SET
       worker_id = EXCLUDED.worker_id,
       locked_until = EXCLUDED.locked_until,
       updated_at = NOW()
     WHERE worker_leases.locked_until < NOW()
        OR worker_leases.worker_id = EXCLUDED.worker_id
     RETURNING session_id, worker_id, locked_until`,
    [sessionId, workerId, LEASE_SECONDS]
  );

  return result.rows[0] || null;
}

async function renewWorkerLease(sessionId, workerId) {
  const result = await query(
    `UPDATE worker_leases
     SET locked_until = NOW() + ($3 * INTERVAL '1 second'),
         updated_at = NOW()
     WHERE session_id = $1
       AND worker_id = $2
       AND locked_until > NOW()
     RETURNING session_id, worker_id, locked_until`,
    [sessionId, workerId, LEASE_SECONDS]
  );

  return result.rows[0] || null;
}

async function releaseWorkerLease(sessionId, workerId) {
  const result = await query(
    `DELETE FROM worker_leases
     WHERE session_id = $1
       AND worker_id = $2
     RETURNING session_id`,
    [sessionId, workerId]
  );

  return result.rowCount > 0;
}

module.exports = {
  acquireWorkerLease,
  renewWorkerLease,
  releaseWorkerLease
};
