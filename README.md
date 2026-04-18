# Flaight

An iOS flight-search app with a natural-language assistant. Ask in plain English ("cheapest 10-day trip from Rome to New York in August") and Flaight uses Claude + the Travelpayouts/Aviasales price data to find matching flights, then hands off to Aviasales for booking (with your affiliate marker attached).

## Architecture

```
┌────────────────┐   HTTPS   ┌──────────────────────┐   HTTPS   ┌──────────────────┐
│  iOS app       │ ────────▶ │  Cloudflare Worker   │ ────────▶ │  Anthropic API   │
│  (SwiftUI)     │           │  (flaight-worker)    │           │  (claude-sonnet) │
│                │           │                      │           └──────────────────┘
│  - chat UI     │           │  - /chat             │           ┌──────────────────┐
│  - flight card │           │  - /search           │ ────────▶ │  Travelpayouts   │
│                │ ◀──────── │  - Anthropic tools   │           │  (prices / cal.) │
└────────────────┘           └──────────────────────┘           └──────────────────┘
         │                                                        Booking tap
         ▼                                                       ┌──────────────────┐
   User taps "Book"  ─────────────────────────────────────────▶  │  aviasales.com   │
                          ?marker=<your partner ID>              │  (affiliate link)│
                                                                 └──────────────────┘
```

- The iOS app never sees any API key.
- The Worker holds `ANTHROPIC_API_KEY`, `TRAVELPAYOUTS_TOKEN`, `TRAVELPAYOUTS_MARKER` as Cloudflare secrets.
- Claude is given two tools (`search_flights`, `search_cheapest_dates`) and decides which to call based on the user's message.
- Booking links route through Aviasales with your affiliate marker, so you earn commission on completed bookings.

## Repo layout

```
worker/   Cloudflare Worker (TypeScript) – Anthropic tool-use + Travelpayouts proxy
ios/      SwiftUI app (iOS 17+)
```

## End-to-end setup

### 1. Travelpayouts account (free)

1. Sign up at <https://www.travelpayouts.com>, join the Aviasales program
2. Tools → API → copy the Data API token (= `TRAVELPAYOUTS_TOKEN`)
3. Note your partner/marker ID from your dashboard (= `TRAVELPAYOUTS_MARKER`)

### 2. Deploy the Worker

```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put TRAVELPAYOUTS_TOKEN
npx wrangler secret put TRAVELPAYOUTS_MARKER
npm run deploy
```

Wrangler prints the public URL — something like `https://flaight-worker.<yoursub>.workers.dev`. Copy it.

Smoke test:

```bash
curl https://flaight-worker.<you>.workers.dev/health
# {"ok":true}
```

### 3. Open the iOS app

```bash
cd ios
brew install xcodegen   # one-time
xcodegen generate
open Flaight.xcodeproj
```

Edit `ios/Flaight/Networking/APIClient.swift` and replace `baseURL` with your Worker URL. Hit ⌘R in Xcode.

(See `ios/README.md` for the manual alternative without XcodeGen.)

## How the LLM layer works

The Worker sends Claude a system prompt that says "you are a flight assistant" plus two tool definitions. A user message like "cheapest 10-day trip from Rome to NYC in August" triggers Claude to emit a `tool_use` block with:

```json
{
  "name": "search_cheapest_dates",
  "input": {
    "origin": "FCO",
    "destination": "JFK",
    "month": "2026-08",
    "tripLengthDays": 10
  }
}
```

The Worker executes that call against Travelpayouts' `/v1/prices/calendar` endpoint (which returns the cheapest option for each departure date given a fixed trip length), feeds the JSON back to Claude as a `tool_result`, and Claude writes a short natural-language summary. The structured flight cards are sent to the iOS client alongside the text so the UI can render them as tappable cards. Tap → Aviasales booking page with your marker attached.

## Caveats of the Travelpayouts data source

- Data is **aggregated/cached** (updated every few hours), not live-fetched from GDS. Prices at checkout may differ slightly.
- No per-segment carrier detail or full itinerary — just price, airline of the primary flight, flight number, departure/return time, and stop count.
- Booking happens on Aviasales, not in-app. For real in-app booking we'd need to migrate to Duffel (paid plan) in a later phase.

These trade-offs are the cost of "free and redirect-to-OTA". Good enough to validate the product; swap later if you want to own the booking funnel.

## Roadmap

**Phase 1 (this)** — chat search → results → hand off to Aviasales.

**Phase 2** — explicit date-picker search screen (non-chat path), price alerts, saved searches, persistence.

**Phase 3** — swap Travelpayouts for [Duffel](https://duffel.com) for real in-app booking.

**Phase 4** — accounts, trips, itineraries, push notifications.

## Cost notes

- **Cloudflare Workers**: free tier covers ~100k requests/day.
- **Travelpayouts Data API**: free; monetized by affiliate commissions on confirmed bookings.
- **Anthropic**: pay-per-token. A typical tool-use round is a few thousand tokens → fractions of a cent per search.
