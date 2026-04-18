# Flaight Worker

Cloudflare Worker that proxies Anthropic (Claude) and Amadeus flight APIs for the iOS app. The Anthropic key and Amadeus credentials live here so they are never shipped in the iOS bundle.

## Endpoints

- `POST /chat` → body `{ messages: [{role, content}, ...] }` → `{ reply, flights[] }`
- `POST /search` → body `SearchFlightsArgs` → `{ flights[] }` (bypasses the LLM)
- `GET  /health` → `{ ok: true }`

## Setup

```bash
cd worker
npm install
npx wrangler login
```

Set secrets:

```bash
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put AMADEUS_CLIENT_ID
npx wrangler secret put AMADEUS_CLIENT_SECRET
```

Get Amadeus credentials free at https://developers.amadeus.com → My Self-Service Workspace → Create a new app (use the "test" credentials). The Worker points at `test.api.amadeus.com` by default (see `wrangler.toml`).

## Run locally

```bash
# put dev values in a .dev.vars file (gitignored):
#   ANTHROPIC_API_KEY=sk-ant-...
#   AMADEUS_CLIENT_ID=...
#   AMADEUS_CLIENT_SECRET=...
npm run dev
```

## Deploy

```bash
npm run deploy
```

Wrangler prints the public URL (e.g. `https://flaight-worker.<sub>.workers.dev`). Paste it into `ios/Flaight/Networking/APIClient.swift` as `baseURL`.
