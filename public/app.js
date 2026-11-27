import { createSearchController } from './lib/controller.js';
import { MESSAGES, countMessage } from './lib/messages.js';

// All text goes in with textContent and text nodes, never as raw HTML (V7).
const $ = (id) => document.getElementById(id);
const el = {
  form: $('search-form'), input: $('q'), hint: $('hint'), message: $('message'),
  panel: $('panel'), panelHeading: $('panel-heading'), panelMessage: $('panel-message'),
  count: $('count'), notice: $('notice'), list: $('list'),
  searchView: $('search-view'), profileView: $('profile-view'),
  profilePanel: $('profile-panel'), profilePanelHeading: $('profile-panel-heading'), profilePanelMessage: $('profile-panel-message'),
  profile: $('profile'), profileName: $('profile-name'), profileFields: $('profile-fields'),
};
el.hint.textContent = MESSAGES.E0;

const node = (tag, className, text) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
};

// ---------- Search view ----------
function clearResults() {
  el.list.replaceChildren();
  for (const n of [el.count, el.notice, el.panel]) n.hidden = true;
  el.count.textContent = el.notice.textContent = '';
}

function showPanel(heading, message) {
  el.panelHeading.textContent = heading;
  el.panelMessage.textContent = message;
  el.panel.hidden = false;
}

function showResults(query, { results, total, truncated }) {
  clearResults();
  if (total === 0) return showPanel(MESSAGES.E5_HEADING(query), MESSAGES.E5_MESSAGE); // E5
  el.count.textContent = countMessage(total); // S3
  el.count.hidden = false;
  if (truncated) { el.notice.textContent = MESSAGES.E6; el.notice.hidden = false; } // E6, above the list
  for (const p of results) {
    const li = node('li');
    const a = node('a');
    a.href = `#/person/${encodeURIComponent(p.id)}`;
    a.dataset.id = p.id;
    a.append(node('span', 'person-name', p.name), node('span', 'person-role', p.title),
      node('span', 'person-meta', p.office ? `${p.department}, ${p.office}` : p.department));
    li.append(a);
    el.list.append(li);
  }
}

function render(state) {
  el.hint.hidden = state.kind !== 'hint';
  el.list.removeAttribute('aria-busy');
  switch (state.kind) {
    case 'hint': case 'idle': clearResults(); break;
    case 'message': clearResults(); el.message.textContent = state.message; break; // E1-E4, V10 (S1: results cleared)
    case 'loading': el.list.setAttribute('aria-busy', 'true'); break;
    case 'results': el.message.textContent = ''; showResults(state.query, state.data); break;
    case 'error': el.message.textContent = ''; clearResults(); showPanel(MESSAGES.E7_HEADING, MESSAGES.E7_MESSAGE); break; // E7
  }
}

async function apiSearch(query, { signal }) {
  const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw Object.assign(new Error('search failed'), { status: res.status });
  return res.json();
}

const controller = createSearchController({ search: apiSearch, onState: render });
el.input.addEventListener('input', () => { el.message.textContent = ''; controller.input(el.input.value); }); // V9
el.form.addEventListener('submit', (e) => { e.preventDefault(); controller.submit(el.input.value); });

// ---------- Profile view ----------
const mailLink = (email) => {
  if (!/^[^\s@<>"']+@[^\s@<>"']+$/.test(email)) return document.createTextNode(email);
  const a = node('a', '', email);
  a.href = `mailto:${email}`;
  return a;
};

function addRow(label, ...content) {
  el.profileFields.append(node('dt', '', label));
  const dd = node('dd');
  dd.append(...content);
  el.profileFields.append(dd);
}

function showProfilePanel(heading, message) {
  el.profile.hidden = true;
  el.profilePanelHeading.textContent = heading;
  el.profilePanelMessage.textContent = message;
  el.profilePanel.hidden = false;
  el.profilePanelHeading.focus();
}

function renderProfile(p) {
  el.profilePanel.hidden = true;
  el.profileFields.replaceChildren();
  el.profileName.textContent = p.name;
  document.title = `${p.name} - Staff directory`;
  addRow('Job title', p.title);
  addRow('Department', p.department);
  if (p.team) addRow('Team', p.team);
  if (p.office) addRow('Office', p.office);
  if (p.email) addRow('Work email', mailLink(p.email));
  if (p.phone) addRow('Work phone', p.phone);
  if (p.manager) {
    const link = node('a', '', p.manager.name);
    link.href = `#/person/${encodeURIComponent(p.manager.id)}`;
    const parts = [link];
    if (p.manager.title) parts.push(document.createTextNode(`, ${p.manager.title}`));
    if (p.manager.email) parts.push(document.createElement('br'), mailLink(p.manager.email));
    addRow('Manager', ...parts);
  }
  el.profile.hidden = false;
  el.profileName.focus();
}

let lastProfileId = null;
let profileRequest = 0;

async function showProfile(id) {
  lastProfileId = id;
  const mine = ++profileRequest;
  el.searchView.hidden = true;
  el.profileView.hidden = false;
  el.profile.hidden = true;
  el.profilePanel.hidden = true;
  try {
    const res = await fetch(`/api/people/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } });
    if (mine !== profileRequest) return;
    if (res.status === 404) return showProfilePanel(MESSAGES.E8_HEADING, MESSAGES.E8_MESSAGE); // E8
    if (!res.ok) throw new Error('profile failed');
    renderProfile(await res.json());
  } catch {
    if (mine === profileRequest) showProfilePanel(MESSAGES.E7_HEADING, MESSAGES.E7_MESSAGE);
  }
}

function showSearch() {
  profileRequest++;
  el.profileView.hidden = true;
  el.searchView.hidden = false;
  document.title = 'Staff directory - MetroBlue';
  const back = [...el.list.querySelectorAll('a')].find((a) => a.dataset.id === lastProfileId);
  (back || el.input).focus(); // return keyboard users to where they were
}

function route() {
  const m = location.hash.match(/^#\/person\/([A-Za-z0-9_-]{1,64})$/);
  if (m) showProfile(m[1]);
  else if (!el.profileView.hidden) showSearch();
}
window.addEventListener('hashchange', route);
route();
