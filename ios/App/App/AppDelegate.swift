import UIKit
import Capacitor
import WebKit

private final class StartupDiagnosticsLogger {
    static let shared = StartupDiagnosticsLogger()

    private let queue = DispatchQueue(label: "copybook.startup.diagnostics.logger")
    private let queueKey = DispatchSpecificKey<UInt8>()
    private let maxBytes = 64 * 1024
    private let currentFileName = "startup-native.log"
    private let archiveFileName = "startup-native.log.1"

    private init() {
        queue.setSpecific(key: queueKey, value: 1)
    }

    func log(
        level: String = "info",
        stage: String,
        event: String,
        message: String? = nil,
        metadata: [String: String] = [:]
    ) {
        // Keep the breadcrumb durable before returning. This is especially important
        // in the uncaught-exception handler, where the process may terminate at once.
        let writeLog = {
            var payload: [String: Any] = [
                "ts": self.isoNow(),
                "level": level,
                "stage": stage,
                "event": event
            ]

            if let message = message, !message.isEmpty {
                payload["message"] = self.sanitize(message)
            }

            if !metadata.isEmpty {
                var safeMeta: [String: String] = [:]
                metadata.forEach { key, value in
                    safeMeta[key] = self.sanitize(value)
                }
                payload["metadata"] = safeMeta
            }

            do {
                let data = try JSONSerialization.data(withJSONObject: payload, options: [])
                guard let line = String(data: data, encoding: .utf8) else { return }
                self.appendLine(line + "\n")
            } catch {
                print("[startup-diagnostics] serialize failed: \(error)")
            }
        }

        // Avoid deadlocking if an exception is raised while already on the logger queue.
        if DispatchQueue.getSpecific(key: queueKey) != nil {
            writeLog()
        } else {
            queue.sync(execute: writeLog)
        }
    }

    private func appendLine(_ line: String) {
        guard let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else {
            return
        }

        let currentURL = docs.appendingPathComponent(currentFileName)
        let archiveURL = docs.appendingPathComponent(archiveFileName)

        do {
            if !FileManager.default.fileExists(atPath: currentURL.path) {
                try line.data(using: .utf8)?.write(to: currentURL, options: .atomic)
                return
            }

            let existingSize = (try? FileManager.default.attributesOfItem(atPath: currentURL.path)[.size] as? NSNumber)?.intValue ?? 0
            let incomingSize = line.lengthOfBytes(using: .utf8)

            if existingSize + incomingSize > maxBytes {
                try? FileManager.default.removeItem(at: archiveURL)
                try? FileManager.default.moveItem(at: currentURL, to: archiveURL)
                try line.data(using: .utf8)?.write(to: currentURL, options: .atomic)
                return
            }

            let handle = try FileHandle(forWritingTo: currentURL)
            defer { try? handle.close() }

            try handle.seekToEnd()
            if let data = line.data(using: .utf8) {
                try handle.write(contentsOf: data)
            }
        } catch {
            print("[startup-diagnostics] append failed: \(error)")
        }
    }

