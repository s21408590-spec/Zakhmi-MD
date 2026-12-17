
CREATE TABLE IF NOT EXISTS visitors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS whatsapp_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id UUID NOT NULL UNIQUE
        REFERENCES visitors(id) ON DELETE CASCADE,
    phone_number VARCHAR(30),
    status VARCHAR(30) NOT NULL DEFAULT 'disconnected',
    worker_id VARCHAR(100),
    last_connected_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS browser_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id UUID NOT NULL
        REFERENCES visitors(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pairing_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id UUID NOT NULL
        REFERENCES visitors(id) ON DELETE CASCADE,
    phone_number VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_auth_state (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL
        REFERENCES whatsapp_sessions(id) ON DELETE CASCADE,
    auth_key TEXT NOT NULL,
    encrypted_value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(session_id, auth_key)
);

CREATE TABLE IF NOT EXISTS user_settings (
    visitor_id UUID PRIMARY KEY
        REFERENCES visitors(id) ON DELETE CASCADE,
    prefix VARCHAR(10) NOT NULL DEFAULT '.',
    bot_name VARCHAR(100) NOT NULL DEFAULT 'SHAHZAD MD',
    bot_mode VARCHAR(20) NOT NULL DEFAULT 'public',
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS worker_leases (
    session_id UUID PRIMARY KEY
        REFERENCES whatsapp_sessions(id) ON DELETE CASCADE,
    worker_id VARCHAR(100) NOT NULL,
    locked_until TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    visitor_id UUID REFERENCES visitors(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_status
ON whatsapp_sessions(status);

CREATE INDEX IF NOT EXISTS idx_sessions_worker
ON whatsapp_sessions(worker_id);

CREATE INDEX IF NOT EXISTS idx_auth_session
ON whatsapp_auth_state(session_id);

CREATE INDEX IF NOT EXISTS idx_browser_visitor
ON browser_sessions(visitor_id);

CREATE INDEX IF NOT EXISTS idx_browser_expiry
ON browser_sessions(expires_at);

CREATE INDEX IF NOT EXISTS idx_pairing_visitor
ON pairing_requests(visitor_id);

CREATE INDEX IF NOT EXISTS idx_pairing_expiry
ON pairing_requests(expires_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_pending_pairing
ON pairing_requests(visitor_id)
WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_audit_visitor
ON audit_logs(visitor_id);

CREATE INDEX IF NOT EXISTS idx_audit_created
ON audit_logs(created_at);
