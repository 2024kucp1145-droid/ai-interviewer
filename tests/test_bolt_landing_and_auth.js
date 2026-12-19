// Verify the React landing page, auth routes, and served SPA shell.

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const readFrontendFile = (file) =>
  fs.readFileSync(path.join(__dirname, '../frontend/src', file), 'utf8');

console.log('=== RoundOne AI: React Landing & Auth Verification ===\n');

const app = readFrontendFile('App.tsx');
const homePage = readFrontendFile('pages/HomePage.tsx');
const authPage = readFrontendFile('pages/AuthPage.tsx');
const indexHtml = fs.readFileSync(path.join(__dirname, '../frontend/public/index.html'), 'utf8');

assert.ok(app.includes('<Route path="/" element={<HomePage />} />'), 'The landing page must be a public route');
assert.ok(app.includes('<Route path="/signin" element={<AuthPage key="signin" />} />'), 'Sign-in must be a public route');
assert.ok(app.includes('<Route path="/signup" element={<AuthPage key="signup" />} />'), 'Sign-up must be a public route');
assert.ok(app.includes('<Route element={<RequireAuth />}>') && app.includes('<Route path="/app"'), 'Only recruiter workspace routes must require authentication');
assert.ok(homePage.includes('<HeroSection onStartTrial={() => handleAction(\'Start free trial\')} />'), 'The landing page must show the free-trial hero');
assert.ok(homePage.includes("navigate(isAuthenticated ? '/app' : '/signup')"), 'The free-trial action must open the workspace or sign-up route');
assert.ok(authPage.includes('signInWithSupabasePassword') && authPage.includes('signUpWithSupabasePassword'), 'The auth page must support sign-in and sign-up');

assert.ok(indexHtml.includes('<div id="root"></div>'), 'index.html must include the React application mount');
assert.match(indexHtml, /<script[^>]+type="module"[^>]+src="\/assets\/[^"]+\.js"/, 'index.html must load the built React application');
console.log('   ✓ Landing and auth routes use the current React SPA');

const responseHtml = await new Promise((resolve, reject) => {
  const req = http.get('http://localhost:3001/', (res) => {
    let data = '';
    res.on('data', (chunk) => (data += chunk));
    res.on('end', () => {
      try {
        assert.strictEqual(res.statusCode, 200, 'GET / must return 200 OK');
        resolve(data);
      } catch (error) {
        reject(error);
      }
    });
  });
  req.on('error', reject);
});

assert.ok(responseHtml.includes('<div id="root"></div>'), 'The server must serve the React application mount');
assert.match(responseHtml, /<script[^>]+type="module"[^>]+src="\/assets\/[^"]+\.js"/, 'The server must serve the SPA shell with its application bundle');
console.log('   ✓ Live server serves the current React SPA shell');
console.log('\n🎉 ALL LANDING & AUTH TESTS PASSED!\n');
