-- Small key/value state for the Discord automations (worker/discord-automation.mjs): the last message id read per channel,
-- the hour-long reply cooldown per author, bug posts already asked for a zip, and the days a mod summary was posted.
CREATE TABLE IF NOT EXISTS automation_state(
 key TEXT PRIMARY KEY,
 value TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
