import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startTestServer, RECORD6_STREET, RECORD6_SALARY } from './helpers.js';

const get = async (base, path, headers) => {
  const res = await fetch(base + path, { headers });
  return { status: res.status, text: await res.text() };
};
const json = (r) => JSON.parse(r.text);
const search = (base, q) => get(base, `/api/search?q=${encodeURIComponent(q)}`);

const LIST_KEYS = new Set(['id', 'name', 'title', 'department', 'office']);                              // P1, P2, P3, P5
const PROFILE_KEYS = new Set(['id', 'name', 'title', 'department', 'team', 'office', 'email', 'phone', 'manager']); // P1-P8
const MANAGER_KEYS = new Set(['id', 'name', 'title', 'email']);
const FORBIDDEN = /homeAddress|employeeId|salary|dateOfBirth|personalEmail|Imaginary|MB-9\d{3}|155555|home\.example|1990-01-01|active|managerId/;

const server = await startTestServer();
test.after(() => server.close());

test('T-P1 search API response has only allow-listed fields (P1-P8), no excluded keys', async () => {
  const r = await search(server.base, 'jordan');
  assert.equal(r.status, 200);
  const body = json(r);
  assert.deepEqual(Object.keys(body).sort(), ['results', 'total', 'truncated']);
  assert.equal(body.results.length, 2);
  for (const p of body.results) for (const k of Object.keys(p)) assert.ok(LIST_KEYS.has(k), `unexpected key in list: ${k}`);
  assert.doesNotMatch(r.text, FORBIDDEN);
});

test('T-P1b profile API response has only P1-P8 and is built from the allow-list', async () => {
  for (const id of ['stf-001', 'stf-002', 'stf-003', 'stf-004', 'stf-005']) {
    const r = await get(server.base, `/api/people/${id}`);
    assert.equal(r.status, 200);
    const p = json(r);
    for (const k of Object.keys(p)) assert.ok(PROFILE_KEYS.has(k), `unexpected key in profile: ${k}`);
    if (p.manager) for (const k of Object.keys(p.manager)) assert.ok(MANAGER_KEYS.has(k), `unexpected manager key: ${k}`);
    assert.doesNotMatch(r.text, FORBIDDEN);
  }
});

test('T-P2 values that exist only in excluded fields are not searchable (E5)', async () => {
  for (const q of [RECORD6_STREET, RECORD6_SALARY, 'imaginary street', 'MB-9005', 'person2@home.example'.replace('@', ' ')]) {
    const r = await search(server.base, q);
    assert.equal(r.status, 200, q);
    assert.equal(json(r).total, 0, `"${q}" must return nothing`);
  }
});

test('Work email, phone and employee ID are not searchable (F1-F5 only)', async () => {
  for (const q of ['metroblue', 'example', '555', 'x4103', 'MB-9001']) assert.equal(json(await search(server.base, q)).total, 0, q);
});

test('Profile includes manager link data; inactive people give E8 with the same response as unknown ids (S4)', async () => {
  const lee = json(await get(server.base, '/api/people/stf-001'));
  assert.equal(lee.manager.name, 'Sam Taylor-Smith');
  const inactive = await get(server.base, '/api/people/stf-006');
  const unknown = await get(server.base, '/api/people/does-not-exist');
  assert.equal(inactive.status, 404);
  assert.equal(inactive.text, unknown.text);
  assert.deepEqual(json(inactive), { error: 'E8', message: 'This person is no longer listed in the directory.' });
});

test('Server re-validates queries: E1-E4 return 400 with the fixed wording', async () => {
  const cases = [['', 'E1', 'Enter a name, job title, department, team or office to search.'], ['j', 'E2', 'Enter at least 2 characters.'],
    ['a'.repeat(51), 'E3', 'Search must be 50 characters or fewer.'], ['<script>alert(1)</script>', 'E4', 'Use letters, numbers, spaces, hyphens, apostrophes or full stops only.'],
    ['--', 'E4', 'Use letters, numbers, spaces, hyphens, apostrophes or full stops only.']];
  for (const [q, error, message] of cases) {
    const r = await search(server.base, q);
    assert.equal(r.status, 400, q);
    assert.deepEqual(json(r), { error, message });
  }
  assert.equal((await get(server.base, '/api/search')).status, 400); // missing q
});

test('V6 query syntax is not special: "AND" is an ordinary word', async () => {
  assert.equal(json(await search(server.base, 'jordan AND lee')).total, 0); // no field contains the word "and"
});

test('T-N4 data source error returns E7 (503), not E5, with no technical detail (S4)', async () => {
  const bad = await startTestServer({ loadStaff: async () => { throw new Error('db password=hunter2 at /srv/secret.js:42'); } });
  try {
    const r = await search(bad.base, 'jordan');
    assert.equal(r.status, 503);
    assert.deepEqual(json(r), { error: 'E7', message: "We couldn't load the staff directory. Please try again in a few minutes." });
    assert.doesNotMatch(r.text, /hunter2|secret|\.js|stack/i);
    assert.equal((await get(bad.base, '/api/people/stf-001')).status, 503);
  } finally { await bad.close(); }
});

test('V10 more than the per-minute limit returns 429 with the fixed message; counter is per user and resets', async () => {
  let t = 0;
  const limited = await startTestServer({ rateLimitPerMinute: 3, now: () => t });
  try {
    for (let i = 0; i < 3; i++) assert.equal((await get(limited.base, '/api/search?q=jordan', { 'x-user-id': 'a' })).status, 200);
    const r = await get(limited.base, '/api/search?q=jordan', { 'x-user-id': 'a' });
    assert.equal(r.status, 429);
    assert.equal(json(r).message, 'Too many searches. Please wait a moment and try again.');
    assert.equal((await get(limited.base, '/api/search?q=jordan', { 'x-user-id': 'b' })).status, 200);
    t = 61000;
    assert.equal((await get(limited.base, '/api/search?q=jordan', { 'x-user-id': 'a' })).status, 200);
  } finally { await limited.close(); }
});

test('Static files are served and path traversal is blocked', async () => {
  assert.equal((await get(server.base, '/')).status, 200);
  assert.equal((await get(server.base, '/app.js')).status, 200);
  assert.equal((await get(server.base, '/lib/validate.js')).status, 200);
  const port = new URL(server.base).port;
  const status = await new Promise((resolve) => http.get({ host: '127.0.0.1', port, path: '/../package.json' }, (res) => { res.resume(); resolve(res.statusCode); }));
  assert.equal(status, 404);
});

test('Responses carry security headers and the API is not cached', async () => {
  const res = await fetch(`${server.base}/api/search?q=jordan`);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
});

test('A search over the sample data returns in under 1 second', async () => {
  const start = performance.now();
  await search(server.base, 'infra chicago');
  assert.ok(performance.now() - start < 1000);
});
