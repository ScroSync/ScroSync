# ScroSync Design

This file is the design entry point for the main repository. The editable design
source lives in the nested design repository at [`design/figcraft/`](design/figcraft/README.md);
the marketing site implementation lives in [`apps/web`](apps/web).

## Brand

- **Name:** ScroSync (`scrosync` for slugs, packages and env vars, `SCROSYNC_` for env vars).
- **Tagline:** One watch history. Every screen.
- **Direction:** Cinema Dark — near-black canvas, poster-first, one amber accent.
- **Type:** Manrope everywhere (400–800). JetBrains Mono for code snippets.
- **Shape:** Cards 24 px radius, controls/chips pill, posters 14 px, 8 px grid.
- **Logo:** play button cut into three rows (FigCraft Logo page, option E), ink on amber. Every icon file is made from it.
- **Iconography:** Lucide, 2.0 px stroke (2.4 active).
- **Motion:** Quiet. Hover states, scroll reveals and short feedback on something the user just did; no decorative animation.
  The landing page may also tell a story while the visitor scrolls: see "Landing page".

### Colour tokens

| Token | Dark | Light |
| --- | --- | --- |
| `bg` | `#0B0B0D` | `#F7F6F3` |
| `surface` | `#17171B` | `#FFFFFF` |
| `surface2` | `#232329` | `#ECEAE5` |
| `text` | `#F4F4F5` | `#141416` |
| `muted` | `#9A9AA3` | `#6A6A72` |
| `border` | `#2A2A31` | `#E2E0DA` |
| `track` | `#3A3A43` | `#DAD8D1` |
| `accent` | `#F5B841` | `#F2B33D` |
| `onAccent` | `#1A1200` | `#1A1200` |
| `link` | `#F5B841` | `#A86A00` |
| `good` | `#4ADE80` | `#15803D` |
| `warn` | `#FBBF24` | `#B45309` |
| `danger` | `#F87171` | `#DC2626` |

## Where things live

| Path | Repo | What it is |
| --- | --- | --- |
| `design/figcraft/` | private design repo | FigCraft master, app screens, landing page boards, logo options, exports. |
| `apps/web/` | main repo | Next.js + Tailwind landing page implementing the FigCraft landing design. |
| `apps/docs/` | main repo | Fumadocs documentation site. |
| `apps/app/` | main repo | Expo / React Native app (iOS, Android, web). |
| `apps/extension/` | main repo | Browser extension adapters. |
| `apps/server/` | main repo | Spring Boot server. |
| `DESIGN.md` | main repo | This file. |

## Landing page

The code in `apps/web` is the current design. Its board is the R8 landing in `design/figcraft/refined-options.figcraft`;
the older boards `L1 · Desktop landing` and `L2 · Mobile landing` are out of date.

- The phones show an invented library: never use real titles or a real account. The images in `apps/web/assets/shots`
  and `apps/docs/public/screens` are pictures of the real app, taken by `design/figcraft/app_shots.ts`. Take them again
  when a screen changes. The status bar and the parts that stay in place while a page scrolls are drawn by
  `site_assets.py`.
- The banner in the README (`.github/banner.webp`) and the share image (`apps/web/app/opengraph-image.png`) are FigCraft
  boards made by `design/figcraft/banners.py`. They name the platforms, never a streaming service.
- No small labels above headings and no numbered cards. Sections are divided by lines and by `surface`. Lists and tables
  sit on a raised card with a 1 px light edge; a soft light in the colour of the artwork sits behind each phone.
- Scroll animation is CSS only (`apps/web/app/motion.css`): `animation-timeline`, behind `@supports` and
  `prefers-reduced-motion`. A browser without it shows the finished page. It follows the scrollbar, so everything plays
  forwards on the way down and backwards on the way up: blocks arrive from below and leave at the top. Each section is a
  sheet with round upper corners that slides over the one before it, which sinks back and dims.
- "Who ScroSync is for" (`PEOPLE` in `page.tsx`) names what each group gets today and links to the guide that starts it.
- Every claim is something the app does today. `SERVICES` and `SYNC` in `apps/web/app/page.tsx` must match
  `(use)/streaming-services.mdx` and `(self-host)/integrations.mdx` in `apps/docs/content/docs`.
- Prices are in `apps/web/lib/site.ts`. Addresses, the legal name and the contact address come from the environment
  (`apps/web/.env.example`); the production build stops when one is missing.

## Documentation site

`apps/docs` is Fumadocs with the notebook layout (a top bar with tabs), dark first, in the colours above. Each tab is a
folder in `content/docs` that does not show in the address: `(use)`, `(self-host)` and `(contribute)`. The user guide is
in `(use)/guide`: one job per page, steps with amber numbers, plain words. The tutorial videos are HyperFrames
compositions in `apps/docs/tutorials`; `render.sh` writes them to `public/tutorials`, and the production build stops when
one is missing.

## App UI spec

Artwork leads. Home is a row of posters under one wide picture; a show opens with its poster in front of its picture;
Library starts with what you watched last, then one row of posters for each status. One small bar or numbered tile stands
for one episode: amber is watched. The top of a screen takes the light of its artwork.

The app screen contract (`SPEC.md`) and approved decisions (`DECISIONS.md`) live in the private design repository.

## Commands

```bash
# private design repo (from design/figcraft)
python3 build.py                 # rebuild scrosync-design.figcraft + exports/<page>/*.png
python3 build.py --only landing  # rebuild only the landing boards into exports/_scratch/landing/

# main repo
bun run --filter @scrosync/web dev     # landing page
bun run --filter @scrosync/web build

bun run --filter @scrosync/docs dev    # Fumadocs docs site
```
