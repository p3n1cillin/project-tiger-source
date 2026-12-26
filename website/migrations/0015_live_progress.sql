-- Public status notes from the lab, sent by the PC from files the dev machine marks public. Kept 30 days on display.
CREATE TABLE IF NOT EXISTS live_progress(
 id INTEGER PRIMARY KEY,
 step TEXT NOT NULL,
 state TEXT NOT NULL,
 headline TEXT NOT NULL,
 observed_at TEXT NOT NULL,
 received_at TEXT NOT NULL,
 UNIQUE(step,state,observed_at)
);
CREATE INDEX IF NOT EXISTS live_progress_observed ON live_progress(observed_at);
