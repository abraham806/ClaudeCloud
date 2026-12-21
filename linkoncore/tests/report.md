# LinkonCore QA Report

Date: 2026-12-21. Tested against a live server (`PORT=3101 node src/server.js`, stopped afterwards by PID), curl, and headless Chromium via Playwright. No developer files were edited. Screenshot: `tests/screenshot.png` (full page, 1280px wide, deviceScaleFactor 2, served by the live server).

## Overall verdict: PASS with minor issues

No critical or high-severity bugs. Integration is correct, all routes work, and no XSS, source exposure or crash path was found. There is 1 medium and 6 low findings, listed below.

### The three key questions

1. **Does the HTML reference the correct API endpoints?** Yes. `index.html` uses relative URLs and the right methods: `GET /api/features` (line 191), `GET /api/pricing` (line 205), `POST /api/contact` (line 245). The POST sends `Content-Type: application/json` and the body `{name,email,message}`, confirmed by intercepting the request in the browser. The response fields it reads (`icon,title,description`; `name,price,period,features,highlighted`; `ok,error`) match the server output.
2. **Does the server handle all routes?** Yes. `/`, `/styles.css`, the 3 API routes, unknown `/api/*` (JSON 404), malformed JSON (JSON 400), and an oversized body (JSON 413) all behave correctly. Unknown non-API paths return Express's default HTML 404, which is acceptable.
3. **Are there any bugs?** No crashes, no XSS, no unhandled rejections. Minor issues: B-1 to B-5 below.

## Results by check ID

Evidence prefixes: `server.js:N` / `index.html:N` / `styles.css:N` are file lines; "curl" and "PW" mean live-server curl and Playwright output.

### Backend

| ID | Result | Evidence |
|----|--------|----------|
| BE-1 | PASS | package.json valid JSON; `express ^5.3.0`; `"start": "node src/server.js"` |
| BE-2 | PASS | curl: 200, `application/json`, 3 items with id/title/description/icon |
| BE-3 | PASS | curl: 3 tiers; price numeric (0/49/199), `period:"month"`, `features` string[], `highlighted` boolean |
| BE-4 | PASS | Only `pro` has `highlighted:true` |
| BE-5 | PASS | curl: 201 `{"ok":true}`; log line `[2026-12-21T01:04:02.575Z] Contact submission: {...}` |
| BE-6 | PASS | 400 `{ok:false,error}` for empty, whitespace-only, number, array, null, `foo`, `a@b`, `a b@c.d`, `[]`, empty body |
| BE-7 | PASS | `{bad`, `null`, `"str"` give 400 `{"ok":false,"error":"Malformed JSON body"}` (server.js:107-111) |
| BE-8 | PASS | Form-encoded and text/plain bodies give 400 JSON, no crash (body is simply not parsed) |
| BE-9 | PASS | ~1.5 MB body gives 413 JSON `request entity too large`. A 90 KB message is accepted (see B-3) |
| BE-10 | PASS | `/` gives 200 `text/html`; `/styles.css` gives 200 `text/css` |
| BE-11 | PASS | `/server.js`, `/src/server.js`, `/package.json`, `/../package.json`, `/%2e%2e/package.json`, `/.git/config`, `/node_modules/express/package.json` all 404. No `express.static` in server.js |
| BE-12 | PASS | `/api/nope` GET and POST, `GET /api/contact` and `POST /api/features` all 404 JSON `{"ok":false,"error":"Not found"}` (server.js:101) |
| BE-13 | PASS | `/foo` gives 404 HTML (Express default; no stack or path leak). Advisory only: B-5 |
| BE-14 | PASS | `process.env.PORT \|\| 3000` (server.js:117); `require.main === module` guard (116); `module.exports = app` (121); verified on PORT=3101 |
| BE-15 | PASS | Error middleware at server.js:107; server still serving 200 after all fuzz requests |
| BE-16 | PASS | `\n` inside the message is logged escaped (`'Hi\nINJECT [fake] line'`) by `console.log` object formatting, so no forged log lines |
| BE-17 | WARN | `X-Powered-By: Express` is sent; no CORS headers (good). See B-4 |
| BE-18 | PASS | README covers install, `npm start`, `PORT=`, all endpoints with curl examples; commands work |
| BE-19 | PASS | `.gitignore` contains `node_modules/` |
| BE-20 | PASS | `HEAD /api/features` gives 200; `OPTIONS /api/contact` gives 404 JSON; no crash |

### Frontend

| ID | Result | Evidence |
|----|--------|----------|
| FE-1 | PASS | doctype, `lang="en"`, charset, viewport, title, meta description (index.html:1-7); stylesheet `styles.css` (line 11) resolves when page is served at `/` |
| FE-2 | PASS | hero (`#top`), `#features`, `#pricing`, `#contact`; every `href="#..."` resolves (PW: no dangling anchors) |
| FE-3 | PASS | 3 features and 3 tiers in static HTML; exactly one `.is-recommended` (PW) |
| FE-4 | PASS | name/email/message with matching `label for`; `type="email"`, `autocomplete`, `required`, submit button (index.html:146-161) |
| FE-5 | PASS | Background `rgb(11,13,19)`. Contrast ratios: text 16.8, muted 8.6, placeholder 5.3, button 10.5, link 8.3, error 7.9, success 11.3 (all above 4.5) |
| FE-6 | PASS | PW scrollWidth equals clientWidth at 360, 768 and 1280; pricing is 1 column at 360/768, 3 columns at 1280 |
| FE-7 | PASS | One h1; header/nav/main/footer landmarks; skip link; `:focus-visible` (styles.css:37); `role=status aria-live=polite` on form status; decorative SVG/icons `aria-hidden`; `prefers-reduced-motion` (styles.css:169) |
| FE-8 | PASS | All ids used by JS exist; `is-ok`/`is-error` are set by JS, so not dead CSS; no mismatched ids or classes |
| FE-9 | PASS | Clean load: no page errors and no failed or 4xx/5xx requests. (Console errors seen in the test run came only from the failures I injected on purpose) |
| FE-10 | WARN | Google Fonts loaded from external CDN with system fallback stacks (index.html:8-10, styles.css:15-17). Page works if blocked. Advisory only |
| FE-11 | PASS | With `/api/*` aborted, 3 features and 3 tiers still show from static HTML |
| FE-12 | PASS | With JS disabled, 3 features and 3 tiers are still in the page |

