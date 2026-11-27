# MetroBlue Staff Directory Search

Internal feature that lets signed-in MetroBlue staff search colleagues by name, job title, department, team or office and view approved work contact details. Built from `docs/requirements.pdf` (Staff Directory Search Requirements, 20 Nov 2026). Uses **fictional sample data only**.

## Setup

Requires **Node.js 20 or newer** (no other dependencies, nothing to `npm install`).

```bash
git clone <your-repo-url>
cd metroblue-staff-directory
npm start            # http://127.0.0.1:3000
```

Optional: `PORT=4000 npm start`, or `npm run dev` to restart on file changes.

## Usage

- Type in the search box. Results appear 300 ms after you stop typing, or press **Enter** / **Search** to run at once.
- Every word must match the start of a word in a name, job title, department, team or office.
- Click a result to open the profile. The manager's name links to their profile.

## Tests

```bash
npm test
```

52 tests cover matching (T-M1 to T-M13), no results (T-N1 to T-N4), invalid input (T-V1 to T-V8) and privacy (T-P1, T-P2), plus extra checks for ranking, rate limiting, security headers and exact message wording. Latest output: `docs/test-results.txt`. GitHub Actions runs the same tests on every push.

Not covered by automated tests (check by hand, see `IMPLEMENTATION_NOTE.md`): keyboard-only use, screen reader announcements, and visual layout.

## Project layout

```
public/            Browser code (index.html, app.js, styles.css)
public/lib/        Shared by browser, server and tests: messages, normalize, validate, controller
server/            directory.js (allow-list + search), server.js (API + static files), index.js
data/              sample-staff.js (fictional, P1-P8 only)
test/              node:test suites
docs/              requirements.pdf, test-results.txt
```

API: `GET /api/search?q=...` and `GET /api/people/:id`.

## Assumptions (A1 to A8) and how they are met

| ID | Assumption | In this build |
|----|-----------|---------------|
| A1 | Only signed-in staff | Sign-in is **not built**. The server reads an `x-user-id` header (set by the intranet) for rate limiting and falls back to the IP. |
| A2 | Read-only staff dataset, fictional in repo | `data/sample-staff.js`; swap the `loadStaff` function in `server/index.js` for the real source. |
| A3 | Active employees only | Records need `active: true`; everything else is dropped before search. |
| A4 | Under 5,000 people | In-memory filter on the server, no search engine. |
| A5 | English UI, names may have accents, hyphens, apostrophes | Accent stripping, Đ/đ mapping, hyphen/apostrophe word splitting. |
| A6 | Permitted fields pre-approved | Allow-list in `server/directory.js`; anything else is never copied. |
| A7 | 50 results, sorted by relevance then surname | `MAX_RESULTS = 50`, ranking per M6. |
| A8 | No identity-linked query logging | Queries are never logged; the rate limiter is an in-memory counter. |

## Adding a field

Needs written approval and a requirements update first (D2). Then add it to `allowListed()` and the display models in `server/directory.js`, and update the tests.
