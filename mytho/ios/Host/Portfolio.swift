import SwiftUI
import WebKit

@main
struct Portfolio: App {
    var body: some Scene {
        WindowGroup {
            if ProcessInfo.processInfo.arguments.contains("-probe") {
                VStack {
                    Text("Native start")
                    Button("Native next") {}
                }
            } else {
                Preview()
            }
        }
    }
}

struct Preview: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let view = WKWebView()
        let section = ProcessInfo.processInfo.arguments.contains("-filters") ? "changelog" : "options"
        let url = URL(string: "http://127.0.0.1:8787/site/#" + section)!
        view.load(URLRequest(url: url))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}
