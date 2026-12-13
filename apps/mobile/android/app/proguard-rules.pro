# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# ── Lux: R8 en release ───────────────────────────────────────────────────────
# Capacitor y sus plugins traen reglas de consumidor (consumer rules); aquí solo lo propio y lo
# que se usa por reflexión o por nombre desde el manifiesto / el WebView.

# Reflexión/anotaciones que leen Capacitor y los plugins.
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod, SourceFile, LineNumberTable
-renamesourcefileattribute SourceFile

# Puente JS ↔ Java del WebView.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Código propio: MainActivity, plugin LuxWidget (@CapacitorPlugin), widgets, receivers y actividad de
# configuración (se instancian por nombre desde AndroidManifest.xml / AppWidgetProviderInfo).
-keep class io.github.yeisenk.lux.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.PluginMethod public <methods>;
}
-keep public class * extends com.getcapacitor.Plugin { *; }
-keep public class * extends android.appwidget.AppWidgetProvider
-keep public class * extends android.content.BroadcastReceiver

# Capacitor y Cordova (instancia plugins y clases por nombre).
-keep class com.getcapacitor.** { *; }
-keep class org.apache.cordova.** { *; }
-dontwarn com.getcapacitor.**
-dontwarn org.apache.cordova.**

# Chromecast: la clase de opciones se nombra en el manifiesto (meta-data), R8 no la ve
-keep class io.github.yeisenk.lux.CastOptionsProvider { *; }
