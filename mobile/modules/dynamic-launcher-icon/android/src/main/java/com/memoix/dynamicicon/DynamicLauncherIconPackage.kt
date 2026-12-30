package com.memoix.dynamicicon

import android.app.Activity
import android.app.Application
import android.content.Context
import android.os.Bundle
import android.util.Log
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

class DynamicLauncherIconPackage : Package, ApplicationLifecycleListener {
  override fun createApplicationLifecycleListeners(context: Context) = listOf(this)

  override fun onCreate(application: Application) {
    application.registerActivityLifecycleCallbacks(LauncherIconUpdates)
  }
}

// Registered at application startup so we count every visible activity, including
// the one that launches React. A pause alone can leave it visible in split screen.
internal object LauncherIconUpdates : Application.ActivityLifecycleCallbacks {
  private var started = 0
  private var stopped = false
  private var pending: (() -> Unit)? = null

  // Requests and lifecycle callbacks both run on the main thread.
  fun enqueue(change: () -> Unit) {
    pending = change
    // Saving a theme may finish just after the user presses Home.
    if (stopped) applyPending()
  }

  override fun onActivityStarted(activity: Activity) {
    started++
    stopped = false
  }

  override fun onActivityStopped(activity: Activity) {
    started--
    if (started == 0 && !activity.isChangingConfigurations) {
      stopped = true
      applyPending()
    }
  }

  private fun applyPending() {
    val change = pending ?: return
    try {
      change()
      pending = null
    } catch (error: RuntimeException) {
      Log.w("DynamicLauncherIcon", "Could not switch launcher icon. Will retry on next stop.", error)
    }
  }

  override fun onActivityCreated(activity: Activity, state: Bundle?) {}
  override fun onActivityResumed(activity: Activity) {}
  override fun onActivityPaused(activity: Activity) {}
  override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) {}
  override fun onActivityDestroyed(activity: Activity) {}
}
