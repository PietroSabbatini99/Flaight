import type {
  CheapestDatesArgs,
  Env,
  FlightOffer,
  SearchFlightsArgs,
} from "./types";

interface CachedToken {
  token: string;
  expiresAt: number;
}

let tokenCache: CachedToken | null = null;

async function getAccessToken(env: Env): Promise<string> {
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now + 30_000) {
    return tokenCache.token;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: env.AMADEUS_CLIENT_ID,
    client_secret: env.AMADEUS_CLIENT_SECRET,
  });

  const res = await fetch(`${env.AMADEUS_BASE}/v1/security/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    throw new Error(`Amadeus auth failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = {
    token: data.access_token,
    expiresAt: now + data.expires_in * 1000,
  };
  return data.access_token;
}

function googleFlightsLink(
  origin: string,
  destination: string,
  departureDate: string,
  returnDate?: string,
): string {
  const dates = returnDate
    ? `${departureDate}*${destination}.${origin}.${returnDate}`
    : departureDate;
  const tfs = `${origin}.${destination}.${dates}`;
  return `https://www.google.com/travel/flights?q=Flights%20to%20${destination}%20from%20${origin}%20on%20${tfs}`;
}

function mapOffer(
  raw: Record<string, unknown>,
  origin: string,
  destination: string,
  departureDate: string,
  returnDate?: string,
): FlightOffer {
  const price = raw.price as { total: string; currency: string };
  const itineraries = (raw.itineraries as Array<Record<string, unknown>>).map(
    (it) => ({
      duration: it.duration as string,
      segments: (it.segments as Array<Record<string, unknown>>).map((s) => {
        const dep = s.departure as { iataCode: string; at: string };
        const arr = s.arrival as { iataCode: string; at: string };
        return {
          from: dep.iataCode,
          to: arr.iataCode,
          departAt: dep.at,
          arriveAt: arr.at,
          carrier: s.carrierCode as string,
          flightNumber: s.number as string,
          duration: s.duration as string,
        };
      }),
    }),
  );

  return {
    id: String(raw.id),
    price: price.total,
    currency: price.currency,
    itineraries,
    bookingUrl: googleFlightsLink(origin, destination, departureDate, returnDate),
  };
}

export async function searchFlights(
  env: Env,
  args: SearchFlightsArgs,
): Promise<FlightOffer[]> {
  const token = await getAccessToken(env);
  const params = new URLSearchParams({
    originLocationCode: args.origin.toUpperCase(),
    destinationLocationCode: args.destination.toUpperCase(),
    departureDate: args.departureDate,
    adults: String(args.adults ?? 1),
    currencyCode: args.currency ?? "EUR",
    max: String(args.max ?? 10),
  });
  if (args.returnDate) params.set("returnDate", args.returnDate);
  if (args.nonStop) params.set("nonStop", "true");

  const res = await fetch(
    `${env.AMADEUS_BASE}/v2/shopping/flight-offers?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) {
    throw new Error(`flight-offers ${res.status}: ${await res.text()}`);
  }
  const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
  return (json.data ?? []).map((o) =>
    mapOffer(o, args.origin, args.destination, args.departureDate, args.returnDate),
  );
}

export async function searchCheapestDates(
  env: Env,
  args: CheapestDatesArgs,
): Promise<
  Array<{
    origin: string;
    destination: string;
    departureDate: string;
    returnDate?: string;
    price: string;
    currency: string;
    bookingUrl: string;
  }>
> {
  const token = await getAccessToken(env);
  const params = new URLSearchParams({
    origin: args.origin.toUpperCase(),
    destination: args.destination.toUpperCase(),
    departureDate: args.departureDateRange,
    oneWay: String(args.oneWay ?? false),
  });
  if (!args.oneWay && args.durationNights) {
    params.set("duration", String(args.durationNights));
  }

  const res = await fetch(
    `${env.AMADEUS_BASE}/v1/shopping/flight-dates?${params.toString()}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) {
    throw new Error(`flight-dates ${res.status}: ${await res.text()}`);
  }
  const json = (await res.json()) as {
    data?: Array<{
      origin: string;
      destination: string;
      departureDate: string;
      returnDate?: string;
      price: { total: string };
    }>;
    meta?: { currency?: string };
  };
  const currency = json.meta?.currency ?? args.currency ?? "EUR";
  return (json.data ?? []).map((d) => ({
    origin: d.origin,
    destination: d.destination,
    departureDate: d.departureDate,
    returnDate: d.returnDate,
    price: d.price.total,
    currency,
    bookingUrl: googleFlightsLink(
      d.origin,
      d.destination,
      d.departureDate,
      d.returnDate,
    ),
  }));
}
