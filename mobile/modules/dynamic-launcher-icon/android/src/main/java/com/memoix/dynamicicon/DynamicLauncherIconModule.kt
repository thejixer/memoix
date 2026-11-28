package com.memoix.dynamicicon

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DynamicLauncherIconModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DynamicLauncherIcon")

    AsyncFunction("setTheme") { theme: String ->
      val suffix = when (theme) {
        "Light" -> "Light"
        "Legacy" -> "Legacy"
        "Pink" -> "Pink"
        else -> "Dark"
      }
      val context = appContext.reactContext ?: return@AsyncFunction
      val packageManager = context.packageManager
      val aliases = listOf("Dark", "Light", "Legacy", "Pink")
      for (alias in aliases) {
        val component = ComponentName(context, "${context.packageName}.MainActivity${alias}Icon")
        packageManager.setComponentEnabledSetting(
          component,
          if (alias == suffix) PackageManager.COMPONENT_ENABLED_STATE_ENABLED
          else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
          PackageManager.DONT_KILL_APP,
        )
      }
    }
  }
}
