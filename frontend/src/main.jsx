import React from 'react';
import { createRoot } from 'react-dom/client';
import AiInterviewOperatorHub from './components/AiInterviewOperatorHub.jsx';
import AuthSupabasePanel from './components/AuthSupabasePanel.jsx';

function mountIsland(id, Component) {
  const host = document.getElementById(id);
  if (!host || host.dataset.reactMounted === '1') return;
  host.dataset.reactMounted = '1';
  createRoot(host).render(<Component />);
}

function bootstrapRoundOneReactUI() {
  mountIsland('react-operator-hub', AiInterviewOperatorHub);
  mountIsland('react-auth-supabase-tabs', AuthSupabasePanel);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapRoundOneReactUI);
} else {
  bootstrapRoundOneReactUI();
}
