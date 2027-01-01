-- Signed-in browsers on the website (worker/web-session.mjs): one row per sign-in, for 24 hours, deleted at sign-out or by
-- the daily cron. Only the SHA-256 of the cookie's token, never the token.
CREATE TABLE IF NOT EXISTS web_sessions(
 token_sha256 TEXT PRIMARY KEY,
 discord_user TEXT NOT NULL,
 expires_at TEXT NOT NULL
);
