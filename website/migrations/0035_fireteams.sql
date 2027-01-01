-- Players looking for others (worker/fireteams.mjs): one open post per tester account, and who joined it. starts says what
-- the player chose: now, tonight or at a time. Ended posts are not shown any more and are deleted by the daily cron.
CREATE TABLE IF NOT EXISTS fireteams(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 account TEXT NOT NULL UNIQUE,
 activity TEXT NOT NULL,
 note TEXT NOT NULL,
 wanted INTEGER NOT NULL,
 starts TEXT NOT NULL,
 starts_at TEXT NOT NULL,
 ends_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fireteam_members(
 fireteam INTEGER NOT NULL,
 account TEXT NOT NULL,
 joined_at TEXT NOT NULL,
 PRIMARY KEY(fireteam,account)
);
