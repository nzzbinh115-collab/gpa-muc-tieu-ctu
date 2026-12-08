package vn.ctu.gpaplanner;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static final String ALLOWED_URL_PREFIX =
        "https://github.com/nzzbinh115-collab/gpa-muc-tieu-ctu/";
    private static final String UPDATES_DIR = "updates";

    private void deleteOldApks(File updatesDir) {
        if (updatesDir.exists() && updatesDir.isDirectory()) {
            File[] files = updatesDir.listFiles();
            if (files != null) {
                for (File f : files) {
                    if (f.isFile() && f.getName().endsWith(".apk")) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
            }
        }
    }

    @PluginMethod
    public void cleanupCachedApks(PluginCall call) {
        try {
            File dir = new File(getContext().getCacheDir(), UPDATES_DIR);
            deleteOldApks(dir);
            JSObject ret = new JSObject();
            ret.put("cleaned", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Cleanup failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String apkUrl = call.getString("url");
        if (apkUrl == null || !apkUrl.startsWith(ALLOWED_URL_PREFIX)) {
            call.reject("URL cập nhật không hợp lệ.");
            return;
        }

        Context context = getContext();

        // Android 8.0+ requires per-app permission to launch package installer
        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !context.getPackageManager().canRequestPackageInstalls()
        ) {
            Intent settingsIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + context.getPackageName())
            );
            settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(settingsIntent);

            JSObject ret = new JSObject();
            ret.put("status", "permission_required");
            call.resolve(ret);
            return;
        }

        new Thread(() -> {
            File targetFile = null;
            HttpURLConnection conn = null;
            try {
                File updatesDir = new File(context.getCacheDir(), UPDATES_DIR);
                if (!updatesDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    updatesDir.mkdirs();
                }

                // Xóa file .apk cũ và đặt tên file mới có timestamp để trình cài đặt Android không dính cache URI cũ
                deleteOldApks(updatesDir);
                targetFile = new File(
                    updatesDir,
                    "ctu-gpa-update-" + System.currentTimeMillis() + ".apk"
                );

                conn = openConnectionWithRedirects(apkUrl, 5);
                int responseCode = conn.getResponseCode();
                if (responseCode != HttpURLConnection.HTTP_OK) {
                    call.reject("Tải thất bại (HTTP " + responseCode + ").");
                    return;
                }

                long totalBytes = conn.getContentLengthLong();
                long downloadedBytes = 0;
                int lastPercent = -1;

                try (
                    InputStream in = new BufferedInputStream(conn.getInputStream());
                    FileOutputStream out = new FileOutputStream(targetFile)
                ) {
                    byte[] buffer = new byte[8192];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloadedBytes += read;
                        if (totalBytes > 0) {
                            int percent = (int) Math.min(
                                100,
                                (downloadedBytes * 100L) / totalBytes
                            );
                            if (percent != lastPercent && (percent - lastPercent >= 2 || percent == 100)) {
                                lastPercent = percent;
                                JSObject progress = new JSObject();
                                progress.put("progress", percent);
                                progress.put("downloadedBytes", downloadedBytes);
                                progress.put("totalBytes", totalBytes);
                                notifyListeners("downloadProgress", progress);
                            }
                        }
                    }
                    out.flush();
                }

                Uri apkUri = FileProvider.getUriForFile(
                    context,
                    context.getPackageName() + ".fileprovider",
                    targetFile
                );

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(
                    apkUri,
                    "application/vnd.android.package-archive"
                );
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(installIntent);

                JSObject ret = new JSObject();
                ret.put("status", "installer_opened");
                call.resolve(ret);
            } catch (Exception e) {
                if (targetFile != null && targetFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    targetFile.delete();
                }
                call.reject("Không thể tải bản cập nhật: " + e.getMessage());
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        })
            .start();
    }

    private HttpURLConnection openConnectionWithRedirects(String urlStr, int maxRedirects)
        throws Exception {
        String currentUrl = urlStr;
        for (int i = 0; i <= maxRedirects; i++) {
            URL url = new URL(currentUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "CTU-GPA-Planner-Android");
            int code = conn.getResponseCode();
            if (
                code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 ||
                code == 308
            ) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null) {
                    throw new Exception("Redirect missing Location header");
                }
                currentUrl = new URL(url, location).toString();
                continue;
            }
            return conn;
        }
        throw new Exception("Too many redirects");
    }
}
