import WebKit
import AppKit
let a = CommandLine.arguments; let app = NSApplication.shared
final class D: NSObject, WKNavigationDelegate { func webView(_ w: WKWebView, didFinish n: WKNavigation!) { DispatchQueue.main.asyncAfter(deadline: .now() + 8) { let c = WKSnapshotConfiguration(); c.snapshotWidth = NSNumber(value: Double(a[3])!*2); w.takeSnapshot(with: c) { i, _ in let r = NSBitmapImageRep(data: i!.tiffRepresentation!)!; try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2])); exit(0) } } } }
let d = D(); let w = WKWebView(frame: NSRect(x: 0, y: 0, width: Double(a[3])!, height: Double(a[4])!)); w.navigationDelegate = d
let u = URL(fileURLWithPath: a[1]); w.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent()); app.run()
