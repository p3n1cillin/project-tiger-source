-- Lifetime views of each public YouTube upload, one row per video per UTC day, so the dashboard shows which videos grow.
CREATE TABLE IF NOT EXISTS growth_videos(
 day TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL, short INTEGER NOT NULL, published TEXT,
 views INTEGER NOT NULL, likes INTEGER, comments INTEGER,
 PRIMARY KEY(day,id)
);
