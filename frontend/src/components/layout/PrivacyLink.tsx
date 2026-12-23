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
    <footer className="py-4 text-center">
      <PrivacyLink />
    </footer>
  );
}
