-- Keys for the hosted test servers on the VPS (worker/tester-keys.mjs). Only the SHA-256 of a key is stored, never the key.
-- tester is a random project id for the person (stable across their keys), discord_user links it to Discord so a key can
-- be revoked. Revoked rows are deleted 30 days after revocation by the daily cron.
CREATE TABLE IF NOT EXISTS tester_keys(
 key_sha256 TEXT PRIMARY KEY,
 tester TEXT NOT NULL,
 discord_user TEXT NOT NULL,
 issued_at TEXT NOT NULL,
 revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS tester_keys_user ON tester_keys(discord_user);
