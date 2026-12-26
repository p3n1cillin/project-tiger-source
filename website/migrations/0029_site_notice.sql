-- Maintenance notice (15 Dec 2026): the launcher reads GET /api/notice and shows the message while it is current.
-- One row, set or cleared through the authenticated PUT /api/internal/notice. No row is the off state.
CREATE TABLE IF NOT EXISTS site_notice(
 id INTEGER PRIMARY KEY CHECK(id=1),
 body TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
