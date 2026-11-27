import { SAMPLE_STAFF } from '../data/sample-staff.js';
import { createApp } from '../server/server.js';

// Test-only: adds excluded fields (section 4) to every source record so tests can prove they never leave
// the server. Kept out of data/sample-staff.js so the repository data stays P1-P8 only (D3).
export const RECORD6_STREET = '705 Imaginary Street';
export const RECORD6_SALARY = '155555';
export const withExcludedFields = (staff) => staff.map((r, i) => ({
  ...r,
  employeeId: `MB-${9000 + i}`,
  homeAddress: `${700 + i} Imaginary Street`,
  salary: 100000 + i * 11111,
  dateOfBirth: '1990-01-01',
  personalEmail: `person${i}@home.example`,
}));

export const fixtureStaff = () => withExcludedFields(SAMPLE_STAFF);

export function generateStaff(n) {
  return Array.from({ length: n }, (_, i) => ({
    id: `gen-${i + 1}`, name: `Casey Sample${String(i).padStart(3, '0')}`, title: 'Tester',
    department: 'Quality', office: 'Chicago Office', active: true,
  }));
}

export async function startTestServer(options = {}) {
  const server = createApp({ loadStaff: async () => fixtureStaff(), ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const close = () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); });
  return { base, close };
}

// Controller test helpers
export function fakeClock() {
  let t = 0; let n = 0; const timers = new Map();
  return {
    setTimer: (fn, ms) => { const id = ++n; timers.set(id, { fn, at: t + ms }); return id; },
    clearTimer: (id) => timers.delete(id),
    advance(ms) { t += ms; for (const [id, tm] of [...timers]) if (tm.at <= t) { timers.delete(id); tm.fn(); } },
  };
}
export const flush = () => new Promise((resolve) => setImmediate(resolve));
