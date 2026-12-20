// Run with Vite on localhost, Chrome installed and playwright-core available to Node.
// node tests/test_device_checks.cjs (set VITE_TEST_PORT for a custom Vite port).
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 1100 } });
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const requests = [];
    await page.route('**/i/check-demo**', (route) => {
      requests.push(route.request().method());
      return route.fulfill({
        json: { state: 'in_progress', turns: [], max_minutes: 20, job_title: 'Software Engineer' },
      });
    });
    await page.route('**/img/flexhire-icon.svg', (route) =>
      route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '' }),
    );
    await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
    await page.goto(
      'http://127.0.0.1:' + (process.env.VITE_TEST_PORT || '5173') + '/interview/check-demo',
    );
    const click = (name) => page.getByRole('button', { name, exact: true }).click();
    const wait = (text) => page.getByText(text).first().waitFor();
    await wait(/Stable ·/);
    await page.setViewportSize({ width: 375, height: 850 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await click('Play tone');
    await wait('Yes, I heard it');
    await click('No sound');
    await click('Retry tone');
    await click('Yes, I heard it');
    await click('Test camera');
    await wait(/Camera working/);
    await click('Stop preview');
    await click('Test mic & record');
    await wait(/Sound detected/);
    await page.locator('audio[controls]').waitFor({ timeout: 14000 });
    await page.locator('audio[controls]').evaluate((a) => a.play());
    await page.getByText('Practice typing').click();
    await page.locator('textarea').first().fill('test sample');
    await click('Clear practice');
    assert.equal(await page.locator('audio[controls]').count(), 0);
    await page.context().setOffline(true);
    await wait('Reconnect to begin.');
    assert(await page.getByRole('button', { name: 'Begin in fullscreen' }).isDisabled());
    await page.context().setOffline(false);
    await wait(/Stable ·/);
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Denied', 'NotAllowedError');
      };
    });
    await click('Test camera');
    await wait(/Access blocked/);
    await click('Retry camera');
    await click('Test mic & record');
    await wait('Retry mic');
    await page.route('**/img/flexhire-icon.svg', (route) => route.abort());
    await click('Recheck');
    await wait(/Site unreachable/);
    await page.evaluate(() => {
      Object.defineProperty(document, 'fullscreenEnabled', { value: false });
    });
    await click('Recheck');
    await wait(/Fullscreen unavailable/);
    assert(!requests.includes('POST'));
    assert.deepEqual(errors, []);
    console.log('PASS device checks, offline recovery and local practice');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
