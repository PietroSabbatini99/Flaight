import type {
  CheapestDatesArgs,
  Env,
  FlightOffer,
  SearchFlightsArgs,
} from "./types";

interface RawCheapTicket {
  price: number;
  airline: string;
  flight_number: number | string;
  departure_at: string;
  return_at?: string;
  expires_at?: string;
}

interface CheapResponse {
  success: boolean;
  data?: Record<string, Record<string, RawCheapTicket>>;
  error?: string;
}

interface CalendarDay {
  origin: string;
  destination: string;
  price: number;
  transfers: number;
  airline: string;
  flight_number: number | string;
  departure_at: string;
  return_at?: string;
}

interface CalendarResponse {
  success: boolean;
  data?: Record<string, CalendarDay>;
  error?: string;
}

function aviasalesBookingUrl(params: {
  origin: string;
  destination: string;
  departDate: string;
  returnDate?: string;
  marker: string;
}): string {
  const qp = new URLSearchParams({
    origin_iata: params.origin.toUpperCase(),
    destination_iata: params.destination.toUpperCase(),
    depart_date: params.departDate,
    adults: "1",
    children: "0",
    infants: "0",
    trip_class: "0",
    marker: params.marker,
  });
  if (params.returnDate) qp.set("return_date", params.returnDate);
  return `https://search.aviasales.com/flights/?${qp.toString()}`;
}

async function callTravelpayouts<T>(
  env: Env,
  path: string,
  params: Record<string, string>,
): Promise<T> {
  const qp = new URLSearchParams(params);
  qp.set("token", env.TRAVELPAYOUTS_TOKEN);
  const url = `${env.TRAVELPAYOUTS_BASE}${path}?${qp.toString()}`;
  const res = await fetch(url, {
    headers: {
      "X-Access-Token": env.TRAVELPAYOUTS_TOKEN,
      "Accept-Encoding": "gzip",
    },
  });
  if (!res.ok) {
    throw new Error(`travelpayouts ${path} ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

export async function searchFlights(
  env: Env,
  args: SearchFlightsArgs,
): Promise<FlightOffer[]> {
  const origin = args.origin.toUpperCase();
  const destination = args.destination.toUpperCase();
  const currency = (args.currency ?? "EUR").toLowerCase();

  const params: Record<string, string> = { origin, destination, currency };
  if (args.departDate) params.depart_date = args.departDate;
  if (args.returnDate) params.return_date = args.returnDate;

  const path = args.directOnly ? "/v1/prices/direct" : "/v1/prices/cheap";
  const json = await callTravelpayouts<CheapResponse>(env, path, params);
  if (!json.success || !json.data) return [];

  const offers: FlightOffer[] = [];
  for (const [dest, variants] of Object.entries(json.data)) {
    for (const [stopsKey, t] of Object.entries(variants)) {
      const stops = Number.parseInt(stopsKey, 10) || 0;
      const departDate = t.departure_at.slice(0, 10);
      const returnDate = t.return_at?.slice(0, 10);
      offers.push({
        id: `${origin}-${dest}-${stops}-${t.airline}${t.flight_number}-${departDate}`,
        price: String(t.price),
        currency: currency.toUpperCase(),
        origin,
        destination: dest,
        departAt: t.departure_at,
        returnAt: t.return_at,
        carrier: t.airline,
        flightNumber: String(t.flight_number),
        stops,
        bookingUrl: aviasalesBookingUrl({
          origin,
          destination: dest,
          departDate,
          returnDate,
          marker: env.TRAVELPAYOUTS_MARKER,
        }),
      });
    }
  }
  offers.sort((a, b) => Number(a.price) - Number(b.price));
  return offers;
}

export async function searchCheapestDates(
  env: Env,
  args: CheapestDatesArgs,
): Promise<FlightOffer[]> {
  const origin = args.origin.toUpperCase();
  const destination = args.destination.toUpperCase();
  const currency = (args.currency ?? "EUR").toLowerCase();

  const params: Record<string, string> = {
    origin,
    destination,
    depart_date: args.month,
    calendar_type: "departure_date",
    currency,
  };
  if (args.tripLengthDays) params.length = String(args.tripLengthDays);

  const json = await callTravelpayouts<CalendarResponse>(
    env,
    "/v1/prices/calendar",
    params,
  );
  if (!json.success || !json.data) return [];

  const offers: FlightOffer[] = Object.entries(json.data).map(([day, d]) => {
    const returnDate = d.return_at?.slice(0, 10);
    return {
      id: `${origin}-${destination}-${day}-${d.airline}${d.flight_number}`,
      price: String(d.price),
      currency: currency.toUpperCase(),
      origin: d.origin,
      destination: d.destination,
      departAt: d.departure_at,
      returnAt: d.return_at,
      carrier: d.airline,
      flightNumber: String(d.flight_number),
      stops: d.transfers,
      bookingUrl: aviasalesBookingUrl({
        origin: d.origin,
        destination: d.destination,
        departDate: day,
        returnDate,
        marker: env.TRAVELPAYOUTS_MARKER,
      }),
    };
  });
  offers.sort((a, b) => Number(a.price) - Number(b.price));
  return offers;
}
