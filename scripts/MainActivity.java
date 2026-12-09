package ir.dialogueclub.godclub;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.Settings;
import android.telephony.SmsManager;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends BridgeActivity {

  private String pendingFileCb = null;
  private int permAttemptCount = 0;
  private boolean openedSettingsForPerm = false;

  private void applyImmersiveSystemBars() {
    View decor = getWindow().getDecorView();
    decor.setSystemUiVisibility(
      View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
      View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION |
      View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
      View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
      View.SYSTEM_UI_FLAG_FULLSCREEN |
      View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
    );
  }

  private String[] getRequiredAppPermissions() {
    ArrayList<String> list = new ArrayList<>();
    list.add(Manifest.permission.SEND_SMS);
    list.add(Manifest.permission.READ_SMS);
    list.add(Manifest.permission.RECEIVE_SMS);
    list.add(Manifest.permission.READ_PHONE_STATE);
    list.add(Manifest.permission.CALL_PHONE);
    list.add(Manifest.permission.READ_CONTACTS);
    list.add(Manifest.permission.CAMERA);

    if (Build.VERSION.SDK_INT >= 33) {
      list.add(Manifest.permission.POST_NOTIFICATIONS);
    }
    return list.toArray(new String[0]);
  }

  private void ensureAllPermissionsOnStartup() {
    ArrayList<String> missing = new ArrayList<>();
    for (String p : getRequiredAppPermissions()) {
      if (ContextCompat.checkSelfPermission(this, p) != PackageManager.PERMISSION_GRANTED) {
        missing.add(p);
      }
    }
    if (missing.isEmpty()) return;

    if (permAttemptCount < 2) {
      permAttemptCount++;
      ActivityCompat.requestPermissions(this, missing.toArray(new String[0]), 901);
    } else if (!openedSettingsForPerm) {
      openedSettingsForPerm = true;
      Toast.makeText(this, "لطفاً تمام مجوزهای مورد نیاز GodClub را فعال کنید", Toast.LENGTH_LONG).show();
      Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
      i.setData(Uri.fromParts("package", getPackageName(), null));
      startActivity(i);
    }
  }


  private void registerJsBridge() {
    try {
      if (this.bridge != null && this.bridge.getWebView() != null) {
        this.bridge.getWebView().addJavascriptInterface(new Bridge(), "GodClubAndroid");
        this.bridge.getWebView().getSettings().setJavaScriptEnabled(true);
      }
    } catch (Exception ignored) {}
  }

  @Override
  public void onCreate(Bundle s) {
    super.onCreate(s);
    applyImmersiveSystemBars();

    getWindow().getDecorView().setOnSystemUiVisibilityChangeListener(visibility -> {
      if ((visibility & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0) {
        new Handler(Looper.getMainLooper()).postDelayed(this::applyImmersiveSystemBars, 150);
      }
    });

    // Register JS bridge immediately and retry (Capacitor WebView may not be ready yet)
    registerJsBridge();
    new Handler(Looper.getMainLooper()).postDelayed(this::registerJsBridge, 400);
    new Handler(Looper.getMainLooper()).postDelayed(this::registerJsBridge, 1200);
    new Handler(Looper.getMainLooper()).postDelayed(this::ensureAllPermissionsOnStartup, 700);
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) {
      applyImmersiveSystemBars();
    }
  }

  @Override
  public void onResume() {
    super.onResume();
    registerJsBridge();
    applyImmersiveSystemBars();
    if (openedSettingsForPerm) {
      openedSettingsForPerm = false;
      permAttemptCount = 0;
      new Handler(Looper.getMainLooper()).postDelayed(this::ensureAllPermissionsOnStartup, 500);
    }
  }

  @Override
  protected void onActivityResult(int req, int res, Intent d) {
    super.onActivityResult(req, res, d);
    if (req == 302 && pendingFileCb != null) {
      final String cb = pendingFileCb;
      pendingFileCb = null;
      if (res == Activity.RESULT_OK && d != null && d.getData() != null) {
        Uri uri = d.getData();
        new Thread(() -> {
          try (InputStream is = getContentResolver().openInputStream(uri)) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while (is != null && (n = is.read(buf)) != -1) bos.write(buf, 0, n);
            String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
            runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
              "window['" + cb + "'] && window['" + cb + "'](true, new TextDecoder().decode(Uint8Array.from(atob('" + b64 + "'), c => c.charCodeAt(0))).replace(/^\\uFEFF/, ''))",
              null
            ));
          } catch (Exception e) {
            runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
              "window['" + cb + "'] && window['" + cb + "'](false, 'خطا در خواندن فایل.')",
              null
            ));
          }
        }).start();
      } else {
        runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
          "window['" + cb + "'] && window['" + cb + "'](false, '')",
          null
        ));
      }
    }
  }

  @Override
  public void onRequestPermissionsResult(int req, @NonNull String[] perms, @NonNull int[] res) {
    super.onRequestPermissionsResult(req, perms, res);
    if (req == 901) {
      new Handler(Looper.getMainLooper()).postDelayed(this::ensureAllPermissionsOnStartup, 400);
      return;
    }
    boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
    String st = ok ? "granted" : "denied";
    if (bridge != null && bridge.getWebView() != null) {
      bridge.getWebView().evaluateJavascript("window.__onPermResult && window.__onPermResult('" + st + "')", null);
    }
  }

  public class Bridge {

    @JavascriptInterface
    public String readClipboardText() {
      try {
        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null && cm.hasPrimaryClip() && cm.getPrimaryClip() != null && cm.getPrimaryClip().getItemCount() > 0) {
          ClipData.Item item = cm.getPrimaryClip().getItemAt(0);
          CharSequence txt = item.coerceToText(MainActivity.this);
          return txt != null ? txt.toString() : "";
        }
      } catch (Exception ignored) {}
      return "";
    }

    @JavascriptInterface
    public void downloadDirectUrl(String startUrl, String cbId) {
      new Thread(() -> {
        try {
          String current = startUrl;
          HttpURLConnection c = null;
          for (int step = 0; step < 6; step++) {
            c = (HttpURLConnection) new URL(current).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setRequestProperty("User-Agent", "Mozilla/5.0");
            int code = c.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
              String loc = c.getHeaderField("Location");
              if (loc == null) break;
              current = new URL(new URL(current), loc).toString();
              continue;
            }
            break;
          }
          if (c == null || c.getResponseCode() >= 400) {
            runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
              "window['" + cbId + "'] && window['" + cbId + "'](false, 'خطا در دانلود لینک')", null
            ));
            return;
          }
          InputStream is = c.getInputStream();
          ByteArrayOutputStream bos = new ByteArrayOutputStream();
          byte[] buf = new byte[4096];
          int n;
          while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
          is.close();
          String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
          runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
            "window['" + cbId + "'] && window['" + cbId + "'](true, new TextDecoder().decode(Uint8Array.from(atob('" + b64 + "'), c => c.charCodeAt(0))).replace(/^\\uFEFF/, ''))",
            null
          ));
        } catch (Exception e) {
          runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
            "window['" + cbId + "'] && window['" + cbId + "'](false, 'خطا در اتصال اینترنت')", null
          ));
        }
      }).start();
    }

    @JavascriptInterface
    public void saveDocument(String fileName, String content, String cbId) {
      runOnUiThread(() -> {
        try {
          File outFile = new File(getCacheDir(), fileName);
          try (FileOutputStream fos = new FileOutputStream(outFile)) {
            fos.write(new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF});
            fos.write(content.getBytes("UTF-8"));
          }
          Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", outFile);
          Intent driveIntent = new Intent(Intent.ACTION_SEND);
          driveIntent.setType("text/csv");
          driveIntent.putExtra(Intent.EXTRA_STREAM, uri);
          driveIntent.putExtra(Intent.EXTRA_SUBJECT, fileName);
          driveIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
          driveIntent.setPackage("com.google.android.apps.docs");
          startActivity(driveIntent);
          bridge.getWebView().evaluateJavascript(
            "window['" + cbId + "'] && window['" + cbId + "'](true, 'پنجره ذخیره در Google Drive باز شد.')", null
          );
        } catch (Exception e) {
          bridge.getWebView().evaluateJavascript(
            "window['" + cbId + "'] && window['" + cbId + "'](false, 'اپلیکیشن Google Drive روی گوشی یافت نشد.')", null
          );
        }
      });
    }

    @JavascriptInterface
    public void openDocument(String cbId) {
      pendingFileCb = cbId;
      runOnUiThread(() -> {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        if (Build.VERSION.SDK_INT >= 26) {
          i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse("content://com.google.android.apps.docs.storage/document/acc%3D1%3Bdoc%3Droot"));
        }
        startActivityForResult(i, 302);
      });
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
        if (ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED) {
          return "granted";
        }
        runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{p}, 101));
        return "prompt";
      } catch (Exception e) {
        return "granted";
      }
    }

    private SmsManager getActiveSmsManager() {
      try {
        if (Build.VERSION.SDK_INT >= 22) {
          android.telephony.SubscriptionManager subMgr =
              (android.telephony.SubscriptionManager) getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE);
          if (subMgr != null) {
            int defaultSmsSubId = android.telephony.SubscriptionManager.getDefaultSmsSubscriptionId();
            if (defaultSmsSubId != android.telephony.SubscriptionManager.INVALID_SUBSCRIPTION_ID
                && defaultSmsSubId >= 0) {
              try {
                return SmsManager.getSmsManagerForSubscriptionId(defaultSmsSubId);
              } catch (Exception ignored) {}
            }
            try {
              java.util.List<android.telephony.SubscriptionInfo> subs = subMgr.getActiveSubscriptionInfoList();
              if (subs != null) {
                for (android.telephony.SubscriptionInfo info : subs) {
                  if (info != null) {
                    try {
                      return SmsManager.getSmsManagerForSubscriptionId(info.getSubscriptionId());
                    } catch (Exception ignored) {}
                  }
                }
              }
            } catch (SecurityException ignored) {
            } catch (Exception ignored) {}
          }
        }
      } catch (Exception ignored) {}

      try {
        if (Build.VERSION.SDK_INT >= 31) {
          SmsManager sm = getSystemService(SmsManager.class);
          if (sm != null) return sm;
        }
      } catch (Exception ignored) {}
      return SmsManager.getDefault();
    }

    private String cleanPhoneNumber(String ph) {
      if (ph == null) return "";
      StringBuilder sb = new StringBuilder();
      for (int i = 0; i < ph.length(); i++) {
        char c = ph.charAt(i);
        if (c >= '۰' && c <= '۹') c = (char) (c - '۰' + '0');
        else if (c >= '٠' && c <= '٩') c = (char) (c - '٠' + '0');
        if ((c >= '0' && c <= '9') || c == '+') sb.append(c);
      }
      String cleaned = sb.toString();
      if (cleaned.startsWith("+98")) cleaned = "0" + cleaned.substring(3);
      else if (cleaned.startsWith("0098")) cleaned = "0" + cleaned.substring(4);
      else if (cleaned.startsWith("98") && cleaned.length() >= 12) cleaned = "0" + cleaned.substring(2);
      return cleaned;
    }

    /** Alternative international format for carriers that prefer +98 */
    private String toIntlPhone(String local09) {
      if (local09 == null) return "";
      if (local09.startsWith("0") && local09.length() >= 10) return "+98" + local09.substring(1);
      if (local09.startsWith("+")) return local09;
      return local09;
    }

    private boolean sendSmsInternal(String cleanPh, String body) {
      SmsManager sm = getActiveSmsManager();
      ArrayList<String> parts = sm.divideMessage(body);
      if (parts == null || parts.isEmpty()) {
        parts = new ArrayList<>();
        parts.add(body);
      }
      if (parts.size() == 1) {
        sm.sendTextMessage(cleanPh, null, parts.get(0), null, null);
      } else {
        sm.sendMultipartTextMessage(cleanPh, null, parts, null, null);
      }
      return true;
    }

    @JavascriptInterface
    public boolean sendSms(String ph, String m) {
      try {
        if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS)
            != PackageManager.PERMISSION_GRANTED) {
          runOnUiThread(() -> {
            ActivityCompat.requestPermissions(
              MainActivity.this,
              new String[]{
                Manifest.permission.SEND_SMS,
                Manifest.permission.READ_PHONE_STATE,
                Manifest.permission.READ_SMS
              },
              103
            );
            Toast.makeText(MainActivity.this, "مجوز ارسال پیامک لازم است — لطفاً اجازه دهید و دوباره بفرستید.", Toast.LENGTH_LONG).show();
          });
          return false;
        }

        final String cleanPh = cleanPhoneNumber(ph);
        if (cleanPh.length() < 8) {
          runOnUiThread(() -> Toast.makeText(MainActivity.this, "شماره نامعتبر: " + ph, Toast.LENGTH_SHORT).show());
          return false;
        }
        if (m == null || m.trim().isEmpty()) {
          runOnUiThread(() -> Toast.makeText(MainActivity.this, "متن پیام خالی است", Toast.LENGTH_SHORT).show());
          return false;
        }
        final String body = m.trim();

        // Try local format first (09...), then +98...
        Exception lastErr = null;
        try {
          sendSmsInternal(cleanPh, body);
          return true;
        } catch (Exception e1) {
          lastErr = e1;
        }
        try {
          sendSmsInternal(toIntlPhone(cleanPh), body);
          return true;
        } catch (Exception e2) {
          lastErr = e2;
        }

        // Last resort: open system SMS app with prefilled body (user confirms send)
        final Exception errFinal = lastErr;
        runOnUiThread(() -> {
          try {
            Intent intent = new Intent(Intent.ACTION_SENDTO);
            intent.setData(Uri.parse("smsto:" + cleanPh));
            intent.putExtra("sms_body", body);
            intent.putExtra(Intent.EXTRA_TEXT, body);
            startActivity(intent);
            Toast.makeText(MainActivity.this, "ارسال مستقیم ممکن نشد؛ برنامه پیامک باز شد.", Toast.LENGTH_LONG).show();
          } catch (Exception e3) {
            String msg = errFinal != null && errFinal.getMessage() != null ? errFinal.getMessage() : "خطای سیم‌کارت";
            Toast.makeText(MainActivity.this, "خطا در ارسال پیامک: " + msg, Toast.LENGTH_LONG).show();
          }
        });
        // Return false so JS knows silent send failed (composer opened as fallback)
        return false;
      } catch (SecurityException se) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this,
          "مجوز SEND_SMS داده نشده. تنظیمات → برنامه‌ها → GodClub → مجوزها", Toast.LENGTH_LONG).show());
        return false;
      } catch (Exception e) {
        final String err = e.getMessage() != null ? e.getMessage() : "خطای ناشناخته";
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "خطا: " + err, Toast.LENGTH_LONG).show());
        return false;
      }
    }

    @JavascriptInterface
    public boolean sendBatchSms(String json) {
      try {
        if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS)
            != PackageManager.PERMISSION_GRANTED) {
          runOnUiThread(() -> {
            ActivityCompat.requestPermissions(
              MainActivity.this,
              new String[]{Manifest.permission.SEND_SMS, Manifest.permission.READ_PHONE_STATE},
              104
            );
            Toast.makeText(MainActivity.this, "مجوز ارسال پیامک لازم است", Toast.LENGTH_LONG).show();
          });
          return false;
        }
        JSONArray a = new JSONArray(json);
        int successCount = 0;
        for (int i = 0; i < a.length(); i++) {
          JSONObject o = a.getJSONObject(i);
          String phone = o.optString("phone", "");
          String message = o.optString("message", "");
          if (sendSms(phone, message)) {
            successCount++;
          }
          if (i < a.length() - 1) {
            try { Thread.sleep(400); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
          }
        }
        final int fs = successCount;
        final int total = a.length();
        runOnUiThread(() -> {
          if (fs == 0) {
            Toast.makeText(MainActivity.this, "هیچ پیامکی ارسال نشد — مجوز و سیم‌کارت را بررسی کنید", Toast.LENGTH_LONG).show();
          } else if (fs < total) {
            Toast.makeText(MainActivity.this, fs + " از " + total + " پیامک ارسال شد", Toast.LENGTH_LONG).show();
          } else {
            Toast.makeText(MainActivity.this, total + " پیامک در صف ارسال قرار گرفت", Toast.LENGTH_SHORT).show();
          }
        });
        return successCount > 0;
      } catch (Exception e) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "خطا در ارسال گروهی", Toast.LENGTH_LONG).show());
        return false;
      }
    }

    @JavascriptInterface
    public void makeCall(String ph) {
      try {
        String cleanPh = cleanPhoneNumber(ph);
        Intent intent = new Intent(
          hasPhonePermission() ? Intent.ACTION_CALL : Intent.ACTION_DIAL,
          Uri.parse("tel:" + cleanPh)
        );
        startActivity(intent);
      } catch (Exception e) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "خطا در برقراری تماس", Toast.LENGTH_SHORT).show());
      }
    }

    @JavascriptInterface
    public void openAppSettings() {
      Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
      i.setData(Uri.fromParts("package", getPackageName(), null));
      startActivity(i);
    }
  }
}
