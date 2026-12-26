-- Each accepted Play (the launcher asking for the relay address): which tester id, and when. Lets staff match a
-- report or a failed start to a tester even when no relay session was opened. Pruned after 30 days.
CREATE TABLE IF NOT EXISTS tester_key_uses(
 tester TEXT NOT NULL,
 at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tester_key_uses_at ON tester_key_uses(at);
CREATE INDEX IF NOT EXISTS tester_key_uses_tester ON tester_key_uses(tester,at);
