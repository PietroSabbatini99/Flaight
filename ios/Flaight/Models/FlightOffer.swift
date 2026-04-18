import Foundation

struct FlightOffer: Codable, Identifiable, Hashable {
    let id: String
    let price: String
    let currency: String
    let origin: String
    let destination: String
    let departAt: String
    let returnAt: String?
    let carrier: String
    let flightNumber: String
    let stops: Int
    let bookingUrl: String

    var priceDisplay: String {
        if let value = Double(price) {
            return "\(currency) \(String(format: "%.0f", value))"
        }
        return "\(currency) \(price)"
    }

    var stopsDescription: String {
        switch stops {
        case 0: return "Non-stop"
        case 1: return "1 stop"
        default: return "\(stops) stops"
        }
    }

    var isRoundTrip: Bool { returnAt != nil }

    var flightCode: String { "\(carrier)\(flightNumber)" }
}
