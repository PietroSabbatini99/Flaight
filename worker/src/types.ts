export interface Env {
  ANTHROPIC_API_KEY: string;
  TRAVELPAYOUTS_TOKEN: string;
  TRAVELPAYOUTS_MARKER: string;
  TRAVELPAYOUTS_BASE: string;
  ANTHROPIC_MODEL: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface FlightOffer {
  id: string;
  price: string;
  currency: string;
  origin: string;
  destination: string;
  departAt: string;
  returnAt?: string;
  carrier: string;
  flightNumber: string;
  stops: number;
  bookingUrl: string;
}

export interface ChatResponse {
  reply: string;
  flights: FlightOffer[];
}

export interface SearchFlightsArgs {
  origin: string;
  destination: string;
  departDate?: string;
  returnDate?: string;
  currency?: string;
  directOnly?: boolean;
}

export interface CheapestDatesArgs {
  origin: string;
  destination: string;
  month: string;
  tripLengthDays?: number;
  currency?: string;
}
