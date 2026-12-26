-- Friends between Guardians (worker/friends.mjs). Accounts are the "a"+12hex ids of tester_accounts, so a rename keeps the
-- link. One row per pair, a < b, status 'pending' (requester asked) or 'accepted'. presence: who has a live set on our
-- servers, replaced every minute by the VPS via PUT /api/internal/presence, rows older than 150 s count as offline.
CREATE TABLE IF NOT EXISTS friend_links(
 a TEXT NOT NULL,
 b TEXT NOT NULL,
 status TEXT NOT NULL,
 requester TEXT NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(a,b)
);
CREATE INDEX IF NOT EXISTS friend_links_b ON friend_links(b);
CREATE TABLE IF NOT EXISTS presence(
 account TEXT PRIMARY KEY,
 seen_at TEXT NOT NULL
);
