import assert from 'node:assert/strict';
import { issueCandidateSession } from '../backend/src/candidate/candidateSession.js';
import { pendingAdmin } from '../backend/src/admin/adminAccess.js';

export async function testBrowserDevices(http, base, token, email) {
  const call = (handle, cookie = '', method = 'GET', body, path = '', site = 'same-origin') =>
    http(base + '/api/devices' + path, {
      method,
      headers: {
        authorization: 'Bearer ' + handle,
        cookie,
        'content-type': 'application/json',
        'x-flexhire-device': '1',
        'sec-fetch-site': site,
      },
      body: body && JSON.stringify(body),
    });
  const start = async (scope, credential, remember) => {
    const response = await call(credential, '', 'POST', { scope, remember });
    assert.equal(response.status, 200);
    const header = response.headers.get('set-cookie');
    assert.match(header, /HttpOnly/);
    assert.match(header, /SameSite=Lax/);
    assert.match(header, /Secure/);
    assert.equal(header.includes('Max-Age'), remember && scope !== 'admin');
    assert(!header.includes(credential));
    const { handle } = await response.json();
    assert.match(handle, new RegExp('^fh-' + scope + '-'));
    return [handle, header.split(';')[0]];
  };
  const a = await start('workspace', token, true);
  const b = await start('workspace', token, false);
  const c = await start('candidate', issueCandidateSession(email), true);
  const pending = await start(
    'admin',
    pendingAdmin({ id: 'fixture-admin', role: 'superadmin', email }),
    true,
  );
  assert.equal((await call(...pending)).status, 403);
  assert.equal((await call(a[0])).status, 401);
  assert.equal((await call(a[0], b[1])).status, 401);
  assert.equal((await call(...a, 'DELETE', undefined, '', 'cross-site')).status, 401);
  const me = await http(base + '/auth/me', {
    headers: { authorization: 'Bearer ' + a[0], cookie: a[1] },
  });
  assert.equal(me.status, 200);
  const profile = await http(base + '/api/candidate/profile', {
    headers: { authorization: 'Bearer ' + c[0], cookie: c[1] },
  });
  assert.equal(profile.status, 200);
  const untrust = await call(...a, 'PUT', { remember: false }, '/trust');
  assert.equal(untrust.status, 200);
  assert(!untrust.headers.get('set-cookie').includes('Max-Age'));
  const retrust = await call(...a, 'PUT', { remember: true }, '/trust');
  assert.equal(retrust.status, 200);
  assert(retrust.headers.get('set-cookie').includes('Max-Age'));
  const mine = await (await call(...a)).json();
  assert.equal(mine.sessions.length, 2);
  assert.equal(
    (await call(...a, 'PUT', { theme: 'dark', language: 'hi', suggestions: true })).status,
    200,
  );
  assert.equal((await (await call(...b)).json()).preferences.theme, 'dark');
  assert.deepEqual((await (await call(...c)).json()).preferences, {});
  await call(...c, 'DELETE', undefined, '/' + mine.current);
  assert.equal((await call(...a)).status, 200);
  await call(...b, 'DELETE', undefined, '/' + mine.current);
  assert.equal((await call(...a)).status, 401);
  const d = await start('workspace', token, true);
  await call(...b, 'DELETE', undefined, '?all=1');
  assert.equal((await call(...b)).status, 401);
  assert.equal((await call(...d)).status, 401);
  assert.equal((await call(...c)).status, 200);
  await call(...c, 'DELETE');
  assert.equal((await call(...c)).status, 401);
  console.log(
    'PASS device cookies, account isolation, preferences, session revocation and sign out everywhere',
  );
}
