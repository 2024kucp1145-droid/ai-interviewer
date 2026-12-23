import { PageShell } from '@/components/layout/PageShell';
import { PrivacyLink, TermsLink, CookieSettings } from '@/components/layout/PrivacyLink';
import { useDocumentHead } from '@/lib/seo';

// Keep old bookmarks useful without publishing a second, stale version.
export function LegalPage({ doc }: { doc: 'privacy' | 'terms' }) {
  const privacy = doc === 'privacy';
  const title = privacy ? 'Privacy Policy' : 'Terms and Conditions';
  useDocumentHead({
    title: title + ' | FlexHire',
    description: 'Read the current FlexHire ' + title + ' on TermsFeed.',
  });
  return (
    <PageShell>
      <main className="r1-container r1-reading-column py-16">
        <h1 className="font-display text-4xl">{title}</h1>
        <p className="my-5 text-[var(--muted)]">
          Open the current document on TermsFeed in a new tab.
        </p>
        {privacy ? (
          <PrivacyLink className="r1-btn-primary" />
        ) : (
          <TermsLink className="r1-btn-primary" />
        )}
        {privacy && (
          <div className="mt-8 space-y-3">
            <h2 className="text-xl font-semibold">Your information</h2>
            <p>
              Open Privacy &amp; security in My profile or My interview reports to download your
              details, review devices or request deletion. For interview retention periods, contact
              the hiring team.
            </p>
            <CookieSettings />
          </div>
        )}
      </main>
    </PageShell>
  );
}