    private func isoNow() -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.string(from: Date())
    }

    private func sanitize(_ value: String) -> String {
        var output = value

        if let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) {
            let matches = detector.matches(in: output, options: [], range: NSRange(location: 0, length: output.utf16.count))
            for match in matches.reversed() {
                guard let url = match.url else { continue }
                let safeURL = "\(url.scheme ?? "")://\(url.host ?? "")\(url.path)"
                if let range = Range(match.range, in: output) {
                    output.replaceSubrange(range, with: safeURL)
                }
            }
        }

        output = output.replacingOccurrences(
            of: "(?i)(api[_-]?key|token|password|secret|authorization)\\s*[:=]\\s*[^\\s,;]+",
            with: "$1=[redacted]",
            options: .regularExpression
        )

        if output.count > 420 {
            output = String(output.prefix(420)) + "…[truncated]"
        }

        return output
    }
}

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        StartupDiagnosticsLogger.shared.log(
            stage: "ios.app_delegate",
            event: "did_finish_launching.begin",
            metadata: [
                "state": application.applicationState.description,
                "launchOptionsKeys": launchOptions?.keys.map { $0.rawValue }.joined(separator: ",") ?? "none"
            ]
        )

        NSSetUncaughtExceptionHandler { exception in
            StartupDiagnosticsLogger.shared.log(
                level: "error",
                stage: "ios.native",
                event: "uncaught_exception",
                message: exception.reason,
                metadata: ["name": exception.name.rawValue]
            )
        }

        DispatchQueue.main.async { [weak self] in
            self?.captureBridgeAndWebViewSnapshot()
        }

        StartupDiagnosticsLogger.shared.log(
            stage: "ios.app_delegate",
            event: "did_finish_launching.end"
        )

        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        StartupDiagnosticsLogger.shared.log(stage: "ios.lifecycle", event: "will_resign_active")
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        StartupDiagnosticsLogger.shared.log(stage: "ios.lifecycle", event: "did_enter_background")
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        StartupDiagnosticsLogger.shared.log(stage: "ios.lifecycle", event: "will_enter_foreground")
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        StartupDiagnosticsLogger.shared.log(stage: "ios.lifecycle", event: "did_become_active")
    }

    func applicationWillTerminate(_ application: UIApplication) {
        StartupDiagnosticsLogger.shared.log(stage: "ios.lifecycle", event: "will_terminate")
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        StartupDiagnosticsLogger.shared.log(
            stage: "ios.deep_link",
            event: "open_url",
            metadata: ["scheme": url.scheme ?? "", "host": url.host ?? ""]
        )

        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        StartupDiagnosticsLogger.shared.log(
            stage: "ios.deep_link",
            event: "continue_user_activity",
            metadata: ["activityType": userActivity.activityType]
        )

        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

    private func captureBridgeAndWebViewSnapshot() {
        guard let window = self.window else {
            StartupDiagnosticsLogger.shared.log(
                level: "warn",
                stage: "ios.bridge",
                event: "window_missing"
            )
            return
        }

        guard let root = window.rootViewController else {
            StartupDiagnosticsLogger.shared.log(
                level: "warn",
                stage: "ios.bridge",
                event: "root_view_controller_missing"
            )
            return
        }

        StartupDiagnosticsLogger.shared.log(
            stage: "ios.bridge",
            event: "root_view_controller_detected",
            metadata: ["class": String(describing: type(of: root))]
        )

        if let bridgeVC = findBridgeViewController(from: root) {
            StartupDiagnosticsLogger.shared.log(
                stage: "ios.bridge",
                event: "capacitor_bridge_controller_found",
                metadata: ["class": String(describing: type(of: bridgeVC))]
            )

            if let webView = findWebView(in: bridgeVC.view) {
                StartupDiagnosticsLogger.shared.log(
                    stage: "ios.webview",
                    event: "webview_found",
                    metadata: [
                        "class": String(describing: type(of: webView)),
                        "isLoading": webView.isLoading ? "true" : "false"
                    ]
                )
            } else {
                StartupDiagnosticsLogger.shared.log(
                    level: "warn",
                    stage: "ios.webview",
                    event: "webview_not_found"
                )
            }
        } else {
            StartupDiagnosticsLogger.shared.log(
                level: "warn",
                stage: "ios.bridge",
                event: "capacitor_bridge_controller_not_found"
            )
        }
    }

    private func findBridgeViewController(from root: UIViewController) -> UIViewController? {
        if root is CAPBridgeViewController { return root }

        for child in root.children {
            if let found = findBridgeViewController(from: child) {
                return found
            }
        }

        if let presented = root.presentedViewController {
            return findBridgeViewController(from: presented)
        }

        if let nav = root as? UINavigationController {
            for vc in nav.viewControllers {
                if let found = findBridgeViewController(from: vc) {
                    return found
                }
            }
        }

        if let tab = root as? UITabBarController {
            for vc in tab.viewControllers ?? [] {
                if let found = findBridgeViewController(from: vc) {
                    return found
                }
            }
        }

        return nil
    }

    private func findWebView(in view: UIView?) -> WKWebView? {
        guard let view else { return nil }
        if let webView = view as? WKWebView { return webView }
        for subview in view.subviews {
            if let found = findWebView(in: subview) {
                return found
            }
        }
        return nil
    }
}

private extension UIApplication.State {
    var description: String {
        switch self {
        case .active: return "active"
        case .inactive: return "inactive"
        case .background: return "background"
        @unknown default: return "unknown"
        }
    }
}
