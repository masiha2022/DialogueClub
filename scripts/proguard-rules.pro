# GodClub JS bridge
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class ir.dialogueclub.godclub.MainActivity { *; }
-keep class ir.dialogueclub.godclub.MainActivity$Bridge { *; }
-keepclassmembers class ir.dialogueclub.godclub.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
    public *;
}
-keep class com.getcapacitor.** { *; }
-dontwarn com.getcapacitor.**
