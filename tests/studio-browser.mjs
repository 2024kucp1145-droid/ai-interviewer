import assert from 'node:assert/strict';
import { chromium } from 'playwright';

export async function exerciseChat({ base, app, request }) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.exposeFunction('bridge', async ({ route, body, event }) => {
      if (route === 'init') return { mode: 'builder' };
      return request('/api/studio/plan', { route, body, event, tab: 'chat' });
    });
    app.get('/chat-test', (_, res) =>
      res.send(`<script>
      addEventListener('message',async e=>{
        if(e.origin!==location.origin||e.data.type!=='flexhire-studio')return;
        const p=e.ports[0];
        try{p.postMessage({data:await bridge(e.data)})}catch(err){p.postMessage({error:err.message})}
      })</script><iframe style="width:100%;height:95vh" src="/api/studio/assets/index.html?view=builder&tab=chat#website"></iframe>`),
    );
    await page.goto(base + '/chat-test');
    const frame = page.frames().find((f) => f.url().includes('view=builder'));
    await frame.waitForFunction(() => typeof model === 'string' && model !== 'Connecting', null, {
      timeout: 10000,
    });
    const send = async (text) => {
      const input = frame.locator('#input');
      await input.fill(text);
      await input.press('Enter');
      await frame.waitForFunction((t) => !busy && state.history.some((r) => r[1] === t), text, {
        timeout: 8000,
      });
      assert.equal(await frame.locator('.quick button').count(), 0);
      const draft = await frame.evaluate(() => state);
      console.log(text, draft.history.at(-1)[1].slice(0, 150));
      return draft;
    };
    assert.equal((await send('hello')).role, '');
    assert.equal((await send('what can you do?')).role, '');
    assert.equal((await send('Sales Manager')).role, 'Sales Manager');
    assert.equal((await send('31 questions')).count, null);
    assert.equal((await send('30 minutes')).budget, 30);
    assert.equal((await send('how many questions?')).count, null);
    const draft = await send('5 questions');
    assert.equal(draft.items.length, 5);
    assert.equal(draft.budget, 30);
    const change = await send('Q2 ko hard karo aur uska time 7 minutes rakho');
    assert.equal(change.items[1].difficulty, 'hard');
    assert.equal(change.items[1].minutes, 7);
    assert.equal((await send('isko first pe le aao')).items[0].id, draft.items[1].id);
    assert.equal((await send('Q1 delete mat karo')).items.length, 5);
    assert.equal((await send('Q1 ka time')).items.length, 5);
    assert.equal((await send('8')).items[0].minutes, 8);
    assert.equal((await send('change total duration to 25 minutes')).budget, 25);
    assert.equal((await send('undo')).items[0].minutes, 8);
    await frame.evaluate(() => localStorage.clear());
    await page.reload();
    const second = page.frames().find((f) => f.url().includes('view=builder'));
    await second.waitForFunction(() => typeof model === 'string' && model !== 'Connecting', null, {
      timeout: 10000,
    });
    const msg = second.locator('#input');
    await msg.fill(
      'Create a 30-minute interview for a MERN Stack Developer with 2 years of experience. Focus on React, JavaScript and MongoDB. Include one coding problem, five MCQs and two verbal questions. Ask follow-up questions based on candidate responses.',
    );
    await msg.press('Enter');
    await second.waitForFunction(() => !busy && state.history.length >= 2, null, { timeout: 8000 });
    const mixed = await second.evaluate(() => state);
    console.log('Mixed interview', mixed.history.at(-1)[1]);
    assert.equal(mixed.role, 'MERN Stack Developer');
    assert.deepEqual(
      mixed.items.map((q) => q.mode),
      ['code', 'mcq', 'mcq', 'mcq', 'mcq', 'mcq', 'voice', 'voice'],
    );
    assert.equal(mixed.adaptive, true);
    assert.equal(
      mixed.items.reduce((n, q) => n + q.minutes, 0),
      30,
    );
    assert.equal(await second.locator('.quick button').count(), 0);
    const saved = await request('/jobs', { studioPlan: mixed });
    const reopened = await request('/api/studio/review/' + saved.id, { route: 'load' });
    assert.equal(reopened.items.length, 8);
    assert.equal(reopened.adaptive, true);
    console.log('Mixed draft saved and loaded from isolated SQLite.');
    assert.deepEqual(errors, []);
    console.log('R02 prompt-only browser checks passed');
  } finally {
    await browser.close();
  }
}
