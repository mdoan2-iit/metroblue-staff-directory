import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDirectory } from './directory.js';
import { validateQuery } from '../public/lib/validate.js';
import { MESSAGES } from '../public/lib/messages.js';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
};

// loadStaff: async () => array of source staff records (A2: read-only dataset).
export function createApp({ loadStaff, publicDir = PUBLIC_DIR, rateLimitPerMinute = 120, cacheMs = 300000, now = Date.now }) {
  let cached = null;
  async function getDirectory() {
    if (cached && now() - cached.at < cacheMs) return cached.directory;
    const directory = createDirectory(await loadStaff());
    cached = { directory, at: now() };
    return directory;
  }

  // V10: in-memory counter only. Nothing is logged against a person (A8).
  // "user" comes from a header set by the intranet sign-in layer (A1); falls back to the IP.
  const hits = new Map();
  function tooMany(key) {
    const t = now();
    let h = hits.get(key);
    if (!h || t - h.start >= 60000) { h = { start: t, count: 0 }; hits.set(key, h); }
    h.count++;
    if (hits.size > 5000) for (const [k, v] of hits) if (t - v.start >= 60000) hits.delete(k);
    return h.count > rateLimitPerMinute;
  }

  const sendJson = (res, status, body) => {
    res.writeHead(status, { ...SECURITY, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  const unavailable = (res) => sendJson(res, 503, { error: 'E7', message: MESSAGES.E7_MESSAGE });

  async function handle(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...SECURITY, Allow: 'GET, HEAD' });
      return res.end();
    }
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;

    if (p === '/api/search') {
      if (tooMany(String(req.headers['x-user-id'] || req.socket.remoteAddress || 'unknown'))) {
        return sendJson(res, 429, { error: 'V10', message: MESSAGES.V10 });
      }
      const v = validateQuery(url.searchParams.get('q'));
      if (!v.ok) return sendJson(res, 400, { error: v.code, message: v.message });
      let directory;
      try { directory = await getDirectory(); } catch { return unavailable(res); }
      return sendJson(res, 200, directory.search(v.query));
    }

    const m = p.match(/^\/api\/people\/([A-Za-z0-9_-]{1,64})$/);
    if (m) {
      let directory;
      try { directory = await getDirectory(); } catch { return unavailable(res); }
      const person = directory.getPerson(m[1]);
      if (!person) return sendJson(res, 404, { error: 'E8', message: MESSAGES.E8_MESSAGE });
      return sendJson(res, 200, person);
    }
    if (p.startsWith('/api/')) return sendJson(res, 404, { error: 'not_found' });

    // Static files from /public only.
    let rel;
    try { rel = p === '/' ? 'index.html' : decodeURIComponent(p).replace(/^\/+/, ''); } catch { rel = ''; }
    const file = path.resolve(publicDir, rel);
    const type = MIME[path.extname(file)];
    if (!rel || !type || !file.startsWith(publicDir + path.sep)) {
      res.writeHead(404, SECURITY);
      return res.end('Not found');
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, { ...SECURITY, 'Content-Type': type });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, SECURITY);
      res.end('Not found');
    }
  }

  return http.createServer((req, res) => {
    handle(req, res).catch(() => { // S4: no technical detail in errors
      if (!res.headersSent) unavailable(res); else res.end();
    });
  });
}
