import Foundation
import Security
import WebKit

/**
 Keychain-backed persistence for an instance's cookies.

 iOS offers only one persistent `WKWebsiteDataStore`, so MultiVault keeps each
 instance in a non-persistent store and saves its cookies here between sessions.

 The item is stored with `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`:
   • unreadable while the device is locked
   • excluded from iCloud Keychain and encrypted device backups, so restoring a
     backup onto another phone cannot carry a live third-party session with it

 Only cookies set by the site the user signed into are stored. MultiVault never
 inspects their contents, and nothing here is ever transmitted off the device.
 */
enum VaultStore {

  private static let service = "app.multivault.instanceCookies"

  private static func account(for partitionKey: String) -> String {
    "cookies.\(partitionKey)"
  }

  /// Persists the cookies currently held by an instance's data store.
  static func saveCookies(partitionKey: String, store: WKWebsiteDataStore, completion: (() -> Void)? = nil) {
    store.httpCookieStore.getAllCookies { cookies in
      let encodable = cookies.compactMap { cookie -> [String: Any]? in
        var properties: [String: Any] = [:]
        cookie.properties?.forEach { key, value in
          if let value = value as? NSCoding { properties[key.rawValue] = value }
        }
        return properties.isEmpty ? nil : properties
      }

      guard
        let data = try? NSKeyedArchiver.archivedData(
          withRootObject: encodable, requiringSecureCoding: false)
      else {
        completion?()
        return
      }

      write(partitionKey: partitionKey, data: data)
      completion?()
    }
  }

  /// Restores previously-saved cookies into a freshly created data store.
  static func restoreCookies(partitionKey: String, store: WKWebsiteDataStore, completion: (() -> Void)? = nil) {
    guard
      let data = read(partitionKey: partitionKey),
      let raw = try? NSKeyedUnarchiver.unarchiveTopLevelObjectWithData(data) as? [[String: Any]]
    else {
      completion?()
      return
    }

    let group = DispatchGroup()
    for properties in raw {
      var typed: [HTTPCookiePropertyKey: Any] = [:]
      properties.forEach { key, value in typed[HTTPCookiePropertyKey(key)] = value }
      guard let cookie = HTTPCookie(properties: typed) else { continue }
      group.enter()
      store.httpCookieStore.setCookie(cookie) { group.leave() }
    }
    group.notify(queue: .main) { completion?() }
  }

  static func deleteCookies(partitionKey: String) {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account(for: partitionKey),
    ]
    SecItemDelete(query as CFDictionary)
  }

  // MARK: - Keychain primitives

  private static func write(partitionKey: String, data: Data) {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account(for: partitionKey),
    ]

    let attributes: [String: Any] = [
      kSecValueData as String: data,
      kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
    ]

    let status = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
    if status == errSecItemNotFound {
      var insert = query
      insert[kSecValueData as String] = data
      insert[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
      SecItemAdd(insert as CFDictionary, nil)
    }
  }

  private static func read(partitionKey: String) -> Data? {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account(for: partitionKey),
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]

    var item: CFTypeRef?
    guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess else { return nil }
    return item as? Data
  }
}
