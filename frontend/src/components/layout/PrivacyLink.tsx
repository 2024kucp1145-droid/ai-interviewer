import policy from '../../../../backend/src/privacy/policy.json';

export function PrivacyLink({
  className = 'text-[13px] text-[var(--muted)] underline underline-offset-2 hover:text-[var(--text)]',
}: {
  className?: string;
}) {
  return (
    <a href={policy.url} target="_blank" rel="noopener noreferrer" className={className}>
      Privacy Policy
    </a>
  );
}

export function PrivacyFooter() {
  return (
    <footer className="flex flex-wrap justify-center gap-x-4 gap-y-2 px-3 py-4 text-center text-[var(--muted)]">
      <PrivacyLink />
      <TermsLink />
      <CookieSettings />
    </footer>
  );
}
export function TermsLink({
  className = 'text-[13px] text-[var(--muted)] underline underline-offset-2 hover:text-[var(--text)]',
}: {
  className?: string;
}) {
  return (
    <a href={policy.terms} target="_blank" rel="noopener noreferrer" className={className}>
      Terms and Conditions
    </a>
  );
}
export function CookieSettings() {
  return (
    <button
      type="button"
      className="termsfeed-pc1-open-privacy-preferences text-[13px] underline underline-offset-2"
    >
      Cookie settings
    </button>
  );
}
