import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearchController } from '../public/lib/controller.js';
import { fakeClock, flush } from './helpers.js';

const OK = (names) => ({ total: names.length, truncated: false, results: names.map((name, i) => ({ id: `p${i}`, name })) });

test('T-M13 typing "jordan" one key at a time sends exactly one request, 300 ms after the last key', async () => {
  const clock = fakeClock(); const calls = []; const states = [];
  const ctl = createSearchController({ search: async (q) => { calls.push(q); return OK(['Jordan Lee', 'Jordan Pham']); }, onState: (s) => states.push(s), ...clock });
  for (const text of ['j', 'jo', 'jor', 'jord', 'jorda', 'jordan']) { ctl.input(text); clock.advance(100); }
  clock.advance(199); await flush();
  assert.equal(calls.length, 0, 'nothing sent before 300 ms of quiet');
  clock.advance(1); await flush();
  assert.deepEqual(calls, ['jordan']);
  assert.equal(states.at(-1).kind, 'results');
  assert.equal(states.at(-1).data.total, 2);
});

test('Enter runs the search at once and cancels the pending debounce', async () => {
  const clock = fakeClock(); const calls = [];
  const ctl = createSearchController({ search: async (q) => { calls.push(q); return OK([]); }, onState() {}, ...clock });
  ctl.input('jordan'); ctl.submit('jordan'); await flush();
  clock.advance(1000); await flush();
  assert.deepEqual(calls, ['jordan']);
});

test('M9 an older response arriving after a newer one is discarded', async () => {
  const pending = {}; const states = [];
  const ctl = createSearchController({
    search: (q) => new Promise((resolve) => { pending[q] = resolve; }),
    onState: (s) => states.push(s), ...fakeClock(),
  });
  ctl.submit('jo'); ctl.submit('jordan');
  pending.jordan(OK(['Jordan Lee'])); await flush();
  pending.jo(OK(['Wrong', 'Stale'])); await flush();
  const shown = states.filter((s) => s.kind === 'results');
  assert.equal(shown.length, 1);
  assert.equal(shown[0].query, 'jordan');
});

test('Clearing the box clears results and shows the E0 hint again', async () => {
  const clock = fakeClock(); const states = [];
  const ctl = createSearchController({ search: async () => OK(['Jordan Lee']), onState: (s) => states.push(s), ...clock });
  ctl.input('jordan'); clock.advance(300); await flush();
  ctl.input('');
  assert.equal(states.at(-1).kind, 'hint');
});

test('A response that arrives after the box was cleared is discarded', async () => {
  let resolve; const states = [];
  const ctl = createSearchController({ search: () => new Promise((r) => { resolve = r; }), onState: (s) => states.push(s), ...fakeClock() });
  ctl.submit('jordan'); ctl.input(''); resolve(OK(['Jordan Lee'])); await flush();
  assert.equal(states.some((s) => s.kind === 'results'), false);
});

test('T-N4 a failed search shows E7 (error), not E5 (no results)', async () => {
  const states = [];
  const ctl = createSearchController({ search: async () => { throw new Error('boom'); }, onState: (s) => states.push(s), ...fakeClock() });
  await ctl.submit('jordan');
  assert.equal(states.at(-1).kind, 'error');
  assert.equal(states.some((s) => s.kind === 'results'), false);
});

test('V10 a 429 response shows the rate-limit message', async () => {
  const states = [];
  const ctl = createSearchController({ search: async () => { throw Object.assign(new Error('x'), { status: 429 }); }, onState: (s) => states.push(s), ...fakeClock() });
  await ctl.submit('jordan');
  assert.equal(states.at(-1).message, 'Too many searches. Please wait a moment and try again.');
});
