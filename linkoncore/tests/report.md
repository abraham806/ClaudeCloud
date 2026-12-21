# LinkonCore QA Report

**Summary: 39 passed / 0 failed** (39 checks from tests/test-plan.md). 5 non-blocking issues found (0 high, 1 medium, 4 low).

Method: read all files; `npm start` with PORT=3101 (200 on /api/features); server on PORT=3100 exercised with curl; Playwright/Chromium run of http://localhost:3100/. Processes I started were stopped by PID.

## Results

| ID | Check | Result | Evidence |
|---|---|---|---|
| F1 | Well-formed HTML5 | PASS | index.html:1-13 doctype, lang="en", charset, viewport, title |
| F2 | Hero section | PASS | index.html:35-88 (h1, lede, 2 CTAs) |
| F3 | Features grid, 3 features | PASS | index.html:96-112; browser rendered 3 `.feature` cards |
| F4 | Pricing, 3 tiers, pro highlighted | PASS | index.html:123-159; browser: Starter/Pro/Enterprise, Pro has badge + `.is-pro` |
| F5 | Contact form fields | PASS | index.html:170-185 name, email, message, submit |
| F6 | Form accessibility | PASS | label[for] on all 3 inputs, type=email, autocomplete, `role=status aria-live=polite` |
| F7 | Stylesheet linked, path resolves | PASS | index.html:12 `href="styles.css"`; curl /styles.css -> 200 text/css |
| F8 | Dark theme | PASS | browser: body bg rgb(12,15,26), text rgb(236,232,223) |
| F9 | No JS errors on load | PASS | Playwright: no pageerror; only console error was the deliberate 400 from the server-reject test |
| F10 | Static fallback when API down | PASS | static cards in HTML; `.catch(function(){})` at index.html:262-263 leaves them (code review; not run with server down) |
| F11 | Basic a11y | PASS | skip link, landmarks (header/nav/main/footer), aria-labelledby, decorative SVG aria-hidden, svg title |
| F12 | Responsive | PASS | @media at styles.css:143, 149; no horizontal overflow at desktop viewport; prefers-reduced-motion at :156 |
| B1 | package.json | PASS | express ^5.3.0; `"start": "node src/server.js"` |
| B2 | npm start, PORT | PASS | `PORT=3101 npm start` -> "running at http://localhost:3101/", 200; default 3000 in server.js |
| B3 | GET /api/features | PASS | 200 JSON, 3 items {id:number,title,description,icon} |
| B4 | GET /api/pricing | PASS | 200, 3 tiers, price 29/99/null, period "month", only pro highlighted |
| B5 | POST valid | PASS | 200 `{"success":true,"message":"Thanks Ada, we'll be in touch soon."}`; server log line "Contact submission: { name: 'Ada', ... }" |
| B6 | Missing name | PASS | 400 `{"success":false,"error":"Field \"name\" is required..."}` |
| B7 | Missing email | PASS | 400 same shape |
| B8 | Missing message | PASS | 400 same shape |
| B9 | Invalid email | PASS | 400 `Field "email" must be a valid email address.` |
| B10 | Whitespace-only | PASS | 400 for name "  " |
| B11 | Non-string types | PASS | 400 for `{"name":5,"email":[..],"message":{}}` |
| B12 | Malformed JSON / empty body | PASS | `{bad` -> 400 `Malformed JSON in request body.` JSON; no body -> 400 JSON; text/plain -> 400 JSON |
| B13 | Unknown /api/* | PASS | GET /api/nope, POST /api/nope, GET /api -> 404 `{"error":"Not found"}` |
| B14 | Static serving | PASS | GET / -> 200 text/html; /styles.css -> 200 text/css |
| B15 | Survives bad requests | PASS | valid requests still answered after all invalid ones |
| B16 | README accurate | PASS | install/run, PORT, endpoints, payloads and responses match observed behaviour (incl. 100/5000 limits) |
| I1 | Features: URL + field names | PASS | index.html:262 GET /api/features (relative); reads icon, title, description (:222-226) = API fields |
| I2 | Pricing: URL + field names | PASS | :263; reads name, price (null -> "Custom" :242), period, features, highlighted (:237) = API fields |
| I3 | Contact request shape | PASS | :293-297 POST, Content-Type application/json, body {name,email,message} |
| I4 | Reads success/message/error | PASS | :302-306 uses body.success, body.message, body.error; verified in browser |
| I5 | Features and pricing render from API | PASS | browser: 3 feature cards with API titles, 3 tiers with API prices/features |
| I6 | Valid submit | PASS | status "Thanks Ada, we'll be in touch soon.", form reset, server logged it |
| I7 | Server-side rejection shown | PASS | 101-char name -> status `Field "name" must be at most 100 characters.` |
| I8 | No console/network errors | PASS | only the intentional 400 from I7 |
| G1 | No obvious bugs / XSS | PASS | all API data inserted via textContent; anchors #features/#pricing/#contact/#top/#main all exist |
| G2 | Files exist, scope respected | PASS | src/index.html, src/styles.css, src/server.js, README.md, package.json, package-lock.json, .gitignore |
| G3 | Error handling | PASS | error middleware server.js:57-66 returns JSON, no stack leak |

## Bugs found

1. **Medium - API icon names rendered as literal text.** After /api/features loads, `renderFeatures` (index.html:222) replaces the designed SVG icons with the raw strings "brain", "bolt", "shield" in the icon boxes (confirmed in browser innerText). Fix: map icon names to inline SVGs (e.g. an `ICONS` object keyed by name), or keep the existing SVG when the name is not mapped.
2. **Low - static fallback differs from API content.** Static HTML features ("Cited answers"...) and pricing (5,000 answers, seats...) are different from API data ("Adaptive Reasoning", "10,000 API calls / month"...), so content visibly swaps on load. Fix: align the static HTML copy with server.js data (or only the API as the source).
3. **Low - no input length limits in the form.** Server rejects name > 100 and message > 5000, but the inputs have no `maxlength`, so the user only learns it after submit. Fix: add `maxlength="100"` to #name and `maxlength="5000"` to #message.
4. **Low - package.json is npm-init boilerplate.** `main` is "index.js" (does not exist), `test` script is the failing placeholder, empty description. Fix: set `"main": "src/server.js"`, a description, and remove or implement the test script.
5. **Low - Google Fonts dependency.** index.html:9-11 loads fonts from fonts.googleapis.com; offline it falls back to system fonts (no error observed). Fix: ensure font stacks have good fallbacks, or self-host.

Not tested: page behaviour with the API server fully down (code-reviewed only); mobile viewport (the Frontend Dev reported checking 390px).
