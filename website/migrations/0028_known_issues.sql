-- The known-issues document (13 Dec 2026): one row, written through PUT /api/internal/known-issues, shown in
-- Discord #known-issues, at /status and in /embed/known-issues.
CREATE TABLE IF NOT EXISTS known_issues (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  markdown TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
