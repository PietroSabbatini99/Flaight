# Flaight

An iOS flight-search app with a natural-language assistant. Ask in plain English ("cheapest 10-day trip from Rome to New York in August") and Flaight uses Claude + the Amadeus travel API to find matching flights, then hands off to Google Flights for booking.

## Architecture

```
┌────────────────┐   HTTPS   ┌──────────────────────┐   HTTPS   ┌──────────────────┐
│  iOS app       │ ────────▶ │  Cloudflare Worker   │ ────────▶ │  Anthropic API   │
│  (SwiftUI)     │           │  (flaight-worker)    │           │  (claude-sonnet) │
│                │           │                      │           └──────────────────┘
│  - chat UI     │           │  - /chat             │           ┌──────────────────┐
│  - flight card │           │  - /search           │ ────────▶ │  Amadeus API     │
│                │ ◀──────── │  - Anthropic tools   │           │  (flight offers) │
└────────────────┘           └──────────────────────┘           └──────────────────┘
```

- The iOS app never sees any API key.
- The Worker holds `ANTHROPIC_API_KEY`, `AMADEUS_CLIENT_ID`, `AMADEUS_CLIENT_SECRET` as Cloudflare secrets.
- Claude is given two tools (`search_flights`, `search_cheapest_dates`) and decides which to call based on the user's message.

## Repo layout

```
worker/   Cloudflare Worker (TypeScript) – Anthropic tool-use + Amadeus proxy
ios/      SwiftUI app (iOS 17+)
```

## End-to-end setup

### 1. Amadeus credentials (free)

1. Go to <https://developers.amadeus.com> → sign up
2. My Self-Service Workspace → Create a new app
3. Copy the **API Key** (= `AMADEUS_CLIENT_ID`) and **API Secret** (= `AMADEUS_CLIENT_SECRET`)
4. These are "test" credentials and hit `test.api.amadeus.com` — perfect for development

### 2. Deploy the Worker

```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put AMADEUS_CLIENT_ID
npx wrangler secret put AMADEUS_CLIENT_SECRET
npm run deploy
```

Wrangler prints the public URL — something like `https://flaight-worker.<yoursubdomain>.workers.dev`. Copy it.

Quick smoke test:

```bash
curl https://flaight-worker.<you>.workers.dev/health
# {"ok":true}
```

### 3. Open the iOS app

```bash
cd ios
brew install xcodegen   # one-time, if you don't already have it
xcodegen generate
open Flaight.xcodeproj
```

Edit `ios/Flaight/Networking/APIClient.swift` and replace the `baseURL` with your Worker URL from step 2. Hit ⌘R in Xcode.

(See `ios/README.md` for the manual alternative without XcodeGen.)

## How the LLM layer works

The Worker sends Claude a system prompt that says "you are a flight assistant" plus two tool definitions. A user message like "cheapest 10-day trip from Rome to NYC in August" triggers Claude to emit a `tool_use` block with:

```json
{
  "name": "search_cheapest_dates",
  "input": {
    "origin": "FCO",
    "destination": "JFK",
    "departureDateRange": "2026-08-01,2026-08-31",
    "durationNights": 10
  }
}
```

The Worker executes that call against Amadeus, returns the JSON results to Claude as a `tool_result`, and Claude writes a short natural-language summary. The raw flight cards are sent to the iOS client alongside the text so the UI can render them as tappable cards.

## Roadmap

**Phase 1 (this)** — chat search → results → hand off to Google Flights.

**Phase 2** — add an explicit date-picker search screen (non-chat path), price alerts, persistence.

**Phase 3** — swap Amadeus + Google-Flights-handoff for [Duffel](https://duffel.com) to enable real in-app booking (handles seat selection, payments, PCI-compliant).

**Phase 4** — accounts, trips, itineraries, push notifications.

## Cost notes

- **Cloudflare Workers**: free tier covers ~100k requests/day.
- **Amadeus**: test tier is free; production tier is pay-per-call (cheap for early usage).
- **Anthropic**: pay-per-token. A typical round-trip tool-use flow uses a few thousand tokens, so fractions of a cent per search. Cache aggressive system prompts if it becomes a concern.
- **Google Flights deep links**: free, no partnership required.
