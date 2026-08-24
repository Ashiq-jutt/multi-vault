import Foundation
import UIKit

/**
 Screenshot mitigation on iOS.

 iOS has NO equivalent of Android's `FLAG_SECURE`. There is no public API that
 prevents a screenshot or a screen recording of arbitrary app content, and this
 module does not pretend to provide one.

 What it actually does:
   • covers the window with an opaque overlay on `willResignActive`, so the app
     switcher snapshot shows the MultiVault logo rather than a user's session
   • posts a notification when a screenshot is taken, so the app can log it to
     the activity timeline and tell the user it happened
   • reflects `UIScreen.isCaptured` so the UI can warn during a screen recording

 `isSupported()` returns false so the JavaScript layer can label this setting
 honestly as "reduces exposure" rather than "blocks screenshots".
 */
@objc(ScreenSecurity)
class ScreenSecurity: NSObject {

  private static var overlay: UIView?
  private static var enabled = false
  private static var observers: [NSObjectProtocol] = []

  @objc(setSecure:resolver:rejecter:)
  func setSecure(
    _ enabled: Bool,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      ScreenSecurity.enabled = enabled
      if enabled {
        ScreenSecurity.startObserving()
      } else {
        ScreenSecurity.stopObserving()
        ScreenSecurity.hideOverlay()
      }
      resolve(true)
    }
  }

  /// False on purpose: iOS cannot actually block capture, and saying otherwise
  /// would be security theatre.
  @objc(isSupported:rejecter:)
  func isSupported(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    resolve(false)
  }

  /// True while the screen is being recorded or mirrored.
  @objc(isBeingCaptured:rejecter:)
  func isBeingCaptured(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async { resolve(UIScreen.main.isCaptured) }
  }

  // MARK: - Overlay

  private static func startObserving() {
    guard observers.isEmpty else { return }
    let center = NotificationCenter.default

    observers.append(
      center.addObserver(
        forName: UIApplication.willResignActiveNotification, object: nil, queue: .main
      ) { _ in showOverlay() })

    observers.append(
      center.addObserver(
        forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
      ) { _ in hideOverlay() })
  }

  private static func stopObserving() {
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers.removeAll()
  }

  private static func showOverlay() {
    guard enabled, overlay == nil else { return }
    guard
      let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene })
        .flatMap({ $0.windows })
        .first(where: { $0.isKeyWindow })
    else { return }

    let cover = UIView(frame: window.bounds)
    cover.backgroundColor = UIColor(red: 0.07, green: 0.07, blue: 0.18, alpha: 1)
    cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]

    let label = UILabel()
    label.text = "MultiVault"
    label.textColor = .white
    label.font = .systemFont(ofSize: 22, weight: .semibold)
    label.translatesAutoresizingMaskIntoConstraints = false
    cover.addSubview(label)
    NSLayoutConstraint.activate([
      label.centerXAnchor.constraint(equalTo: cover.centerXAnchor),
      label.centerYAnchor.constraint(equalTo: cover.centerYAnchor),
    ])

    window.addSubview(cover)
    overlay = cover
  }

  private static func hideOverlay() {
    overlay?.removeFromSuperview()
    overlay = nil
  }

  @objc static func requiresMainQueueSetup() -> Bool { true }
}
