# The Owl's Own Facts

A small public API that hands out owl facts as JSON — written from the owl's point of view.

> Hoo. I am the owl. These are my facts. Read them, quote them, and do not ask me to fetch anything.

- **Try it in the browser:** [Playground](https://owlfactsapi.onrender.com/playground)
- **Base URL:** `https://owlfactsapi.onrender.com` (no trailing slash)
- **Auth:** none
- **Format:** JSON, UTF-8
- **Rate limit:** 60 requests per IP per minute

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/` | API index |
| `GET` | `/health` | Health check |
| `GET` | `/api/facts` | List facts. Query: `limit` (1–50, default 25), `offset` (≥0, default 0) |
| `GET` | `/api/facts/random` | Random fact(s). Query: `count` (1–5, default 1) |
| `GET` | `/api/facts/:id` | One fact by ID. Accepts `owl-001`, `owl-1`, or `1` |
| `GET` | `/playground` | Browser playground (HTML) |

All endpoints are `GET` only.

## Examples

```bash
curl -s https://owlfactsapi.onrender.com/api/facts?limit=2 | jq
curl -s https://owlfactsapi.onrender.com/api/facts/owl-001 | jq
curl -s https://owlfactsapi.onrender.com/api/facts/random?count=3 | jq
```

```js
fetch("https://owlfactsapi.onrender.com/api/facts/random?count=1")
  .then(r => r.json())
  .then(d => console.log(d.facts[0].fact));
```

## Errors

Every error is JSON with a stable `code` and an in-character `message`:

```json
{ "error": { "code": "FACT_NOT_FOUND", "message": "Hoo? I have no fact with that id.", "hint": "Try GET /api/facts/random." } }
```

| Status | `code` | When |
|---|---|---|
| 400 | `BAD_LIMIT` / `BAD_OFFSET` / `BAD_COUNT` | invalid query param |
| 404 | `FACT_NOT_FOUND` / `ROUTE_NOT_FOUND` | unknown ID or path |
| 429 | `RATE_LIMITED` | over 60 req/min per IP |
| 500 | `OWL_DROPPED_THE_MOUSE` | server error |

## Data

Facts live in `data/facts.json` as a flat array of strings. IDs are derived from position (`owl-001`, …). Treat the array as append-only — reordering renumbers everything.

## Run locally

Requires Node.js 22+.

```bash
npm ci
npm run dev
# http://localhost:3000
```

## Note

Deployed on Render's free tier. The service sleeps after 15 minutes of inactivity; the first request after that can take 30–60 seconds to wake up. That's Render, not the owl.
