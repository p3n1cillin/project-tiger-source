-- Tester key by Discord sign-in (worker/tester-link.mjs): one row per launcher sign-in, deleted when the launcher collects
-- its answer or by the daily cron after an hour. Only SHA-256 hashes of the poll, link and confirm tokens, never a key.
CREATE TABLE IF NOT EXISTS tester_links(
 poll_sha256 TEXT PRIMARY KEY,
 web_sha256 TEXT NOT NULL UNIQUE,
 code TEXT NOT NULL,
 created_at TEXT NOT NULL,
 discord_user TEXT,
 confirm_sha256 TEXT,
 outcome TEXT
);
