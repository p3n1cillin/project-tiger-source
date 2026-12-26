-- Two missions can share a world id (The World's Grave and The Sword of Crota are both act_moon_m3_lowercitadel).
-- Keyed on world alone, the second overwrote the first. A mission is now its world id plus its name (case-insensitive),
-- still one row per mission per poster.
CREATE TABLE mission_notes_new(
 world TEXT NOT NULL,
 author_id TEXT NOT NULL,
 name TEXT NOT NULL COLLATE NOCASE,
 works TEXT NOT NULL,
 broken TEXT NOT NULL,
 other TEXT NOT NULL,
 release TEXT,
 message_url TEXT NOT NULL,
 posted_at INTEGER NOT NULL,
 PRIMARY KEY(world,name,author_id)
);
INSERT INTO mission_notes_new(world,author_id,name,works,broken,other,release,message_url,posted_at)
 SELECT world,author_id,name,works,broken,other,release,message_url,posted_at FROM mission_notes;
DROP TABLE mission_notes;
ALTER TABLE mission_notes_new RENAME TO mission_notes;
CREATE INDEX IF NOT EXISTS mission_notes_posted ON mission_notes(posted_at);
