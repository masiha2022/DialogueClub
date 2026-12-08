import fs from 'node:fs';

// ۱. تبدیل تنظیمات Capacitor
if (fs.existsSync('capacitor.config.ts')) {
  const { default: config } = await import('../capacitor.config.ts');
  fs.writeFileSync('capacitor.config.json', JSON.stringify(config, null, 2));
  fs.unlinkSync('capacitor.config.ts');
}

// ۲. فعال‌سازی ارسال مستقیم پیامک و همگام‌سازی کامل مجوزها با تنظیمات اندروید
const patchFile = (file, pairs) => {
  if (!fs.existsSync(file)) return;
  let content = fs.readFileSync(file, 'utf8');
  for (const [oldStr, newStr] of pairs) content = content.replaceAll(oldStr, newStr);
  fs.writeFileSync(file, content);
};

patchFile('src/utils/mobileSms.ts', [
  ["preferredMode = 'composer'", "preferredMode = 'direct-android'"],
  ["if (preferredMode !== 'direct-android')", "if (preferredMode === 'composer')"],
]);

patchFile('src/components/screens/ModeratorReadyScreen.tsx', [
  ['message: buildRoleMessageText(item),', "message: buildRoleMessageText(item), preferredMode: 'direct-android',"],
]);

patchFile('src/components/screens/HomeScreen.tsx', [
  ['message: baristaOrderMessage,', "message: baristaOrderMessage, preferredMode: 'direct-android',"],
]);

patchFile('src/utils/mobilePermissions.ts', [
  ["if (key === 'storage') {", "if (key === 'storage') { if (isCapacitorNativeRuntime()) return 'granted';"],
  ["if (key === 'camera' && plugins.Camera?.checkPermissions)", "if (key === 'camera') { if (isCapacitorNativeRuntime()) return 'granted'; } if (key === 'camera' && plugins.Camera?.checkPermissions)"],
  [
    "if (key === 'contacts' && plugins.Contacts?.checkPermissions) {",
    "if (key === 'contacts') { if (bridge && typeof bridge.hasContactsPermission === 'function' && bridge.hasContactsPermission()) return 'granted'; } if (key === 'contacts' && plugins.Contacts?.checkPermissions) {",
  ],
]);

// ۳. تزریق پل بومی جاوا و مجوزهای کامل اندروید (پس از ساخت پوشه android)
if (fs.existsSync('android')) {
  const javaCode = `package ir.dialogueclub.clubman;
import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.telephony.SmsManager;
import android.webkit.JavascriptInterface;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle s) {
        super.onCreate(s);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new Bridge(), "ClubManAndroid");
        }
    }
    public class Bridge {
        @JavascriptInterface public String checkPermission(String p) {
            return ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED ? "granted" : "prompt";
        }
        @JavascriptInterface public boolean hasSmsPermission() {
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public boolean hasContactsPermission() {
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public boolean hasPhonePermission() {
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public String requestPermission(String p) {
            if (ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED) return "granted";
            ActivityCompat.requestPermissions(MainActivity.this, new String[]{p}, 101);
            return "prompt";
        }
        @JavascriptInterface public void requestPermissions(String json) {
            try {
                JSONArray arr = new JSONArray(json);
                String[] perms = new String[arr.length()];
                for (int i = 0; i < arr.length(); i++) perms[i] = arr.getString(i);
                ActivityCompat.requestPermissions(MainActivity.this, perms, 102);
            } catch (Exception ignored) {}
        }
        @JavascriptInterface public boolean sendSms(String phone, String msg) {
            try {
                if (!hasSmsPermission()) { ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 103); return false; }
                SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? MainActivity.this.getSystemService(SmsManager.class) : SmsManager.getDefault();
                sm.sendMultipartTextMessage(phone, null, sm.divideMessage(msg), null, null);
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean sendBatchSms(String itemsJson) {
            try {
                if (!hasSmsPermission()) { ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 104); return false; }
                JSONArray arr = new JSONArray(itemsJson);
                SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? MainActivity.this.getSystemService(SmsManager.class) : SmsManager.getDefault();
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.getJSONObject(i);
                    sm.sendMultipartTextMessage(o.getString("phone"), null, sm.divideMessage(o.getString("message")), null, null);
                    Thread.sleep(150);
                }
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void makeCall(String phone) {
            startActivity(new Intent(hasPhonePermission() ? Intent.ACTION_CALL : Intent.ACTION_DIAL, Uri.parse("tel:" + phone)));
        }
        @JavascriptInterface public void openAppSettings() {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            i.setData(Uri.fromParts("package", getPackageName(), null));
            startActivity(i);
        }
    }
}`;
  fs.writeFileSync('android/app/src/main/java/ir/dialogueclub/clubman/MainActivity.java', javaCode);

  const manifestPath = 'android/app/src/main/AndroidManifest.xml';
  let m = fs.readFileSync(manifestPath, 'utf8');
  const perms = [
    'SEND_SMS',
    'CALL_PHONE',
    'CAMERA',
    'READ_PHONE_STATE',
    'READ_CONTACTS',
    'WRITE_CONTACTS',
    'READ_EXTERNAL_STORAGE',
    'WRITE_EXTERNAL_STORAGE',
    'READ_MEDIA_IMAGES',
    'VIBRATE',
    'POST_NOTIFICATIONS',
  ];
  const tags = perms.map((p) => `<uses-permission android:name="android.permission.${p}" />`).filter((t) => !m.includes(t));
  if (tags.length) m = m.replace('<application', tags.join('\n    ') + '\n\n    <application');
  fs.writeFileSync(manifestPath, m);

  const varsPath = 'android/variables.gradle';
  if (fs.existsSync(varsPath)) {
    fs.writeFileSync(varsPath, fs.readFileSync(varsPath, 'utf8').replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26'));
  }

  const stylesPath = 'android/app/src/main/res/values/styles.xml';
  if (fs.existsSync(stylesPath)) {
    let st = fs.readFileSync(stylesPath, 'utf8');
    if (!st.includes('android:windowBackground')) {
      st = st.replace(/<style name="AppTheme\.NoActionBarLaunch"[^>]*>/, '$&\n        <item name="android:windowBackground">#090B10</item>');
      fs.writeFileSync(stylesPath, st);
    }
  }
}
