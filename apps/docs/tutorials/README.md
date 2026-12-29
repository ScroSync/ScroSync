# Tutorial videos

Sources for the four short videos in the user docs. Each video is one HTML page that [HyperFrames](https://github.com/heygen-com/hyperframes) renders frame by frame.

| Source                   | Shows                                                              |
| ------------------------ | ------------------------------------------------------------------ |
| `connect-a-service.html` | Connect a streaming service and run the first sync                 |
| `mark-watched.html`      | Mark one episode, mark up to an episode, undo, resume              |
| `import-history.html`    | Import an export file and settle unsure titles in Match review     |
| `self-host.html`         | Start your own server with Docker Compose and create an account    |

The rendered files are in `../public/tutorials`: `<slug>.mp4`, `<slug>.jpg` (poster) and `<slug>.vtt` (captions). The site serves them from `/tutorials/`.

The videos are silent. Every step is written on screen, and the captions repeat those lines.

## Commands

You need Node.js 22.19 or later, and `ffmpeg` with `ffprobe`. HyperFrames runs through `npx` at a fixed version, so it is not a dependency of this repository. The first run downloads it and a headless Chrome.

Run everything from this folder. Pass absolute paths (`$PWD/…`), because `npx` can resolve relative paths against `apps/docs`.

```sh
cd apps/docs/tutorials
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1

# Preview: still frames at the times you name, in seconds
npx --yes hyperframes@0.10.80 snapshot "$PWD/mark-watched.html" --at 2,9,16.3 --no-end -o "$PWD/snapshots"

# Preview: a quick, rough video of the whole page
npx --yes hyperframes@0.10.80 render "$PWD" -c mark-watched.html -q draft -o "$PWD/renders/preview.mp4"

# Lint: structure of the page
npx --yes hyperframes@0.10.80 lint "$PWD/mark-watched.html"

# Check: lint, plus layout, motion and contrast in a real browser
npx --yes hyperframes@0.10.80 check "$PWD/mark-watched.html"

# Render: mp4, poster and captions into ../public/tutorials
./render.sh                 # all four, one at a time, about 3 minutes on a laptop
./render.sh mark-watched    # one
CRF=30 ./render.sh mark-watched    # one, smaller file
```

`check` must end with exit code 0. These messages are expected:

- "No composition found … No index.html file found" and "Check report was not recorded". There is no `index.html`, because each page is its own video.
- `film_silent`. The videos have no sound on purpose.
- `text_below_floor`, `line_unread` and `panel_out_of_canvas`. The phone shows the real interface with small text, and the camera moves in on the part that matters.
- Contrast warnings on disabled buttons and on text behind a sheet.

After a render, look at the result once per second of video:

```sh
ffmpeg -i ../public/tutorials/mark-watched.mp4 -vf "fps=1,scale=640:-1,tile=3x12" -frames:v 1 -update 1 renders/sheet.jpg
```

Keep each video under 3 MB and each poster under 200 KB.

## How a page works

- `#root` holds the size, the length (`data-duration`) and the time of the poster frame (`data-poster`), in seconds.
- Each `.step` element is one step line with its own `data-start` and `data-duration`. The captions come from the same elements (`captions.mjs`), so there is one place to edit the text. The steps must follow each other without a gap and end at `data-duration`; the script stops with an error if they do not.
- The hidden `.assets` block names every font and picture the page uses. HyperFrames only serves files that it finds in the markup.
- `shared/kit.css` holds the design tokens and the parts of the phone, terminal and browser.
- `shared/kit.js` holds the parts (`ui`, `mountPhone`) and the motion helpers (`film`): camera, tap, push, sheet, toast.
- The timeline is one paused GSAP timeline, built in one go and registered on `window.__timelines`. Do not use timers, random values, the current date or network requests in a page: a frame must look the same every time it is drawn.
- Tap positions are measured from the element you name, so they follow layout changes.

When the app changes, compare the labels in the pages with the screens in `apps/app`. The pages are drawings of the app, not recordings of it, and nothing updates them automatically.

## Content rules

- Use only the invented titles in `shared/art`. No real films, shows or accounts.
- Show a service by its plain name, with a letter tile on the stand-in pages. No logos.
- The sign-in page, the file picker and the player are neutral stand-ins, not copies of the real ones.

## Licences

- HyperFrames: Apache 2.0. It allows commercial use and has no fee per render. HeyGen's paid cloud rendering and templates are not used here.
- GSAP: loaded from a CDN when a page runs, and not copied into this repository, because it has its own licence ([standard "no charge" licence](https://gsap.com/community/standard-license/)). It is not part of the rendered files. A render therefore needs a network connection.
- Manrope and JetBrains Mono: SIL Open Font License 1.1. Lucide icons: ISC. The licence texts are next to the files in `shared/`.
