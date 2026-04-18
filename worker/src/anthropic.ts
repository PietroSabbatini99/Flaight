import { searchCheapestDates, searchFlights } from "./amadeus";
import type {
  ChatMessage,
  ChatResponse,
  Env,
  FlightOffer,
  CheapestDatesArgs,
  SearchFlightsArgs,
} from "./types";

const SYSTEM_PROMPT = (today: string) => `You are Flaight, a helpful flight-search assistant inside an iOS app.

Today is ${today}. All dates must be in ISO format (YYYY-MM-DD) and in the future.

You have two tools:

1. search_flights — for a specific route and specific dates (one-way or round-trip).
   Use this when the user has picked concrete dates.

2. search_cheapest_dates — for flexible date ranges.
   Use this for prompts like "cheapest 10-day trip from Rome to NYC in August".
   Pass departureDateRange as "YYYY-MM-DD,YYYY-MM-DD" covering the whole window,
   and durationNights for round-trip length (e.g. 10 for a 10-day trip).

Rules:
- Airports are IATA codes (FCO, JFK, LHR…). Infer them from city names.
- If the user mentions a city with multiple airports, pick the primary one but mention the choice.
- After receiving tool results, write a short, friendly natural-language summary
  (max ~3 sentences). Mention the cheapest option and the best date combo if relevant.
  Do NOT dump the raw JSON. The iOS app will render flight cards from the tool data.
- If a tool errors, explain briefly and suggest an adjustment.
`;

const TOOLS = [
  {
    name: "search_flights",
    description:
      "Search specific flight offers between two airports on specific dates. Returns a ranked list.",
    input_schema: {
      type: "object",
      properties: {
        origin: { type: "string", description: "IATA code, e.g. FCO" },
        destination: { type: "string", description: "IATA code, e.g. JFK" },
        departureDate: { type: "string", description: "YYYY-MM-DD" },
        returnDate: {
          type: "string",
          description: "YYYY-MM-DD (omit for one-way)",
        },
        adults: { type: "integer", minimum: 1, default: 1 },
        currency: { type: "string", default: "EUR" },
        nonStop: { type: "boolean", default: false },
        max: { type: "integer", default: 10, maximum: 25 },
      },
      required: ["origin", "destination", "departureDate"],
    },
  },
  {
    name: "search_cheapest_dates",
    description:
      "Find the cheapest departure/return dates within a flexible window. Ideal for 'cheapest month' or 'cheapest N-day trip'.",
    input_schema: {
      type: "object",
      properties: {
        origin: { type: "string", description: "IATA code" },
        destination: { type: "string", description: "IATA code" },
        departureDateRange: {
          type: "string",
          description: "YYYY-MM-DD,YYYY-MM-DD range for departure",
        },
        durationNights: {
          type: "integer",
          description: "Fixed trip length in nights (for round-trip)",
        },
        oneWay: { type: "boolean", default: false },
        currency: { type: "string", default: "EUR" },
      },
      required: ["origin", "destination", "departureDateRange"],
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
          collectedFlights = offers;
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id!,
            content: JSON.stringify({ offers: offers.slice(0, 5) }),
          });
        } else if (block.name === "search_cheapest_dates") {
          const dates = await searchCheapestDates(
            env,
            block.input as unknown as CheapestDatesArgs,
          );
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id!,
            content: JSON.stringify({ candidates: dates.slice(0, 10) }),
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
