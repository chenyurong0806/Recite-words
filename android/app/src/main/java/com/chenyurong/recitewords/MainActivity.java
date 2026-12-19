package com.chenyurong.recitewords;

import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private final ExecutorService translatePool = Executors.newFixedThreadPool(3);

    private class NativeTranslateBridge {
        @JavascriptInterface
        public void fetchYoudaoJsonApi(final String reqId, final String query) {
            translatePool.execute(() -> {
                String json = "";
                try {
                    String encoded = URLEncoder.encode(query == null ? "" : query, "UTF-8");
                    json = httpGet("https://dict.youdao.com/jsonapi_s?doctype=json&jsonversion=4&q=" + encoded, 3500);
                } catch (Exception ignored) { }
                deliverResult(reqId, json);
            });
        }

        @JavascriptInterface
        public void fetchYoudaoMobile(final String reqId, final String query, final String dirType) {
            translatePool.execute(() -> {
                String html = "";
                try {
                    String safeType = "ZH_CN2EN".equals(dirType) ? "ZH_CN2EN" : "EN2ZH_CN";
                    String body = "inputtext=" + URLEncoder.encode(query == null ? "" : query, "UTF-8") + "&type=" + safeType;
                    html = httpPostForm("https://m.youdao.com/translate", body, 4000);
                } catch (Exception ignored) { }
                deliverResult(reqId, html);
            });
        }

        @JavascriptInterface
        public void fetchBaiduSug(final String reqId, final String query) {
            translatePool.execute(() -> {
                String json = "";
                try {
                    String encoded = URLEncoder.encode(query == null ? "" : query, "UTF-8");
                    json = httpGet("https://fanyi.baidu.com/sug?kw=" + encoded, 3000);
                } catch (Exception ignored) { }
                deliverResult(reqId, json);
            });
        }

        private void deliverResult(final String reqId, final String payload) {
            if (bridge == null || bridge.getWebView() == null) return;
            final String safeId = JSONObject.quote(reqId == null ? "" : reqId);
            final String safePayload = JSONObject.quote(payload == null ? "" : payload);
            final String js = "window.__onAndroidNativeTranslate&&window.__onAndroidNativeTranslate(" + safeId + "," + safePayload + ");";
            bridge.getWebView().post(() -> {
                if (bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(js, null);
                }
            });
        }
    }

    private static String httpGet(String urlStr, int timeoutMs) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        try {
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(timeoutMs);
            conn.setReadTimeout(timeoutMs);
            conn.setRequestProperty("User-Agent", "Mozilla/5.0");
            if (conn.getResponseCode() != 200) return "";
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) sb.append(line).append('\n');
                return sb.toString();
            }
        } finally {
            conn.disconnect();
        }
    }

    private static String httpPostForm(String urlStr, String formBody, int timeoutMs) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        try {
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setConnectTimeout(timeoutMs);
            conn.setReadTimeout(timeoutMs);
            conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
            conn.setRequestProperty("User-Agent", "Mozilla/5.0");
            byte[] bytes = formBody.getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }
            if (conn.getResponseCode() != 200) return "";
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) sb.append(line).append('\n');
                return sb.toString();
            }
        } finally {
            conn.disconnect();
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Optimize Android WebView rendering & scrolling smoothness
        if (bridge != null && bridge.getWebView() != null) {
            WebView webView = bridge.getWebView();
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            webView.addJavascriptInterface(new NativeTranslateBridge(), "AndroidNativeTranslate");

            WebSettings settings = webView.getSettings();
            if (settings != null) {
                settings.setCacheMode(WebSettings.LOAD_DEFAULT);
                settings.setDomStorageEnabled(true);
                settings.setDatabaseEnabled(true);
                settings.setMediaPlaybackRequiresUserGesture(false);
                settings.setTextZoom(100);
            }
        }

        // Delegate Android hardware/gesture back to SPA navigation first
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(
                        "(function(){return typeof window.handleAndroidBackPress==='function'?!!window.handleAndroidBackPress():false;})()",
                        result -> {
                            if (!"true".equals(result)) {
                                moveTaskToBack(true);
                            }
                        }
                    );
                } else {
                    moveTaskToBack(true);
                }
            }
        });
    }

    @Override
    public void onDestroy() {
        translatePool.shutdownNow();
        super.onDestroy();
    }
}
