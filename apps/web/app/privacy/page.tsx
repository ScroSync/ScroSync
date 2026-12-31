import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
import { TextLink } from '@/components/ui';
import { CONTACT_EMAIL, EMAIL_PROVIDER, LEGAL_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What ScroSync Hosted stores, what stays on your device, who else receives data, and how to export or delete your watch history.',
  alternates: { canonical: '/privacy' },
};

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="31 December 2026">
      <p>
        This policy covers this website and ScroSync Hosted, run by {LEGAL_NAME}. If you host ScroSync yourself, your
        data stays on your server and this policy does not apply to it.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>
          <strong>Your account:</strong> your email address, encrypted, with a keyed hash that lets us find it when you
          sign in. Your password only as an Argon2 hash. If you ask for a password reset, a hash of the link, deleted once
          it is used or within two hours. If you sign in with Google or Apple, a hash of the number they know you by, and
          no password.
        </li>
        <li>
          <strong>Your library, in Hybrid mode:</strong> the titles and episodes you watched, when, how far, on which
          service, plus your ratings, lists and watchlist. Notes are encrypted on your device before we receive them.
        </li>
        <li>
          <strong>Your library, in Strict E2EE mode:</strong> the same data, encrypted on your device. We cannot read it.
          We still see that rows exist and when they changed.
        </li>
        <li>
          <strong>Your connections:</strong> the addresses and access tokens for the media servers and trackers you link,
          encrypted with a key for your account.
        </li>
        <li>
          <strong>Title details:</strong> names, artwork links and episode lists for what is in your library. We delete
          them when they are not refreshed for about six months.
        </li>
        <li>
          <strong>Your plan:</strong> which plan you have, its status, and the customer and subscription numbers from the
          payment company. We never receive your card number.
        </li>
      </ul>

      <h2>What stays on your device</h2>
      <p>
        Your sign-ins to Netflix, Prime Video and the other streaming services. We never receive your streaming passwords or
        cookies. Your encryption passphrase also never leaves your device.
      </p>

      <h2>How we read your streaming history</h2>
      <p>
        Only for the services you connect, and only after you agree. Every 6 to 12 hours, while ScroSync is open, the app or
        the browser extension opens the service with your own sign-in, in a page or tab you do not have to watch. It reads
        what you watched or started, when, and how far you got, and sends us only that. Tap Disconnect in You, Streaming
        services to stop it at any time.
      </p>

      <h2>The browser extension</h2>
      <p>
        ScroSync Companion for Chrome and Firefox can read a streaming service only after you agree on its own page and allow
        that service. It passes what it reads, and a scrambled code of the profile in use, to the ScroSync page open in your
        browser, and to nobody else. It uses the sign-in your browser already has with the service, and that sign-in stays in
        the service’s own page. It never reads your password, your payment details or your other tabs. It keeps no history
        of its own.
      </p>
      <p>
        The use of information received from Google APIs will adhere to the{' '}
        <TextLink href="https://developer.chrome.com/docs/webstore/program-policies/user-data-faq">
          Chrome Web Store User Data Policy
        </TextLink>
        , including the Limited Use requirements. We use what the extension reads only to keep your watch history. We never
        sell it or use it for ads or credit checks. Nobody at ScroSync reads it, unless you ask us to look at something, the
        law requires it or we must stop abuse.
      </p>

      <h2>Who else receives data</h2>
      <ul>
        <li>
          <strong>Title databases:</strong> your device asks Wikidata, Wikipedia and TVmaze about the titles in your
          library, and TMDB if you add your own token. They see your IP address and the title requested.
        </li>
        <li>
          <strong>Services you link:</strong> Plex, Jellyfin, Emby, Trakt, SIMKL and Stremio receive the plays
          you chose to sync with them.
        </li>
        <li>
          <strong>Payments:</strong> Dodo Payments receives your email address when you pay on the web. Apple or Google
          handles purchases on a phone. To confirm them, IAPKit receives the number of your ScroSync account and the
          receipt from the store.
        </li>
        <li>
          <strong>Google and Apple sign-in:</strong> if you choose it, Google or Apple learns that you use ScroSync and
          tells us your email address. We ask for nothing else and cannot see the rest of your account there.
        </li>
        <li>
          <strong>Email:</strong> {EMAIL_PROVIDER} receives your email address when you ask for a password reset, to send
          you the link.
        </li>
        <li>
          <strong>Hosting:</strong> the company that runs our servers stores this data for us.
        </li>
      </ul>
      <p>
        The companies that work for us may use this data only to do that work, and must protect it at least as well as this
        policy says. We do not sell data, show ads or use analytics.
      </p>

      <h2>Logs and cookies</h2>
      <p>
        The ScroSync server does not write request logs. It keeps IP addresses in memory for about a minute to slow down
        password guessing. The web app uses one cookie, to keep you signed in. This website sets no cookies.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Until you delete it. Your library stays if a trial or plan ends, so you can return. Delete your account in
        Settings and everything above is erased from our live database at once. Copies of the database that we make before an
        update are erased within 30 days. Payment companies keep their own records as tax law requires.{' '}
        <TextLink href="/delete-account">How to delete your account</TextLink>, also without the app.
      </p>

      <h2>Your choices</h2>
      <p>
        You can export your library, correct it, change the privacy mode or delete your account in the app at any time.
        For anything else, or to use your rights under laws such as the GDPR or India’s DPDP Act, write to{' '}
        <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>.
      </p>

      <h2>Children</h2>
      <p>ScroSync Hosted is not for anyone under 18 without a parent’s permission.</p>

      <h2>Changes</h2>
      <p>We post changes here and change the date at the top. If a change affects how we use your data, we email you first.</p>
    </LegalPage>
  );
}
