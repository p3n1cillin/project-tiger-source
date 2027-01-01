-- Where a player's PC is found by those they play with while our servers are down (worker/friends.mjs, /api/peers). One row per
-- account, renewed every minute by a running launcher. The node is a public key made by the launcher, never an address.
CREATE TABLE IF NOT EXISTS peers(
 account TEXT PRIMARY KEY,
 node TEXT NOT NULL,
 seen_at TEXT NOT NULL
);
