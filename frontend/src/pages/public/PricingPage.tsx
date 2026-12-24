import { useMainPage, pageMeta } from '@/lib/mainPages';
import { PageShell } from '@/components/layout/PageShell';
import { PricingTeaserSection } from '@/components/home/PricingTeaserSection';
import { useDocumentHead } from '@/lib/seo';

export function PricingPage() {
  const copy = useMainPage('/pricing');
  useDocumentHead({
    title: 'Interview Pricing | FlexHire',
    description:
      'Choose your interview quantity or buy a prepaid interview pack. Prices in US dollars.',
    ...pageMeta(copy),
  });
  return (
    <PageShell>
      <PricingTeaserSection copy={copy} standalone />
    </PageShell>
  );
}
