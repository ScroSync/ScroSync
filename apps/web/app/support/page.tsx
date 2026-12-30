import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal';
import { TextLink } from '@/components/ui';
import { CONTACT_EMAIL, DOCS_URL, GITHUB_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Support',
  description: 'Get help with ScroSync: write to us, fix a sync problem, cancel a plan, or export and delete your data.',
  alternates: { canonical: '/support' },
};

export default function Support() {
  return (
    <LegalPage title="Support">
      <p>
        Write to <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>. Say which phone or browser you use
        and what you see. Never send us a password or your passphrase: we do not need them.
      </p>

      <h2>Quick answers</h2>
      <ul>
        <li>
          <TextLink href={`${DOCS_URL}/guide/troubleshooting`}>Something does not work</TextLink>
        </li>
        <li>
          <TextLink href={`${DOCS_URL}/guide/connect-on-a-phone`}>Connect a streaming service on a phone</TextLink>
        </li>
        <li>
          <TextLink href={`${DOCS_URL}/guide/billing`}>Change or cancel a plan</TextLink>
        </li>
        <li>
          <TextLink href={`${DOCS_URL}/guide/your-data`}>Export your library</TextLink>
        </li>
        <li>
          <TextLink href="/delete-account">Delete your account</TextLink>
        </li>
      </ul>

      {GITHUB_URL ? (
        <>
          <h2>Bugs and ideas</h2>
          <p>
            You can also <TextLink href={`${GITHUB_URL}/issues`}>open an issue on GitHub</TextLink>. Issues are public, so
            leave out titles, email addresses and tokens.
          </p>
        </>
      ) : null}
    </LegalPage>
  );
}
