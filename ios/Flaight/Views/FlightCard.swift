import SwiftUI

struct FlightCard: View {
    let offer: FlightOffer

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("\(offer.origin) → \(offer.destination)")
                    .font(.headline)
                Spacer()
                Text(offer.priceDisplay)
                    .font(.headline)
                    .foregroundStyle(.tint)
            }

            Text(datesLine)
                .font(.subheadline)
                .foregroundStyle(.secondary)

            HStack(spacing: 8) {
                Label(offer.stopsDescription, systemImage: "airplane")
                Text("•")
                Text(offer.flightCode)
                if offer.isRoundTrip {
                    Text("•")
                    Text("Round-trip")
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

    private var datesLine: String {
        let depart = FlightDateFormatter.shortDate(offer.departAt)
        if let ret = offer.returnAt.map(FlightDateFormatter.shortDate) {
            return "\(depart) → \(ret)"
        }
        return depart
    }
}

enum FlightDateFormatter {
    private static let iso: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    private static let isoNoSeconds: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    private static let short: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "d MMM HH:mm"
        return f
    }()

    static func shortDate(_ input: String) -> String {
        if let d = iso.date(from: input) { return short.string(from: d) }
        if let d = isoNoSeconds.date(from: input) { return short.string(from: d) }
        return input
    }
}
