# ScroSync Companion

The browser extension of [ScroSync](https://scrosync.com). It reads your own watch history from the streaming services you
allow and gives it to the ScroSync page you have open. How to load it while you work on it:
https://scrosync.com/docs/browser-extension.

## Build the store packages from source

These steps give the same files as the packages in the Chrome Web Store and Firefox Add-ons. Run them in the root of the
repository, on Linux or macOS. You need [Bun](https://bun.sh) 1.5.0 and `zip`.

```bash
curl -fsSL https://bun.sh/install | bash -s "bun-v1.5.0"
bun install --frozen-lockfile
bun run --filter @scrosync/adapters build
bun run --filter @scrosync/extension package
```

The packages are in `apps/extension/release`. To compare, unpack them: a zip also holds the time of the build.

| In the package | Made from |
| --- | --- |
| `background.js`, `options.js`, `relay.js`, `content.js` | `apps/extension/src` |
| `adapters.iife.js` | `packages/adapters/src`, `packages/core/src` and [Zod](https://zod.dev) |
| `manifest.json` | `apps/extension/build.mjs` |

esbuild bundles the files, and `adapters.iife.js` is minified too. Nothing is obfuscated, and the extension loads no code from the internet.

[STORE.md](STORE.md) has the texts and answers for the stores.
