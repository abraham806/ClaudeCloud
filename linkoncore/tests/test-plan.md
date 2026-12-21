# LinkonCore Test Plan

Scope: landing page (src/index.html, src/styles.css), Express API (src/server.js), package.json, README.md, and their integration. Server tested on PORT=3100.

## Frontend (F)
- F1: src/index.html is well-formed HTML5 (doctype, lang attribute, charset, viewport meta, title).
- F2: Hero section exists (heading, tagline, call to action).
- F3: Features grid exists with 3 features.
- F4: Pricing table exists with 3 tiers (starter, pro, enterprise); pro is visually highlighted.
- F5: Contact form exists with name, email and message fields and a submit button.
- F6: Form accessibility: every input has an associated label, required attributes, correct input types (email).
- F7: src/styles.css is linked from index.html with a correct path that resolves when served from /.
- F8: Stylesheet uses a dark theme (dark background, light text, adequate contrast).
- F9: Inline script has no syntax errors; no console errors on load (browser check).
- F10: Page still shows static content when the API is unreachable (graceful fallback).
- F11: Basic accessibility: heading order, alt text or aria-hidden for decorative icons, navigation landmarks.
- F12: Responsive rules (media queries or fluid layout) present.

## Backend (B)
- B1: package.json has express dependency and a start script (node src/server.js).
- B2: npm install succeeds and npm start launches the server; PORT env respected, default 3000.
- B3: GET /api/features returns 200 with exactly 3 objects { id:number, title, description, icon }.
- B4: GET /api/pricing returns 200 with exactly 3 objects { id, name, price (number or null), period "month", features[], highlighted }; ids starter/pro/enterprise; exactly one highlighted (pro).
- B5: POST /api/contact with valid JSON returns 200 { success:true, message } and logs the submission to the console.
- B6: POST /api/contact with missing name returns 400 { success:false, error }.
- B7: POST /api/contact with missing email returns 400.
- B8: POST /api/contact with missing message returns 400.
- B9: POST /api/contact with an invalid email format returns 400.
- B10: POST /api/contact with empty or whitespace-only strings returns 400.
- B11: POST /api/contact with non-string field types (number, array, object) returns 400.
- B12: POST /api/contact with malformed JSON or an empty body returns a JSON 400 (not an HTML error or a crash).
- B13: Unknown /api/* route (GET and POST) returns 404 JSON { error }.
- B14: Static files served: GET / returns index.html and GET /styles.css returns the CSS.
- B15: Server survives bad requests (still responds afterwards).
- B16: README is accurate: install and run commands, port, endpoints, payloads and examples match the real behaviour.

## Integration (I)
- I1: Page script calls GET /api/features with relative URL and reads the field names the API returns (id, title, description, icon).
- I2: Page script calls GET /api/pricing with relative URL and handles price null as "Custom", reads name, period, features, highlighted.
- I3: Contact form submits POST /api/contact, method POST, Content-Type application/json, body keys name, email, message.
- I4: Script reads success, message and error fields of the response and shows success or error to the user.
- I5: Browser run: features render (3 cards) and pricing renders (3 tiers) from the live API.
- I6: Browser run: submitting a valid form shows a success message and the server logs the submission.
- I7: Browser run: submitting an invalid form (server-side rejection) shows an error message.
- I8: No JavaScript errors or failed network requests in the browser console during the run.

## General (G)
- G1: No obvious bugs: no unescaped user content inserted via innerHTML, no dead links or anchors pointing to missing ids.
- G2: Files listed by the developers exist and nothing outside src/, package.json, README.md was needed.
- G3: Server code handles errors (error-handling middleware, JSON parse errors) without leaking stack traces.
