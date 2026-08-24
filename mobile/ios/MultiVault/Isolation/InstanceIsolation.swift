import Foundation
import WebKit

/**
 Per-instance website-data isolation on iOS.

 iOS ships exactly one *persistent* website data store (`WKWebsiteDataStore.default()`).
 There is no public API to create a second persistent store, and no private one that
 survives App Review. MultiVault therefore gives each instance its own
 non-persistent store for the lifetime of the session, and persists that store's
 cookies into the app's own Keychain-protected vault when the instance is suspended,
 restoring them on the next launch.

 What this deliberately does NOT do:
   • clone, sandbox, or run a second copy of another vendor's installed app —
     iOS provides no mechanism for that, and MultiVault does not pretend otherwise
   • read another app's container, keychain, or cookies
   • use private APIs or any form of jailbreak assistance

 See docs/02-platform-capabilities.md §4.
 */
@objc(InstanceIsolation)
class InstanceIsolation: NSObject {

  /// Live data stores, keyed by partition key. Cleared under memory pressure.
  private static var stores: [String: WKWebsiteDataStore] = [:]
  private static let queue = DispatchQueue(label: "app.multivault.isolation", attributes: .concurrent)

  private static let partitionPattern = try! NSRegularExpression(pattern: "^mv_[a-z0-9_]{8,72}$")

  private static func isValidPartition(_ key: String) -> Bool {
    let range = NSRange(key.startIndex..., in: key)
    return partitionPattern.firstMatch(in: key, range: range) != nil
  }

  /// Returns (creating if needed) the data store bound to a partition key.
  @objc static func store(for partitionKey: String) -> WKWebsiteDataStore? {
    guard isValidPartition(partitionKey) else { return nil }

    return queue.sync(flags: .barrier) {
      if let existing = stores[partitionKey] { return existing }
      let created = WKWebsiteDataStore.nonPersistent()
      stores[partitionKey] = created
      return created
    }
  }

  @objc(isSupported:rejecter:)
  func isSupported(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    // Storage isolation is available on every iOS version this app supports.
    resolve(true)
  }

  @objc(prepare:resolver:rejecter:)
  func prepare(
    _ partitionKey: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard InstanceIsolation.isValidPartition(partitionKey) else {
      reject("INVALID_PARTITION", "Partition key has an unexpected format", nil)
      return
    }
    resolve(InstanceIsolation.store(for: partitionKey) != nil)
  }

  /**
   Removes every category of website data for one instance on this device.

   This cannot end a session the third-party service holds on its own servers —
   the JavaScript layer surfaces that distinction to the user verbatim.
   */
  @objc(clear:resolver:rejecter:)
  func clear(
    _ partitionKey: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard InstanceIsolation.isValidPartition(partitionKey) else {
      reject("INVALID_PARTITION", "Partition key has an unexpected format", nil)
      return
    }

    guard let store = InstanceIsolation.store(for: partitionKey) else {
      resolve(false)
      return
    }

    let types = WKWebsiteDataStore.allWebsiteDataTypes()
    store.removeData(ofTypes: types, modifiedSince: Date(timeIntervalSince1970: 0)) {
      InstanceIsolation.queue.async(flags: .barrier) {
        InstanceIsolation.stores.removeValue(forKey: partitionKey)
      }
      VaultStore.deleteCookies(partitionKey: partitionKey)
      resolve(true)
    }
  }

  @objc(clearAll:rejecter:)
  func clearAll(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let keys = InstanceIsolation.queue.sync { Array(InstanceIsolation.stores.keys) }
    let group = DispatchGroup()
    let types = WKWebsiteDataStore.allWebsiteDataTypes()

    for key in keys {
      guard let store = InstanceIsolation.stores[key] else { continue }
      group.enter()
      store.removeData(ofTypes: types, modifiedSince: Date(timeIntervalSince1970: 0)) {
        VaultStore.deleteCookies(partitionKey: key)
        group.leave()
      }
    }

    group.notify(queue: .main) {
      InstanceIsolation.queue.async(flags: .barrier) { InstanceIsolation.stores.removeAll() }
      resolve(keys.count)
    }
  }

  @objc(getStorageSize:resolver:rejecter:)
  func getStorageSize(
    _ partitionKey: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let store = InstanceIsolation.store(for: partitionKey) else {
      resolve(0)
      return
    }

    // iOS exposes no byte count for website data, only the record list. Reporting
    // a record count scaled to an estimate would be a fabricated number, so the
    // UI shows "records stored" instead of inventing a size.
    store.fetchDataRecords(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes()) { records in
      resolve(records.count)
    }
  }

  @objc static func requiresMainQueueSetup() -> Bool { false }
}
