import { RecoveryNotice, ScreenBoundary } from '@/lib/incidents/RecoveryNotice';
import { monitorBrowser } from '@/lib/incidents/recovery';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import { App } from '@/App';

monitorBrowser();
const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <RecoveryNotice />
      <ScreenBoundary>
        <App />
      </ScreenBoundary>
    </StrictMode>,
  );
}
