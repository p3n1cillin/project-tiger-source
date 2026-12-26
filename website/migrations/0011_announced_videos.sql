-- Channel uploads already announced in Discord, so each Short is posted once.
CREATE TABLE IF NOT EXISTS announced_videos(
 id TEXT PRIMARY KEY,
 announced_at TEXT NOT NULL
);
