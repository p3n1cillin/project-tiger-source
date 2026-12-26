CREATE TABLE IF NOT EXISTS member_requests (
 id TEXT PRIMARY KEY, email_hash TEXT NOT NULL, kind TEXT NOT NULL,
 pending_key TEXT UNIQUE, iv TEXT NOT NULL, ciphertext TEXT NOT NULL,
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewed','declined','invited')),
 decision_iv TEXT, decision_ciphertext TEXT
);
CREATE INDEX IF NOT EXISTS request_age ON member_requests(created_at);
CREATE TABLE IF NOT EXISTS request_receipts (
 token_hash TEXT PRIMARY KEY, payload_hash TEXT NOT NULL,
 request_id TEXT NOT NULL, created_at INTEGER NOT NULL
);
