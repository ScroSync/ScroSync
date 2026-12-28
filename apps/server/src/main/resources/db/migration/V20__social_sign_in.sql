-- Sign-in with Google or Apple. An account made that way has no password until the user sets one by email.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
CREATE TABLE user_identities (
    provider     VARCHAR(16) NOT NULL CHECK (provider IN ('GOOGLE', 'APPLE')),
    subject_hash CHAR(64)    NOT NULL,
    user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (provider, subject_hash)
);
CREATE INDEX user_identities_user_idx ON user_identities (user_id);
