package com.multivault.isolation

import android.os.Build
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.webkit.WebView
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

/**
 * Per-instance WebView storage isolation on Android.
 *
 * The mechanism is `WebView.setDataDirectorySuffix()` (API 28+), which gives a
 * process its own WebView data directory. MultiVault names that directory after
 * the instance's partition key, so cookies, localStorage, IndexedDB, Service
 * Worker registrations and the HTTP cache for one instance are physically
 * separate files from every other instance — all inside this app's own sandbox.
 *
 * What this module explicitly does NOT do:
 *   • request root, or use `su` in any form
 *   • read or write any other application's data directory
 *   • repackage, patch, or virtualise a third-party APK
 *   • work around Android's application sandbox in any way
 *
 * See docs/02-platform-capabilities.md §3.
 */
class InstanceIsolationModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName() = NAME

  companion object {
    const val NAME = "InstanceIsolation"

    /**
     * The suffix may only be set ONCE per process, before any WebView is created.
     * Android throws IllegalStateException on a second call, so the applied value
     * is tracked here and additional requests are reported honestly rather than
     * silently ignored.
     */
    @Volatile private var appliedSuffix: String? = null

    private val PARTITION_PATTERN = Regex("^mv_[a-z0-9_]{8,72}$")

    /**
     * Called from MainApplication.onCreate before React Native starts, so the
     * suffix is in place before anything can instantiate a WebView.
     */
    @JvmStatic
    fun applySuffixOnStartup(suffix: String?) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return
      if (suffix == null || appliedSuffix != null) return
      if (!PARTITION_PATTERN.matches(suffix)) return
      runCatching {
        WebView.setDataDirectorySuffix(suffix)
        appliedSuffix = suffix
      }
    }
  }

  /** True only where the OS can genuinely isolate storage. */
  @ReactMethod
  fun isSupported(promise: Promise) {
    promise.resolve(Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
  }

  /**
   * Prepares a partition directory.
   *
   * Resolves false when a different suffix is already bound to this process — the
   * caller then knows the instance needs a fresh process rather than assuming it
   * got isolation it did not get.
   */
  @ReactMethod
  fun prepare(partitionKey: String, promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
      promise.resolve(false)
      return
    }
    if (!PARTITION_PATTERN.matches(partitionKey)) {
      promise.reject("INVALID_PARTITION", "Partition key has an unexpected format")
      return
    }

    val current = appliedSuffix
    if (current != null) {
      promise.resolve(current == partitionKey)
      return
    }

    try {
      WebView.setDataDirectorySuffix(partitionKey)
      appliedSuffix = partitionKey
      partitionDir(partitionKey).mkdirs()
      promise.resolve(true)
    } catch (error: IllegalStateException) {
      // A WebView already exists in this process; the suffix is now immutable.
      promise.resolve(false)
    } catch (error: Exception) {
      promise.reject("PREPARE_FAILED", error.message, error)
    }
  }

  /**
   * Removes everything MultiVault stored locally for this instance.
   *
   * This cannot end the session the third-party service holds on its own servers.
   * The JS layer is responsible for telling the user that plainly.
   */
  @ReactMethod
  fun clear(partitionKey: String, promise: Promise) {
    if (!PARTITION_PATTERN.matches(partitionKey)) {
      promise.reject("INVALID_PARTITION", "Partition key has an unexpected format")
      return
    }

    try {
      // Only clears WebView state owned by this process.
      if (appliedSuffix == partitionKey) {
        CookieManager.getInstance().removeAllCookies(null)
        CookieManager.getInstance().flush()
        WebStorage.getInstance().deleteAllData()
      }

      val removed = partitionDir(partitionKey).deleteRecursively()
      promise.resolve(removed)
    } catch (error: Exception) {
      promise.reject("CLEAR_FAILED", error.message, error)
    }
  }

  /** Wipes every partition directory. Used on sign-out and account deletion. */
  @ReactMethod
  fun clearAll(promise: Promise) {
    try {
      val base = reactContext.applicationInfo.dataDir?.let { File(it) }
      val count = base
        ?.listFiles { file -> file.isDirectory && file.name.startsWith("app_webview_mv_") }
        ?.count { it.deleteRecursively() }
        ?: 0

      CookieManager.getInstance().removeAllCookies(null)
      CookieManager.getInstance().flush()
      WebStorage.getInstance().deleteAllData()

      promise.resolve(count)
    } catch (error: Exception) {
      promise.reject("CLEAR_ALL_FAILED", error.message, error)
    }
  }

  /** Bytes this instance occupies on disk, for the Storage settings screen. */
  @ReactMethod
  fun getStorageSize(partitionKey: String, promise: Promise) {
    if (!PARTITION_PATTERN.matches(partitionKey)) {
      promise.resolve(0.0)
      return
    }
    try {
      promise.resolve(directorySize(partitionDir(partitionKey)).toDouble())
    } catch (error: Exception) {
      promise.resolve(0.0)
    }
  }

  /**
   * Android names the WebView data directory `app_webview_<suffix>` under the
   * app's own data dir. Resolving through canonicalFile and re-checking the
   * prefix prevents a crafted key from escaping the sandbox root.
   */
  private fun partitionDir(partitionKey: String): File {
    val base = File(reactContext.applicationInfo.dataDir)
    val target = File(base, "app_webview_$partitionKey").canonicalFile
    require(target.path.startsWith(base.canonicalFile.path)) { "Partition escaped app data dir" }
    return target
  }

  private fun directorySize(directory: File): Long {
    if (!directory.exists()) return 0L
    return directory.walkTopDown().filter { it.isFile }.map { it.length() }.sum()
  }
}
