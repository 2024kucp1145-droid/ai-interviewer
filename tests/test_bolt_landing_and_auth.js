// tests/test_bolt_landing_and_auth.js
// Verification of Bolt.new inspired landing showcase, free trial callout, and no annoying auth popup

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('=== RoundOne AI: Bolt.new Landing & Auth Modal Verification ===\n');

// 1. Inspect index.html contents
console.log('1. Checking frontend/public/index.html structure...');
const indexHtml = fs.readFileSync(path.join(__dirname, '../frontend/public/index.html'), 'utf8');

assert.ok(
  indexHtml.includes('id="bolt-hero-showcase"'),
  'index.html must include #bolt-hero-showcase',
);
assert.ok(
  indexHtml.includes('id="react-global-glow-bg"'),
  'index.html must include #react-global-glow-bg',
);
assert.ok(indexHtml.includes('id="react-saas-home"'), 'index.html must include #react-saas-home');
assert.ok(indexHtml.includes('id="nav-btn-lab"'), 'index.html must include #nav-btn-lab');
assert.ok(indexHtml.includes('id="front-tab-lab"'), 'index.html must include #front-tab-lab');
assert.ok(
  indexHtml.includes('id="react-pendulum-hero"'),
  'index.html must include #react-pendulum-hero',
);
assert.ok(
  indexHtml.includes('id="react-microslats-section"'),
  'index.html must include #react-microslats-section',
);
assert.ok(
  indexHtml.includes('id="react-glowcursor-section"'),
  'index.html must include #react-glowcursor-section',
);
assert.ok(
  indexHtml.includes('id="react-micro-suite-section"'),
  'index.html must include #react-micro-suite-section',
);
assert.ok(
  indexHtml.includes('id="react-pricing-micro-bar"'),
  'index.html must include #react-pricing-micro-bar',
);
assert.ok(
  indexHtml.includes('id="react-pricing-tilted-grid"'),
  'index.html must include #react-pricing-tilted-grid',
);
assert.ok(
  indexHtml.includes('id="react-about-tilted-stats"'),
  'index.html must include #react-about-tilted-stats',
);
assert.ok(
  indexHtml.includes('id="react-auth-tilted-highlights"'),
  'index.html must include #react-auth-tilted-highlights',
);
assert.ok(
  indexHtml.includes('id="react-theme-toggler"'),
  'index.html must include #react-theme-toggler',
);
assert.ok(
  indexHtml.includes('class="site-footer"'),
  'index.html must include upgraded .site-footer',
);
assert.ok(
  !indexHtml.includes('class="mpl-footer-top"'),
  'Old flat .mpl-footer-top strip must be removed',
);
assert.ok(indexHtml.includes('/js/tilted-cards.js'), 'index.html must load /js/tilted-cards.js');
assert.ok(
  indexHtml.includes('id="front-tab-auth"'),
  'index.html must include dedicated #front-tab-auth view',
);
assert.ok(
  indexHtml.includes('id="btn-header-trial"'),
  'index.html must include #btn-header-trial in header',
);
assert.ok(indexHtml.includes('id="form-login"'), 'index.html must include #form-login');
assert.ok(indexHtml.includes('id="form-signup"'), 'index.html must include #form-signup');
assert.ok(!indexHtml.includes('id="btn-open-feedback"'), 'Feedback button must be removed');
assert.ok(!indexHtml.includes('id="form-magic-link"'), 'Magic link form must be removed');
assert.ok(!indexHtml.includes('id="su-company"'), 'Company field must be removed from Sign Up');
assert.ok(!indexHtml.includes('id="auth-captcha-container"'), 'CAPTCHA widget must be removed');
assert.ok(
  !indexHtml.includes('id="interactive-studio-band"'),
  'Removed simulator screen and lower bands',
);
console.log(
  '   ✓ index.html contains Pendulum hero, MicroSlats section, dedicated auth tab, and streamlined header',
);

// 1b. Verify unified animations, theme toggler, micro components, and footer across all standalone pages
const standaloneFooterPages = [
  { file: 'pricing.html', extraId: 'react-pricing-micro-bar' },
  { file: 'blog.html', extraId: 'react-blog-micro-strip' },
  { file: 'careers.html', extraId: 'react-careers-micro-strip' },
  { file: 'results.html', extraId: 'react-results-micro-strip' },
  { file: 'share.html', extraId: 'react-share-micro-strip' },
  { file: 'admin.html', extraId: 'react-admin-micro-tools' },
  { file: 'privacy.html', extraId: null },
  { file: 'terms.html', extraId: null },
];
for (const page of standaloneFooterPages) {
  const html = fs.readFileSync(path.join(__dirname, '../frontend/public', page.file), 'utf8');
  assert.ok(
    html.includes('id="react-theme-toggler"'),
    `${page.file} must include #react-theme-toggler`,
  );
  assert.ok(
    html.includes('id="react-global-glow-bg"'),
    `${page.file} must include #react-global-glow-bg`,
  );
  assert.ok(
    html.includes('id="react-site-footer"'),
    `${page.file} must include #react-site-footer`,
  );
  assert.ok(html.includes('/js/tilted-cards.js'), `${page.file} must load /js/tilted-cards.js`);
  assert.ok(
    html.includes('/js/react-ui.bundle.js'),
    `${page.file} must load /js/react-ui.bundle.js`,
  );
  if (page.extraId) {
    assert.ok(html.includes(`id="${page.extraId}"`), `${page.file} must include #${page.extraId}`);
  }
}
const interviewHtml = fs.readFileSync(
  path.join(__dirname, '../frontend/public/interview.html'),
  'utf8',
);
assert.ok(
  interviewHtml.includes('id="react-theme-toggler"'),
  'interview.html must include #react-theme-toggler',
);
assert.ok(
  interviewHtml.includes('id="react-global-glow-bg"'),
  'interview.html must include #react-global-glow-bg',
);
assert.ok(
  interviewHtml.includes('id="react-interview-micro-status"'),
  'interview.html must include #react-interview-micro-status',
);
assert.ok(
  interviewHtml.indexOf('/js/react-ui.bundle.js') < interviewHtml.indexOf('vs/loader.min.js'),
  'interview.html must load react-ui.bundle.js before Monaco loader',
);
console.log(
  '   ✓ All standalone frontend pages include MagicUI theme toggle, glow backdrop, tilted cards, micro strips & footer',
);

