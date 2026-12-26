-- 0.1.12 on: the launcher's upload_uid (made once when a report is queued, kept across retries) -> the report id it was
-- stored as. A repeat within 7 days gets the first id back instead of being stored twice. Pruned daily after 7 days.
CREATE TABLE IF NOT EXISTS report_uploads(
 uid TEXT PRIMARY KEY,
 report_id TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS report_uploads_created ON report_uploads(created_at);
