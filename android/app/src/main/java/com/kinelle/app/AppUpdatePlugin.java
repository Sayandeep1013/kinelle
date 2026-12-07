package com.kinelle.app;

import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Updates from GitHub releases.
 *
 * downloadAndInstall fetches the release APK inside the app and hands it to
 * Android's installer, so the viewer never leaves Kinelle. Android still has
 * the last word: it asks once for "Install unknown apps", shows its own
 * "Update this app?" (Android 12+ can skip that once Kinelle installed
 * itself), and only accepts an APK signed with the same key.
 *
 * openDownload is the older way out (the browser), kept for the app's
 * fallback.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private static final String TAG = "KinelleUpdate";
    private static final String ACTION_STATUS = "com.kinelle.app.UPDATE_STATUS";

    /** The call waiting for the viewer to allow installs in Settings */
    private String permissionCallId = null;
    /** The call waiting for the installer's answer */
    private String installCallId = null;
    private BroadcastReceiver statusReceiver = null;

    private static boolean allowedUrl(String url) {
        Uri uri = Uri.parse(url);
        return "https".equals(uri.getScheme()) && "github.com".equals(uri.getHost());
    }

    @PluginMethod
    public void openDownload(PluginCall call) {
        String url = call.getString("url", "");
        if (!allowedUrl(url)) {
            call.reject("Only GitHub downloads can be opened");
            return;
        }
        try {
            getContext().startActivity(
                new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No app can open the download");
        }
    }

    @PluginMethod(returnType = PluginMethod.RETURN_PROMISE)
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url", "");
        if (!allowedUrl(url)) {
            call.reject("Only GitHub downloads can be installed");
            return;
        }
        if (installCallId != null) {
            call.reject("An update is already being installed");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && !getContext().getPackageManager().canRequestPackageInstalls()) {
            // Ask once; carry on when the viewer comes back from Settings
            call.setKeepAlive(true);
            getBridge().saveCall(call);
            permissionCallId = call.getCallbackId();
            try {
                getActivity().startActivity(new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())));
            } catch (ActivityNotFoundException e) {
                permissionCallId = null;
                getBridge().releaseCall(call);
                call.reject("Allow Kinelle to install apps in Android's settings", "NEEDS_PERMISSION");
            }
            return;
        }
        start(call, url);
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (permissionCallId == null) return;
        PluginCall call = getBridge().getSavedCall(permissionCallId);
        permissionCallId = null;
        if (call == null) return;
        getBridge().releaseCall(call);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && !getContext().getPackageManager().canRequestPackageInstalls()) {
            call.reject("Installing apps is not allowed for Kinelle", "NEEDS_PERMISSION");
            return;
        }
        start(call, call.getString("url", ""));
    }

    private void progress(String phase, long received, long total) {
        JSObject p = new JSObject();
        p.put("phase", phase);
        p.put("received", received);
        p.put("total", total);
        notifyListeners("updateProgress", p);
    }

    private void start(PluginCall call, String url) {
        call.setKeepAlive(true);
        getBridge().saveCall(call);
        installCallId = call.getCallbackId();
        new Thread(() -> {
            try {
                File apk = download(url);
                install(apk);
            } catch (Exception e) {
                Log.w(TAG, "Update failed", e);
                finish(null, e.getMessage() != null ? e.getMessage() : "Download failed", "FAILED");
            }
        }, "kinelle-update").start();
    }

    private File download(String url) throws IOException {
        File dir = new File(getContext().getCacheDir(), "update");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("No room for the download");
        File apk = new File(dir, "kinelle-update.apk");
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(30000);
        try {
            int code = conn.getResponseCode();
            if (code != 200) throw new IOException("The download answered " + code);
            long total = conn.getContentLengthLong();
            long received = 0;
            long lastTick = 0;
            try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    received += n;
                    long now = System.currentTimeMillis();
                    if (now - lastTick > 200) {
                        lastTick = now;
                        progress("download", received, total);
                    }
                }
            }
            if (total > 0 && received != total) throw new IOException("The download was cut short");
            progress("download", received, total > 0 ? total : received);
            return apk;
        } finally {
            conn.disconnect();
        }
    }

    private void install(File apk) throws IOException {
        Context ctx = getContext();
        PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
            new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(ctx.getPackageName());
        params.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Skipped only where Android allows it (Kinelle installed the copy being replaced)
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk);
                 OutputStream out = session.openWrite("kinelle.apk", 0, apk.length())) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            }
            listenForStatus();
            int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pending = PendingIntent.getBroadcast(
                ctx, id, new Intent(ACTION_STATUS).setPackage(ctx.getPackageName()), flags);
            progress("install", apk.length(), apk.length());
            session.commit(pending.getIntentSender());
        } catch (IOException | RuntimeException e) {
            installer.abandonSession(id);
            throw e;
        }
    }

    private void listenForStatus() {
        if (statusReceiver != null) return;
        statusReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    // Android's own "Update this app?"
                    Intent confirm = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent.class);
                    if (confirm != null) {
                        try {
                            getActivity().startActivity(confirm);
                            return;
                        } catch (RuntimeException e) {
                            Log.w(TAG, "Couldn't show the install prompt", e);
                        }
                    }
                    finish(null, "Android didn't show the install prompt", "FAILED");
                } else if (status == PackageInstaller.STATUS_SUCCESS) {
                    // Usually Android has closed Kinelle by now
                    finish(new JSObject(), null, null);
                } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
                    finish(null, "Cancelled", "CANCELLED");
                } else {
                    String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                    finish(null, msg != null ? msg : "Android refused the update (" + status + ")", "FAILED");
                }
            }
        };
        ContextCompat.registerReceiver(
            getContext(), statusReceiver, new IntentFilter(ACTION_STATUS), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    private synchronized void finish(JSObject ok, String error, String code) {
        if (statusReceiver != null) {
            try {
                getContext().unregisterReceiver(statusReceiver);
            } catch (IllegalArgumentException ignored) {
                // already gone
            }
            statusReceiver = null;
        }
        if (installCallId == null) return;
        PluginCall call = getBridge().getSavedCall(installCallId);
        installCallId = null;
        if (call == null) return;
        getBridge().releaseCall(call);
        if (ok != null) call.resolve(ok);
        else call.reject(error, code);
    }
}
