-- What a player's own page shows of their Guardians (worker/guardians.mjs): one row per tester account, replaced by the VPS
-- through PUT /api/internal/guardians when the save changed. Goes with the account, or 90 days after the last save.
CREATE TABLE IF NOT EXISTS guardians(
 account TEXT PRIMARY KEY,
 payload TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
