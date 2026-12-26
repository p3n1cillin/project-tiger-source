-- When the owner's Scout role was last confirmed (worker/tester-relay.mjs). Set at issue and on each live check, so a
-- short Discord outage doesn't stop testers whose role was confirmed in the last 24 hours. No new personal data.
ALTER TABLE tester_keys ADD COLUMN role_ok_at TEXT;
