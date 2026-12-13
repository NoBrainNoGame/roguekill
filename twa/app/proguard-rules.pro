# PlayGamesBridge reads the TWA session by reflection.
-keepclassmembers class com.google.androidbrowserhelper.trusted.TwaLauncher {
    androidx.browser.customtabs.CustomTabsSession *;
}
