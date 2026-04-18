import { runChat } from "./anthropic";
import { searchFlights } from "./travelpayouts";
import type { ChatMessage, Env, SearchFlightsArgs } from "./types";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(req.url);

    if (req.method === "GET" && url.pathname === "/health") {
      return json({ ok: true });
    }

    if (req.method === "POST" && url.pathname === "/chat") {
      try {
        const body = (await req.json()) as { messages?: ChatMessage[] };
        if (!body.messages || body.messages.length === 0) {
          return json({ error: "messages required" }, 400);
        }
        const result = await runChat(env, body.messages);
        return json(result);
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : String(err) },
          500,
        );
      }
    }

    if (req.method === "POST" && url.pathname === "/search") {
      try {
        const body = (await req.json()) as SearchFlightsArgs;
        const offers = await searchFlights(env, body);
        return json({ flights: offers });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : String(err) },
          500,
        );
      }
    }

    return json({ error: "not found" }, 404);
  },
};
