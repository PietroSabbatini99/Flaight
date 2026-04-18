import Foundation
import Observation

@Observable
final class ChatViewModel {
    var messages: [ChatMessage] = [
        ChatMessage(
            role: .assistant,
            text: "Hi! I'm Flaight. Tell me where you'd like to go — e.g. \"cheapest 10-day trip from Rome to New York in August\"."
        )
    ]
    var input: String = ""
    var isLoading: Bool = false
    var errorMessage: String?

    func send() async {
        let text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !isLoading else { return }

        let userMessage = ChatMessage(role: .user, text: text)
        messages.append(userMessage)
        input = ""
        isLoading = true
        errorMessage = nil

        do {
            let history = messages.map {
                ChatMessage(role: $0.role, text: $0.text)
            }
            let response = try await APIClient.shared.chat(history: history)
            messages.append(
                ChatMessage(
                    role: .assistant,
                    text: response.reply.isEmpty ? "Here are some options." : response.reply,
                    flights: response.flights
                )
            )
        } catch {
            errorMessage = error.localizedDescription
        }

        isLoading = false
    }
}
