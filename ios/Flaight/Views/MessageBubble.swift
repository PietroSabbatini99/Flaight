import SwiftUI

struct MessageBubble: View {
    let message: ChatMessage

    var body: some View {
        VStack(alignment: message.role == .user ? .trailing : .leading, spacing: 8) {
            HStack {
                if message.role == .user { Spacer(minLength: 40) }
                Text(message.text)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .background(bubbleColor)
                    .foregroundStyle(bubbleTextColor)
                    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                if message.role == .assistant { Spacer(minLength: 40) }
            }

            if !message.flights.isEmpty {
                VStack(spacing: 8) {
                    ForEach(message.flights) { offer in
                        NavigationLink(value: offer) {
                            FlightCard(offer: offer)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .navigationDestination(for: FlightOffer.self) { FlightDetailView(offer: $0) }
            }
        }
        .padding(.horizontal, 12)
        .frame(maxWidth: .infinity, alignment: message.role == .user ? .trailing : .leading)
    }

    private var bubbleColor: Color {
        message.role == .user ? Color.accentColor : Color(.secondarySystemBackground)
    }

    private var bubbleTextColor: Color {
        message.role == .user ? .white : .primary
    }
}
