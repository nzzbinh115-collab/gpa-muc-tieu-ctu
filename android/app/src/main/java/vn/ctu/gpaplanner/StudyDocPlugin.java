package vn.ctu.gpaplanner;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "StudyDoc")
public class StudyDocPlugin extends Plugin {
    private static final String PDF_DIR_NAME = "study_pdfs";
    private static final Pattern PDF_HREF_PATTERN =
            Pattern.compile("href=[\"']([^\"'<>]+\\.pdf(?:\\?[^\"'<>]*)?)[\"']", Pattern.CASE_INSENSITIVE);
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private File getPdfDir() {
        File dir = new File(getContext().getFilesDir(), PDF_DIR_NAME);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private String sanitizeFileName(String raw) {
        String safe = raw.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safe.length() > 96) {
            safe = safe.substring(0, 96);
        }
        if (!safe.toLowerCase().endsWith(".pdf")) {
            safe = safe + ".pdf";
        }
        return safe;
    }

    @PluginMethod
    public void listCachedDocs(PluginCall call) {
        File dir = getPdfDir();
        JSArray files = new JSArray();
        File[] list = dir.listFiles();
        if (list != null) {
            for (File f : list) {
                if (f.isFile() && f.length() > 0) {
                    files.put(f.getName());
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("files", files);
        call.resolve(ret);
    }

    @PluginMethod
    public void deleteCachedDoc(PluginCall call) {
        String fileName = call.getString("fileName");
        if (fileName == null || fileName.trim().isEmpty()) {
            call.resolve();
            return;
        }
        File target = new File(getPdfDir(), new File(fileName).getName());
        if (target.exists()) {
            target.delete();
        }
        call.resolve();
    }

    @PluginMethod
    public void openDocument(PluginCall call) {
        String urlStr = call.getString("url", "");
        String localFileName = call.getString("localFileName", "");
        String cacheKey = call.getString("cacheKey", "doc");

        File pdfDir = getPdfDir();

        // 1. Nếu đã có file PDF cục bộ hoặc đã tải sẵn trong cache -> mở offline tức thì
        if (localFileName != null && !localFileName.trim().isEmpty()) {
            File localFile = new File(pdfDir, new File(localFileName).getName());
            if (localFile.exists() && localFile.length() > 0) {
                openLocalPdf(localFile, call);
                return;
            }
        }

        String cachedName = sanitizeFileName(cacheKey);
        File cachedFile = new File(pdfDir, cachedName);
        if (cachedFile.exists() && cachedFile.length() > 0) {
            openLocalPdf(cachedFile, call);
            return;
        }

        if (urlStr == null || urlStr.trim().isEmpty()) {
            call.reject("Không có đường dẫn tài liệu hoặc file PDF cục bộ.");
            return;
        }

        // 2. Chưa có offline -> tải từ mạng trên background thread
        executor.execute(() -> {
            try {
                boolean saved = tryDownloadPdfToFile(urlStr.trim(), cachedFile);
                if (saved && cachedFile.exists() && cachedFile.length() > 0) {
                    getActivity().runOnUiThread(() -> openLocalPdf(cachedFile, call));
                } else {
                    if (cachedFile.exists()) {
                        cachedFile.delete();
                    }
                    // Không phải PDF (hoặc trang web tổng quan) -> mở Custom Tab không sinh tab Chrome
                    getActivity().runOnUiThread(() -> openInCustomTab(urlStr.trim(), call));
                }
            } catch (Exception e) {
                if (cachedFile.exists()) {
                    cachedFile.delete();
                }
                // Fallback Custom Tab nếu lỗi mạng/parse
                getActivity().runOnUiThread(() -> openInCustomTab(urlStr.trim(), call));
            }
        });
    }

    private boolean tryDownloadPdfToFile(String urlStr, File destFile) throws Exception {
        HttpURLConnection conn = openConnectionFollowingRedirects(urlStr, 5);
        try {
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                return false;
            }
            String contentType = conn.getContentType() != null
                    ? conn.getContentType().toLowerCase()
                    : "";
            String finalUrl = conn.getURL().toString();

            if (contentType.contains("application/pdf")
                    || contentType.contains("application/octet-stream")
                    || finalUrl.toLowerCase().endsWith(".pdf")) {
                return streamToPdfFile(conn.getInputStream(), destFile);
            }

            // Nếu là trang HTML (vd trang tài nguyên MIT OCW /resources/.../) -> tìm link .pdf trực tiếp
            if (contentType.contains("text/html")) {
                String html = readLimitedString(conn.getInputStream(), 256 * 1024);
                String pdfHref = extractBestPdfHref(html);
                if (pdfHref != null) {
                    URL resolved = new URL(conn.getURL(), pdfHref);
                    HttpURLConnection pdfConn = openConnectionFollowingRedirects(resolved.toString(), 5);
                    try {
                        int pdfCode = pdfConn.getResponseCode();
                        if (pdfCode >= 200 && pdfCode < 300) {
                            return streamToPdfFile(pdfConn.getInputStream(), destFile);
                        }
                    } finally {
                        pdfConn.disconnect();
                    }
                }
            }
            return false;
        } finally {
            conn.disconnect();
        }
    }

    private HttpURLConnection openConnectionFollowingRedirects(String urlStr, int maxRedirects) throws Exception {
        String current = urlStr;
        for (int i = 0; i <= maxRedirects; i++) {
            URL url = new URL(current);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(25000);
            conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Android; CTU-GPA-Planner)");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new Exception("Redirect without Location");
                }
                current = new URL(url, location).toString();
                continue;
            }
            return conn;
        }
        throw new Exception("Too many redirects");
    }

    private boolean streamToPdfFile(InputStream in, File destFile) throws Exception {
        File tmp = new File(destFile.getParentFile(), destFile.getName() + ".tmp");
        try (BufferedInputStream bis = new BufferedInputStream(in);
             FileOutputStream fos = new FileOutputStream(tmp)) {
            byte[] buf = new byte[8192];
            int firstRead = bis.read(buf);
            if (firstRead <= 0) {
                return false;
            }
            // Kiểm tra chữ ký %PDF ở đầu file để tránh lưu nhầm trang HTML báo lỗi
            if (firstRead >= 4) {
                String header = new String(buf, 0, 4, StandardCharsets.US_ASCII);
                if (!header.startsWith("%PDF")) {
                    return false;
                }
            }
            fos.write(buf, 0, firstRead);
            int len;
            while ((len = bis.read(buf)) != -1) {
                fos.write(buf, 0, len);
            }
            fos.flush();
        } catch (Exception e) {
            if (tmp.exists()) tmp.delete();
            throw e;
        }
        if (destFile.exists()) {
            destFile.delete();
        }
        return tmp.renameTo(destFile);
    }

    private String readLimitedString(InputStream in, int maxBytes) throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int total = 0;
        int len;
        while ((len = in.read(buf)) != -1 && total < maxBytes) {
            int toWrite = Math.min(len, maxBytes - total);
            baos.write(buf, 0, toWrite);
            total += toWrite;
        }
        return baos.toString(StandardCharsets.UTF_8.name());
    }

    private String extractBestPdfHref(String html) {
        Matcher matcher = PDF_HREF_PATTERN.matcher(html);
        String fallback = null;
        while (matcher.find()) {
            String href = matcher.group(1);
            if (href == null || href.isEmpty()) continue;
            // Ưu tiên link tài nguyên trực tiếp của MIT OCW (/courses/.../*.pdf)
            if (href.contains("/courses/") || href.contains("static_resources")) {
                return href;
            }
            if (fallback == null) {
                fallback = href;
            }
        }
        return fallback;
    }

    private void openLocalPdf(File file, PluginCall call) {
        try {
            Uri uri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    file
            );
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/pdf");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            JSObject ret = new JSObject();
            ret.put("mode", "pdf");
            ret.put("fileName", file.getName());
            ret.put("cached", true);
            call.resolve(ret);
        } catch (ActivityNotFoundException e) {
            call.reject("Máy bạn chưa cài ứng dụng đọc PDF (ví dụ Google Drive PDF hoặc ReadEra).");
        } catch (Exception e) {
            call.reject("Không thể mở file PDF: " + e.getMessage());
        }
    }

    private void openInCustomTab(String urlStr, PluginCall call) {
        try {
            CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                    .setShowTitle(true)
                    .build();
            customTabsIntent.launchUrl(getActivity(), Uri.parse(urlStr));

            JSObject ret = new JSObject();
            ret.put("mode", "custom_tab");
            ret.put("cached", false);
            call.resolve(ret);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(urlStr));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                JSObject ret = new JSObject();
                ret.put("mode", "external");
                ret.put("cached", false);
                call.resolve(ret);
            } catch (Exception ex) {
                call.reject("Không thể mở đường dẫn: " + ex.getMessage());
            }
        }
    }

    @PluginMethod
    public void pickLocalPdf(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/pdf");
        startActivityForResult(call, intent, "handlePickPdfResult");
    }

    @ActivityCallback
    private void handlePickPdfResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Đã hủy chọn file PDF.");
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("Không đọc được file PDF đã chọn.");
            return;
        }

        String displayName = queryDisplayName(uri);
        String destName = sanitizeFileName("local-" + System.currentTimeMillis() + "-" + displayName);
        File destFile = new File(getPdfDir(), destName);

        executor.execute(() -> {
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 FileOutputStream out = new FileOutputStream(destFile)) {
                if (in == null) {
                    call.reject("Không thể đọc nội dung file PDF.");
                    return;
                }
                byte[] buf = new byte[8192];
                int len;
                while ((len = in.read(buf)) != -1) {
                    out.write(buf, 0, len);
                }
                out.flush();

                JSObject ret = new JSObject();
                ret.put("fileName", destFile.getName());
                ret.put("displayName", displayName);
                call.resolve(ret);
            } catch (Exception e) {
                if (destFile.exists()) destFile.delete();
                call.reject("Lỗi khi sao chép file PDF: " + e.getMessage());
            }
        });
    }

    private String queryDisplayName(Uri uri) {
        String fallback = "tai-lieu.pdf";
        try (Cursor cursor = getContext().getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String name = cursor.getString(idx);
                    if (name != null && !name.trim().isEmpty()) {
                        return name.trim();
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }
}
