CREATE TABLE invitation_mail (
 token_hash TEXT PRIMARY KEY,
 email_hash TEXT NOT NULL,
 request_id TEXT,
 iv TEXT NOT NULL,
 ciphertext TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','accepted','failed','unknown','cancelled')),
 attempts INTEGER NOT NULL DEFAULT 0,
 first_attempt_at INTEGER,
 attempted_at INTEGER,
 accepted_at INTEGER,
 provider_id TEXT,
 error_code TEXT,
 expires_at INTEGER NOT NULL,
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE INDEX invitation_mail_pending ON invitation_mail(status,created_at);
CREATE INDEX invitation_mail_request ON invitation_mail(request_id);
