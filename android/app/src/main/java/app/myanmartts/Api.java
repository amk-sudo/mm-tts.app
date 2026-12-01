package app.myanmartts;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

final class Api {

    private final String base;
    private final Map<String, String> cookies = new LinkedHashMap<>();

    Api(String base) {
        this.base = base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
    }

    JSONObject get(String path) throws Exception {
        return request("GET", path, null);
    }

    JSONObject post(String path, JSONObject body) throws Exception {
        return request("POST", path, body);
    }

    JSONObject getUrl(String url) throws Exception {
        HttpURLConnection conn = open(url);
        conn.setRequestProperty("accept", "application/json");
        int status = conn.getResponseCode();
        String text = read(status >= 400 ? conn.getErrorStream() : conn.getInputStream());
        JSONObject json = text.trim().isEmpty() ? new JSONObject() : new JSONObject(text);
        if (status >= 400) {
            throw new ApiException(json.optString("message", "TTS ဆာဗာ အမှား။"), status,
                    json.optString("error", "tts_error"));
        }
        return json;
    }

    byte[] postUrl(String url, JSONObject body) throws Exception {
        HttpURLConnection conn = open(url);
        conn.setRequestMethod("POST");
        conn.setDoOutput(true);
        conn.setRequestProperty("accept", "audio/wav");
        conn.setRequestProperty("content-type", "application/json; charset=utf-8");
        try (OutputStream out = conn.getOutputStream()) {
            out.write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        int status = conn.getResponseCode();
        if (status >= 400) {
            String text = read(conn.getErrorStream());
            JSONObject json = text.trim().isEmpty() ? new JSONObject() : new JSONObject(text);
            throw new ApiException(json.optString("message", "TTS မအောင်မြင်ပါ။"), status,
                    json.optString("error", "tts_failed"));
        }
        return readBytes(conn.getInputStream());
    }

    byte[] postBytes(String path, JSONObject body) throws Exception {
        HttpURLConnection conn = open(path);
        conn.setRequestMethod("POST");
        conn.setDoOutput(true);
        conn.setRequestProperty("accept", "audio/wav");
        conn.setRequestProperty("content-type", "application/json; charset=utf-8");
        String cookie = cookieHeader();
        if (!cookie.isEmpty()) conn.setRequestProperty("cookie", cookie);
        try (OutputStream out = conn.getOutputStream()) {
            out.write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        int status = conn.getResponseCode();
        storeCookies(conn);
        if (status >= 400) {
            String text = read(conn.getErrorStream());
            JSONObject json = text.trim().isEmpty() ? new JSONObject() : new JSONObject(text);
            throw new ApiException(json.optString("message", "TTS မအောင်မြင်ပါ။"), status,
                    json.optString("error", "tts_failed"));
        }
        return readBytes(conn.getInputStream());
    }

    byte[] bytes(String path) throws Exception {
        HttpURLConnection conn = open(path);
        storeCookies(conn);
        return readBytes(conn.getInputStream());
    }

    private JSONObject request(String method, String path, JSONObject body) throws Exception {
        HttpURLConnection conn = open(path);
        conn.setRequestMethod(method);
        conn.setRequestProperty("accept", "application/json");
        String cookie = cookieHeader();
        if (!cookie.isEmpty()) conn.setRequestProperty("cookie", cookie);
        if (body != null) {
            conn.setDoOutput(true);
            conn.setRequestProperty("content-type", "application/json; charset=utf-8");
            try (OutputStream out = conn.getOutputStream()) {
                out.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
        }
        int status = conn.getResponseCode();
        storeCookies(conn);
        String text = read(status >= 400 ? conn.getErrorStream() : conn.getInputStream());
        JSONObject json = text.trim().isEmpty() ? new JSONObject() : new JSONObject(text);
        if (status >= 400) {
            throw new ApiException(
                    json.optString("message", "တစ်ခုခု မှားယွင်းနေပါတယ်။"),
                    status,
                    json.optString("error", "error"));
        }
        return json;
    }

    // java.net.CookieManager emits RFC 2965 cookies that Workers cannot parse,
    // so the session cookie is tracked by hand
    private String cookieHeader() {
        StringBuilder builder = new StringBuilder();
        for (Map.Entry<String, String> entry : cookies.entrySet()) {
            if (builder.length() > 0) builder.append("; ");
            builder.append(entry.getKey()).append('=').append(entry.getValue());
        }
        return builder.toString();
    }

    private void storeCookies(HttpURLConnection conn) {
        for (Map.Entry<String, List<String>> header : conn.getHeaderFields().entrySet()) {
            if (header.getKey() == null || !header.getKey().equalsIgnoreCase("set-cookie")) continue;
            for (String value : header.getValue()) {
                String pair = value.split(";", 2)[0].trim();
                int split = pair.indexOf('=');
                if (split <= 0) continue;
                String name = pair.substring(0, split).trim();
                String cookieValue = pair.substring(split + 1).trim();
                if (cookieValue.isEmpty() || value.toLowerCase().contains("max-age=0")) {
                    cookies.remove(name);
                } else {
                    cookies.put(name, cookieValue);
                }
            }
        }
    }

    private HttpURLConnection open(String path) throws Exception {
        String url = path.startsWith("http") ? path : base + path;
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(20000);
        conn.setInstanceFollowRedirects(true);
        conn.setRequestProperty("user-agent", "MyanmarTTS-Android/2.0");
        return conn;
    }

    private static byte[] readBytes(InputStream in) throws Exception {
        if (in == null) return new byte[0];
        try (InputStream stream = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int count;
            while ((count = stream.read(buffer)) > 0) out.write(buffer, 0, count);
            return out.toByteArray();
        }
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        try (InputStream stream = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int count;
            while ((count = stream.read(buffer)) > 0) out.write(buffer, 0, count);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    static final class ApiException extends Exception {
        final int status;
        final String code;

        ApiException(String message, int status, String code) {
            super(message);
            this.status = status;
            this.code = code;
        }
    }
}
