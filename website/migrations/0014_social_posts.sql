-- Items already shared to each social network (key: NETWORK:KIND:ID), so each Dev Blog, video and Short is posted once.
CREATE TABLE IF NOT EXISTS social_posts(
 key TEXT PRIMARY KEY,
 posted_at TEXT NOT NULL
);
