package com.multivault

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.multivault.isolation.InstanceIsolationModule
import com.multivault.isolation.InstanceIsolationPackage
import com.multivault.security.ScreenSecurityPackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(InstanceIsolationPackage())
          add(ScreenSecurityPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()

    // WebView.setDataDirectorySuffix() can only be called once, and only before
    // any WebView exists in the process. Claiming the suffix for the instance
    // this process was launched for must therefore happen here, ahead of React
    // Native — by the time JS runs it is already too late.
    InstanceIsolationModule.applySuffixOnStartup(InstanceProcess.pendingPartitionKey(this))

    loadReactNative(this)
  }
}
