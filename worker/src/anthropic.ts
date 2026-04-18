import { searchCheapestDates, searchFlights } from "./travelpayouts";
import type {
  ChatMessage,
  ChatResponse,
  Env,
  FlightOffer,
  CheapestDatesArgs,
  SearchFlightsArgs,
} from "./types";

const SYSTEM_PROMPT = (today: string) => `You are Flaight, a helpful flight-search assistant inside an iOS app.

Today is ${today}. All dates must be ISO (YYYY-MM-DD or YYYY-MM) and in the future.

You have two tools, both backed by the Travelpayouts / Aviasales price database:

1. search_flights — cheapest tickets for a specific origin/destination, optionally with specific dates.
   Use this when the user has picked concrete dates or wants "cheapest right now" for a route.

2. search_cheapest_dates — calendar of cheapest departures for a whole month, optionally for a fixed trip length.
   Use this for prompts like "cheapest 10-day trip from Rome to NYC in August".
   Pass 'month' as YYYY-MM and 'tripLengthDays' as the number of nights (e.g. 10 for a 10-day trip).

Rules:
- Airports are IATA codes (FCO, JFK, LHR…). Infer them from city names.
- If a city has multiple airports, pick the primary one and mention the choice.
- After tool results, write a short, friendly summary (max ~3 sentences). Mention the cheapest option and the best dates. Do NOT dump raw JSON — the iOS app renders flight cards from tool data.
- Prices and results are cached aggregated data, so they may be a few hours stale. That's fine.
- If a tool returns no results, suggest adjusting dates or airports.
`;

const TOOLS = [
  {
    name: "search_flights",
    description:
      "Cheapest tickets for a route, optionally with specific dates. Returns a ranked list.",
    input_schema: {
      type: "object",
      properties: {
        origin: { type: "string", description: "IATA code, e.g. FCO" },
        destination: { type: "string", description: "IATA code, e.g. JFK" },
        departDate: {
          type: "string",
          description: "YYYY-MM-DD or YYYY-MM, optional",
        },
        returnDate: {
          type: "string",
          description: "YYYY-MM-DD or YYYY-MM for round-trip, optional",
        },
        currency: { type: "string", default: "EUR" },
        directOnly: { type: "boolean", default: false },
      },
      required: ["origin", "destination"],
    },
  },
  {
    name: "search_cheapest_dates",
    description:
      "Cheapest flight for each departure date in the given month, optionally for a fixed trip length. Ideal for 'cheapest N-day trip in month X'.",
    input_schema: {
      type: "object",
      properties: {
        origin: { type: "string", description: "IATA code" },
        destination: { type: "string", description: "IATA code" },
        month: { type: "string", description: "YYYY-MM" },
        tripLengthDays: {
          type: "integer",
          description: "Trip length in days (round-trip). Omit for one-way.",
        },
        currency: { type: "string", default: "EUR" },
      },
      required: ["origin", "destination", "month"],
    },
  },
];

interface AnthropicBlock {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
}

interface AnthropicResponse {
  stop_reason: string;
  content: AnthropicBlock[];
}

async function callAnthropic(
  env: Env,
  messages: Array<{ role: string; content: unknown }>,
): Promise<AnthropicResponse> {
  const today = new Date().toISOString().slice(0, 10);
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: env.ANTHROPIC_MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT(today),
      tools: TOOLS,
      messages,
    }),
  });
  if (!res.ok) {
    throw new Error(`anthropic ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as AnthropicResponse;
}

export async function runChat(
  env: Env,
  history: ChatMessage[],
): Promise<ChatResponse> {
  const messages: Array<{ role: string; content: unknown }> = history.map(
    (m) => ({ role: m.role, content: m.content }),
  );

  let collectedFlights: FlightOffer[] = [];
  let finalText = "";

  for (let step = 0; step < 5; step++) {
    const res = await callAnthropic(env, messages);
    messages.push({ role: "assistant", content: res.content });

    if (res.stop_reason !== "tool_use") {
      finalText = res.content
        .filter((b) => b.type === "text")
        .map((b) => b.text ?? "")
        .join("\n")
        .trim();
      break;
    }

    const toolResults: Array<{
      type: "tool_result";
      tool_use_id: string;
      content: string;
      is_error?: boolean;
    }> = [];

    for (const block of res.content) {
      if (block.type !== "tool_use") continue;
      try {
        if (block.name === "search_flights") {
          const offers = await searchFlights(
            env,
            block.input as unknown as SearchFlightsArgs,
          );
          collectedFlights = offers.slice(0, 10);
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id!,
            content: JSON.stringify({
              count: offers.length,
              offers: offers.slice(0, 5).map((o) => ({
                price: o.price,
                currency: o.currency,
                departAt: o.departAt,
                returnAt: o.returnAt,
                carrier: o.carrier,
                stops: o.stops,
              })),
            }),
          });
        } else if (block.name === "search_cheapest_dates") {
          const offers = await searchCheapestDates(
            env,
            block.input as unknown as CheapestDatesArgs,
          );
          collectedFlights = offers.slice(0, 10);
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id!,
            content: JSON.stringify({
              count: offers.length,
              offers: offers.slice(0, 8).map((o) => ({
                price: o.price,
                currency: o.currency,
                departAt: o.departAt,
                returnAt: o.returnAt,
                carrier: o.carrier,
                stops: o.stops,
              })),
            }),
          });
        } else {
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id!,
            content: `unknown tool: ${block.name}`,
            is_error: true,
          });
        }
      } catch (err) {
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id!,
          content: err instanceof Error ? err.message : String(err),
          is_error: true,
        });
      }
    }

    messages.push({ role: "user", content: toolResults });
  }

  return { reply: finalText, flights: collectedFlights };
}
