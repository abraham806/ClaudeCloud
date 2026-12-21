# LinkonCore QA Test Plan

Owner: QA. Scope: `src/index.html`, `src/styles.css` (Frontend Dev); `package.json`, `src/server.js`, `README.md`, `.gitignore` (Backend Dev).
Results go to `tests/report.md` (pass/fail per ID). QA never edits developer files; problems are reported only.

Method keys: **S** = static code review (grep/read), **C** = curl against the live server, **B** = headless Chromium via Playwright (`require('playwright')`, `chromium.launch()`; no `playwright install`).

Setup for live tests: `cd /home/user/ClaudeCloud/linkoncore && npm install --no-audit --no-fund && PORT=3101 node src/server.js &` (record the PID and stop only that process afterwards).

---

## Backend checks

| ID | Check | How |
|----|-------|-----|
| BE-1 | `package.json` exists, valid JSON, lists `express` as a dependency, has a start script or documented run command | S: read file; `node -e "require('./package.json')"` |
| BE-2 | `GET /api/features` returns 200, `application/json`, array of exactly 3 objects each with `id`, `title`, `description`, `icon` (non-empty) | C: `curl -si`; `jq` assertions |
| BE-3 | `GET /api/pricing` returns 200 JSON array of exactly 3 tiers with `id`, `name`, `price` (number), `period === "month"`, `features` (string[]), `highlighted` (boolean) | C + jq |
| BE-4 | Exactly one pricing tier has `highlighted: true` | C + jq |
| BE-5 | `POST /api/contact` with valid `{name,email,message}` returns 201 `{ok:true}` and the server logs the submission with a timestamp | C: curl with JSON; check server stdout |
| BE-6 | Contact validation: missing field, empty string, whitespace-only, non-string types (number, array, object, null), missing body, and invalid emails (`foo`, `a@b`, `a b@c.d`) each return 400 `{ok:false,error}` (string error) | C: loop of payloads |
| BE-7 | Malformed JSON body returns 400 as JSON (not an HTML stack trace) | C: `-d '{bad'` with JSON content type |
| BE-8 | Wrong content type (form-encoded / text/plain) does not crash and yields a sensible 400 JSON | C |
| BE-9 | Oversized body (e.g. ~1 MB) is rejected or handled without crash (413/400 JSON preferred); very long field values are bounded or at least do not crash | C |
| BE-10 | `GET /` serves `src/index.html` (200, `text/html`); `GET /styles.css` serves `src/styles.css` (200, `text/css`) | C |
| BE-11 | Source exposure: `GET /server.js`, `/src/server.js`, `/package.json`, `/../package.json`, `/%2e%2e/package.json`, `/.git/config`, `/node_modules/express/package.json` do NOT return file contents (404). Server must not use `express.static('src')` | C + S: grep for `express.static` |
| BE-12 | Unknown `/api/*` route (GET and POST, e.g. `/api/nope`) returns 404 JSON; `GET /api/contact` and `POST /api/features` return 404/405 JSON, not HTML | C |
| BE-13 | Unknown non-API path (e.g. `/foo`) returns 404 without leaking stack/paths | C |
| BE-14 | Listens on `process.env.PORT \|\| 3000`; exports the app (`module.exports = app`); `listen` guarded by `require.main === module` so requiring does not bind a port | S + C (start on custom PORT) |
| BE-15 | Error handling: error-handling middleware present; no unhandled exceptions on any tested input (server process still alive after all fuzz requests) | S + C: check process alive and `/api/features` still 200 at end |
| BE-16 | Logging does not allow log injection (newlines in name/message are escaped or logged as JSON) and does not crash on huge/odd input | C + stdout inspection |
| BE-17 | Security headers/hardening noted: `X-Powered-By` disabled (advisory), CORS not wildcard-open without reason, no secrets in code | C: headers; S |
| BE-18 | `README.md` explains install (`npm install`), run (`npm start`/`node src/server.js`), `PORT` config, and documents all endpoints; commands in README actually work | S + try the commands |
| BE-19 | `.gitignore` contains `node_modules/` | S |
| BE-20 | HTTP method semantics: `HEAD /api/features` and `OPTIONS /api/contact` do not crash | C |

## Frontend checks

| ID | Check | How |
|----|-------|-----|
| FE-1 | `index.html` is valid structure: doctype, `lang`, `<meta charset>`, viewport meta, `<title>`, meta description; stylesheet linked as `/styles.css` (or relative path that the server actually serves) | S |
| FE-2 | Required sections exist: hero, features, pricing, contact (plus nav/footer). In-page anchor links (`href="#x"`) all resolve to an existing `id` | S: script to cross-check hrefs against ids |
| FE-3 | Features grid has exactly 3 static features; pricing has exactly 3 tiers with exactly one visibly highlighted | S + B: count DOM nodes |
| FE-4 | Contact form has `name`, `email`, `message` fields with associated `<label for>` matching input ids, `required`, `type="email"`, `autocomplete` where relevant, submit button | S |
| FE-5 | Dark theme: dark background and light text; contrast of body text, muted text, buttons and links meets WCAG AA (4.5:1 for text) | S: compute contrast from CSS custom properties; B: computed styles |
| FE-6 | Responsive at 360px: no horizontal scroll (`scrollWidth <= clientWidth`), grids collapse to one column, nav usable, tap targets reasonable; also check 768 and 1280 | B: set viewport, evaluate scrollWidth, screenshot |
| FE-7 | Accessibility: single `h1`, logical heading order, landmarks (`header/nav/main/footer`), skip link (nice to have), visible `:focus-visible` styles, `aria-live`/`role` on form status message, alt text or `aria-hidden` on decorative SVG/icons, `prefers-reduced-motion` respected | S + B |
| FE-8 | CSS/HTML cross-check: every class and id used by JS and HTML has a matching selector/element; CSS selectors referencing nonexistent classes flagged (dead CSS is a warning); CSS custom properties used are all defined | S: script extracting classes/ids from both files |
| FE-9 | No console errors, page errors, failed requests, or 404s for assets on load (including with the API available and with it unavailable) | B: listen to `console`, `pageerror`, `requestfailed`, `response` |
| FE-10 | No external dependencies that break offline/CSP (fonts/CDNs noted); any external resource has a fallback | S |
| FE-11 | Static fallback: with `/api/*` blocked (route abort), features (3) and pricing (3) still render from static HTML | B: `page.route('**/api/**', r => r.abort())` |
| FE-12 | Prefers no JS-required content loss: page content readable with JS disabled (static fallback present in HTML) | B: `javaScriptEnabled: false` |

