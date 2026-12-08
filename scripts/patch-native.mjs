import fs from 'node:fs';

if (fs.existsSync('capacitor.config.ts')) {
  const { default: config } = await import('../capacitor.config.ts');
  fs.writeFileSync('capacitor.config.json', JSON.stringify(config, null, 2));
  fs.unlinkSync('capacitor.config.ts');
}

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
  ["if (key === 'contacts' && plugins.Contacts?.checkPermissions) {", "if (key === 'contacts') { if (bridge && typeof bridge.hasContactsPermission === 'function' && bridge.hasContactsPermission()) return 'granted'; } if (key === 'contacts' && plugins.Contacts?.checkPermissions) {"],
]);

// غیرفعال کردن انتخاب تکی خارج از برنامه و اجبار به خواندن یکجای کل مخاطبین داخل برنامه
patchFile('src/utils/mobileContacts.ts', [
  ['if (plugins.Contacts.pickContact) {', 'if (false && plugins.Contacts.pickContact) {'],
]);

patchFile('src/utils/googleAuth.ts', [
  [
    'const result = await signInWithPopup(auth, provider);',
    `const nativeBridge = (window as any).godclubAndroid;
    if (nativeBridge && typeof nativeBridge.requestGoogleSheetsToken === 'function') {
      const nativeToken = await new Promise<string>((resolve, reject) => {
        (window as any).__onGoogleNativeToken = (tok: string, err?: string) => {
          if (tok) resolve(tok);
          else reject(new Error(err || 'دریافت توکن گوگل از گوشی ناموفق بود.'));
        };
        nativeBridge.requestGoogleSheetsToken();
      });
      cachedAccessToken = nativeToken;
      return { user: { email: 'Google Account (Android)', displayName: 'حساب گوگل گوشی' } as any, accessToken: nativeToken };
    }
    const result = await signInWithPopup(auth, provider);`,
  ],
]);
if (fs.existsSync('android')) {
  const javaLines = [
    'package ir.dialogueclub.godclub;',
    'import android.Manifest;',
    'import android.accounts.Account;',
    'import android.accounts.AccountManager;',
    'import android.content.Intent;',
    'import android.content.pm.PackageManager;',
    'import android.net.Uri;',
    'import android.os.Build;',
    'import android.os.Bundle;',
    'import android.provider.Settings;',
    'import android.telephony.SmsManager;',
    'import android.webkit.JavascriptInterface;',
    'import androidx.core.app.ActivityCompat;',
    'import androidx.core.content.ContextCompat;',
    'import com.getcapacitor.BridgeActivity;',
    'import org.json.JSONArray;',
    'import org.json.JSONObject;',
    'import java.util.ArrayList;',
    'public class MainActivity extends BridgeActivity {',
    '  private static final int REQ_ACC = 205;',
    '  @Override public void onCreate(Bundle s) {',
    '    super.onCreate(s);',
    '    if (this.bridge != null && this.bridge.getWebView() != null) {',
    '      this.bridge.getWebView().addJavascriptInterface(new Bridge(), "godclubAndroid");',
    '    }',
    '  }',
    '  @Override protected void onActivityResult(int req, int res, Intent d) {',
    '    super.onActivityResult(req, res, d);',
    '    if (req == REQ_ACC && res == RESULT_OK && d != null) {',
    '      String name = d.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);',
    '      if (name != null) fetchToken(new Account(name, "com.google"));',
    '    }',
    '  }',
    '  private void fetchToken(Account acc) {',
    '    new Thread(() -> {',
    '      try {',
    '        AccountManager am = AccountManager.get(MainActivity.this);',
    '        am.getAuthToken(acc, "oauth2:https://googleapis.com", new Bundle(), MainActivity.this, f -> {',
    '          try {',
    '            String tok = f.getResult().getString(AccountManager.KEY_AUTHTOKEN);',
    '            runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window.__onGoogleNativeToken && window.__onGoogleNativeToken(\'" + tok + "\')", null));',
    '          } catch (Exception e) {',
    '            runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window.__onGoogleNativeToken && window.__onGoogleNativeToken(\'\', \'خطا در تایید حساب گوگل\')", null));',
    '          }',
    '        }, null);',
    '      } catch (Exception ignored) {}',
    '    }).start();',
    '  }',
    '  public class Bridge {',
    '    @JavascriptInterface public void requestGoogleSheetsToken() {',
    '      runOnUiThread(() -> {',
    '        try {',
    '          startActivityForResult(AccountManager.newChooseAccountIntent(null, null, new String[]{"com.google"}, null, null, null, null), REQ_ACC);',
    '        } catch (Exception e) {',
    '          bridge.getWebView().evaluateJavascript("window.__onGoogleNativeToken && window.__onGoogleNativeToken(\'\', \'حساب گوگل روی گوشی یافت نشد\')", null);',
    '        }',
    '      });',
    '    }',
    '    @JavascriptInterface public String checkPermission(String p) { return ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED ? "granted" : "prompt"; }',
    '    @JavascriptInterface public boolean hasSmsPermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public boolean hasContactsPermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public boolean hasPhonePermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public String requestPermission(String p) { if (ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED) return "granted"; ActivityCompat.requestPermissions(MainActivity.this, new String[]{p}, 101); return "prompt"; }',
    '    @JavascriptInterface public void requestPermissions(String json) { try { JSONArray a = new JSONArray(json); String[] p = new String[a.length()]; for (int i = 0; i < a.length(); i++) p[i] = a.getString(i); ActivityCompat.requestPermissions(MainActivity.this, p, 102); } catch (Exception ignored) {} }',
    '    @JavascriptInterface public boolean sendSms(String ph, String m) { try { if (!hasSmsPermission()) { ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 103); return false; } SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault(); sm.sendMultipartTextMessage(ph, null, sm.divideMessage(m), null, null); return true; } catch (Exception e) { return false; } }',
    '    @JavascriptInterface public boolean sendBatchSms(String json) { try { if (!hasSmsPermission()) { ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 104); return false; } JSONArray a = new JSONArray(json); SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault(); for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); sm.sendMultipartTextMessage(o.getString("phone"), null, sm.divideMessage(o.getString("message")), null, null); Thread.sleep(150); } return true; } catch (Exception e) { return false; } }',
    '    @JavascriptInterface public void makeCall(String ph) { startActivity(new Intent(hasPhonePermission() ? Intent.ACTION_CALL : Intent.ACTION_DIAL, Uri.parse("tel:" + ph))); }',
    '    @JavascriptInterface public void openAppSettings() { Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS); i.setData(Uri.fromParts("package", getPackageName(), null)); startActivity(i); }',
    '  }',
    '}'
  ];
  fs.writeFileSync('android/app/src/main/java/ir/dialogueclub/godclub/MainActivity.java', javaLines.join('\n'));

  const manifestPath = 'android/app/src/main/AndroidManifest.xml';
  let m = fs.readFileSync(manifestPath, 'utf8');
  const perms = ['SEND_SMS', 'CALL_PHONE', 'CAMERA', 'READ_PHONE_STATE', 'READ_CONTACTS', 'WRITE_CONTACTS', 'GET_ACCOUNTS', 'USE_CREDENTIALS', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'VIBRATE', 'POST_NOTIFICATIONS'];
  const tags = perms.map((p) => `<uses-permission android:name="android.permission.${p}" />`).filter((t) => !m.includes(t));
  if (tags.length) m = m.replace('<application', tags.join('\n    ') + '\n\n    <application');
  fs.writeFileSync(manifestPath, m);

  const varsPath = 'android/variables.gradle';
  if (fs.existsSync(varsPath)) fs.writeFileSync(varsPath, fs.readFileSync(varsPath, 'utf8').replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26'));

  const stylesPath = 'android/app/src/main/res/values/styles.xml';
  if (fs.existsSync(stylesPath)) {
    let st = fs.readFileSync(stylesPath, 'utf8');
    if (!st.includes('android:windowBackground')) {
      st = st.replace(/<style name="AppTheme\.NoActionBarLaunch"[^>]*>/, '$&\n        <item name="android:windowBackground">#090B10</item>');
      fs.writeFileSync(stylesPath, st);
    }
  }
}
