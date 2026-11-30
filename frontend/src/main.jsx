import React from 'react';
import { createRoot } from 'react-dom/client';
import AiInterviewOperatorHub from './components/AiInterviewOperatorHub.jsx';
import AuthSupabasePanel from './components/AuthSupabasePanel.jsx';
import WatermelonVoicePanel from './components/WatermelonVoicePanel.jsx';
import WatermelonAgentStudio from './components/WatermelonAgentStudio.jsx';
import WatermelonHeroStudio from './components/WatermelonHeroStudio.jsx';
import WatermelonPlanController from './components/WatermelonPlanController.jsx';
import WatermelonDashboardDock from './components/WatermelonDashboardDock.jsx';
import { WatermelonBentoGrid } from './components/watermelon/bento-grid.tsx';
import { OnboardingChecklist } from './components/watermelon/onboarding-checklist.tsx';
import { CardSplitAccordion } from './components/watermelon/card-split-accordion.tsx';
import { Site as PendulumHeroSite } from './components/Site.tsx';
import MicroSlatsSection from './components/MicroSlatsSection.tsx';
import GlowCursorSection from './components/GlowCursorSection.tsx';

function mountComponent(elementId, Component) {
  const el = document.getElementById(elementId);
  if (!el || el.dataset.reactMounted === '1') return;
  el.dataset.reactMounted = '1';
  createRoot(el).render(<Component />);
}

function mountAllReactWidgets() {
  mountComponent('react-pendulum-hero', PendulumHeroSite);
  mountComponent('react-microslats-section', MicroSlatsSection);
  mountComponent('react-glowcursor-section', GlowCursorSection);
  mountComponent('react-hero-studio-dock', WatermelonHeroStudio);
  mountComponent('react-watermelon-bento', WatermelonBentoGrid);
  mountComponent('react-watermelon-checklist', OnboardingChecklist);
  mountComponent('react-operator-hub', AiInterviewOperatorHub);
  mountComponent('react-auth-supabase-tabs', AuthSupabasePanel);
  mountComponent('react-watermelon-voice-panel', WatermelonVoicePanel);
  mountComponent('react-watermelon-showcase', WatermelonAgentStudio);
  mountComponent('react-pricing-control', WatermelonPlanController);
  mountComponent('react-watermelon-faq', CardSplitAccordion);
  mountComponent('react-dashboard-dock', WatermelonDashboardDock);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountAllReactWidgets);
} else {
  mountAllReactWidgets();
}
