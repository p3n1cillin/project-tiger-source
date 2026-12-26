CREATE TABLE IF NOT EXISTS quarantine (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 iv TEXT NOT NULL,
 ciphertext TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS quarantine_date ON quarantine(created_at);
