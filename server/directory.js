import { normalizeText, tokenize } from '../public/lib/normalize.js';

export const MAX_RESULTS = 50; // A7 / M7
const NOT_LISTED = 'Not listed';
const WEIGHTS = { name: 1, title: 2, department: 3, team: 3, office: 4 }; // F1-F5
const SEARCH_FIELDS = Object.keys(WEIGHTS);

const clean = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

// D1: the display model is built field by field from the allow-list (P1-P8).
// A whole source record is never passed on, so unknown/excluded fields cannot leak.
function allowListed(r) {
  return {
    id: String(r.id),
    name: clean(r.name),
    title: clean(r.title),
    department: clean(r.department),
    team: clean(r.team),
    office: clean(r.office),
    email: clean(r.email),
    phone: clean(r.phone),
    managerId: r.managerId ? String(r.managerId) : null,
  };
}

export function createDirectory(sourceRecords) {
  // A3 / D4: only active staff with a name go any further.
  const people = sourceRecords.filter((r) => r && r.active === true && clean(r.name)).map(allowListed);
  const byId = new Map(people.map((p) => [p.id, p]));

  const entries = people.map((p) => {
    const nameTokens = tokenize(p.name);
    const words = p.name.split(/\s+/);
    return {
      person: p,
      fields: {
        name: nameTokens,
        title: tokenize(p.title),
        department: tokenize(p.department),
        team: tokenize(p.team),
        office: tokenize(p.office),
      },
      fullName: nameTokens.join(' '),
      surname: normalizeText(words[words.length - 1]),
      first: normalizeText(words[0]),
    };
  });

  const listItem = (p) => {
    const item = { id: p.id, name: p.name, title: p.title ?? NOT_LISTED, department: p.department ?? NOT_LISTED };
    if (p.office) item.office = p.office;
    return item;
  };

  function search(query) {
    const words = tokenize(query);
    if (words.length === 0) return { total: 0, truncated: false, results: [] };
    const exactQuery = words.join(' ');
    const matches = [];
    for (const e of entries) {
      let best = Infinity;
      let all = true;
      for (const w of words) { // M5: every word must match the start of a word in some field
        let hit = false;
        for (const f of SEARCH_FIELDS) {
          if (e.fields[f].some((t) => t.startsWith(w))) { hit = true; best = Math.min(best, WEIGHTS[f]); }
        }
        if (!hit) { all = false; break; }
      }
      if (all) matches.push({ e, best, exact: e.fullName === exactQuery ? 0 : 1 });
    }
    // M6: exact full name, then best field weight, then surname, then first name.
    matches.sort((a, b) =>
      a.exact - b.exact || a.best - b.best ||
      a.e.surname.localeCompare(b.e.surname, 'en') || a.e.first.localeCompare(b.e.first, 'en'));
    return {
      total: matches.length,
      truncated: matches.length > MAX_RESULTS,
      results: matches.slice(0, MAX_RESULTS).map((m) => listItem(m.e.person)),
    };
  }

  function getPerson(id) {
    const p = byId.get(id);
    if (!p) return null; // unknown and inactive look identical (S4)
    const out = { id: p.id, name: p.name, title: p.title ?? NOT_LISTED, department: p.department ?? NOT_LISTED };
    for (const k of ['team', 'office', 'email', 'phone']) if (p[k]) out[k] = p[k];
    const m = p.managerId ? byId.get(p.managerId) : null; // D4: inactive manager -> row hidden
    if (m) {
      out.manager = { id: m.id, name: m.name };
      if (m.title) out.manager.title = m.title;
      if (m.email) out.manager.email = m.email;
    }
    return out;
  }

  return { search, getPerson };
}
