-- One row of growth numbers per UTC day, read live by the owner's growth dashboard. The Worker fills the public counts
-- every hour, and the publisher PC adds YouTube views and subscribers and GitHub traffic. A blank value never replaces a number.
CREATE TABLE IF NOT EXISTS growth_daily(
 day TEXT PRIMARY KEY,
 youtube_subscribers INTEGER, youtube_videos INTEGER, youtube_views INTEGER, youtube_short_views INTEGER,
 discord_members INTEGER, discord_online INTEGER,
 github_stars INTEGER, github_forks INTEGER, github_open_issues INTEGER, github_views_14d INTEGER, github_visitors_14d INTEGER,
 devblogs INTEGER, mission_steps_running INTEGER, site_visits_14d INTEGER,
 updated_at TEXT NOT NULL
);
-- Visits over the 14 days to each day, by source: the website's own counts and GitHub's referring sites.
CREATE TABLE IF NOT EXISTS growth_sources(
 day TEXT NOT NULL, channel TEXT NOT NULL, source TEXT NOT NULL, visits_14d INTEGER NOT NULL, unique_14d INTEGER,
 PRIMARY KEY(day,channel,source)
);
