import fs from 'node:fs';
import path from 'node:path';

if (fs.existsSync('android')) {
  // پاک‌سازی تصاویر تکراری و اسپلش‌های سنگین
  for (const dir of ['dist/src', 'dist/assets/aistudio']) {
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
  for (const f of ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'apple-touch-icon.png', 'sw.js']) {
    const p = path.join('dist', f);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  if (fs.existsSync('dist')) {
    for (const f of fs.readdirSync('dist')) {
      if (f.startsWith('workbox-')) fs.unlinkSync(path.join('dist', f));
    }
  }
  const resDir = 'android/app/src/main/res';
  if (fs.existsSync(resDir)) {
    for (const d of fs.readdirSync(resDir)) {
      if (d.startsWith('drawable-land') || d === 'drawable-port-xxxhdpi' || d === 'drawable-port-xxhdpi') {
        fs.rmSync(path.join(resDir, d), { recursive: true, force: true });
      }
    }
  }

  // کپی مستقیم فایل جاوا از scripts/MainActivity.java
  const pkgDir = 'android/app/src/main/java/ir/dialogueclub/godclub';
  fs.mkdirSync(pkgDir, { recursive: true });
  if (fs.existsSync('scripts/MainActivity.java')) {
    fs.copyFileSync('scripts/MainActivity.java', `${pkgDir}/MainActivity.java`);
  }

  // افزودن مجوزها و تنظیم کیبورد هواوی در AndroidManifest.xml
  const manifestPath = 'android/app/src/main/AndroidManifest.xml';
  let m = fs.readFileSync(manifestPath, 'utf8');
  const perms = ['SEND_SMS', 'READ_SMS', 'RECEIVE_SMS', 'CALL_PHONE', 'CAMERA', 'READ_PHONE_STATE', 'READ_CONTACTS', 'WRITE_CONTACTS', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'VIBRATE', 'POST_NOTIFICATIONS'];
  const tags = perms.map((p) => `<uses-permission android:name="android.permission.${p}" />`).filter((t) => !m.includes(t));
  if (tags.length) m = m.replace('<application', tags.join('\n    ') + '\n\n    <application');
  m = m.replace('android:windowSoftInputMode="adjustResize"', 'android:windowSoftInputMode="adjustPan"');
  fs.writeFileSync(manifestPath, m);

  // تمام‌صفحه کردن اسپلش از لحظه اول
  const stylesPath = 'android/app/src/main/res/values/styles.xml';
  if (fs.existsSync(stylesPath)) {
    let st = fs.readFileSync(stylesPath, 'utf8');
    if (!st.includes('android:windowBackground')) {
      st = st.replace(/<style name="AppTheme\.NoActionBarLaunch"[^>]*>/, '$&\n        <item name="android:windowBackground">#090B10</item>\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowTranslucentNavigation">true</item>');
      fs.writeFileSync(stylesPath, st);
    }
  }

  // فعال‌سازی فشرده‌سازی R8 برای کاهش حجم APK
  const buildGradlePath = 'android/app/build.gradle';
  if (fs.existsSync(buildGradlePath)) {
    let bg = fs.readFileSync(buildGradlePath, 'utf8');
    // IMPORTANT: do NOT enable R8 minify — it can strip/break @JavascriptInterface bridge methods
    // Keep release build without minify for reliable GodClubAndroid.sendSms
    bg = bg.replace('minifyEnabled true', 'minifyEnabled false');
    // Ensure proguard keeps the bridge even if minify is turned on later
    const proguardPath = 'android/app/proguard-rules.pro';
    const keepRules = `
# Keep Capacitor + GodClub JS bridge
-keepclassmembers class ir.dialogueclub.godclub.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class ir.dialogueclub.godclub.MainActivity { *; }
-keep class ir.dialogueclub.godclub.MainActivity$Bridge { *; }
`.trim();
    if (fs.existsSync(proguardPath)) {
      let pr = fs.readFileSync(proguardPath, 'utf8');
      if (!pr.includes('MainActivity$Bridge')) {
        fs.writeFileSync(proguardPath, pr + '\n' + keepRules + '\n');
      }
    } else {
      fs.mkdirSync('android/app', { recursive: true });
      fs.writeFileSync(proguardPath, keepRules + '\n');
    }
    if (!bg.includes('proguard-rules.pro')) {
      bg = bg.replace(
        /buildTypes\s*\{/,
        'buildTypes {\n        release {\n            proguardFiles getDefaultProguardFile("proguard-android.txt"), "proguard-rules.pro"\n        }'
      );
    }
    fs.writeFileSync(buildGradlePath, bg);
  }
 // افزودن مخزن آینه رسمی گوگل برای جلوگیری از خطای 429 سرور Maven Central
  for (const gFile of ['android/build.gradle', 'android/settings.gradle']) {
    if (fs.existsSync(gFile)) {
      let gTxt = fs.readFileSync(gFile, 'utf8');
      if (!gTxt.includes('https://googleapis.com')) {
        gTxt = gTxt.replace(
          /mavenCentral\(\)/g,
          'maven { url "https://googleapis.com" }\n        mavenCentral()'
        );
        fs.writeFileSync(gFile, gTxt);
      }
    }
  }

  // اجبار سازگاری با Android 8.0 (API 26)
  const varsPath = 'android/variables.gradle';
  if (fs.existsSync(varsPath)) {
    let v = fs.readFileSync(varsPath, 'utf8');
    v = v.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26');
    if (!/minSdkVersion\s*=/.test(v)) {
      v += '\next.minSdkVersion = 26\n';
    }
    fs.writeFileSync(varsPath, v);
  }
  if (fs.existsSync(buildGradlePath)) {
    let bg2 = fs.readFileSync(buildGradlePath, 'utf8');
    bg2 = bg2.replace(/minSdkVersion\s+\d+/, 'minSdkVersion 26');
    bg2 = bg2.replace(/minSdk\s+\d+/, 'minSdk 26');
    fs.writeFileSync(buildGradlePath, bg2);
  }
}
