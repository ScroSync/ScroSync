-- AniList support is gone: its API terms do not allow tracker services.
DELETE FROM external_connections WHERE type = 'ANILIST';
ALTER TABLE external_connections DROP CONSTRAINT external_connections_type;
ALTER TABLE external_connections
    ADD CONSTRAINT external_connections_type CHECK (type IN ('JELLYFIN', 'EMBY', 'PLEX', 'STREMIO', 'TRAKT', 'SIMKL'));
