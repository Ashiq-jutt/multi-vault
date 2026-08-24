package com.multivault

import android.content.Context
import android.content.SharedPreferences

/**
 * Carries the partition key an app process should bind to.
 *
 * `WebView.setDataDirectorySuffix()` must run before any WebView is constructed,
 * which is earlier than any JavaScript can execute. The JS layer therefore
 * records the instance it is about to open, and this reads it back on the next
 * process start.
 *
 * Only the opaque partition key is stored — never a URL, an account label, or
 * anything describing what the user does inside the instance.
 */
object InstanceProcess {
  private const val PREFS = "multivault.process"
  private const val KEY_PENDING_PARTITION = "pendingPartitionKey"

  private fun prefs(context: Context): SharedPreferences =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  @JvmStatic
  fun pendingPartitionKey(context: Context): String? =
    prefs(context).getString(KEY_PENDING_PARTITION, null)

  @JvmStatic
  fun setPendingPartitionKey(context: Context, partitionKey: String?) {
    prefs(context).edit().apply {
      if (partitionKey == null) remove(KEY_PENDING_PARTITION)
      else putString(KEY_PENDING_PARTITION, partitionKey)
    }.apply()
  }
}