// 2. Inspect dashboard.js for no annoying popup on open and dismissible auth view
console.log('\n2. Checking frontend/public/js/dashboard.js auth behavior...');
const dashboardJs = fs.readFileSync(
  path.join(__dirname, '../frontend/public/js/dashboard.js'),
  'utf8',
);

// Ensure checkAuthSession does NOT call openAuthModal when !authToken
const checkAuthMatch = dashboardJs.match(
  /async function checkAuthSession\(\)\s*\{([\s\S]*?)try\s*\{/,
);
assert.ok(checkAuthMatch, 'checkAuthSession must exist');
const initialBlock = checkAuthMatch[1];
assert.ok(
  !initialBlock.includes('openAuthModal()'),
  'checkAuthSession must NOT call openAuthModal() when !authToken',
);
assert.ok(
  initialBlock.includes('updateVisitorUiState(false)'),
  'checkAuthSession must update visitor state to false',
);
console.log('   ✓ checkAuthSession() never opens auth view automatically on page open');

// Ensure closeAuthModal does not trap or block users
const closeAuthMatch = dashboardJs.match(
  /window\.closeAuthModal\s*=\s*function\(\)\s*\{([\s\S]*?)\};/,
);
assert.ok(closeAuthMatch, 'closeAuthModal must exist');
assert.ok(
  !closeAuthMatch[1].includes('alert('),
  'closeAuthModal must NOT trigger a blocking alert',
);
assert.ok(
  closeAuthMatch[1].includes("switchFrontTab('home')"),
  'closeAuthModal must return cleanly to home view',
);
console.log('   ✓ closeAuthModal() allows instant dismissal with no blocking alert trap');

// 3. Verify handlers exist in dashboard.js
assert.ok(
  dashboardJs.includes('window.updateVisitorUiState ='),
  'updateVisitorUiState handler exists',
);
assert.ok(
  dashboardJs.includes('window.handleStartTrialClick ='),
  'handleStartTrialClick handler exists',
);
assert.ok(dashboardJs.includes('window.switchFrontTab ='), 'switchFrontTab handler exists');
assert.ok(
  dashboardJs.includes('window.getCanonicalOAuthRedirectUrl ='),
  'getCanonicalOAuthRedirectUrl handler exists',
);
console.log('   ✓ Auth tab, trial, and OAuth canonical redirect handlers are wired');

// 4. Test live HTTP response on server (port 3001)
console.log('\n3. Testing live HTTP endpoint GET http://localhost:3001/ ...');
const req = http.get('http://localhost:3001/', (res) => {
  assert.strictEqual(res.statusCode, 200, 'GET / must return 200 OK');
  let data = '';
  res.on('data', (chunk) => (data += chunk));
  res.on('end', () => {
    assert.ok(data.includes('bolt-hero-showcase'), 'Live server serves bolt-hero-showcase');
    assert.ok(data.includes('react-global-glow-bg'), 'Live server serves react-global-glow-bg');
    assert.ok(data.includes('react-saas-home'), 'Live server serves react-saas-home');
    assert.ok(data.includes('front-tab-lab'), 'Live server serves front-tab-lab');
    assert.ok(data.includes('react-pendulum-hero'), 'Live server serves react-pendulum-hero');
    assert.ok(
      data.includes('react-microslats-section'),
      'Live server serves react-microslats-section',
    );
    assert.ok(
      data.includes('react-glowcursor-section'),
      'Live server serves react-glowcursor-section',
    );
    assert.ok(
      data.includes('react-pricing-tilted-grid'),
      'Live server serves react-pricing-tilted-grid',
    );
    assert.ok(data.includes('react-theme-toggler'), 'Live server serves react-theme-toggler');
    assert.ok(data.includes('tilted-cards.js'), 'Live server serves tilted-cards.js');
    assert.ok(data.includes('front-tab-auth'), 'Live server serves dedicated front-tab-auth');
    assert.ok(data.includes('btn-header-trial'), 'Live server serves Free Trial header button');
    console.log(
      '   ✓ Live server http://localhost:3001/ serves Pendulum + dedicated Auth tab cleanly',
    );

    console.log('\n====================================================');
    console.log('🎉 ALL BOLT.NEW LANDING & AUTH TESTS PASSED!');
    console.log('====================================================\n');
    process.exit(0);
  });
});

req.on('error', (err) => {
  console.error('HTTP Request failed:', err);
  process.exit(1);
});
