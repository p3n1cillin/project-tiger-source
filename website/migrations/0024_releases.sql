-- Tester releases served from R2 through the Worker (worker/releases.mjs), and the counters that keep R2 inside its
-- free tier: 'reads:YYYY-MM-DD' (R2 reads after a cache miss), 'classA:YYYY-MM' (uploads and list pages).
CREATE TABLE IF NOT EXISTS releases(
 tag TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 published_at TEXT NOT NULL,
 assets TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'live'
);
CREATE INDEX IF NOT EXISTS releases_live ON releases(state,published_at);
CREATE TABLE IF NOT EXISTS r2_counters(
 k TEXT PRIMARY KEY,
 n INTEGER NOT NULL
);
