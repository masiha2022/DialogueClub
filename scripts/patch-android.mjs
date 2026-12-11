import fs from 'node:fs';
import path from 'node:path';

import { readFileSync, existsSync as existsSyncFs } from 'node:fs';

function readAppVersion() {
  try {
    if (existsSyncFs('VERSION')) {
      const name = readFileSync('VERSION', 'utf8').trim().replace(/^v/i, '');
      const parts = name.split('.').map((x) => parseInt(x, 10) || 0);
      const code = (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0);
      return { name, code };
    }
  } catch {}
  return { name: '1.2.0', code: 120 };
}
const __ver = readAppVersion();
const APP_VERSION_NAME = __ver.name;
const APP_VERSION_CODE = __ver.code;

// Keep package.json.version aligned with VERSION (single source of truth)
try {
  if (existsSyncFs('package.json')) {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    if (pkg.version !== APP_VERSION_NAME) {
      pkg.version = APP_VERSION_NAME;
      fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
      console.log(`patch-android: package.json version -> ${APP_VERSION_NAME}`);
    }
  }
} catch (e) {
  console.warn('patch-android: could not sync package.json version', e?.message || e);
}


if (!fs.existsSync('android')) {
  console.log('patch-android: no android/ folder, skip');
  process.exit(0);
}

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

// کپی MainActivity
const pkgDir = 'android/app/src/main/java/ir/dialogueclub/godclub';
fs.mkdirSync(pkgDir, { recursive: true });
// Source of truth (prefer native/ tree — item 21): native/android/MainActivity.java > scripts/MainActivity.java
const mainActivitySrc = fs.existsSync('native/android/MainActivity.java')
  ? 'native/android/MainActivity.java'
  : fs.existsSync('scripts/MainActivity.java')
    ? 'scripts/MainActivity.java'
    : null;
if (mainActivitySrc) {
  fs.copyFileSync(mainActivitySrc, `${pkgDir}/MainActivity.java`);
  console.log('patch-android: MainActivity from', mainActivitySrc);
}

// ProGuard keep rules
const proguardPath = 'android/app/proguard-rules.pro';
const keepSrc = 'scripts/proguard-rules.pro';
if (fs.existsSync(keepSrc)) {
  fs.copyFileSync(keepSrc, proguardPath);
} else {
  fs.writeFileSync(
    proguardPath,
    `-keepclassmembers class * {\n    @android.webkit.JavascriptInterface <methods>;\n}\n-keep class ir.dialogueclub.godclub.MainActivity$Bridge { *; }\n`
  );
}

// مجوزها + کیبورد
const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let m = fs.readFileSync(manifestPath, 'utf8');
const perms = [
  'SEND_SMS', 'READ_SMS', 'RECEIVE_SMS', 'CALL_PHONE', 'CAMERA', 'READ_PHONE_STATE',
  'READ_CONTACTS', 'WRITE_CONTACTS', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE',
  'READ_MEDIA_IMAGES', 'VIBRATE', 'POST_NOTIFICATIONS',
];
const tags = perms
  .map((p) => `<uses-permission android:name="android.permission.${p}" />`)
  .filter((t) => !m.includes(t));
if (tags.length) m = m.replace('<application', tags.join('\n    ') + '\n\n    <application');
m = m.replace('android:windowSoftInputMode="adjustResize"', 'android:windowSoftInputMode="adjustPan"');
fs.writeFileSync(manifestPath, m);

// اسپلش
const stylesPath = 'android/app/src/main/res/values/styles.xml';
if (fs.existsSync(stylesPath)) {
  let st = fs.readFileSync(stylesPath, 'utf8');
  if (!st.includes('android:windowBackground')) {
    st = st.replace(
      /<style name="AppTheme\.NoActionBarLaunch"[^>]*>/,
      '$&\n        <item name="android:windowBackground">#090B10</item>\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowTranslucentNavigation">true</item>'
    );
    fs.writeFileSync(stylesPath, st);
  }
}

// build.gradle: version + minify true WITH proguard keep + minSdk 26
const buildGradlePath = 'android/app/build.gradle';
if (fs.existsSync(buildGradlePath)) {
  let bg = fs.readFileSync(buildGradlePath, 'utf8');

  // versionName / versionCode
  if (/versionName\s+"[^"]*"/.test(bg)) {
    bg = bg.replace(/versionName\s+"[^"]*"/, `versionName "${APP_VERSION_NAME}"`);
  } else if (/versionName\s+[^\n]+/.test(bg)) {
    bg = bg.replace(/versionName\s+[^\n]+/, `versionName "${APP_VERSION_NAME}"`);
  }
  if (/versionCode\s+\d+/.test(bg)) {
    bg = bg.replace(/versionCode\s+\d+/, `versionCode ${APP_VERSION_CODE}`);
  }

  // minSdk 26 (Android 8)
  bg = bg.replace(/minSdkVersion\s+\d+/, 'minSdkVersion 26');
  bg = bg.replace(/minSdk\s+\d+/, 'minSdk 26');

  // Enable minify but FORCE proguardFiles to include our keep rules
  bg = bg.replace(/minifyEnabled\s+false/g, 'minifyEnabled true');
  if (!bg.includes('proguard-rules.pro')) {
    bg = bg.replace(
      /minifyEnabled\s+true/,
      `minifyEnabled true\n            shrinkResources false\n            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'`
    );
  } else {
    // ensure shrinkResources is false (safer with WebView assets)
    bg = bg.replace(/shrinkResources\s+true/g, 'shrinkResources false');
  }

  fs.writeFileSync(buildGradlePath, bg);
}

