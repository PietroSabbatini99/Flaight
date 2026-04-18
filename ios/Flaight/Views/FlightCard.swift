import SwiftUI

struct FlightCard: View {
    let offer: FlightOffer

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("\(offer.originCode) → \(offer.destinationCode)")
                    .font(.headline)
                Spacer()
                Text(offer.priceDisplay)
                    .font(.headline)
                    .foregroundStyle(.tint)
            }

            if let outbound = offer.itineraries.first {
                Text(formatItinerary(outbound))
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }

            HStack(spacing: 8) {
                Label(offer.stopsDescription, systemImage: "airplane")
                if offer.itineraries.count > 1 {
                    Text("• Round-trip")
                }
            }
            .font(.footnote)
            .foregroundStyle(.secondary)
        }
        .padding(12)
        .background(Color(.systemBackground))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .stroke(Color(.separator), lineWidth: 0.5)
        )
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private func formatItinerary(_ itinerary: FlightItinerary) -> String {
        guard let first = itinerary.segments.first,
              let last = itinerary.segments.last else { return "" }
        let dep = shortTime(first.departAt)
        let arr = shortTime(last.arriveAt)
        return "\(dep) → \(arr) • \(formatDuration(itinerary.duration))"
    }

    private func shortTime(_ iso: String) -> String {
        let input = ISO8601DateFormatter()
        input.formatOptions = [.withInternetDateTime]
        if let date = input.date(from: iso) {
            let out = DateFormatter()
            out.dateFormat = "d MMM HH:mm"
            return out.string(from: date)
        }
        return iso
    }

    private func formatDuration(_ iso: String) -> String {
        iso.replacingOccurrences(of: "PT", with: "")
            .replacingOccurrences(of: "H", with: "h ")
            .replacingOccurrences(of: "M", with: "m")
    }
}
