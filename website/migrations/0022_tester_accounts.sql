-- The tester's account on our servers (worker/tester-account.mjs): the Guardian name and the start choice, keyed by the
-- tester id (stable across a tester's keys). account is "a" + 12 lowercase hex, minted once and kept on a rename, and names
-- are unique ignoring case (name_lc). Rows of testers with no key left are deleted by the daily cron.
CREATE TABLE IF NOT EXISTS tester_accounts(
 tester TEXT PRIMARY KEY,
 account TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL,
 name_lc TEXT NOT NULL UNIQUE,
 start TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
