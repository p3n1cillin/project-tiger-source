-- Mission status notes: testers post a .txt in #tester-chat with one [Mission (world_id): What works / What doesn't work]
-- block per mission, the bot saves each block here and /mission-status reads it back. One row per mission per poster:
-- a newer file from the same poster replaces their older entry for that mission. Text only, as the poster wrote it.
CREATE TABLE IF NOT EXISTS mission_notes(
 world TEXT NOT NULL,
 author_id TEXT NOT NULL,
 name TEXT NOT NULL,
 works TEXT NOT NULL,
 broken TEXT NOT NULL,
 other TEXT NOT NULL,
 release TEXT,
 message_url TEXT NOT NULL,
 posted_at INTEGER NOT NULL,
 PRIMARY KEY(world,author_id)
);
CREATE INDEX IF NOT EXISTS mission_notes_posted ON mission_notes(posted_at);
