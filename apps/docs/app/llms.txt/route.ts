import { origin } from '@/lib/shared';
import { docsLlms } from '@/lib/source';

export const revalidate = false;

// The prices are a second copy of PRICES in apps/web/lib/site.ts. Change both together.
const intro = `# ScroSync

> ScroSync is an open source (AGPL-3.0) app that keeps your watch history from streaming services, media servers and players in one library. It reads Netflix, Prime Video, Crunchyroll, YouTube, JioHotstar and Apple TV+ on the user's own device, and syncs with Plex, Jellyfin, Emby, Stremio, Trakt, SIMKL and AniList.

- Hosted: 7-day free trial without a card, then $1.50 a month, $10 a year or $59 once.
- Self-hosted: free with Docker Compose, with every feature.
- Privacy: streaming passwords and cookies stay on the device. Strict E2EE mode also encrypts the library before it syncs.

## Product

- [Pricing](${origin}/pricing): Hosted plans, self-hosting and billing questions.
- [Privacy policy](${origin}/privacy): What is stored and who receives it.
- [Source code](https://github.com/scrosync/scrosync): Server, apps, browser extension and docs.

`;

export async function GET() {
  const index = await (await docsLlms.serve('/llms.txt'))!.text();
  return new Response(intro + index.replace(/^# .*/, '## Documentation'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
