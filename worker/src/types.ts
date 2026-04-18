export interface Env {
  ANTHROPIC_API_KEY: string;
  AMADEUS_CLIENT_ID: string;
  AMADEUS_CLIENT_SECRET: string;
  AMADEUS_BASE: string;
  ANTHROPIC_MODEL: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface FlightSegment {
  from: string;
  to: string;
  departAt: string;
  arriveAt: string;
  carrier: string;
  flightNumber: string;
  duration: string;
}

export interface FlightItinerary {
  duration: string;
  segments: FlightSegment[];
}

export interface FlightOffer {
  id: string;
  price: string;
  currency: string;
  itineraries: FlightItinerary[];
  bookingUrl: string;
}

export interface ChatResponse {
  reply: string;
  flights: FlightOffer[];
}

export interface SearchFlightsArgs {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  adults?: number;
  currency?: string;
  nonStop?: boolean;
  max?: number;
}

export interface CheapestDatesArgs {
  origin: string;
  destination: string;
  departureDateRange: string;
  durationNights?: number;
  oneWay?: boolean;
  currency?: string;
}
