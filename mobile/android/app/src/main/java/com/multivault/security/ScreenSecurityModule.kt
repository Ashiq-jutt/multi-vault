package com.multivault.security

import android.view.WindowManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Screenshot and screen-recording protection via Android's FLAG_SECURE.
 *
 * Applied to the Security Center, the vault screens and any instance the user
 * marked private. It also blanks the app in the recent-apps switcher.
 *
 * iOS has no equivalent API — the iOS build mitigates with an obscuring overlay
 * and the UI says so rather than claiming parity.
 */
class ScreenSecurityModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName() = "ScreenSecurity"

  @ReactMethod
  fun setSecure(enabled: Boolean, promise: Promise) {
    // RN 0.87 rewrote ReactContextBaseJavaModule in Kotlin, so its getCurrentActivity()
    // is no longer a synthesised property — and it is deprecated. Go through the
    // React context directly, which is the documented replacement.
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }

    activity.runOnUiThread {
      if (enabled) {
        activity.window.setFlags(
          WindowManager.LayoutParams.FLAG_SECURE,
          WindowManager.LayoutParams.FLAG_SECURE,
        )
      } else {
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
      }
    }
    promise.resolve(true)
  }

  /** Android enforces this at the OS level; the iOS implementation returns false. */
  @ReactMethod
  fun isSupported(promise: Promise) {
    promise.resolve(true)
  }
}
