CREATE TABLE IF NOT EXISTS members (
 email_hash TEXT PRIMARY KEY, salt TEXT NOT NULL, password_hash TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS member_invites (
 token_hash TEXT PRIMARY KEY, email_hash TEXT NOT NULL, expires_at INTEGER NOT NULL,
 used_at INTEGER, approval TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS member_sessions (
 token_hash TEXT PRIMARY KEY, email_hash TEXT NOT NULL REFERENCES members(email_hash),
 expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON member_sessions(expires_at);
CREATE TABLE IF NOT EXISTS member_limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
