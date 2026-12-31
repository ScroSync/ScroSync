# Publishing the phone app

For ScroSync Hosted on the App Store and Google Play. A build from the stores uses `https://api.scrosync.com` unless
`EXPO_PUBLIC_SERVER_URL` says otherwise.

## Before every upload

0. Once, for the widgets: in the Apple developer account, add the App Group `group.dev.scrosync.app` to the app's identifier,
   and make the identifier `dev.scrosync.app.ExpoWidgetsTarget` with the same group. Xcode does both when it signs automatically.
1. In `app.json`, raise `ios.buildNumber` and `android.versionCode` (both start at 1), and `version` for a new release.
2. Leave `EXPO_PUBLIC_GITHUB_SPONSORS_URL` unset. Neither store allows a link to another way to pay.
3. Build:

```bash
bun install
bun run --filter @scrosync/adapters build
cd apps/app
bunx expo prebuild --clean     # writes ios/ and android/ again from app.json
```

**iPhone:** open `ios/ScroSync.xcworkspace` in Xcode, choose your team, then Product > Archive > Distribute App.

**Android:** the generated project signs with the debug key, which Google Play refuses. Make an upload key once, keep it
outside the repository and back it up:

```bash
keytool -genkeypair -v -keystore ~/.secrets/scrosync/upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Then sign with it. `read -rs UPLOAD_PASSWORD` keeps the password out of the shell history.

```bash
cd android
./gradlew bundleRelease \
  -Pandroid.injected.signing.store.file="$HOME/.secrets/scrosync/upload.jks" \
  -Pandroid.injected.signing.store.password="$UPLOAD_PASSWORD" \
  -Pandroid.injected.signing.key.alias=upload \
  -Pandroid.injected.signing.key.password="$UPLOAD_PASSWORD"
```

The file is `app/build/outputs/bundle/release/app-release.aab`.

## Products

| Id | Type | Name in the store |
| --- | --- | --- |
| `dev.scrosync.hosted.monthly` | Auto-renewing subscription, 1 month | ScroSync Hosted, monthly |
| `dev.scrosync.hosted.lifetime` | Non-consumable (Apple), one-time product (Google) | ScroSync Hosted, lifetime |

Do not add a free trial to the subscription. The 7 days start with the account, so a store trial would come on top.
On the App Store, send both products for review together with the first version of the app.

## Listing text

**Name:** ScroSync

**Subtitle / short description:** Your watch history in one place

**Description:**

> ScroSync keeps one library of the movies and shows you watch, wherever you watch them.
>
> - Connect the streaming services you use, or import your history from another tracker.
> - Link your own media server and the trackers you already use.
> - See what comes next, what airs this week and your stats for the year.
> - Get a notification when an episode comes out, and check it off from a home screen widget.
> - Choose what the server can read. In Strict E2EE mode your library is encrypted on your phone.
> - Export or delete everything at any time.
>
> ScroSync does not play, copy or download video. It is not affiliated with any streaming service.
> ScroSync uses Trakt but is not endorsed or certified by Trakt.
>
> ScroSync Hosted needs a paid plan after 7 free days. The monthly plan renews every month until you cancel it in your
> store account. The lifetime plan is one payment. You can also run the server yourself, for free.
>
> Terms: https://scrosync.com/terms
> Privacy: https://scrosync.com/privacy

Name no streaming service, tracker or other store in the texts or the screenshots. Only the sentence about Trakt must
stay: the [Trakt API policy](https://developer.trakt.tv/docs/api-use-policy) asks for it.

**Screenshots:** use made-up titles and your own artwork. Google refuses real movie and TV posters in a listing.

**Category:** Entertainment. **Privacy policy:** `/privacy`. **Support:** `/support`. **Account deletion:** `/delete-account`.

## Review account

A lifetime account hides the plans, and an account older than 7 days asks for payment first. For every submission:

1. Create a new account with email and password, on the day you submit.
2. Import a backup with made-up titles, so that the library is not empty.
3. Allow test purchases for this account only. Its id is `userId` in the answer of `POST /api/v1/auth/login`. Set it as
   `IAPKIT_SANDBOX_USERS` in the server's `.env`, then start the server again. App Review pays with test purchases, and
   the server refuses them from everyone else.
4. After the review, empty `IAPKIT_SANDBOX_USERS` and delete the account.

## Notes for the reviewer

> Sign in with the account below. It is in its 7-day trial, so everything is open. The plans are in You > Hosted plan.
> A purchase made with this account is accepted as a test purchase.
>
> Streaming services (You > Streaming services): the user picks a service, reads what ScroSync will collect and agrees.
> The service's own website then opens and the user signs in there. ScroSync never receives the password. After that, while
> the app is open, it loads the user's own history page in a web view that is not visible, at most every 6 to 12 hours,
> and reads titles, dates and progress. It changes nothing on the service and it does not play or download video. All
> code that runs there is part of the app; none is downloaded. The attached video shows a complete sync, because it needs
> an account with a streaming service.
>
> Background mode: used only to exchange changes with the user's ScroSync server. Streaming services are never opened in
> the background.
>
> Notifications: planned on the phone from the user's own library, after the user switches them on in Settings. There is no
> remote notification server.
>
> Local network and http: users who run their own ScroSync server at home can enter its address under Advanced on the
> sign-in screen. The app refuses http addresses outside a private network.

## Privacy forms

App Privacy (Apple) and Data safety (Google) must say the same as `privacyManifests` in `app.json` and the privacy policy.

| Data | Apple | Google | Linked to the person |
| --- | --- | --- | --- |
| Email address | Contact info: Email address | Personal info: Email address | Yes |
| Account number | Identifiers: User ID | Personal info: User IDs | Yes |
| Random id of this installation | Identifiers: Device ID | Device or other IDs | Yes |
| Plan and purchase number | Purchases: Purchase history | Financial info: Purchase history | Yes |
| Plays read from streaming services | Browsing history | Web browsing history | Yes |
| Ratings, lists and notes | User content: Other user content | App activity: Other user-generated content | Yes |

- Purpose: app functionality only. No tracking, no ads, no analytics.
- Encrypted in transit: yes. People can ask for deletion: yes, in the app and at `/delete-account`.
- Shared: no. The payment check (IAPKit) and hosting work on our behalf, and trackers get data only when the user links them.

## Other questions in the consoles

- **Encryption (Apple):** the app encrypts with its own copy of standard algorithms (XChaCha20-Poly1305, Argon2id), not
  only with those of iOS. Answer for each build. A release in France also needs the French declaration.
- **Age rating:** no violence, gambling, dating, shared location, chat or public user content. The app opens websites that
  the user signs in to.
- **Trader status (EU):** needed in both consoles. The address and phone number may be shown on the store page.
- **Google Play closed test:** a personal developer account made after 13 November 2023 first needs 12 testers for 14
  days in a row.
- **Background, ads, news, health, government:** no ads and none of these kinds of app.
