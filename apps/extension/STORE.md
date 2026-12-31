# Publishing ScroSync Companion

Build the packages with the commands in [README.md](README.md). They land in `release/` as
`scrosync-companion-<version>-chrome.zip` and `…-firefox.zip`. Raise `version` in `package.json` before every upload.

One package serves everybody. It trusts scrosync.com, and people with their own server add its address on the
extension's page (see https://scrosync.com/docs/browser-extension).

## Accounts

- Chrome Web Store: 2-Step Verification on the Google account, a verified contact email (support@scrosync.com) and the
  trader declaration for the EU. A trader's address and phone number are shown in the store.
- Firefox Add-ons: an account with a display name. The store shows that name as the author.

## Order of the first release

1. Merge and deploy the privacy policy that has the section "The browser extension". Reviewers read it.
2. Make the review account (see below).
3. Upload the packages, fill in the forms and submit to both stores.
4. After approval, make the two store pages the defaults of `EXTENSION_URL` in `apps/app/lib/links.ts`, so that "Get the
   extension" also works on servers that people run themselves:
   `https://chromewebstore.google.com/detail/<id>` and `https://addons.mozilla.org/firefox/addon/scrosync-companion/`.
   Deploy, then check the button in both browsers.

## Listing text

**Name:** ScroSync Companion

**Summary** (also `description` in the manifest, at most 132 characters):

```text
Lets your ScroSync library read your watch history from streaming services you are signed in to. Read-only.
```

**Description:**

```text
ScroSync keeps one watch history for everything you watch. Streaming services show your history only to your own browser. This extension reads it there and gives it to the ScroSync page you have open.

It works with Netflix, Prime Video, JioHotstar, Apple TV+, Crunchyroll and YouTube.

HOW IT WORKS
1. Sign in to a streaming service in a normal tab.
2. In ScroSync, open You, then Streaming services, and choose Connect.
3. Read what the extension collects, then agree and allow that one service.
4. Choose Sync now. Your plays appear in your ScroSync library.

WHAT IT READS
- The movies, episodes and videos you watched or started, when, and how far you got.
- A scrambled code of the profile in use, so that two profiles are never mixed.
It never reads your password, your payment details or your other tabs.

YOU STAY IN CONTROL
- It has access to no service when you install it. You allow each one yourself, and you can remove access at any time.
- It reads only while ScroSync is open, in a muted background tab that it closes again, at most every 6 to 12 hours for each service.
- It is read-only. It never changes anything on the service, and it does not play or download video.

WHERE YOUR DATA GOES
To the ScroSync page in your browser, which saves it on your ScroSync server. In Hybrid mode the server can read it. In Strict E2EE mode your browser encrypts it first. It is never sold and never used for ads.

WHAT YOU NEED
- A ScroSync account, at scrosync.com or on your own server. The extension does nothing without it.
- The extension is free. ScroSync Hosted (scrosync.com) is free for 7 days, without a card. After that it needs a paid plan. ScroSync sells that plan, not Google or Mozilla.
- ScroSync is open source, and you can run it on your own server for free. Add the address of your server on the extension's page.

ScroSync is not affiliated with the streaming services. Connect only accounts that are yours.

Privacy policy: https://scrosync.com/privacy
Help: https://scrosync.com/support
Source code: https://github.com/scrosync/scrosync
```

| Field | Chrome Web Store | Firefox Add-ons |
| --- | --- | --- |
| Category | Entertainment | Photos, Music & Videos |
| Language | English | English |
| Website | https://scrosync.com | https://scrosync.com |
| Support | https://scrosync.com/support | support@scrosync.com and https://scrosync.com/support |
| Privacy policy | https://scrosync.com/privacy | https://scrosync.com/privacy |
| Price | Free of charge: the extension itself sells nothing | "Requires payment, non-free services or additional hardware": yes |
| Address name | - | `scrosync-companion` |
| Licence | - | GNU Affero General Public License v3.0 only |
| Platforms | - | Firefox for desktop only |

## Pictures

They are in the private design repository, in `figcraft/exports/extension`. All titles in them are made up.

| File | Use |
| --- | --- |
| `icons/icon-128.png` (in this folder) | Store icon: 96 px of picture with 16 px of empty space around it |
| `1-services.png` to `5-home.png`, 1280x800 | Screenshots for both stores |
| `small-440x280.png` | Chrome: small promo tile |
| `marquee-1400x560.png` | Chrome: marquee promo tile |

