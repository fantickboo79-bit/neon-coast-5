import Foundation
import Network

/// Minimal embedded HTTP/1.1 server for WKWebView: GET/HEAD with Range support,
/// serves the bundled www/ folder on 127.0.0.1 so ES modules and <video> seeking work.
final class LocalHTTPServer {
    private let root: URL
    private var listener: NWListener?
    private var port: UInt16 = 0
    private let queue = DispatchQueue(label: "neoncoast.http", qos: .userInitiated)

    private static let mime: [String: String] = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8", "png": "image/png", "jpg": "image/jpeg",
        "jpeg": "image/jpeg", "webp": "image/webp", "gif": "image/gif", "svg": "image/svg+xml",
        "ico": "image/x-icon", "mp4": "video/mp4", "webm": "video/webm", "mp3": "audio/mpeg",
        "wav": "audio/wav", "ogg": "audio/ogg", "wasm": "application/wasm",
    ]

    init(root: URL) {
        self.root = root.standardizedFileURL
    }

    func start() -> UInt16 {
        do {
            let params = NWParameters.tcp
            params.allowLocalEndpointReuse = true
            let l = try NWListener(using: params, on: .any)
            listener = l
            let sem = DispatchSemaphore(value: 0)
            l.stateUpdateHandler = { [weak self] state in
                if case .ready = state {
                    if let p = l.port?.rawValue { self?.port = p }
                    sem.signal()
                } else if case .failed = state {
                    sem.signal()
                }
            }
            l.newConnectionHandler = { [weak self] conn in
                self?.handle(conn)
            }
            l.start(queue: queue)
            _ = sem.wait(timeout: .now() + 5)
        } catch {
            NSLog("LocalHTTPServer start error: \(error)")
        }
        return port
    }

    private func handle(_ conn: NWConnection) {
        conn.start(queue: queue)
        receiveRequest(conn, buffer: Data())
    }

    private func receiveRequest(_ conn: NWConnection, buffer: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self = self else { conn.cancel(); return }
            var buf = buffer
            if let d = data { buf.append(d) }
            if let headerEnd = buf.range(of: Data("\r\n\r\n".utf8)) {
                let head = String(decoding: buf[..<headerEnd.lowerBound], as: UTF8.self)
                self.respond(conn, requestHead: head)
                return
            }
            if error != nil || isComplete || buf.count > 65536 {
                conn.cancel()
                return
            }
            self.receiveRequest(conn, buffer: buf)
        }
    }

    private func respond(_ conn: NWConnection, requestHead: String) {
        let lines = requestHead.components(separatedBy: "\r\n")
        guard let requestLine = lines.first else { conn.cancel(); return }
        let parts = requestLine.components(separatedBy: " ")
        guard parts.count >= 2 else { conn.cancel(); return }
        let method = parts[0]
        var path = parts[1]
        if let q = path.firstIndex(of: "?") { path = String(path[..<q]) }
        path = path.removingPercentEncoding ?? path
        if path == "/" || path.isEmpty { path = "/index.html" }
        while path.hasPrefix("/") { path.removeFirst() }
        if path.contains("..") { sendSimple(conn, status: "403 Forbidden", body: Data()) ; return }
        let fileURL = root.appendingPathComponent(path).standardizedFileURL
        guard fileURL.path.hasPrefix(root.path), let data = try? Data(contentsOf: fileURL) else {
            sendSimple(conn, status: "404 Not Found", body: Data("404".utf8))
            return
        }
        let ext = fileURL.pathExtension.lowercased()
        let type = LocalHTTPServer.mime[ext] ?? "application/octet-stream"
        var rangeHeader: String? = nil
        for l in lines.dropFirst() {
            if let colon = l.firstIndex(of: ":") {
                let name = l[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
                if name == "range" { rangeHeader = l[l.index(after: colon)...].trimmingCharacters(in: .whitespaces) }
            }
        }
        if let r = rangeHeader, r.hasPrefix("bytes=") {
            let spec = String(r.dropFirst(6))
            let comps = spec.components(separatedBy: "-")
            let start = Int(comps.first ?? "") ?? 0
            let end = comps.count > 1 && !comps[1].isEmpty ? min(Int(comps[1]) ?? data.count - 1, data.count - 1) : data.count - 1
            if start < 0 || start > end || start >= data.count {
                var h = "HTTP/1.1 416 Range Not Satisfiable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
                h = h.replacingOccurrences(of: "\r\n", with: "\r\n")
                conn.send(content: Data(h.utf8), completion: .contentProcessed { _ in conn.cancel() })
                return
            }
            let slice = data.subdata(in: start..<(end + 1))
            var head = "HTTP/1.1 206 Partial Content\r\n"
            head += "Content-Type: \(type)\r\n"
            head += "Content-Length: \(slice.count)\r\n"
            head += "Content-Range: bytes \(start)-\(end)/\(data.count)\r\n"
            head += "Accept-Ranges: bytes\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
            send(conn, head: head, body: method == "HEAD" ? Data() : slice)
            return
        }
        var head = "HTTP/1.1 200 OK\r\n"
        head += "Content-Type: \(type)\r\n"
        head += "Content-Length: \(data.count)\r\n"
        head += "Accept-Ranges: bytes\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
        send(conn, head: head, body: method == "HEAD" ? Data() : data)
    }

    private func sendSimple(_ conn: NWConnection, status: String, body: Data) {
        var head = "HTTP/1.1 \(status)\r\nContent-Type: text/plain\r\nContent-Length: \(body.count)\r\nConnection: close\r\n\r\n"
        head += ""
        send(conn, head: head, body: body)
    }

    private func send(_ conn: NWConnection, head: String, body: Data) {
        var payload = Data(head.utf8)
        payload.append(body)
        conn.send(content: payload, completion: .contentProcessed { _ in conn.cancel() })
    }
}