// variables.gradle minSdk
const varsPath = 'android/variables.gradle';
if (fs.existsSync(varsPath)) {
  let v = fs.readFileSync(varsPath, 'utf8');
  v = v.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26');
  fs.writeFileSync(varsPath, v);
}

// ---- Gradle repository hardening (avoid Maven Central 429) ----
// Do NOT call mavenCentral() — it hits repo.maven.apache.org and gets 429 on GHA.
const GCS_CENTRAL = 'https://maven-central.storage-download.googleapis.com/maven2/';

function hardenRepos(gTxt) {
  // Replace mavenCentral() with GCS mirror only
  gTxt = gTxt.replace(
    /mavenCentral\(\)/g,
    `maven { url "${GCS_CENTRAL}" }`
  );
  // Soften gradlePluginPortal dependency lookups by ensuring google+GCS first
  if (!gTxt.includes('godclub-hardened-repos')) {
    gTxt = gTxt.replace(
      /repositories\s*\{/g,
      `repositories { // godclub-hardened-repos\n        google()\n        maven { url "${GCS_CENTRAL}" }\n        maven { url "https://dl.google.com/dl/android/maven2/" }`
    );
  }
  return gTxt;
}

for (const gFile of ['android/settings.gradle', 'android/build.gradle', 'android/app/build.gradle']) {
  if (fs.existsSync(gFile)) {
    let gTxt = fs.readFileSync(gFile, 'utf8');
    const next = hardenRepos(gTxt);
    if (next !== gTxt) fs.writeFileSync(gFile, next);
  }
}

// settings.gradle: force dependencyResolutionManagement when possible
const settingsPath = 'android/settings.gradle';
if (fs.existsSync(settingsPath)) {
  let st = fs.readFileSync(settingsPath, 'utf8');
  if (!st.includes('godclub-drm')) {
    const drm = `
// godclub-drm: prefer Google + GCS mirror; avoid repo.maven.apache.org 429
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.PREFER_SETTINGS)
    repositories {
        google()
        maven { url "${GCS_CENTRAL}" }
        maven { url "https://dl.google.com/dl/android/maven2/" }
        maven { url "https://www.jitpack.io" }
    }
}
`;
    st = st.trimEnd() + '\n' + drm + '\n';
    fs.writeFileSync(settingsPath, st);
  }
}

// gradle.properties
const gpPath = 'android/gradle.properties';
if (fs.existsSync(gpPath)) {
  let gp = fs.readFileSync(gpPath, 'utf8');
  const extras = [
    'systemProp.org.gradle.internal.http.connectionTimeout=180000',
    'systemProp.org.gradle.internal.http.socketTimeout=180000',
    'systemProp.org.gradle.internal.repository.max.retries=12',
    'systemProp.org.gradle.internal.repository.max.backoff.http.ms=8000',
    'org.gradle.daemon=false',
    'org.gradle.jvmargs=-Xmx2g -Dfile.encoding=UTF-8',
  ];
  for (const line of extras) {
    const key = line.split('=')[0];
    if (!gp.includes(key)) {
      gp += (gp.endsWith('\n') ? '' : '\n') + line + '\n';
    }
  }
  fs.writeFileSync(gpPath, gp);
}

// Pin jsr305 on app module
const appBg = 'android/app/build.gradle';
if (fs.existsSync(appBg)) {
  let ab = fs.readFileSync(appBg, 'utf8');
  if (!ab.includes('com.google.code.findbugs:jsr305')) {
    if (/dependencies\s*\{/.test(ab)) {
      ab = ab.replace(
        /dependencies\s*\{/,
        `dependencies {\n    // Explicit pin — resolve via Google/GCS mirror under Maven 429\n    implementation "com.google.code.findbugs:jsr305:3.0.2"`
      );
      fs.writeFileSync(appBg, ab);
    }
  }
}

// Root build.gradle buildscript repos
const rootBg = 'android/build.gradle';
if (fs.existsSync(rootBg)) {
  let rb = fs.readFileSync(rootBg, 'utf8');
  rb = rb.replace(/mavenCentral\(\)/g, `maven { url "${GCS_CENTRAL}" }`);
  if (!rb.includes(GCS_CENTRAL)) {
    rb = rb.replace(
      /repositories\s*\{/,
      `repositories {\n        google()\n        maven { url "${GCS_CENTRAL}" }`
    );
  }
  fs.writeFileSync(rootBg, rb);
}

console.log(`patch-android: done (v${APP_VERSION_NAME} / code ${APP_VERSION_CODE}, minSdk 26, GCS Maven mirror, jsr305 pin)`);
