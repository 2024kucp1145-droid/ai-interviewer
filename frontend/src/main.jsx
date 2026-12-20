import React from 'react';
import { createRoot } from 'react-dom/client';
import AiInterviewOperatorHub from './components/app/AiInterviewOperatorHub.jsx';
import AuthSupabasePanel from './components/auth/AuthSupabasePanel.jsx';
import WatermelonVoicePanel from './components/watermelon/WatermelonVoicePanel.jsx';
import WatermelonAgentStudio from './components/watermelon/WatermelonAgentStudio.jsx';
import WatermelonHeroStudio from './components/watermelon/WatermelonHeroStudio.jsx';
import WatermelonPlanController from './components/watermelon/WatermelonPlanController.jsx';
import RoundOneJobTrackerDashboard from './components/dashboards/RoundOneJobTrackerDashboard.tsx';
import { WatermelonBentoGrid } from './components/watermelon/bento-grid.tsx';
import { OnboardingChecklist } from './components/watermelon/onboarding-checklist.tsx';
import { CardSplitAccordion } from './components/watermelon/card-split-accordion.tsx';
import { Site as PendulumHeroSite } from './components/layout/Site.tsx';
import SaasHomeSection from './components/home/SaasHomeSection.tsx';
import MicroSlatsSection from './components/home/MicroSlatsSection.tsx';
import GlowCursorSection from './components/home/GlowCursorSection.tsx';
import MicroSuiteSection from './components/home/MicroSuiteSection.tsx';
import PricingMicroBar from './components/billing/PricingMicroBar.tsx';
import GlobalGlowBackdrop from './components/effects/GlobalGlowBackdrop.tsx';
import TiltedPricingGrid from './components/billing/TiltedPricingGrid.tsx';
import { TiltedAboutStats, TiltedAboutPillars } from './components/home/TiltedAboutSection.tsx';
import TiltedAuthHighlights from './components/auth/TiltedAuthHighlights.tsx';
import AnimatedThemeTogglerDemo from './components/effects/AnimatedThemeTogglerDemo.tsx';
import {
  SiteFooter,
  BlogMicroStrip,
  CareersMicroStrip,
  ResultsMicroStrip,
  ShareMicroStrip,
  InterviewMicroStatus,
  AdminMicroTools,
} from './components/layout/StandalonePageExtras.tsx';

function mountComponent(elementId, Component) {
  const el = document.getElementById(elementId);
  if (!el || el.dataset.reactMounted === '1') return;
  el.dataset.reactMounted = '1';
  createRoot(el).render(<Component />);
}

function mountInteractiveLabWidgets() {
  mountComponent('react-pendulum-hero', PendulumHeroSite);
  mountComponent('react-microslats-section', MicroSlatsSection);
  mountComponent('react-glowcursor-section', GlowCursorSection);
  mountComponent('react-micro-suite-section', MicroSuiteSection);
  setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
}

function mountAllReactWidgets() {
  mountComponent('react-theme-toggler', AnimatedThemeTogglerDemo);
  mountComponent('react-global-glow-bg', GlobalGlowBackdrop);
  mountComponent('react-saas-home', SaasHomeSection);
  const labView = document.getElementById('front-tab-lab');
  if (!labView || getComputedStyle(labView).display !== 'none') {
    mountInteractiveLabWidgets();
  }
  mountComponent('react-pricing-micro-bar', PricingMicroBar);
  mountComponent('react-pricing-tilted-grid', TiltedPricingGrid);
  mountComponent('react-about-tilted-stats', TiltedAboutStats);
  mountComponent('react-about-tilted-pillars', TiltedAboutPillars);
  mountComponent('react-auth-tilted-highlights', TiltedAuthHighlights);
  mountComponent('react-hero-studio-dock', WatermelonHeroStudio);
  mountComponent('react-watermelon-bento', WatermelonBentoGrid);
  mountComponent('react-watermelon-checklist', OnboardingChecklist);
  mountComponent('react-operator-hub', AiInterviewOperatorHub);
  mountComponent('react-auth-supabase-tabs', AuthSupabasePanel);
  mountComponent('react-watermelon-voice-panel', WatermelonVoicePanel);
  mountComponent('react-watermelon-showcase', WatermelonAgentStudio);
  mountComponent('react-pricing-control', WatermelonPlanController);
  mountComponent('react-watermelon-faq', CardSplitAccordion);
  mountComponent('react-dashboard-dock', RoundOneJobTrackerDashboard);
  mountComponent('react-site-footer', SiteFooter);
  mountComponent('react-blog-micro-strip', BlogMicroStrip);
  mountComponent('react-careers-micro-strip', CareersMicroStrip);
  mountComponent('react-results-micro-strip', ResultsMicroStrip);
  mountComponent('react-share-micro-strip', ShareMicroStrip);
  mountComponent('react-interview-micro-status', InterviewMicroStatus);
  mountComponent('react-admin-micro-tools', AdminMicroTools);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountAllReactWidgets);
} else {
  mountAllReactWidgets();
}

window.addEventListener('roundone:front-tab', (e) => {
  if (e?.detail?.tab === 'lab') {
    mountInteractiveLabWidgets();
  }
});
