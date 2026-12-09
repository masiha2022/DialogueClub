# GodClub — keep JS bridge & Capacitor
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class ir.dialogueclub.godclub.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class ir.dialogueclub.godclub.MainActivity { *; }
-keep class ir.dialogueclub.godclub.MainActivity$Bridge { *; }
-keep class com.getcapacitor.** { *; }
-dontwarn com.getcapacitor.**
