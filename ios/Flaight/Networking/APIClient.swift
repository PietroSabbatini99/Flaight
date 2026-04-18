import Foundation

struct ChatRequest: Encodable {
    let messages: [WireMessage]
}

struct ChatResponse: Decodable {
    let reply: String
    let flights: [FlightOffer]
}

enum APIError: Error, LocalizedError {
    case badResponse(Int, String)
    case decoding(Error)
    case transport(Error)

    var errorDescription: String? {
        switch self {
        case .badResponse(let code, let body): return "Server \(code): \(body)"
        case .decoding(let e): return "Decoding error: \(e.localizedDescription)"
        case .transport(let e): return "Network error: \(e.localizedDescription)"
        }
    }
}

actor APIClient {
    static let shared = APIClient()

    // Replace after `npm run deploy` prints the Worker URL.
    // For local dev with `wrangler dev`, use http://127.0.0.1:8787 and add
    // NSAppTransportSecurity exceptions in Info.plist, or run on a device with
    // the Mac's LAN IP. Simulator can hit http://localhost:8787 directly.
    private let baseURL = URL(string: "https://flaight-worker.example.workers.dev")!

    func chat(history: [ChatMessage]) async throws -> ChatResponse {
        let wire = history.map {
            WireMessage(role: $0.role.rawValue, content: $0.text)
        }
        let body = ChatRequest(messages: wire)
        return try await post(path: "/chat", body: body)
    }

    private func post<Body: Encodable, T: Decodable>(
        path: String,
        body: Body
    ) async throws -> T {
        var req = URLRequest(url: baseURL.appendingPathComponent(path))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONEncoder().encode(body)

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await URLSession.shared.data(for: req)
        } catch {
            throw APIError.transport(error)
        }

        guard let http = response as? HTTPURLResponse else {
            throw APIError.badResponse(-1, "No HTTP response")
        }
        guard (200..<300).contains(http.statusCode) else {
            let text = String(data: data, encoding: .utf8) ?? ""
            throw APIError.badResponse(http.statusCode, text)
        }

        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw APIError.decoding(error)
        }
    }
}
