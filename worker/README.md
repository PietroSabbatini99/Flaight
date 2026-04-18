# Flaight Worker

Cloudflare Worker that proxies Anthropic (Claude) and the Travelpayouts / Aviasales flight-data API for the iOS app. The Anthropic key and Travelpayouts credentials live here so they are never shipped in the iOS bundle.

## Endpoints

- `POST /chat` → body `{ messages: [{role, content}, ...] }` → `{ reply, flights[] }`
- `POST /search` → body `SearchFlightsArgs` → `{ flights[] }` (bypasses the LLM)
- `GET  /health` → `{ ok: true }`

## Setup

### 1. Get a Travelpayouts account

1. Sign up at <https://www.travelpayouts.com>
2. Join the Aviasales affiliate program
3. Grab your **Data API token** (Tools → API) → this is `TRAVELPAYOUTS_TOKEN`
4. Note your **partner marker** (visible on your dashboard, a short numeric ID) → this is `TRAVELPAYOUTS_MARKER`

The Data API is free and has no hard rate limit, but responses come from Aviasales' aggregated cache, so prices can be a few hours stale. When the user clicks "Book", they land on Aviasales which performs a live search.

### 2. Install + auth Cloudflare

```bash
cd worker
npm install
npx wrangler login
```

### 3. Set secrets

```bash
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put TRAVELPAYOUTS_TOKEN
npx wrangler secret put TRAVELPAYOUTS_MARKER
```

## Run locally

Create `worker/.dev.vars` (gitignored) with:

```
ANTHROPIC_API_KEY=sk-ant-...
TRAVELPAYOUTS_TOKEN=...
TRAVELPAYOUTS_MARKER=...
```

Then:

```bash
npm run dev
```

Worker serves at http://127.0.0.1:8787.

## Deploy

```bash
npm run deploy
```

Wrangler prints the public URL (e.g. `https://flaight-worker.<sub>.workers.dev`). Paste it into `ios/Flaight/Networking/APIClient.swift` as `baseURL`.

## How the LLM layer works

Claude is given two tools:

- `search_flights(origin, destination, departDate?, returnDate?, directOnly?)` — hits `/v1/prices/cheap` (or `/v1/prices/direct`)
- `search_cheapest_dates(origin, destination, month, tripLengthDays?)` — hits `/v1/prices/calendar` with `calendar_type=departure_date` and `length=N`, which returns the cheapest N-day trip departing each day of the month

The Worker runs up to 5 tool-use rounds, then returns Claude's final natural-language summary plus the structured flight results for the iOS UI to render.