## Integration checks (frontend <-> backend)

| ID | Check | How |
|----|-------|-----|
| INT-1 | Frontend fetches `/api/features` and `/api/pricing` with relative URLs (no `localhost:3000` hardcoded), method GET | S: grep `fetch(` |
| INT-2 | Frontend POSTs to `/api/contact` with `method: 'POST'`, `Content-Type: application/json`, and body `JSON.stringify({name,email,message})` with exactly those key names | S + B: intercept request and inspect |
| INT-3 | Field names the JS reads from API responses match backend output: features `id,title,description,icon`; pricing `id,name,price,period,features,highlighted`; contact response `ok`, `error` | S: compare against actual curl output |
| INT-4 | Features and pricing render from fetched data in the browser (cards count 3 and 3, text matches API, highlighted tier follows `highlighted`, price shown correctly e.g. `$0`/`$49`, free tier handled) | B: compare DOM with API JSON |
| INT-5 | Contact success path: submit valid form against live server, inline success message shown, form reset or button state restored, server logged entry | B + server log |
| INT-6 | Contact error path: server 400 (invalid input) shows inline error with `error` text from response; network failure shows inline error; submit button re-enabled afterwards (no stuck "Sending...") | B: route to 400/abort |
| INT-7 | Double-submit protection (button disabled while in flight) and client-side validation consistent with server rules (e.g. client accepts what server rejects is a gap to note) | B + S |
| INT-8 | Page served via `GET /` and CSS via `GET /styles.css` load correctly together in the browser (styles actually applied: computed background is dark) | B |
| INT-9 | `fetch` failures are caught: no unhandled promise rejections (`unhandledrejection` listener) when API returns 500, non-JSON, wrong shape (e.g. `{}` or `null`), or empty array | B: route mocking |

## Security and bug-hunt checks

| ID | Check | How |
|----|-------|-----|
| SEC-1 | XSS: API data is not inserted via `innerHTML`/`insertAdjacentHTML`/`outerHTML`/`document.write` without escaping; prefer `textContent`/`createElement`. If innerHTML used, verify escaping function is applied to every field | S: grep; B: mock API returning `<img src=x onerror=...>` and confirm no execution and the text shows literally |
| SEC-2 | Contact form error/success messages rendered with `textContent` (server error text is reflected) | S + B |
| SEC-3 | No source exposure (see BE-11); no directory listing; no `.env`/secrets in repo | C + S |
| SEC-4 | `target="_blank"` links have `rel="noopener noreferrer"`; no inline event handler attributes that would block a CSP | S |
| SEC-5 | No `eval`, `new Function`, or string-based `setTimeout` in client or server | S: grep |
| BUG-1 | Mismatched IDs/classes between HTML, CSS, JS (see FE-8) and `label for` / `aria-*` references that point to missing ids | S: script |
| BUG-2 | JS errors on load and on interaction (menu toggle, smooth scroll, form events); null-dereference on `getElementById` that returns null | B + S |
| BUG-3 | Unhandled promise rejections or missing `try/catch`/`.catch` around `fetch`/`res.json()`; missing `res.ok` check | S + B |
| BUG-4 | Validation gaps on server: trimming, type checks, email regex too lax/strict, length limits, whitespace-only, unicode | C (see BE-6) |
| BUG-5 | Crash paths on server: undefined `req.body` when no JSON body sent, thrown errors in handlers, no error middleware, port already in use message | C + S |
| BUG-6 | Pricing display correctness: price formatting, free tier, `period` rendering, highlighted badge, feature lists non-empty | B |
| BUG-7 | Data consistency: static fallback copy in HTML matches API data (same names/prices/features) so the swap does not visibly change content | S: diff HTML text vs API JSON |

---

## Execution order (Phase 2)

1. Read all developer files; run static checks (S).
2. Install deps, start server on a spare port, run all curl checks (C), keep server stdout in the scratchpad.
3. Run Playwright script(s) kept in the scratchpad (not in the project) or in `tests/` if reusable; capture screenshots at 360/768/1280 into `tests/screenshots/` only if useful.
4. Stop only the server process started by QA.
5. Write `tests/report.md`: table of every ID with PASS / FAIL / WARN / N/A, evidence for each, a bug list with severity and suggested fix and owner (Frontend Dev or Backend Dev), then message the team lead with a summary.

Severity guide: **Critical** (crash, exposed source, XSS), **High** (broken integration, wrong data shape, unhandled rejection), **Medium** (validation gaps, a11y failures), **Low** (cosmetic, advisory).
