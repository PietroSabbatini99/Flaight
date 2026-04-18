import Foundation

struct FlightSegment: Codable, Hashable {
    let from: String
    let to: String
    let departAt: String
    let arriveAt: String
    let carrier: String
    let flightNumber: String
    let duration: String
}

struct FlightItinerary: Codable, Hashable {
    let duration: String
    let segments: [FlightSegment]
}

struct FlightOffer: Codable, Identifiable, Hashable {
    let id: String
    let price: String
    let currency: String
    let itineraries: [FlightItinerary]
    let bookingUrl: String

    var priceDisplay: String {
        if let value = Double(price) {
            return "\(currency) \(String(format: "%.0f", value))"
        }
        return "\(currency) \(price)"
    }

    var originCode: String { itineraries.first?.segments.first?.from ?? "" }
    var destinationCode: String { itineraries.first?.segments.last?.to ?? "" }

    var stopsDescription: String {
        guard let segs = itineraries.first?.segments else { return "" }
        let stops = segs.count - 1
        return stops == 0 ? "Non-stop" : "\(stops) stop\(stops > 1 ? "s" : "")"
    }
}
