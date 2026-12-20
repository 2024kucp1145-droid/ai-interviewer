import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useDocumentHead } from '@/lib/seo';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { HeroSection } from '@/components/home/HeroSection';
import { HowItWorksSection } from '@/components/home/HowItWorksSection';
import { InterviewDemoSection } from '@/components/home/InterviewDemoSection';
import { CapabilitiesSection } from '@/components/home/CapabilitiesSection';
import { PricingTeaserSection } from '@/components/home/PricingTeaserSection';
import { FaqSection } from '@/components/home/FaqSection';
import { FinalCtaSection } from '@/components/home/FinalCtaSection';

export function HomePage() {
  useDocumentHead({
    title: 'FlexHire — First-round interviews and candidate scorecards',
    description:
      'Set up a role, invite candidates to interview by voice or text, and review their answers alongside skill scores.',
  });

  const navigate = useNavigate();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  const { isAuthenticated } = useAuth();

  const startTrial = () => navigate(isAuthenticated ? '/app' : '/signup');

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SiteHeader />

      <main>
        <HeroSection onStartTrial={startTrial} />
        <HowItWorksSection />
        <InterviewDemoSection />
        <CapabilitiesSection />
        <PricingTeaserSection />
        <FaqSection />
        <FinalCtaSection onStartTrial={startTrial} />
      </main>

      <SiteFooter />
    </div>
  );
}