### Integration

| ID | Result | Evidence |
|----|--------|----------|
| INT-1 | PASS | Relative `/api/features`, `/api/pricing`, GET (index.html:191, 205); no hardcoded host |
| INT-2 | PASS | PW intercept: `POST`, `application/json`, `{"name":"Test User","email":"t@example.com","message":"Hello there"}` |
| INT-3 | PASS | Field names read by JS match curl output for all three endpoints |
| INT-4 | PASS | DOM shows API data: Adaptive Models / Real-time Insights / Secure by Design; Starter $0, Pro $49 `[REC]`, Enterprise $199 |
| INT-5 | PASS | Valid submit shows "Message sent. We will reply within one business day." (`is-ok`), form reset, button re-enabled, server logged it |
| INT-6 | PASS | Server 400 shows `"email" is not a valid email address`; network abort shows "We could not reach the server..."; HTML 500 shows generic error; the button is re-enabled in every case |
| INT-7 | WARN | Button is disabled in flight (index.html:243). The form uses `novalidate` and client only checks non-empty, so a bad email goes to the server first (B-2). Server messages are developer-style rather than friendly |
| INT-8 | PASS | Page via `GET /` with `GET /styles.css`: computed body background is dark |
| INT-9 | PASS | API as abort, 500, non-JSON, `[]`, `{}`, `null`: no unhandled rejection, no page error, static fallback kept. Wrong item shape: see B-1 |

### Security and bug hunt

| ID | Result | Evidence |
|----|--------|----------|
| SEC-1 | PASS | `innerHTML` is used (index.html:194, 208) but every API field goes through `esc()`. PW with malicious API data (`<img onerror>`, `<script>`): `window.__xss` stayed 0, 0 injected images, text shown literally |
| SEC-2 | PASS | Form status uses `textContent` (index.html:228) |
| SEC-3 | PASS | No source or secret exposure (BE-11) |
| SEC-4 | N/A | No `target="_blank"` links, no inline `on*=` handlers |
| SEC-5 | PASS | No `eval`, `new Function` or string `setTimeout` anywhere |
| BUG-1 | PASS | See FE-8 |
| BUG-2 | PASS | No JS errors on load or interaction |
| BUG-3 | PASS | All fetches have `.catch` and an `r.ok` check (index.html:185, 201, 220, 258) |
| BUG-4 | WARN | No length limits on fields (B-3); email regex is lenient but sensible |
| BUG-5 | PASS | Missing body, odd types, huge body: no crash |
| BUG-6 | PASS | `$0` shows "Start free"; badge on highlighted tier; feature lists non-empty |
| BUG-7 | FAIL | Static fallback copy differs from API data (B-1) |

### Counts

PASS 47, WARN 4 (BE-17, FE-10, INT-7, BUG-4), FAIL 1 (BUG-7), N/A 1 (SEC-4). Total 53 IDs checked.

## Bugs and findings (by severity)

No Critical or High findings.

**Medium**
- **B-1 Static fallback content differs from API data (BUG-7).**
  - Tier names: HTML shows Starter/Growth/Scale, API returns Starter/Pro/Enterprise. Features differ too (HTML "2 connected sources, 500 questions" versus API "1 project, 10k API calls"). Feature titles also differ: "Source linking / Adaptive reasoning / Instant workflows" versus "Adaptive Models / Real-time Insights / Secure by Design".
  - Effect: on every normal load the cards visibly change text a moment after the page paints.
  - Fix (Frontend Dev or Backend Dev): make the two sources identical; the simplest is to copy the API data into the static HTML.

**Low**
- **B-2 Client validation gap.** The form has `novalidate` and only checks non-empty, so an invalid email is only caught after a round trip. The server message is developer-style (`"email" is not a valid email address`). Fix (Frontend Dev): remove `novalidate` or add a simple email check with a friendly message.
- **B-3 No field length limits (Backend Dev).** A 90 KB message is accepted and written to the log; only the 100 KB body limit stops abuse. Fix: cap name at 100, email at 254 and message at 5000 characters and return 400.
- **B-4 `X-Powered-By: Express` is sent (Backend Dev).** Fix: `app.disable('x-powered-by')`.
- **B-5 Unknown non-API paths return Express's default HTML 404 (Backend Dev).** This is acceptable. A small plain-text or JSON 404 handler would be more consistent.
- **B-6 Wrong item shape renders "undefined" and `$NaN` (Frontend Dev).** When the API returns objects missing fields, e.g. `[{},{},{}]`, the page shows "undefined / $NaN". Fix: validate that each item has a title or name, and a numeric price, before replacing the static content, and otherwise keep the fallback. This only matters if the API contract is broken.
- **B-7 Google Fonts external dependency (Frontend Dev).** Advisory: self-host the fonts or accept the system fallback.

---

## Follow-up (lead, after this report)

- **B-1 / BUG-7 fixed.** `src/server.js` now returns the same features and tiers as the static fallback in `src/index.html` (Starter / Growth / Scale). Re-checked in headless Chromium against a live server: the feature and pricing text is identical before and after the API data loads, with 0 page errors.
- B-2 to B-7 remain open.
