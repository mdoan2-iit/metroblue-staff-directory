import { MESSAGES } from './messages.js';
import { normalizeQuery, validateQuery } from './validate.js';

// Search-as-you-type behaviour (M9) with no DOM, so it can be tested directly.
// search(query, { signal }) must resolve with the API data, or reject (err.status === 429 for rate limits).
export function createSearchController({
  search,
  onState,
  debounceMs = 300,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
}) {
  let timer = null;
  let seq = 0;
  let inflight = null;

  const cancelPending = () => {
    if (timer !== null) { clearTimer(timer); timer = null; }
    seq++; // anything still in flight is now stale and will be discarded
    if (inflight) { inflight.abort(); inflight = null; }
  };

  async function run(query) {
    const mine = ++seq;
    inflight = new AbortController();
    onState({ kind: 'loading', query });
    try {
      const data = await search(query, { signal: inflight.signal });
      if (mine !== seq) return;
      onState({ kind: 'results', query, data });
    } catch (err) {
      if (mine !== seq) return;
      if (err && err.status === 429) onState({ kind: 'message', code: 'V10', message: MESSAGES.V10 });
      else onState({ kind: 'error' }); // E7, never E5
    }
  }

  // Called on every keystroke.
  function input(raw) {
    cancelPending();
    if (normalizeQuery(raw) === '') return onState({ kind: 'hint' }); // E0 again
    const v = validateQuery(raw);
    if (!v.ok) {
      // E1 and E2 appear only on Enter/button; E3 and E4 appear as soon as they apply.
      if (v.code === 'E1' || v.code === 'E2') return onState({ kind: 'idle' });
      return onState({ kind: 'message', code: v.code, message: v.message });
    }
    timer = setTimer(() => { timer = null; run(v.query); }, debounceMs);
  }

  // Called on Enter or the Search button: validate and run at once.
  function submit(raw) {
    cancelPending();
    const v = validateQuery(raw);
    if (!v.ok) return onState({ kind: 'message', code: v.code, message: v.message }); // S1: no search call
    return run(v.query);
  }

  return { input, submit };
}
