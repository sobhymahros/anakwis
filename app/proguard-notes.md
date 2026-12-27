# ProGuard / R8 notes

Release builds currently run with minification OFF (plugins/withBuildSafety.js).
If minification is ever turned back on, these keeps are the minimum:

```
-keep class io.invertase.notifee.** { *; }
-keep class com.facebook.react.** { *; }
-keep class expo.modules.** { *; }
-keep class com.facebook.hermes.** { *; }
```
