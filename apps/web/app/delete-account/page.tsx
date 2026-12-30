import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
import { TextLink } from '@/components/ui';
import { CONTACT_EMAIL, DOCS_URL, TRIAL_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Delete your account',
  description: 'How to delete your ScroSync account and its data, with or without the app, what is erased and what is kept.',
  alternates: { canonical: '/delete-account' },
};

// Google Play links here from the store page, for people who no longer have the app.
export default function DeleteAccount() {
  return (
    <LegalPage title="Delete your ScroSync account">
      <p>
        You can delete your account and its data yourself, in the app or in a browser. You do not need the phone app for
        it. This cannot be undone, so{' '}
        <TextLink href={`${DOCS_URL}/guide/your-data`}>save a backup</TextLink> first if you may want your history later.
      </p>

      <h2>Delete it yourself</h2>
      <ol>
        <li>
          Open the app, or <TextLink href={TRIAL_URL}>sign in to ScroSync in your browser</TextLink>.
        </li>
        <li>Open You, then Settings, and find Account.</li>
        <li>Confirm with your password, or by signing in with Google or Apple once more.</li>
        <li>Tap Delete account and confirm.</li>
      </ol>

      <h2>You cannot sign in</h2>
      <p>
        Write to <TextLink href={`mailto:${CONTACT_EMAIL}?subject=Delete%20my%20account`}>{CONTACT_EMAIL}</TextLink> from
        the email address of the account. We may ask you to confirm that the account is yours, and then we delete it.
      </p>

      <h2>What is erased</h2>
      <p>
        Your email address and sign-ins, your plays, ratings, lists, watchlist and notes, your connections to other services
        and their tokens, and the record of your plan. All of it leaves our live database at once. Copies of the database
        that we made before an update are erased within 30 days.
      </p>

      <h2>What is kept</h2>
      <p>
        The payment company, Apple or Google keeps its own record of what you paid, as tax law requires. Services you
        connected, such as Trakt, keep what was already sent to them.
      </p>

      <h2>Your plan</h2>
      <p>
        A plan bought on the web ends at once, with no refund for the time left. A plan bought in an app store keeps charging
        until you cancel it in that store.
      </p>

      <h2>Delete only a part</h2>
      <p>
        To remove a title, a list or a connection and keep your account, open it in ScroSync and remove it there.
      </p>
    </LegalPage>
  );
}
