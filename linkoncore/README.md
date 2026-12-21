# LinkonCore

LinkonCore is a fictional AI startup. This project contains its landing page (`src/index.html`, `src/styles.css`) and a small Express.js API that feeds the page.

## Requirements

- Node.js 18 or newer

## Install and run

```bash
npm install
npm start
```

The server listens on `PORT` (default `3000`):

```bash
PORT=4000 npm start
```

The landing page is served at http://localhost:3000/ and calls the API with relative URLs.

## API

### GET /api/features

Returns 3 AI features.

```bash
curl http://localhost:3000/api/features
```

```json
[
  { "id": 1, "title": "Adaptive Reasoning", "description": "...", "icon": "brain" },
  { "id": 2, "title": "Real-Time Inference", "description": "...", "icon": "bolt" },
  { "id": 3, "title": "Enterprise-Grade Security", "description": "...", "icon": "shield" }
]
```

### GET /api/pricing

Returns 3 pricing tiers (`starter`, `pro`, `enterprise`). Only `pro` is highlighted; Enterprise has `price: null` (custom).

```bash
curl http://localhost:3000/api/pricing
```

```json
[
  { "id": "starter", "name": "Starter", "price": 29, "period": "month", "features": ["..."], "highlighted": false },
  { "id": "pro", "name": "Pro", "price": 99, "period": "month", "features": ["..."], "highlighted": true },
  { "id": "enterprise", "name": "Enterprise", "price": null, "period": "month", "features": ["..."], "highlighted": false }
]
```

### POST /api/contact

Body: `{ "name", "email", "message" }`. All are required non-empty strings; `email` must look like an email; `name` is at most 100 characters and `message` at most 5000.

```bash
curl -X POST http://localhost:3000/api/contact \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada","email":"ada@example.com","message":"Hello!"}'
```

Success (200):

```json
{ "success": true, "message": "Thanks Ada, we'll be in touch soon." }
```

Validation error (400):

```bash
curl -X POST http://localhost:3000/api/contact \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada","email":"nope","message":"Hi"}'
```

```json
{ "success": false, "error": "Field \"email\" must be a valid email address." }
```

Malformed JSON (400):

```json
{ "success": false, "error": "Malformed JSON in request body." }
```

### Unknown API routes

Any other `/api/*` route returns 404:

```json
{ "error": "Not found" }
```
