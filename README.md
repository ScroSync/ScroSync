<p align="center">
  <img src=".github/banner.webp" alt="ScroSync. One watch history. Every screen. iPhone, Android and web.">
</p>
<h1 align="center">ScroSync</h1>
<p align="center"><strong>Open source watch history for your streaming services, media servers and players</strong></p>
<p align="center">
  <a href="https://scrosync.com/docs">Docs</a> ·
  <a href="https://scrosync.com/docs/self-hosting">Self-host</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="SECURITY.md">Security</a>
</p>

<p align="center">
  <img src="apps/docs/public/screens/library.webp" width="220" alt="Library: the show you watched last, then a row of posters for each status">
  <img src="apps/docs/public/screens/stats.webp" width="220" alt="Stats: hours watched, streaks and top genres">
  <img src="apps/docs/public/screens/calendar.webp" width="220" alt="Calendar: the next episodes of your shows, by day">
</p>

## Why

Netflix, Prime Video, Plex, Jellyfin, Stremio and Trakt each keep their own history, and none of them talk to each
other. ScroSync puts every play in one library and keeps the services you link in step.

## What it does

- **Reads streaming services on your device.** Netflix, Prime Video, Crunchyroll, YouTube, JioHotstar and Apple TV+,
  through the app or the browser extension. Your sign-ins and cookies never leave it.
- **Syncs both ways** with Plex, Jellyfin, Emby, Trakt, SIMKL, Stremio and AniList. The latest play wins, episode by
  episode. Kodi and mpv send their plays in.
- **One show, wherever you watched it.** Half a season on one service and the rest on Plex is still one show.
- **Imports** from Trakt, Letterboxd, IMDb and MyDramaList, and exports everything at any time.
- **Private.** Strict E2EE mode encrypts your library on your device before it syncs. No ads, no analytics.
- **No API keys needed.** Titles come from Wikidata, Wikipedia and TVmaze. A TMDB token is optional.

## Get started

**ScroSync Hosted** runs it for you: a 7-day free trial, then $1.50 a month, $10 a year or $59 once.

**Self-hosting** is free. On one machine with Docker:

```bash
./scripts/init-env.sh scrosync.example.com   # writes .env with fresh passwords and keys
docker compose up -d                         # gets an HTTPS certificate for that name
```

The first start builds the server, which needs 8 GB of memory; prebuilt images from a release skip that. Already running
a reverse proxy? See [Self-hosting](https://scrosync.com/docs/self-hosting).

## Contributing

Bug reports, ideas and code are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, tests and the rules the code
keeps. By opening a pull request you accept the [CLA](CLA.md). Everyone follows the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

ScroSync is free software under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`). If you
run a modified version as a network service, offer its source to the people who use it (section 13). An
[additional permission](APP_STORE_EXCEPTION.md) allows distribution through app stores such as the Apple App Store and
Google Play.

Third-party parts keep their own licences, for example the Lucide icons (ISC) and the Expo template notice in
`apps/app/LICENSE` (MIT).
