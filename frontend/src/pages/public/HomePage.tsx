import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useDocumentHead } from '@/lib/seo';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { HeroSection } from '@/components/home/HeroSection';
import { InterviewStory } from '@/components/home/InterviewStory';
import { PricingTeaserSection } from '@/components/home/PricingTeaserSection';
import { FaqSection } from '@/components/home/FaqSection';

export function HomePage() {
  useDocumentHead({
    title: 'FlexHire — Get to know your candidates',
    description:
      'Invite candidates to a first interview by voice or text. Read their answers and decide who you’d like to meet.',
  });

  const navigate = useNavigate();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  const { isAuthenticated } = useAuth();

  const startTrial = () => navigate(isAuthenticated ? '/app' : '/signup');

  return (
    <div className="fh-home min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SiteHeader />

      <main>
        <HeroSection onStartTrial={startTrial} />
        <InterviewStory onStartTrial={startTrial} />
        <PricingTeaserSection />
        <FaqSection />
      </main>

      <SiteFooter />
    </div>
  );
}
