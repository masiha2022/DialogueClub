package ir.dialogueclub.godclub;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.Settings;
import android.telephony.SmsManager;
import android.telephony.SubscriptionInfo;
import android.telephony.SubscriptionManager;
import android.util.Base64;
import android.util.Log;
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
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * GodClub native host — Android 8.0+ (API 26)
 * Handles: direct in-app SMS (silent, no leave-app), contacts, permissions, clipboard, files.
 */
public class MainActivity extends BridgeActivity {
  private static final String TAG = "GodClub";
  private static final String ACTION_SMS_SENT = "ir.dialogueclub.godclub.SMS_SENT";
  private final AtomicInteger smsReqSeq = new AtomicInteger(1000);
  private final java.util.concurrent.ExecutorService smsExecutor =
      java.util.concurrent.Executors.newSingleThreadExecutor();
  private String pendingFileCb = null;
  private int permAttemptCount = 0;
  private boolean openedSettingsForPerm = false;

  private void applyImmersiveSystemBars() {
    View decor = getWindow().getDecorView();
    decor.setSystemUiVisibility(
      View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_FULLSCREEN
        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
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
      if (ContextCompat.checkSelfPermission(MainActivity.this, p) != PackageManager.PERMISSION_GRANTED) {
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
      openAppSettingsInternal();
    }
  }




  private void openAppSettingsInternal() {
    // Open the app Permissions screen when possible (not just App Info).
    final String pkg = getPackageName();

    // 1) OEM / AOSP dedicated permissions activity
    try {
      Intent perm = new Intent("android.settings.APP_PERMISSIONS_SETTINGS");
      perm.putExtra(Intent.EXTRA_PACKAGE_NAME, pkg);
      perm.putExtra("android.intent.extra.PACKAGE_NAME", pkg);
      perm.putExtra("packageName", pkg);
      perm.setData(Uri.fromParts("package", pkg, null));
      perm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      startActivity(perm);
      return;
    } catch (Exception ignored) {
      // fall through
    }

    // 2) MIUI / some OEM permission editor
    try {
      Intent miui = new Intent("miui.intent.action.APP_PERM_EDITOR");
      miui.setClassName(
          "com.miui.securitycenter",
          "com.miui.permcenter.permissions.PermissionsEditorActivity");
      miui.putExtra("extra_pkgname", pkg);
      miui.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      startActivity(miui);
      return;
    } catch (Exception ignored) {
      // fall through
    }

    // 3) App details with fragment highlight on Permissions
    try {
      Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
      i.setData(Uri.fromParts("package", pkg, null));
      i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      Bundle args = new Bundle();
      args.putString(":settings:fragment_args_key", "permission_settings");
      i.putExtra(":settings:fragment_args_key", "permission_settings");
      i.putExtra(":settings:show_fragment_args", args);
      startActivity(i);
      return;
    } catch (Exception ignored) {
      // fall through
    }

    // 4) Fallback: application details (user taps Permissions)
    Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
    i.setData(Uri.fromParts("package", pkg, null));
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    startActivity(i);
  }

  private void registerJsBridge() {
    try {
      if (this.bridge != null && this.bridge.getWebView() != null) {
        this.bridge.getWebView().addJavascriptInterface(new Bridge(), "GodClubAndroid");
        this.bridge.getWebView().getSettings().setJavaScriptEnabled(true);
      }
    } catch (Exception e) {
      Log.w(TAG, "registerJsBridge failed", e);
    }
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

    registerJsBridge();
    new Handler(Looper.getMainLooper()).postDelayed(this::registerJsBridge, 400);
    new Handler(Looper.getMainLooper()).postDelayed(this::registerJsBridge, 1200);
    new Handler(Looper.getMainLooper()).postDelayed(this::ensureAllPermissionsOnStartup, 700);

    // Global uncaught exception → toast + log (lightweight crash signal)
    final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
    Thread.setDefaultUncaughtExceptionHandler((thread, ex) -> {
      Log.e(TAG, "Uncaught", ex);
      if (prev != null) prev.uncaughtException(thread, ex);
    });
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) applyImmersiveSystemBars();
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
  public void onDestroy() {
    super.onDestroy();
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
              null));
          } catch (Exception e) {
            runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
              "window['" + cb + "'] && window['" + cb + "'](false, 'خطا در خواندن فایل.')", null));
          }
        }).start();
      } else {
        runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
          "window['" + cb + "'] && window['" + cb + "'](false, '')", null));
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
    // permanent deny detection
    if (!ok && perms.length > 0 && !ActivityCompat.shouldShowRequestPermissionRationale(this, perms[0])) {
      st = "denied-permanently";
    }
    final String status = st;
    if (bridge != null && bridge.getWebView() != null) {
      bridge.getWebView().evaluateJavascript(
        "window.__onPermResult && window.__onPermResult('" + status + "')", null);
    }
  }

  public class Bridge {
    @JavascriptInterface
    public String readClipboardText() {
      try {
        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null && cm.hasPrimaryClip() && cm.getPrimaryClip() != null
            && cm.getPrimaryClip().getItemCount() > 0) {
          CharSequence txt = cm.getPrimaryClip().getItemAt(0).coerceToText(MainActivity.this);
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
              "window['" + cbId + "'] && window['" + cbId + "'](false, 'خطا در دانلود لینک')", null));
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
            null));
        } catch (Exception e) {
          runOnUiThread(() -> bridge.getWebView().evaluateJavascript(
            "window['" + cbId + "'] && window['" + cbId + "'](false, 'خطا در اتصال اینترنت')", null));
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
            "window['" + cbId + "'] && window['" + cbId + "'](true, 'پنجره ذخیره در Google Drive باز شد.')", null);
        } catch (Exception e) {
          bridge.getWebView().evaluateJavascript(
            "window['" + cbId + "'] && window['" + cbId + "'](false, 'اپلیکیشن Google Drive روی گوشی یافت نشد.')", null);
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
          i.putExtra(DocumentsContract.EXTRA_INITIAL_URI,
            Uri.parse("content://com.google.android.apps.docs.storage/document/acc%3D1%3Bdoc%3Droot"));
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
          if (!p.contains("STORAGE")
              && ContextCompat.checkSelfPermission(MainActivity.this, p) != PackageManager.PERMISSION_GRANTED) {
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
        if (ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED) {
          return "granted";
        }
        if (!ActivityCompat.shouldShowRequestPermissionRationale(MainActivity.this, p)
            && permAttemptCount > 0) {
          return "denied-permanently";
        }
        return "prompt";
      } catch (Exception e) {
        return "prompt";
      }
    }

    @JavascriptInterface
    public boolean hasSmsPermission() {
      return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS)
        == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public boolean hasContactsPermission() {
      return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS)
        == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public boolean hasPhonePermission() {
      return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CALL_PHONE)
        == PackageManager.PERMISSION_GRANTED;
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
        return "prompt";
      }
    }



    /**
     * Pick a real SMS subscription. Returns INVALID if none usable.
     * Silent failure on dual-SIM usually happens when default SMS sub is unset.
     */
    private int resolveSmsSubscriptionId() {
      try {
        if (Build.VERSION.SDK_INT < 22) return SubscriptionManager.INVALID_SUBSCRIPTION_ID;
        SubscriptionManager subMgr =
            (SubscriptionManager) getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE);
        if (subMgr == null) return SubscriptionManager.INVALID_SUBSCRIPTION_ID;

        int def = SubscriptionManager.getDefaultSmsSubscriptionId();
        if (def != SubscriptionManager.INVALID_SUBSCRIPTION_ID && def >= 0) {
          return def;
        }

        // No user default — try first active SIM (better than getDefault() silent fail)
        if (ActivityCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_PHONE_STATE)
            == PackageManager.PERMISSION_GRANTED) {
          List<SubscriptionInfo> list = subMgr.getActiveSubscriptionInfoList();
          if (list != null) {
            for (SubscriptionInfo info : list) {
              if (info != null && info.getSubscriptionId() >= 0) {
                return info.getSubscriptionId();
              }
            }
          }
        }
      } catch (Exception e) {
        Log.w(TAG, "resolveSmsSubscriptionId", e);
      }
      return SubscriptionManager.INVALID_SUBSCRIPTION_ID;
    }

    private SmsManager smsManagerForSub(int subId) {
      try {
        if (subId != SubscriptionManager.INVALID_SUBSCRIPTION_ID && subId >= 0) {
          return SmsManager.getSmsManagerForSubscriptionId(subId);
        }
      } catch (Exception e) {
        Log.w(TAG, "smsManagerForSub", e);
      }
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

    private int pendingIntentFlags() {
      int f = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= 23) f |= PendingIntent.FLAG_IMMUTABLE;
      return f;
    }

    /**
     * Real send with radio acknowledgement.
     * Previous silent path used null sentIntent → API returned without error even when
     * the modem dropped the message (classic dual-SIM / noDefault case).
     * We wait up to a few seconds for RESULT_OK before claiming success.
     * Does NOT leave the app / open the system SMS composer.
     */
    private boolean sendDirectConfirmed(String phone, String message) {
      final int subId = resolveSmsSubscriptionId();
      final SmsManager sm = smsManagerForSub(subId);
      if (sm == null) {
        Log.e(TAG, "SmsManager null");
        return false;
      }

      ArrayList<String> parts = sm.divideMessage(message);
      if (parts == null || parts.isEmpty()) {
        parts = new ArrayList<>();
        parts.add(message);
      }

      final int partCount = parts.size();
      final CountDownLatch latch = new CountDownLatch(partCount);
      final AtomicInteger okParts = new AtomicInteger(0);
      final AtomicInteger failParts = new AtomicInteger(0);
      final AtomicInteger lastResult = new AtomicInteger(Integer.MIN_VALUE);
      final String token = ACTION_SMS_SENT + "." + smsReqSeq.incrementAndGet();

      BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
          int rc = getResultCode();
          lastResult.set(rc);
          if (rc == Activity.RESULT_OK) {
            okParts.incrementAndGet();
          } else {
            failParts.incrementAndGet();
            boolean noDefault = intent != null && intent.getBooleanExtra("noDefault", false);
            int errCode = intent != null ? intent.getIntExtra("errorCode", -1) : -1;
            Log.e(TAG, "SMS part fail rc=" + rc + " noDefault=" + noDefault + " errCode=" + errCode
                + " phone=" + phone + " subId=" + subId);
          }
          latch.countDown();
        }
      };

      try {
        // registerReceiver must run on main thread on many OEMs
        final CountDownLatch regLatch = new CountDownLatch(1);
        runOnUiThread(() -> {
          try {
            IntentFilter filter = new IntentFilter(token);
            if (Build.VERSION.SDK_INT >= 33) {
              registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
              registerReceiver(receiver, filter);
            }
          } catch (Exception e) {
            Log.e(TAG, "registerReceiver", e);
          } finally {
            regLatch.countDown();
          }
        });
        regLatch.await(2, TimeUnit.SECONDS);

        ArrayList<PendingIntent> sentIntents = new ArrayList<>(partCount);
        for (int i = 0; i < partCount; i++) {
          Intent si = new Intent(token);
          si.setPackage(getPackageName());
          si.putExtra("phone", phone);
          si.putExtra("part", i);
          int req = smsReqSeq.incrementAndGet();
          sentIntents.add(PendingIntent.getBroadcast(MainActivity.this, req, si, pendingIntentFlags()));
        }

        // delivery intents null — we only need "accepted by radio"
        if (partCount == 1) {
          sm.sendTextMessage(phone, null, parts.get(0), sentIntents.get(0), null);
        } else {
          sm.sendMultipartTextMessage(phone, null, parts, sentIntents, null);
        }

        // Wait for modem result. Stay on bridge thread intentionally.
        boolean completed = latch.await(4, TimeUnit.SECONDS);
        if (!completed) {
          Log.e(TAG, "SMS timeout waiting radio ack phone=" + phone);
          return false;
        }
        boolean allOk = failParts.get() == 0 && okParts.get() >= partCount;
        Log.i(TAG, "SMS result phone=" + phone + " okParts=" + okParts.get()
            + "/" + partCount + " lastRc=" + lastResult.get() + " subId=" + subId);
        return allOk;
      } catch (InterruptedException ie) {
        Thread.currentThread().interrupt();
        Log.e(TAG, "SMS wait interrupted", ie);
        return false;
      } catch (Exception e) {
        Log.e(TAG, "SMS send exception", e);
        return false;
      } finally {
        try {
          runOnUiThread(() -> {
            try { unregisterReceiver(receiver); } catch (Exception ignored) {}
          });
        } catch (Exception ignored) {}
      }
    }


    private void evalSmsResult(String callbackId, boolean ok, String message) {
      if (callbackId == null || callbackId.length() == 0) return;
      final String safeMsg = message == null ? "" :
          message.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
      final String js = "(function(){try{"
          + "var cb=window['" + callbackId + "'];"
          + "if(typeof cb==='function'){cb(" + (ok ? "true" : "false") + ",'" + safeMsg + "');}"
          + "}catch(e){}})();";
      runOnUiThread(() -> {
        try {
          if (MainActivity.this.bridge != null && MainActivity.this.bridge.getWebView() != null) {
            MainActivity.this.bridge.getWebView().evaluateJavascript(js, null);
          }
        } catch (Exception e) {
          Log.w(TAG, "evalSmsResult", e);
        }
      });
    }

    /**
     * Preferred API: non-blocking. JS passes a window callback name.
     * Example JS: window._sms_cb_1 = (ok,msg)=>{...}; GodClubAndroid.sendSmsAsync(phone, body, '_sms_cb_1');
     */
    @JavascriptInterface
    public void sendSmsAsync(String ph, String m, String callbackId) {
      final String phone = cleanPhoneNumber(ph);
      final String body = m == null ? "" : m.trim();
      final String cb = callbackId == null ? "" : callbackId;

      smsExecutor.execute(() -> {
        try {
          if (!hasSmsPermission()) {
            runOnUiThread(() -> {
              ActivityCompat.requestPermissions(
                  MainActivity.this,
                  new String[]{ Manifest.permission.SEND_SMS, Manifest.permission.READ_PHONE_STATE },
                  103
              );
              Toast.makeText(MainActivity.this,
                  "مجوز ارسال پیامک لازم است — اجازه دهید و دوباره بفرستید.",
                  Toast.LENGTH_LONG).show();
            });
            evalSmsResult(cb, false, "مجوز SEND_SMS لازم است");
            return;
          }
          if (phone.length() < 8) {
            evalSmsResult(cb, false, "شماره نامعتبر است");
            return;
          }
          if (body.isEmpty()) {
            evalSmsResult(cb, false, "متن پیام خالی است");
            return;
          }

          int subId = resolveSmsSubscriptionId();
          if (subId == SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this,
                "سیم‌کارت پیش‌فرض پیامک را روی یک سیم مشخص بگذارید (نه «هر بار بپرس»).",
                Toast.LENGTH_LONG).show());
            evalSmsResult(cb, false, "سیم‌کارت پیش‌فرض پیامک تنظیم نیست");
            return;
          }

          String[] candidates;
          if (phone.startsWith("0") && phone.length() >= 11) {
            candidates = new String[]{ phone, "+98" + phone.substring(1), "98" + phone.substring(1) };
          } else {
            candidates = new String[]{ phone };
          }

          for (String dest : candidates) {
            try {
              if (sendDirectConfirmed(dest, body)) {
                Log.i(TAG, "SMS CONFIRMED async -> " + dest);
                evalSmsResult(cb, true, "ارسال تأیید شد");
                return;
              }
            } catch (Exception e) {
              Log.w(TAG, "async candidate fail " + dest, e);
            }
          }

          runOnUiThread(() -> Toast.makeText(MainActivity.this,
              "پیامک توسط شبکه تأیید نشد. اعتبار، آنتن و سیم پیش‌فرض پیامک را بررسی کنید.",
              Toast.LENGTH_LONG).show());
          evalSmsResult(cb, false, "پیامک توسط شبکه تأیید نشد");
        } catch (Exception e) {
          Log.e(TAG, "sendSmsAsync", e);
          evalSmsResult(cb, false, e.getMessage() != null ? e.getMessage() : "خطای ارسال");
        }
      });
    }


    /**
     * Sync API — returns immediately after queueing.
     * Must NOT block the WebView/JS bridge thread (that was the UI freeze).
     * Real radio result is shown via Toast; prefer sendSmsAsync for JS callbacks.
     */
    @JavascriptInterface
    public boolean sendSms(String ph, String m) {
      try {
        if (!hasSmsPermission()) {
          runOnUiThread(() -> {
            ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[]{ Manifest.permission.SEND_SMS, Manifest.permission.READ_PHONE_STATE },
                103
            );
            Toast.makeText(MainActivity.this,
                "مجوز ارسال پیامک لازم است — اجازه دهید و دوباره بفرستید.",
                Toast.LENGTH_LONG).show();
          });
          return false;
        }

        final String phone = cleanPhoneNumber(ph);
        if (phone.length() < 8) {
          runOnUiThread(() -> Toast.makeText(MainActivity.this,
              "شماره نامعتبر است", Toast.LENGTH_SHORT).show());
          return false;
        }
        if (m == null || m.trim().isEmpty()) {
          runOnUiThread(() -> Toast.makeText(MainActivity.this,
              "متن پیام خالی است", Toast.LENGTH_SHORT).show());
          return false;
        }
        final String body = m.trim();

        final int subId = resolveSmsSubscriptionId();
        if (subId == SubscriptionManager.INVALID_SUBSCRIPTION_ID) {
          runOnUiThread(() -> Toast.makeText(MainActivity.this,
              "سیم‌کارت پیش‌فرض پیامک را روی یک سیم مشخص بگذارید (نه «هر بار بپرس»).",
              Toast.LENGTH_LONG).show());
          return false;
        }

        // Queue on background worker — return right away (no freeze)
        smsExecutor.execute(() -> {
          boolean ok = false;
          String[] candidates;
          if (phone.startsWith("0") && phone.length() >= 11) {
            candidates = new String[]{ phone, "+98" + phone.substring(1), "98" + phone.substring(1) };
          } else {
            candidates = new String[]{ phone };
          }
          for (String dest : candidates) {
            try {
              if (sendDirectConfirmed(dest, body)) {
                ok = true;
                Log.i(TAG, "SMS CONFIRMED -> " + dest);
                break;
              }
            } catch (Exception e) {
              Log.w(TAG, "sendSms bg fail " + dest, e);
            }
          }
          final boolean fok = ok;
          runOnUiThread(() -> {
            if (fok) {
              Toast.makeText(MainActivity.this, "پیامک ارسال شد", Toast.LENGTH_SHORT).show();
            } else {
              Toast.makeText(MainActivity.this,
                  "پیامک توسط شبکه تأیید نشد. اعتبار، آنتن و سیم پیش‌فرض پیامک را بررسی کنید.",
                  Toast.LENGTH_LONG).show();
            }
          });
        });
        return true; // accepted into send queue (UI stays responsive)
      } catch (SecurityException se) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this,
            "مجوز SEND_SMS داده نشده. تنظیمات → برنامه‌ها → GodClub → مجوزها",
            Toast.LENGTH_LONG).show());
        return false;
      } catch (Exception e) {
        final String err = e.getMessage() != null ? e.getMessage() : "خطای ناشناخته";
        runOnUiThread(() -> Toast.makeText(MainActivity.this,
            "خطا در ارسال پیامک: " + err, Toast.LENGTH_LONG).show());
        return false;
      }
    }


    @JavascriptInterface
    public boolean sendBatchSms(String json) {
      try {
        if (!hasSmsPermission()) {
          runOnUiThread(() -> {
            ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[]{ Manifest.permission.SEND_SMS, Manifest.permission.READ_PHONE_STATE },
                104
            );
            Toast.makeText(MainActivity.this, "مجوز ارسال پیامک لازم است", Toast.LENGTH_LONG).show();
          });
          return false;
        }
        final JSONArray a = new JSONArray(json);
        if (a.length() == 0) return false;

        // Entire batch on background thread — never block JS bridge
        smsExecutor.execute(() -> {
          int successCount = 0;
          for (int i = 0; i < a.length(); i++) {
            try {
              JSONObject o = a.getJSONObject(i);
              String phone = cleanPhoneNumber(o.optString("phone", ""));
              String body = o.optString("message", "").trim();
              if (phone.length() < 8 || body.isEmpty()) continue;

              String[] candidates;
              if (phone.startsWith("0") && phone.length() >= 11) {
                candidates = new String[]{ phone, "+98" + phone.substring(1), "98" + phone.substring(1) };
              } else {
                candidates = new String[]{ phone };
              }
              boolean oneOk = false;
              for (String dest : candidates) {
                try {
                  if (sendDirectConfirmed(dest, body)) {
                    oneOk = true;
                    break;
                  }
                } catch (Exception ignored) {}
              }
              if (oneOk) successCount++;
              if (i < a.length() - 1) {
                try { Thread.sleep(500); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
              }
            } catch (Exception e) {
              Log.w(TAG, "batch item fail", e);
            }
          }
          final int fs = successCount;
          final int total = a.length();
          runOnUiThread(() -> {
            if (fs == 0) {
              Toast.makeText(MainActivity.this, "هیچ پیامکی توسط شبکه تأیید نشد", Toast.LENGTH_LONG).show();
            } else if (fs < total) {
              Toast.makeText(MainActivity.this, fs + " از " + total + " پیامک تأیید شد", Toast.LENGTH_LONG).show();
            } else {
              Toast.makeText(MainActivity.this, total + " پیامک ارسال شد", Toast.LENGTH_SHORT).show();
            }
          });
        });
        return true; // batch accepted into queue
      } catch (Exception e) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this,
            "خطا در ارسال گروهی", Toast.LENGTH_LONG).show());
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
      openAppSettingsInternal();
    }

    @android.webkit.JavascriptInterface
    public void log(String message) {
      if (message == null) return;
      String m = message.length() > 900 ? message.substring(0, 900) : message;
      android.util.Log.i("GodClub", m);
    }
  }
}
