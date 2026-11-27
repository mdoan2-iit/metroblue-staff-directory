import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { validateQuery } from '../public/lib/validate.js';
import { MESSAGES } from '../public/lib/messages.js';
import { createSearchController } from '../public/lib/controller.js';
import { fakeClock } from './helpers.js';

const code = (raw) => validateQuery(raw).code;

function harness() {
  const clock = fakeClock();
  const states = []; const calls = [];
  const ctl = createSearchController({
    search: async (q) => { calls.push(q); return { total: 0, truncated: false, results: [] }; },
    onState: (s) => states.push(s), ...clock,
  });
  return { ctl, states, calls, clock };
}

test('T-V1 empty string then Enter: E1, search not called', () => {
  const h = harness(); h.ctl.submit('');
  assert.equal(h.states.at(-1).code, 'E1');
  assert.equal(h.states.at(-1).message, 'Enter a name, job title, department, team or office to search.');
  assert.equal(h.calls.length, 0);
});
test('T-V2 three spaces then Enter: E1, search not called', () => {
  const h = harness(); h.ctl.submit('   ');
  assert.equal(h.states.at(-1).code, 'E1'); assert.equal(h.calls.length, 0);
});
test('T-V3 "j" then Enter: E2, search not called', () => {
  const h = harness(); h.ctl.submit('j');
  assert.equal(h.states.at(-1).code, 'E2'); assert.equal(h.states.at(-1).message, 'Enter at least 2 characters.');
  assert.equal(h.calls.length, 0);
});
test('T-V4 51 letters: E3 in validation, and the input stops at 50 characters in the UI', () => {
  assert.equal(code('a'.repeat(51)), 'E3');
  assert.equal(validateQuery('a'.repeat(50)).ok, true);
  assert.match(readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), /<input[^>]*maxlength="50"/);
});
test('T-V5 <script> is rejected with E4 and the UI never writes raw HTML', () => {
  assert.equal(code('<script>alert(1)</script>'), 'E4');
  const dir = new URL('../public/', import.meta.url);
  for (const f of ['app.js', ...readdirSync(new URL('lib/', dir)).map((x) => `lib/${x}`)]) {
    assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, `${f} must not write raw HTML (V7)`);
  }
});
test('T-V6 "jordan%" and "a@b.com" show E4 while typing (no Enter, no search)', () => {
  for (const text of ['jordan%', 'a@b.com']) {
    const h = harness(); h.ctl.input(text); h.clock.advance(1000);
    assert.equal(h.states.at(-1).code, 'E4'); assert.equal(h.calls.length, 0);
  }
});
test('T-V7 "--" has no letter or digit: E4', () => { assert.equal(code('--'), 'E4'); assert.equal(code("' ."), 'E4'); });
test('T-V8 typing "j" and pausing: no message, no results, no request', () => {
  const h = harness(); h.ctl.input('j'); h.clock.advance(1000);
  assert.deepEqual(h.states, [{ kind: 'idle' }]); assert.equal(h.calls.length, 0);
});
test('V-order: first failing rule decides the message', () => {
  assert.equal(code('%'), 'E2');                        // V2 before V4
  assert.equal(code('<'.repeat(51)), 'E3');             // V3 before V4
  assert.equal(code('a%'), 'E4');
});
test('V4 allowed characters: accents, other scripts, digits, hyphen, apostrophe, full stop', () => {
  for (const ok of ['José', 'Đỗ', '李雷', 'Smith-Jones', "O'Brien", "O\u2019Brien", 'St. John', 'floor 2', 'AND', 'or']) assert.equal(validateQuery(ok).ok, true, ok);
  for (const bad of ['**', 'jordan?', 'a"b', 'a_b', 'a+b', 'a%b']) assert.equal(code(bad), 'E4', bad);
});
test('Validation message wording matches the requirements word for word', () => {
  assert.equal(MESSAGES.E0, 'Search by name, job title, department, team or office.');
  assert.equal(MESSAGES.E3, 'Search must be 50 characters or fewer.');
  assert.equal(MESSAGES.E4, 'Use letters, numbers, spaces, hyphens, apostrophes or full stops only.');
  assert.equal(MESSAGES.E5_HEADING('zzzz'), 'No results for "zzzz"');
  assert.equal(MESSAGES.E5_MESSAGE, 'Check the spelling, try fewer words, or search by department or job title instead.');
  assert.equal(MESSAGES.E6, 'Showing the first 50 results. Add more words to narrow your search.');
  assert.equal(MESSAGES.E7_HEADING, 'Search is unavailable');
  assert.equal(MESSAGES.E7_MESSAGE, "We couldn't load the staff directory. Please try again in a few minutes.");
  assert.equal(MESSAGES.E8_HEADING, 'Profile not available');
  assert.equal(MESSAGES.E8_MESSAGE, 'This person is no longer listed in the directory.');
  assert.equal(MESSAGES.V10, 'Too many searches. Please wait a moment and try again.');
});
