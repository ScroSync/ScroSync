-- The payment page this account opened last, so that the next one can close it.
ALTER TABLE users ADD COLUMN checkout_session TEXT;