## Single purpose

```text
Read the user's own watch history from the streaming services they choose, and give it to the ScroSync web app.
```

## Permission justifications

| Permission | Why |
| --- | --- |
| `scripting` | Runs the packaged history reader in the streaming service's tab that the extension opened, because the service shows the history only to the user's own signed-in browser. |
| `storage` | Keeps the id of the tab of a running sync in session storage, so that a restarted service worker can still close that tab. No history is stored. The addresses of servers that the user adds are kept in local storage. |
| Content script on `https://scrosync.com/*` | Lets the ScroSync page ask for a sync and receive the result. It reads nothing on that page. |
| Optional hosts of the streaming services | One set of addresses for each service. None is asked for at install. The user allows one service at a time on the extension's page, after reading what is collected. |
| Optional `https://*/*`, `http://localhost/*`, `http://127.0.0.1/*` | ScroSync is open source and many people run it on their own server, at an address nobody knows in advance. The user types that address on the extension's page, and the extension asks for that one host only. It never asks for all sites. The same content script then runs there. |

**Remote code:** no. All code is in the package.

## Data disclosures

**Chrome, "What user data do you plan to collect?":** tick **Web history** and **Website content**, nothing else. Then tick
all three statements: no sale to third parties, no use unrelated to the single purpose, no use for creditworthiness.

**Firefox:** `browsingActivity` and `websiteContent`, both required. They are in the manifest, so Firefox shows them at install.

- What: titles, episode numbers, watch times and progress on the allowed services, and a hash of the profile id.
- Where: to the ScroSync page the user has open. In Hybrid mode that page syncs it to the user's ScroSync server. In
  Strict E2EE mode it is encrypted first.
- Sign-in data is not collected. See the notes for the reviewer for how it is used inside the service's own page.

These answers, the extension's own page and the privacy policy must always say the same.

## Review account

1. Create an account with email and password at https://scrosync.com/app. Choose Hybrid mode.
2. A review can take longer than the 7-day trial. Give the account a Lifetime plan.
3. Put the email and password only in the forms of the stores, never in this repository.
4. Delete the account after the review.

## Notes for the reviewer

Firefox: "Notes to reviewer", the long text. Chrome: "Test instructions", the short one, because it takes 500 characters.
Chrome saves that page only together with the user name and password of the review account.

```text
1. Sign in to youtube.com (any account with watch history).
2. Open https://scrosync.com/app and sign in with the test account.
3. You > Streaming services > Connect next to YouTube. The extension's page opens.
4. Choose "Agree and allow" next to YouTube.
5. Back in ScroSync, reload and choose Sync now. The videos appear in Library > Videos. A second sync is refused for some hours, on purpose.
Skip "Your own server". Code: github.com/scrosync/scrosync
```

```text
How to test (YouTube is the quickest: any Google account with some watch history works)
You do not need the part "Your own server" of the extension's page. It is for people who run ScroSync themselves.
1. Sign in to youtube.com in a normal tab.
2. Open https://scrosync.com/app and sign in with the test account.
3. Open You > Streaming services and choose Connect next to YouTube. The page of the extension opens.
4. Choose "Agree and allow" next to YouTube and accept the browser's question.
5. Go back to ScroSync, reload the page and choose Sync now. A muted background tab opens and closes. The videos then appear in Library > Videos.
A second sync of the same service is refused for 6 to 12 hours. This is on purpose, to keep the load on the services low.

What the code does in a streaming service's tab
- It runs only in a tab that the extension opened, only on a service the user allowed, and only when the ScroSync page asks.
- Every request goes to the service's own host and must match a fixed list (packages/adapters/src/guard.ts and provider-config.json). The list has only read requests for the history, and one token request, described next.
- Crunchyroll, JioHotstar and Apple TV+ want a sign-in token in the request header, as their own pages send it. For Crunchyroll the code asks the service for a short-lived token with the session the page already has (POST /auth/v1/token). For JioHotstar and Apple TV+ it uses the token the page already holds. A token is used only for requests to that same service. It never reaches the background script, the ScroSync page or our server, and it is not stored.
- It never sees a password, and it does not touch payment, video or DRM requests.

Source code: https://github.com/scrosync/scrosync. How to build it: apps/extension/README.md.
```

For Firefox, also upload the source code, because the scripts are bundled:

```bash
git archive -o source.zip HEAD
```
