-- The members feature was retired: nothing in worker/ reads or writes these tables any more.
-- The owner (penicillin) approved dropping them (and the personal data in them) on 7 Dec 2026. No export was kept on purpose.
DROP INDEX IF EXISTS invitation_mail_pending;
DROP INDEX IF EXISTS invitation_mail_request;
DROP INDEX IF EXISTS request_age;
DROP INDEX IF EXISTS session_expiry;
DROP TABLE IF EXISTS invitation_mail;
DROP TABLE IF EXISTS request_receipts;
DROP TABLE IF EXISTS member_requests;
DROP TABLE IF EXISTS member_limits;
DROP TABLE IF EXISTS member_sessions;
DROP TABLE IF EXISTS member_invites;
DROP TABLE IF EXISTS members;
