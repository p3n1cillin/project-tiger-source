CREATE TABLE IF NOT EXISTS daily_editions (
 publication_day TEXT PRIMARY KEY,
 record_id TEXT NOT NULL,
 created_at TEXT NOT NULL
);
INSERT OR IGNORE INTO daily_editions(publication_day,record_id,created_at)
SELECT substr(json_extract(payload,'$.published_at'),1,10),id,updated_at
FROM records WHERE kind='devblogs' ORDER BY updated_at ASC;
