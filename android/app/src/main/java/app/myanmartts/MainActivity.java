package app.myanmartts;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private static final int FILE_CHOOSER = 1001;
    private static final String PREFS = "myanmar_tts";
    private static final String KEY_SERVER = "server";

    private WebView web;
    private LinearLayout panel;
    private EditText urlField;
    private ValueCallback<Uri[]> pendingFiles;
    private SharedPreferences prefs;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        setContentView(buildUi());
        web.loadUrl(serverUrl());
    }

    private String serverUrl() {
        return prefs.getString(KEY_SERVER, BuildConfig.DEFAULT_SERVER_URL);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private View buildUi() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0A0C11"));

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0A0C11"));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));

        TextView gear = new TextView(this);
        gear.setText("\u2699");
        gear.setTextSize(20);
        gear.setTextColor(Color.parseColor("#5B6478"));
        gear.setPadding(dp(12), dp(8), dp(12), dp(8));
        gear.setOnClickListener(v ->
                panel.setVisibility(panel.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE));
        FrameLayout.LayoutParams gearParams =
                new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        gearParams.topMargin = dp(24);
        root.addView(gear, gearParams);

        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setBackgroundColor(Color.parseColor("#12161F"));
        panel.setPadding(dp(16), dp(16), dp(16), dp(16));
        panel.setVisibility(View.GONE);

        TextView label = new TextView(this);
        label.setText("TTS server URL");
        label.setTextColor(Color.parseColor("#8B93A7"));
        label.setTextSize(12);
        label.setPadding(0, 0, 0, dp(8));

        urlField = new EditText(this);
        urlField.setSingleLine(true);
        urlField.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        urlField.setTextColor(Color.parseColor("#E9ECF2"));
        urlField.setTextSize(13);
        urlField.setText(serverUrl());

        Button save = new Button(this);
        save.setText("Load");
        save.setOnClickListener(v -> {
            String url = urlField.getText().toString().trim();
            if (!url.startsWith("http")) {
                url = "https://" + url;
            }
            if (!url.endsWith("/")) {
                url = url + "/";
            }
            prefs.edit().putString(KEY_SERVER, url).apply();
            panel.setVisibility(View.GONE);
            web.loadUrl(url);
        });

        panel.addView(label);
        panel.addView(urlField);
        panel.addView(save);

        FrameLayout.LayoutParams panelParams = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        panelParams.topMargin = dp(56);
        root.addView(panel, panelParams);

        return root;
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if ("http".equals(uri.getScheme()) || "https".equals(uri.getScheme())) {
                return false;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (Exception ignored) {
                // no activity can handle the link
            }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                panel.setVisibility(View.VISIBLE);
                Toast.makeText(MainActivity.this,
                        "Server နဲ့ မချိတ်ဆက်နိုင်ပါ — URL စစ်ဆေးပါ", Toast.LENGTH_LONG).show();
            }
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                         FileChooserParams params) {
            if (pendingFiles != null) {
                pendingFiles.onReceiveValue(null);
            }
            pendingFiles = callback;
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("audio/*");
            try {
                startActivityForResult(Intent.createChooser(intent, "Select reference audio"),
                        FILE_CHOOSER);
                return true;
            } catch (Exception exc) {
                pendingFiles = null;
                return false;
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
            if (pendingFiles != null) {
                pendingFiles.onReceiveValue(result);
                pendingFiles = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (panel.getVisibility() == View.VISIBLE) {
            panel.setVisibility(View.GONE);
            return;
        }
        if (web.canGoBack()) {
            web.goBack();
            return;
        }
        super.onBackPressed();
    }
}
