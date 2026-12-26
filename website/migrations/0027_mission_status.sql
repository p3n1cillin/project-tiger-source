-- Launcher mission status: one short status per launcher activity index, kept by the triage seat from tester reports
-- and read by the launcher's Missions and strikes list at startup. Replaced whole on every write.
CREATE TABLE IF NOT EXISTS mission_status(
 idx INTEGER PRIMARY KEY,
 status TEXT NOT NULL,
 note TEXT NOT NULL,
 updated_at INTEGER NOT NULL
);
