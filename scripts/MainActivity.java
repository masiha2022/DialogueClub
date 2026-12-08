package ir.dialogueclub.godclub;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.telephony.SmsManager;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle s) {
    super.onCreate(s);
    getWindow().getDecorView().setSystemUiVisibility(
      View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
      View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION |
      View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
      View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
      View.SYSTEM_UI_FLAG_FULLSCREEN |
      View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
    );
    if (this.bridge != null && this.bridge.getWebView() != null) {
      this.bridge.getWebView().addJavascriptInterface(new Bridge(), "GodClubAndroid");
    }
  }

  @Override
  public void onRequestPermissionsResult(int req, @NonNull String[] perms, @NonNull int[] res) {
    super.onRequestPermissionsResult(req, perms, res);
    boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
    String st = ok ? "granted" : "denied";
    if (bridge != null && bridge.getWebView() != null) {
      bridge.getWebView().evaluateJavascript("window.__onPermResult && window.__onPermResult('" + st + "')", null);
    }
  }

  public class Bridge {
    @JavascriptInterface
    public void fetchUrlAsync(String urlStr, String callbackId) {
      new Thread(() -> {
        try {
          HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();
          c.setInstanceFollowRedirects(true);
          c.setConnectTimeout(15000);
          c.setReadTimeout(15000);
          c.setRequestProperty("User-Agent", "Mozilla/5.0");
          int code = c.getResponseCode();
          if (code >= 400) {
            runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window['" + callbackId + "'] && window['" + callbackId + "'](false, 'ERR:" + code + "')", null));
            return;
          }
          InputStream is = c.getInputStream();
          ByteArrayOutputStream bos = new ByteArrayOutputStream();
          byte[] buf = new byte[4096];
          int n;
          while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
          is.close();
          String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
          runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window['" + callbackId + "'] && window['" + callbackId + "'](true, new TextDecoder().decode(Uint8Array.from(atob('" + b64 + "'), c => c.charCodeAt(0))))", null));
        } catch (Exception e) {
          runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window['" + callbackId + "'] && window['" + callbackId + "'](false, 'ERR')", null));
        }
      }).start();
    }

    @JavascriptInterface
    public boolean requestAllMissing(String json) {
      try {
        JSONArray a = new JSONArray(json);
        ArrayList<String> list = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) {
          String p = a.getString(i);
          if (!p.contains("STORAGE") && ContextCompat.checkSelfPermission(MainActivity.this, p) != PackageManager.PERMISSION_GRANTED) {
            list.add(p);
          }
        }
        if (list.isEmpty()) return false;
        String[] arr = list.toArray(new String[0]);
        runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, arr, 105));
        return true;
      } catch (Exception e) {
        return false;
      }
    }

    @JavascriptInterface
    public String checkPermission(String p) {
      try {
        return ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED ? "granted" : "prompt";
      } catch (Exception e) {
        return "granted";
      }
    }

    @JavascriptInterface
    public boolean hasSmsPermission() {
      return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public boolean hasContactsPermission() {
      return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public boolean hasPhonePermission() {
      return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public String requestPermission(String p) {
      try {
        if (ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED) return "granted";
        runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{p}, 101));
        return "prompt";
      } catch (Exception e) {
        return "granted";
      }
    }

    @JavascriptInterface
    public boolean sendSms(String ph, String m) {
      try {
        if (!hasSmsPermission()) {
          runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 103));
          return false;
        }
        SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault();
        sm.sendMultipartTextMessage(ph, null, sm.divideMessage(m), null, null);
        return true;
      } catch (Exception e) {
        return false;
      }
    }

    @JavascriptInterface
    public boolean sendBatchSms(String json) {
      try {
        if (!hasSmsPermission()) {
          runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 104));
          return false;
        }
        JSONArray a = new JSONArray(json);
        SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault();
        for (int i = 0; i < a.length(); i++) {
          JSONObject o = a.getJSONObject(i);
          sm.sendMultipartTextMessage(o.getString("phone"), null, sm.divideMessage(o.getString("message")), null, null);
          Thread.sleep(150);
        }
        return true;
      } catch (Exception e) {
        return false;
      }
    }

    @JavascriptInterface
    public void makeCall(String ph) {
      startActivity(new Intent(hasPhonePermission() ? Intent.ACTION_CALL : Intent.ACTION_DIAL, Uri.parse("tel:" + ph)));
    }

    @JavascriptInterface
    public void openAppSettings() {
      Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
      i.setData(Uri.fromParts("package", getPackageName(), null));
      startActivity(i);
    }
  }
}
