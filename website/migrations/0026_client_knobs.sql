-- Remote client knobs (penicillin, 12 Dec 2026): the launcher reads GET /api/client-knobs at each game start and puts the
-- D1_* values into the emulator's environment (the tester's own settings win). One row, edited through the
-- authenticated PUT /api/internal/client-knobs. An empty env is the off state.
CREATE TABLE IF NOT EXISTS client_knobs(
 id INTEGER PRIMARY KEY CHECK(id=1),
 body TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO client_knobs(id,body,updated_at) VALUES(1,'{"version":1,"env":{}}','2026-12-12T00:00:00Z');
