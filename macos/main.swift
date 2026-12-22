import Cocoa
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window: NSWindow!
    var webView: WKWebView!

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenu()

        let screenFrame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let winW = min(1480, screenFrame.width * 0.94)
        let winH = min(920, screenFrame.height * 0.94)
        let rect = NSRect(
            x: screenFrame.midX - winW / 2,
            y: screenFrame.midY - winH / 2,
            width: winW,
            height: winH
        )

        window = NSWindow(
            contentRect: rect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "HJ COMMAND DECK v4.2 PRO — Unified SOC Platform"
        window.backgroundColor = NSColor(red: 11/255, green: 15/255, blue: 23/255, alpha: 1.0)
        window.minSize = NSSize(width: 1024, height: 680)

        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "hjBridge")
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")

        webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")

        window.contentView?.addSubview(webView)

        if let appDir = Bundle.main.resourceURL?.appendingPathComponent("app", isDirectory: true) {
            let indexUrl = appDir.appendingPathComponent("index.html")
            webView.loadFileURL(indexUrl, allowingReadAccessTo: appDir)
        }

        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }

    func setupMenu() {
        let mainMenu = NSMenu()

        // App Menu
        let appItem = NSMenuItem()
        mainMenu.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About HJ Command Deck", action: #selector(showAbout), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit HJ Command Deck", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        // File Menu
        let fileItem = NSMenuItem()
        mainMenu.addItem(fileItem)
        let fileMenu = NSMenu(title: "File")
        fileMenu.addItem(withTitle: "Export PDF Report...", action: #selector(triggerExportPDF), keyEquivalent: "p")
        fileMenu.addItem(withTitle: "Reload Workspace", action: #selector(reloadPage), keyEquivalent: "r")
        fileItem.submenu = fileMenu

        // Edit Menu (enables Cmd+C/V/X/A in query studio & inputs)
        let editItem = NSMenuItem()
        mainMenu.addItem(editItem)
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(NSMenuItem.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = editMenu

        NSApp.mainMenu = mainMenu
    }

    @objc func showAbout() {
        let alert = NSAlert()
        alert.messageText = "HJ COMMAND DECK v4.2 PRO"
        alert.informativeText = "Unified Offline SOC Platform (SIEM · EDR/XDR · SOAR · NDR/PCAP · TI/VM · Deception · BAS).\n\n100% Deterministic Local Engine — Zero External AI or API Calls.\nCreated by HJ."
        alert.runModal()
    }

    @objc func reloadPage() {
        webView.reload()
    }

    @objc func triggerExportPDF() {
        exportWebViewPDF()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }

        if action == "saveFile",
           let filename = body["filename"] as? String,
           let base64Str = body["data"] as? String,
           let data = Data(base64Encoded: base64Str) {
            DispatchQueue.main.async {
                let panel = NSSavePanel()
                panel.nameFieldStringValue = filename
                panel.canCreateDirectories = true
                panel.beginSheetModal(for: self.window) { resp in
                    if resp == .OK, let url = panel.url {
                        try? data.write(to: url)
                    }
                }
            }
        } else if action == "exportPDF" {
            DispatchQueue.main.async {
                self.exportWebViewPDF()
            }
        }
    }

    func exportWebViewPDF() {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "HJ-SOC-Report.pdf"
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: self.window) { resp in
            guard resp == .OK, let url = panel.url else { return }
            let cfg = WKPDFConfiguration()
            self.webView.createPDF(configuration: cfg) { result in
                if case .success(let pdfData) = result {
                    try? pdfData.write(to: url)
                }
            }
        }
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
