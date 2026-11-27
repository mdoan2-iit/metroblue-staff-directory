# Implementation note: Staff Directory Search

**Implemented by:** Michael Doan  **Requirements by:** Hieu D (20 Nov 2026)

## What was built
- One search box over name, job title, department, team and office (M1 to M9): case/accent-insensitive, word-prefix, all words required, ranked, capped at 50, search-as-you-type at 300 ms.
- Results list (P1, P2, P3, P5) and profile view (P1 to P8) with manager link and mailto links; "Not listed" and hidden rows as specified.
- Validation V1 to V10 run in the browser and again on the server. Messages E0 to E8 use the exact wording from the requirements.
- Plain Node.js server and plain browser JavaScript, no dependencies.

## Test results
52 of 52 automated tests pass (`docs/test-results.txt`), including every case T-M1 to T-M13, TN1 to TN4, T-V1 to T-V8 and T-P1 to T-P2.

## Decisions and deviations to confirm
1. **D3 vs the privacy tests.** The requirements say repository data must hold only P1 to P8, but T-P1/T-P2 need excluded fields in record 6. Resolved by keeping `data/sample-staff.js` clean and adding the fake excluded fields (home address, salary, employee ID, and so on) to *every* record inside `test/helpers.js` only.
2. **Profile link `id`.** Profiles need a key to link to. Opaque keys like `stf-001` are used (not employee IDs). This is a technical key, not a displayed field; confirm it is acceptable under D2.
3. **Ranking detail.** "Highest-weight field matched" is taken as the best weight among fields where any query word matched. Surname is the last space-separated word of the preferred name.
4. **Curly apostrophes** (phone keyboards) are converted to straight ones before validation so "O’Brien" works.
5. **Count with E6.** When more than 50 match, the count shows the real total and E6 appears above the list.
6. **Authentication and per-user rate limiting** rely on the intranet (A1). `x-user-id` is a placeholder header name.

## Not verified
Keyboard-only use and screen-reader announcements are built to the spec (labelled input, `aria-describedby`, `aria-live` regions, focus returns to the clicked result) but were **not** tested with a screen reader or in a browser during this build. Manual check before sign-off:
1. Tab through box, button, results and profile links; Enter opens a profile; Back returns focus to the result.
2. With a screen reader, confirm E1 to E4 messages, the results count and E5/E7 are announced.
3. Try the layout at phone width.
