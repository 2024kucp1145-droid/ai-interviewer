import { PageShell } from '@/components/layout/PageShell';
import { PricingTeaserSection } from '@/components/home/PricingTeaserSection';
import { useDocumentHead } from '@/lib/seo';

export function PricingPage() {
  useDocumentHead({
    title: 'Interview Pricing — FlexHire',
    description:
      'Choose your interview quantity or buy a prepaid interview pack. Prices in US dollars.',
  });
  return (
    <PageShell>
      <PricingTeaserSection standalone />
    </PageShell>
  );
}
