package com.neoncoast.five;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class AssetClient extends WebViewClient {
    static final String HOST = "appassets.androidplatform.net";
    private static final Map<String, String> MIME = new HashMap<String, String>();

    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("mjs", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("webp", "image/webp");
        MIME.put("gif", "image/gif");
        MIME.put("svg", "image/svg+xml");
        MIME.put("ico", "image/x-icon");
        MIME.put("mp4", "video/mp4");
        MIME.put("webm", "video/webm");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("wav", "audio/wav");
        MIME.put("ogg", "audio/ogg");
        MIME.put("wasm", "application/wasm");
    }

    private final AssetManager assets;

    public AssetClient(AssetManager assets) {
        this.assets = assets;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (uri == null || !HOST.equals(uri.getHost())) return null;
        String path = uri.getPath();
        if (path == null || path.length() == 0 || path.equals("/")) path = "/index.html";
        while (path.startsWith("/")) path = path.substring(1);
        if (path.contains("..")) return notFound();
        try {
            InputStream in = assets.open("www/" + path, AssetManager.ACCESS_STREAMING);
            byte[] data = readAll(in);
            in.close();
            int dot = path.lastIndexOf('.');
            String ext = dot >= 0 ? path.substring(dot + 1).toLowerCase(Locale.US) : "";
            String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            boolean text = mime.startsWith("text/") || mime.equals("application/json") || mime.equals("image/svg+xml");
            String encoding = text ? "utf-8" : null;
            Map<String, String> headers = new HashMap<String, String>();
            headers.put("Cache-Control", "no-store");
            headers.put("Accept-Ranges", "bytes");
            if (text) headers.put("Content-Type", mime + "; charset=utf-8");
            Map<String, String> reqHeaders = request.getRequestHeaders();
            String range = reqHeaders != null ? reqHeaders.get("Range") : null;
            if (range != null && range.startsWith("bytes=")) {
                int dash = range.indexOf('-');
                if (dash > 6) {
                    String a = range.substring(6, dash).trim();
                    String b = range.substring(dash + 1).trim();
                    int start = a.length() == 0 ? 0 : Integer.parseInt(a);
                    int end = b.length() == 0 ? data.length - 1 : Math.min(Integer.parseInt(b), data.length - 1);
                    if (start < 0) start = 0;
                    if (start > end || start >= data.length) {
                        return new WebResourceResponse(mime, encoding, 416, "Range Not Satisfiable", headers, new ByteArrayInputStream(new byte[0]));
                    }
                    byte[] slice = new byte[end - start + 1];
                    System.arraycopy(data, start, slice, 0, slice.length);
                    headers.put("Content-Range", "bytes " + start + "-" + end + "/" + data.length);
                    return new WebResourceResponse(mime, encoding, 206, "Partial Content", headers, new ByteArrayInputStream(slice));
                }
            }
            headers.put("Content-Length", String.valueOf(data.length));
            return new WebResourceResponse(mime, encoding, 200, "OK", headers, new ByteArrayInputStream(data));
        } catch (IOException e) {
            return notFound();
        } catch (NumberFormatException e) {
            return notFound();
        }
    }

    private WebResourceResponse notFound() {
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(65536);
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return out.toByteArray();
    }
}
