-- The user keeps this show first in Up next. Null: never chosen, or sent by an app that does not know pins yet.
ALTER TABLE canonical_media_state ADD COLUMN pinned BOOLEAN;
