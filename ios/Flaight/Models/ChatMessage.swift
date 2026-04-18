import Foundation

struct ChatMessage: Identifiable, Hashable {
    enum Role: String, Codable { case user, assistant }

    let id: UUID
    let role: Role
    let text: String
    let flights: [FlightOffer]

    init(id: UUID = UUID(), role: Role, text: String, flights: [FlightOffer] = []) {
        self.id = id
        self.role = role
        self.text = text
        self.flights = flights
    }
}

struct WireMessage: Codable {
    let role: String
    let content: String
}
