import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirectory } from '../server/directory.js';
import { validateQuery } from '../public/lib/validate.js';
import { SAMPLE_STAFF } from '../data/sample-staff.js';
import { generateStaff } from './helpers.js';

const dir = createDirectory(SAMPLE_STAFF);
// Runs the same normalisation + validation the server runs before searching.
const run = (raw) => { const v = validateQuery(raw); assert.ok(v.ok, `"${raw}" should be valid`); return dir.search(v.query); };
const names = (raw) => run(raw).results.map((r) => r.name);

test('T-M1 "jordan" returns Jordan Lee and Jordan Pham', () => {
  assert.deepEqual(names('jordan'), ['Jordan Lee', 'Jordan Pham']);
  assert.equal(run('jordan').total, 2);
});
test('T-M2 "JORDAN" is case-insensitive', () => assert.deepEqual(names('JORDAN'), names('jordan')));
test('T-M3 " jordan  lee " trims, collapses spaces and ANDs words', () => assert.deepEqual(names(' jordan   lee '), ['Jordan Lee']));
test('T-M4 "hieu" matches Hiếu (accent-insensitive)', () => assert.deepEqual(names('hieu'), ['Hiếu Đỗ']));
test('T-M5 "eng" prefix-matches job title', () => assert.deepEqual(names('eng'), ['Jordan Lee', 'Sam Taylor-Smith']));
test('T-M6 "neer" has no mid-word match', () => assert.equal(run('neer').total, 0));
test('T-M7 "smith" matches Taylor-Smith (hyphen splits words)', () => assert.deepEqual(names('smith'), ['Sam Taylor-Smith']));
test("T-M8 \"o'brien\" matches Aoife O'Brien", () => assert.deepEqual(names("o'brien"), ["Aoife O'Brien"]));
test('T-M9 "infra chicago" ANDs across fields and excludes inactive Riley Quinn', () => assert.deepEqual(names('infra chicago'), ['Jordan Lee']));
test('T-M10 "network" ranks same-weight matches by surname', () => assert.deepEqual(names('network'), ['Jordan Lee', 'Sam Taylor-Smith']));
test('T-M11 more than 50 matches: 50 rows shown and flagged as truncated', () => {
  for (const n of [51, 60]) {
    const big = createDirectory(generateStaff(n)).search('casey');
    assert.equal(big.results.length, 50);
    assert.equal(big.total, n);
    assert.equal(big.truncated, true);
  }
  assert.equal(createDirectory(generateStaff(50)).search('casey').truncated, false);
});
test('T-M12 "hieu do" matches Hiếu Đỗ (Đ treated as D)', () => assert.deepEqual(names('hieu do'), ['Hiếu Đỗ']));
test('T-M12b accented and decomposed (NFD) names both match', () => {
  const d = createDirectory([{ id: 'a', name: 'José Álvarez', active: true }, { id: 'b', name: 'Jose\u0301 Smith', active: true }]);
  assert.equal(d.search('jose').total, 2);
});

test('M6 exact full-name match ranks first, ahead of surname order', () => {
  const d = createDirectory([
    { id: 'a', name: 'Lee Ann Abbott', active: true },
    { id: 'b', name: 'Ann Lee', active: true },
  ]);
  assert.deepEqual(d.search('ann lee').results.map((r) => r.name), ['Ann Lee', 'Lee Ann Abbott']);
});

test('T-N1 "zzzz" returns nothing', () => assert.equal(run('zzzz').total, 0));
test('T-N2 "jordan finance": each word matches someone, nobody matches both', () => assert.equal(run('jordan finance').total, 0));
test('T-N3 "riley": inactive staff are never returned', () => assert.equal(run('riley').total, 0));

test('Empty job title/department show "Not listed"; empty team/office/email/phone rows are omitted (P2-P7)', () => {
  const d = createDirectory([{ id: 'x1', name: 'Pat Doe', active: true }]);
  assert.deepEqual(d.getPerson('x1'), { id: 'x1', name: 'Pat Doe', title: 'Not listed', department: 'Not listed' });
});
test('Records without a name are not listed (P1 required)', () => {
  assert.equal(createDirectory([{ id: 'x', name: '  ', active: true }]).search('x').total, 0);
});
test('D4 inactive manager row is hidden; active manager is linked', () => {
  assert.equal(dir.getPerson('stf-004').manager, undefined); // manager Riley Quinn is inactive
  assert.deepEqual(dir.getPerson('stf-001').manager, { id: 'stf-004', name: 'Sam Taylor-Smith', title: 'Network Engineer', email: 'sam.taylor-smith@metroblue.example' });
  assert.equal(dir.getPerson('stf-006'), null);
});
test('D3 repository sample data holds only P1-P8 plus technical keys', () => {
  const allowed = new Set(['id', 'name', 'title', 'department', 'team', 'office', 'email', 'phone', 'managerId', 'active']);
  for (const r of SAMPLE_STAFF) for (const k of Object.keys(r)) assert.ok(allowed.has(k), `unexpected key ${k}`);
});
