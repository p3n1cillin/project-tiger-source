-- Daily page-view counts by source (?ref= tag or referring site) and landing page. No visitor identifiers.
CREATE TABLE IF NOT EXISTS referral_daily(
 day TEXT NOT NULL,
 source TEXT NOT NULL,
 path TEXT NOT NULL,
 hits INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(day,source,path)
);
