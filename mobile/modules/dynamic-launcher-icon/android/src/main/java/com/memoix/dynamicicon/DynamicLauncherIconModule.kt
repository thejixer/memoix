package com.memoix.dynamicicon

import android.content.ComponentName
import android.content.pm.PackageManager
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DynamicLauncherIconModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DynamicLauncherIcon")

    AsyncFunction("setTheme") { theme: String ->
      val context = requireNotNull(appContext.reactContext)
      val manager = context.packageManager
      val aliases = listOf("Dark", "Light", "Legacy", "Pink")
      require(theme in aliases)

      // Enable the replacement first on older Android versions without atomic changes.
      val changes = (listOf(theme) + (aliases - theme)).mapNotNull { alias ->
        val component = ComponentName(context, "${context.packageName}.MainActivity${alias}Icon")
        val enabled = when (manager.getComponentEnabledSetting(component)) {
          PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> alias == "Dark"
          PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
          else -> false
        }
        if (enabled == (alias == theme)) return@mapNotNull null
        component to if (alias == theme) PackageManager.COMPONENT_ENABLED_STATE_ENABLED
          else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
      }

      if (changes.isEmpty()) return@AsyncFunction
      if (Build.VERSION.SDK_INT >= 33) {
        manager.setComponentEnabledSettings(changes.map { (component, state) ->
          PackageManager.ComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
        })
      } else {
        for ((component, state) in changes) {
          manager.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
        }
      }
    }
  }
}
