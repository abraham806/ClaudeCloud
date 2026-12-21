# LinkonCore

A small Express.js API (and static host for the landing page) for the fictional AI startup LinkonCore.

## Install and run

```bash
npm install
npm start          # http://localhost:3000
PORT=8080 npm start
```

The server also serves the landing page: `GET /` returns `src/index.html` and `GET /styles.css` returns `src/styles.css`.

## Endpoints

### GET /api/features
Returns 3 AI features: `{ id, title, description, icon }[]`. Status 200.

```bash
curl http://localhost:3000/api/features
```

### GET /api/pricing
Returns 3 tiers: `{ id, name, price, period: "month", features: string[], highlighted: boolean }[]`. `price` is monthly USD (0 is free). Exactly one tier is highlighted. Status 200.

```bash
curl http://localhost:3000/api/pricing
```

### POST /api/contact
Body: JSON `{ "name", "email", "message" }`, all non-empty strings, with a valid email. The submission is logged to the server console with a timestamp.

- 201 `{ "ok": true }` on success
- 400 `{ "ok": false, "error": "..." }` on invalid input or malformed JSON

```bash
curl -X POST http://localhost:3000/api/contact \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada","email":"ada@example.com","message":"Hello!"}'
```

### Other routes
- `GET /` serves the landing page.
- `GET /styles.css` serves the stylesheet.
- Unknown `/api/*` routes return 404 `{ "ok": false, "error": "Not found" }`.

## Using as a module

`src/server.js` exports the Express `app` and only calls `listen` when run directly, so it can be tested with tools like supertest.
