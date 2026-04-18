import SwiftUI

struct FlightDetailView: View {
    let offer: FlightOffer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                header
                routeSection
                bookButton
                disclaimer
            }
            .padding()
        }
        .navigationTitle("\(offer.origin) → \(offer.destination)")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(offer.priceDisplay).font(.largeTitle).bold()
            HStack(spacing: 8) {
                Label(offer.stopsDescription, systemImage: "airplane")
                Text("•")
                Text(offer.flightCode)
            }
            .foregroundStyle(.secondary)
        }
    }

    private var routeSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            legRow(
                title: "Outbound",
                from: offer.origin,
                to: offer.destination,
                at: offer.departAt
            )
            if let ret = offer.returnAt {
                legRow(
                    title: "Return",
                    from: offer.destination,
                    to: offer.origin,
                    at: ret
                )
            }
        }
    }

    private func legRow(title: String, from: String, to: String, at: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.headline)
            Text("\(from) → \(to)")
                .font(.subheadline).bold()
            Text(FlightDateFormatter.shortDate(at))
                .font(.footnote).foregroundStyle(.secondary)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.secondarySystemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 10))
    }

    private var bookButton: some View {
        Group {
            if let url = URL(string: offer.bookingUrl) {
                Link(destination: url) {
                    HStack {
                        Image(systemName: "airplane.departure")
                        Text("Continue to book on Aviasales").bold()
                    }
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.accentColor)
                    .foregroundStyle(.white)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }
            }
        }
    }

    private var disclaimer: some View {
        Text("Prices are aggregated and may be up to a few hours old. Final price is confirmed at checkout.")
            .font(.footnote)
            .foregroundStyle(.secondary)
    }
}
