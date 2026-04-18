import SwiftUI

struct FlightDetailView: View {
    let offer: FlightOffer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                header

                ForEach(Array(offer.itineraries.enumerated()), id: \.offset) { idx, itinerary in
                    itinerarySection(title: idx == 0 ? "Outbound" : "Return", itinerary: itinerary)
                }

                bookButton
            }
            .padding()
        }
        .navigationTitle("\(offer.originCode) → \(offer.destinationCode)")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var header: some View {
        HStack {
            VStack(alignment: .leading) {
                Text(offer.priceDisplay).font(.largeTitle).bold()
                Text(offer.stopsDescription).foregroundStyle(.secondary)
            }
            Spacer()
        }
    }

    private func itinerarySection(title: String, itinerary: FlightItinerary) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.headline)
            ForEach(Array(itinerary.segments.enumerated()), id: \.offset) { _, seg in
                VStack(alignment: .leading, spacing: 4) {
                    Text("\(seg.from) → \(seg.to)")
                        .font(.subheadline).bold()
                    Text("\(seg.departAt) → \(seg.arriveAt)")
                        .font(.footnote).foregroundStyle(.secondary)
                    Text("\(seg.carrier) \(seg.flightNumber) • \(seg.duration)")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                .padding(10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color(.secondarySystemBackground))
                .clipShape(RoundedRectangle(cornerRadius: 10))
            }
        }
    }

    private var bookButton: some View {
        Group {
            if let url = URL(string: offer.bookingUrl) {
                Link(destination: url) {
                    HStack {
                        Image(systemName: "airplane.departure")
                        Text("Continue to book")
                            .bold()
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
}
