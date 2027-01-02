-- Friend requests made in Discord by naming a member (worker/friends.mjs). They stay apart from friend_links until the member
-- accepts, and are kept whether or not that member has a Guardian, so that the asker learns neither the Guardian's name nor
-- whether there is one. For the same reason a declined one stays in the asker's list (declined = 1) until they take it back.
CREATE TABLE IF NOT EXISTS friend_asks(
 id INTEGER PRIMARY KEY,
 asker TEXT NOT NULL,
 member TEXT NOT NULL,
 declined INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL,
 UNIQUE(asker,member)
);
CREATE INDEX IF NOT EXISTS friend_asks_member ON friend_asks(member);
