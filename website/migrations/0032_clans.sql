-- Clans of Guardians on our servers (worker/clans.mjs). Accounts are tester_accounts ids, so a rename keeps the place.
-- open=1 means anyone may join, 0 by invitation. Clan 1 is the project's own: open, without a founder, never removed.
CREATE TABLE IF NOT EXISTS clans(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 name_lc TEXT NOT NULL UNIQUE,
 tag TEXT NOT NULL,
 open INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS clan_members(
 account TEXT PRIMARY KEY,
 clan INTEGER NOT NULL,
 role TEXT NOT NULL,
 joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS clan_members_clan ON clan_members(clan);
CREATE TABLE IF NOT EXISTS clan_invites(
 clan INTEGER NOT NULL,
 account TEXT NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(clan,account)
);
INSERT OR IGNORE INTO clans(id,name,name_lc,tag,open,created_at) VALUES(1,'Project Tiger','project tiger','TGR',1,'2027-01-01T00:00:00.000Z');
