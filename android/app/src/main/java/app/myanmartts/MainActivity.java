package app.myanmartts;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {

    private static final int SCREEN_START = 0;
    private static final int SCREEN_AUTH = 1;
    private static final int SCREEN_HOME = 2;
    private static final int SCREEN_PAY = 3;
    private static final int SCREEN_SETTINGS = 4;
    private static final int SCREEN_DOCS = 5;
    private static final int SCREEN_ABOUT = 6;

    private static final String PREFS = "myanmar_tts";
    private static final String NARA_MODEL_URL = "https://huggingface.co/YeeNyunn/nara-mini-v1";
    private static final String KEY_STARTED = "started";
    private static final String KEY_THEME = "theme";
    private static final String KEY_LANG = "lang";
    private static final String KEY_SCALE = "scale";
    private static final String KEY_TTS_URL = "tts_url";

    private static final Map<String, String[]> TEXT = new HashMap<>();

    static {
        String[] keys = {
                "app", "tagline", "start", "sign_in", "register", "verify", "email", "password",
                "code", "resend", "home", "speak", "stop", "enter_text", "voice_missing",
                "pay", "settings", "docs", "about", "theme", "dark", "light", "language",
                "text_size", "small", "normal", "large", "sign_out", "account", "status",
                "expiry", "amount", "username", "login_gmail", "admin_free", "active", "pending",
                "need_pay", "version", "server", "health", "request_sent", "i_paid", "qr_hint",
                "tts_title", "tts_ready", "tts_missing", "chars", "history", "loading",
                "not_signed_in", "welcome", "network_error", "features",
                "engine", "system_voice", "nara", "voice", "nara_off", "generating", "play",
                "model", "hf_open", "license", "nara_note", "tts_server", "tts_server_hint",
                "save", "saved"
        };
        String[][] values = {
                {"မြန်မာ TTS", "Myanmar TTS"},
                {"မြန်မာစာကို အသံဖြင့် ဖတ်ပေးတဲ့ အက်ပ်", "Myanmar text-to-speech"},
                {"စတင်ရန်", "Get Started"},
                {"ဝင်ရောက်ရန်", "Sign in"},
                {"အကောင့်ဖွင့်ရန်", "Register"},
                {"အတည်ပြုရန်", "Verify"},
                {"အီးမေးလ်", "Email"},
                {"စကားဝှက်", "Password"},
                {"ကုဒ် ၆ လုံး", "6-digit code"},
                {"ကုဒ် ပြန်ပို့", "Resend code"},
                {"ပင်မ", "Home"},
                {"ဖတ်ပြရန်", "Speak"},
                {"ရပ်ရန်", "Stop"},
                {"စာသား ရိုက်ထည့်ပါ…", "Type your text…"},
                {"မြန်မာ အသံ မရနိုင်ပါ — ဆက်တင် > Text-to-speech မှာ ဒေါင်းလုဒ် လုပ်ပါ။",
                        "Myanmar voice not installed — add it in system Text-to-speech settings."},
                {"ငွေပေးချေ", "Payment"},
                {"ဆက်တင်", "Settings"},
                {"လမ်းညွှန်", "Docs"},
                {"အကြောင်း", "About"},
                {"အပြင်အဆင်", "Theme"},
                {"အမှောင်", "Dark"},
                {"အလင်း", "Light"},
                {"ဘာသာစကား", "Language"},
                {"စာလုံးအရွယ်", "Text size"},
                {"သေး", "Small"},
                {"ပုံမှန်", "Normal"},
                {"ကြီး", "Large"},
                {"ထွက်ရန်", "Sign out"},
                {"အကောင့်", "Account"},
                {"အခြေအနေ", "Status"},
                {"သက်တမ်း", "Valid until"},
                {"ပမာဏ", "Amount"},
                {"Username", "Username"},
                {"Login Gmail", "Login Gmail"},
                {"✅ Admin · အခမဲ့", "✅ Admin · free"},
                {"✅ အသုံးပြုခွင့် ရှိသည်", "✅ Active"},
                {"⏳ အတည်ပြုချက် စောင့်နေသည်", "⏳ Pending approval"},
                {"💳 ငွေပေးချေရန် လိုသည်", "💳 Payment required"},
                {"ဗားရှင်း", "Version"},
                {"ဆာဗာ", "Server"},
                {"ဆာဗာ အခြေအနေ", "Server status"},
                {"တောင်းဆိုမှု ပို့ပြီးပါပြီ။ Admin အတည်ပြုချက် စောင့်ပါ။",
                        "Request sent. Wait for admin approval."},
                {"✅ ငွေလွှဲပြီးပါပြီ", "✅ I have paid"},
                {"QR ကို scan ပြီး ငွေလွှဲပါ။", "Scan the QR and transfer."},
                {"အသံ ဖတ်ခြင်း", "Text to speech"},
                {"မြန်မာ အသံ အသင့် ဖြစ်နေသည်", "Myanmar voice ready"},
                {"မြန်မာ အသံ မရှိပါ", "Myanmar voice missing"},
                {"စာလုံး", "characters"},
                {"မှတ်တမ်း", "History"},
                {"တင်နေသည်…", "Loading…"},
                {"အကောင့် မဝင်ထားပါ", "Not signed in"},
                {"ကြိုဆိုပါတယ်", "Welcome"},
                {"ကွန်ရက် ချိတ်ဆက်မှု မအောင်မြင်ပါ။", "Network error."},
                {"အင်္ဂါရပ်များ", "Features"},
                {"အသံ အင်ဂျင်", "Engine"},
                {"စက် အသံ", "Device"},
                {"Nara Mini v1", "Nara Mini v1"},
                {"အသံ", "Voice"},
                {"Nara ဆာဗာ မချိတ်ထားပါ — TTS_API_URL ကို ချိတ်ပါ။",
                        "Nara server not connected — set TTS_API_URL."},
                {"ဖန်တီးနေသည်…", "Generating…"},
                {"တီးမည်", "Play"},
                {"မော်ဒယ်", "Model"},
                {"Hugging Face မှာ ကြည့်ရန်", "Open on Hugging Face"},
                {"လိုင်စင်", "License"},
                {"Kokoro-based · မြန်မာ + English · အသံ ၄ မျိုး",
                        "Kokoro-based · Burmese + English · 4 voices"},
                {"Nara TTS ဆာဗာ", "Nara TTS server"},
                {"https://… (myanmar-tts serve)", "https://… (myanmar-tts serve)"},
                {"သိမ်းမည်", "Save"},
                {"သိမ်းပြီးပါပြီ", "Saved"},
        };
        for (int i = 0; i < keys.length; i++) TEXT.put(keys[i], values[i]);
    }
    private Api api;
    private SharedPreferences prefs;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean myanmarVoice = false;
    private MediaPlayer player;
    private boolean naraConfigured = false;
    private boolean naraChecked = false;
    private String ttsMode = "system";
    private String naraVoice = "shoon";
    private String ttsUrl = "";
    private final List<String[]> naraVoices = new ArrayList<>();

    private LinearLayout content;
    private LinearLayout nav;
    private FrameLayout busyLayer;
    private JSONObject user;
    private String lastEmail = "";
    private int authTab = 0;
    private int screen = SCREEN_START;
    private String lang = "mm";
    private boolean darkTheme = true;
    private float scale = 1f;

    private int BG, CARD, FIELD, LINE, TEXT_COLOR, MUTED, ACCENT, OK, WARN, BAD, GHOST;

    private final ExecutorService pool = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());

    private interface Ok {
        void run(JSONObject data);
    }

    private interface Err {
        void run(String message);
    }

    private interface IntCallback {
        void run(int index);
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        lang = prefs.getString(KEY_LANG, "mm");
        darkTheme = prefs.getBoolean(KEY_THEME, true);
        scale = prefs.getFloat(KEY_SCALE, 1f);
        ttsUrl = prefs.getString(KEY_TTS_URL, "");
        api = new Api(BuildConfig.DEFAULT_SERVER_URL);
        applyPalette();
        startTts();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(16), dp(18), dp(16), dp(28));
        scroll.addView(content, new ScrollView.LayoutParams(-1, -2));
        column.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1f));

        nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setBackgroundColor(darkTheme ? Color.parseColor("#0B0714") : Color.WHITE);
        nav.setVisibility(View.GONE);
        column.addView(nav, new LinearLayout.LayoutParams(-1, dp(58)));

        root.addView(column, new FrameLayout.LayoutParams(-1, -1));

        busyLayer = new FrameLayout(this);
        busyLayer.setBackgroundColor(darkTheme ? Color.parseColor("#B307050F") : Color.parseColor("#B3FFFFFF"));
        busyLayer.setClickable(true);
        ProgressBar spinner = new ProgressBar(this);
        busyLayer.addView(spinner, new FrameLayout.LayoutParams(dp(44), dp(44), Gravity.CENTER));
        busyLayer.setVisibility(View.GONE);
        root.addView(busyLayer, new FrameLayout.LayoutParams(-1, -1));

        setContentView(root);
        route();
    }

    private void route() {
        if (!prefs.getBoolean(KEY_STARTED, false)) {
            showStart();
            return;
        }
        call("GET", "/api/auth/me", null,
                data -> {
                    JSONObject me = data.optJSONObject("user");
                    if (me == null) {
                        showAuth();
                    } else {
                        user = me;
                        showHome();
                    }
                },
                message -> showAuth());
    }

    private void startTts() {
        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (!ttsReady) return;
            int result = tts.setLanguage(new Locale("my", "MM"));
            myanmarVoice = result != TextToSpeech.LANG_MISSING_DATA
                    && result != TextToSpeech.LANG_NOT_SUPPORTED;
            if (screen == SCREEN_HOME) showHome();
        });
    }

    private void speak(String text) {
        if (!ttsReady) {
            toast(t("voice_missing"));
            return;
        }
        if (!myanmarVoice) tts.setLanguage(Locale.getDefault());
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "mm-tts");
    }
    private void showStart() {
        screen = SCREEN_START;
        nav.setVisibility(View.GONE);
        content.removeAllViews();

        TextView logo = text("🔊", 44, ACCENT);
        logo.setGravity(Gravity.CENTER);
        content.addView(logo);

        TextView title = text(t("app"), 26, TEXT_COLOR);
        title.setTypeface(null, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        content.addView(title);

        TextView tag = text(t("tagline"), 14, MUTED);
        tag.setGravity(Gravity.CENTER);
        tag.setPadding(0, dp(8), 0, dp(18));
        content.addView(tag);

        LinearLayout card = card();
        card.addView(bullet("🗣️", t("speak"), t("enter_text")));
        card.addView(bullet("🔐", t("sign_in"), t("register") + " · " + t("verify")));
        card.addView(bullet("💳", t("pay"), t("qr_hint")));
        content.addView(card);

        Button start = button(t("start"), true);
        start.setOnClickListener(v -> {
            prefs.edit().putBoolean(KEY_STARTED, true).apply();
            showAuth();
        });
        content.addView(start);
    }

    private View bullet(String icon, String title, String body) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(10), 0, dp(10));
        TextView iconView = text(icon, 18, ACCENT);
        LinearLayout texts = column();
        TextView head = text(title, 14, TEXT_COLOR);
        head.setTypeface(null, Typeface.BOLD);
        texts.addView(head);
        texts.addView(text(body, 12, MUTED));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1f);
        lp.leftMargin = dp(12);
        row.addView(iconView, new LinearLayout.LayoutParams(-2, -2));
        row.addView(texts, lp);
        return row;
    }

    private void showAuth() {
        screen = SCREEN_AUTH;
        user = null;
        nav.setVisibility(View.GONE);
        content.removeAllViews();
        content.addView(brand());
        content.addView(heading(t("sign_in")));

        LinearLayout card = card();
        LinearLayout tabs = new LinearLayout(this);
        tabs.setOrientation(LinearLayout.HORIZONTAL);
        String[] labels = {t("sign_in"), t("register"), t("verify")};
        for (int i = 0; i < labels.length; i++) {
            final int index = i;
            TextView chip = chip(labels[i], authTab == i);
            chip.setOnClickListener(v -> {
                authTab = index;
                showAuth();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(42), 1f);
            lp.rightMargin = dp(6);
            tabs.addView(chip, lp);
        }
        card.addView(tabs);
        card.addView(authTab == 0 ? signInForm() : authTab == 1 ? registerForm() : verifyForm());
        content.addView(card);
    }

    private View signInForm() {
        LinearLayout form = column();
        EditText email = input(t("email"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password = input(t("password"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        TextView msg = message();
        Button submit = button(t("sign_in"), true);
        form.addView(email);
        form.addView(password);
        form.addView(submit);
        form.addView(msg);
        submit.setOnClickListener(v -> {
            String mail = value(email);
            String pass = value(password);
            if (mail.isEmpty() || pass.isEmpty()) {
                setMessage(msg, t("email") + " / " + t("password"), BAD);
                return;
            }
            JSONObject body = new JSONObject();
            put(body, "email", mail);
            put(body, "password", pass);
            setEnabled(submit, false);
            call("POST", "/api/auth/login", body,
                    data -> {
                        setEnabled(submit, true);
                        user = data.optJSONObject("user");
                        if (user == null) setMessage(msg, t("not_signed_in"), BAD);
                        else showHome();
                    },
                    error -> {
                        setEnabled(submit, true);
                        setMessage(msg, error, BAD);
                    });
        });
        return form;
    }

    private View registerForm() {
        LinearLayout form = column();
        EditText email = input(t("email"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password = input(t("password"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        TextView msg = message();
        Button submit = button(t("register"), true);
        form.addView(email);
        form.addView(password);
        form.addView(submit);
        form.addView(msg);
        submit.setOnClickListener(v -> {
            String mail = value(email);
            String pass = value(password);
            if (mail.isEmpty() || pass.length() < 8) {
                setMessage(msg, t("password") + " ≥ 8", BAD);
                return;
            }
            JSONObject body = new JSONObject();
            put(body, "email", mail);
            put(body, "password", pass);
            setEnabled(submit, false);
            call("POST", "/api/auth/register", body,
                    data -> {
                        setEnabled(submit, true);
                        lastEmail = mail;
                        authTab = 2;
                        showAuth();
                    },
                    error -> {
                        setEnabled(submit, true);
                        setMessage(msg, error, BAD);
                    });
        });
        return form;
    }

    private View verifyForm() {
        LinearLayout form = column();
        EditText email = input(t("email"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        email.setText(lastEmail);
        EditText code = input(t("code"), InputType.TYPE_CLASS_NUMBER);
        TextView msg = message();
        Button submit = button(t("verify"), true);
        Button resend = button(t("resend"), false);
        form.addView(email);
        form.addView(code);
        form.addView(submit);
        form.addView(resend);
        form.addView(msg);
        submit.setOnClickListener(v -> {
            JSONObject body = new JSONObject();
            put(body, "email", value(email));
            put(body, "code", value(code));
            setEnabled(submit, false);
            call("POST", "/api/auth/verify", body,
                    data -> {
                        setEnabled(submit, true);
                        user = data.optJSONObject("user");
                        if (user == null) setMessage(msg, t("verify"), BAD);
                        else showHome();
                    },
                    error -> {
                        setEnabled(submit, true);
                        setMessage(msg, error, BAD);
                    });
        });
        resend.setOnClickListener(v -> {
            JSONObject body = new JSONObject();
            put(body, "email", value(email));
            call("POST", "/api/auth/resend", body,
                    data -> setMessage(msg, t("resend") + " ✓", OK),
                    error -> setMessage(msg, error, BAD));
        });
        return form;
    }
    private void showHome() {
        screen = SCREEN_HOME;
        nav.setVisibility(View.VISIBLE);
        buildNav(0);
        if (!naraConfigured && !naraChecked) {
            naraChecked = true;
            loadTtsEngines();
        }
        content.removeAllViews();
        content.addView(brand());
        content.addView(heading(t("home")));

        LinearLayout card = card();
        card.addView(row(t("account"), user == null ? "-" : user.optString("email", "-")));
        card.addView(rowPill(t("status"), statusLabel(), isFree() ? OK : WARN));
        card.addView(row(t("expiry"), isAdmin() ? "∞" : untilText()));
        content.addView(card);

        LinearLayout ttsCard = card();
        ttsCard.addView(text(t("tts_title"), 13, MUTED));
        TextView voice = text(myanmarVoice ? t("tts_ready") : t("tts_missing"), 12, myanmarVoice ? OK : WARN);
        voice.setPadding(0, dp(4), 0, dp(8));
        ttsCard.addView(voice);

        ttsCard.addView(text(t("engine"), 13, MUTED));
        ttsCard.addView(engineRow());
        if ("nara".equals(ttsMode)) {
            ttsCard.addView(row(t("model"), "YeeNyunn/nara-mini-v1"));
            ttsCard.addView(row(t("license"), "Apache-2.0"));

            TextView note = text(t("nara_note"), 12, MUTED);
            note.setPadding(0, dp(2), 0, dp(4));
            ttsCard.addView(note);

            Button hf = button("🤗 " + t("hf_open"), false);
            hf.setOnClickListener(v -> openUrl(NARA_MODEL_URL));
            ttsCard.addView(hf);

            if (naraConfigured) {
                ttsCard.addView(text(t("voice"), 13, MUTED));
                ttsCard.addView(voiceRow());
            } else {
                TextView off = text(t("nara_off"), 12, WARN);
                off.setPadding(0, dp(8), 0, 0);
                ttsCard.addView(off);
            }
        }

        EditText field = input(t("enter_text"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        field.setSingleLine(false);
        field.setMinLines(4);
        field.setGravity(Gravity.TOP);
        ttsCard.addView(field);

        final TextView counter = text("0 " + t("chars"), 11, MUTED);
        counter.setPadding(0, dp(6), 0, 0);
        ttsCard.addView(counter);
        field.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }

            public void afterTextChanged(Editable s) {
                counter.setText(s.length() + " " + t("chars"));
            }
        });

        Button speak = button("🔊 " + t("speak"), true);
        speak.setOnClickListener(v -> {
            String typed = value(field);
            if (typed.isEmpty()) return;
            if ("nara".equals(ttsMode)) speakNara(typed);
            else speak(typed);
        });
        ttsCard.addView(speak);

        Button stop = button("⏹ " + t("stop"), false);
        stop.setOnClickListener(v -> stopAudio());
        ttsCard.addView(stop);
        content.addView(ttsCard);

        if (!isFree()) {
            Button pay = button("💳 " + t("pay"), true);
            pay.setOnClickListener(v -> showPay());
            content.addView(pay);
        }

        Button out = button(t("sign_out"), false);
        out.setOnClickListener(v -> signOut());
        content.addView(out);
    }

    private View engineRow() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(8), 0, 0);
        String[][] options = {{"system", "🔊 " + t("system_voice")}, {"nara", "🧠 " + t("nara")}};
        for (String[] option : options) {
            TextView chip = chip(option[1], option[0].equals(ttsMode));
            chip.setOnClickListener(v -> {
                ttsMode = option[0];
                showHome();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(44), 1f);
            lp.rightMargin = dp(6);
            row.addView(chip, lp);
        }
        return row;
    }

    private View voiceRow() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(8), 0, 0);
        if (naraVoices.isEmpty()) {
            naraVoices.add(new String[]{"shoon", "Shoon"});
            naraVoices.add(new String[]{"thazin", "Thazin"});
            naraVoices.add(new String[]{"ko-banyar", "Ko Banyar"});
            naraVoices.add(new String[]{"htet-myat", "Htet Myat"});
        }
        for (int i = 0; i < naraVoices.size(); i++) {
            String[] item = naraVoices.get(i);
            TextView chip = chip(item[1], item[0].equals(naraVoice));
            chip.setOnClickListener(v -> {
                naraVoice = item[0];
                showHome();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(42), 1f);
            lp.rightMargin = dp(6);
            row.addView(chip, lp);
        }
        return row;
    }

    private void loadTtsEngines() {
        if (ttsUrl == null || ttsUrl.isEmpty()) {
            naraConfigured = false;
            return;
        }
        final String url = ttsUrl.replaceAll("/+$", "") + "/v1/engines";
        pool.execute(() -> {
            try {
                JSONObject data = api.getUrl(url);
                ui.post(() -> {
                    applyEngines(data);
                    if (screen == SCREEN_HOME) showHome();
                    else if (screen == SCREEN_SETTINGS) showSettings();
                });
            } catch (Exception error) {
                ui.post(() -> {
                    naraConfigured = false;
                    if (screen == SCREEN_HOME) showHome();
                });
            }
        });
    }

    private void applyEngines(JSONObject data) {
        naraConfigured = true;
        JSONArray engines = data.optJSONArray("engines");
        naraVoices.clear();
        if (engines != null) {
            for (int i = 0; i < engines.length(); i++) {
                JSONObject engine = engines.optJSONObject(i);
                if (engine == null || !"nara".equals(engine.optString("id"))) continue;
                JSONArray voices = engine.optJSONArray("voices");
                if (voices == null) continue;
                for (int j = 0; j < voices.length(); j++) {
                    JSONObject voice = voices.optJSONObject(j);
                    if (voice == null) continue;
                    naraVoices.add(new String[]{voice.optString("id"), voice.optString("label")});
                }
            }
        }
    }

    private void speakNara(String text) {
        if (!naraConfigured) {
            toast(t("nara_off"));
            return;
        }
        stopAudio();
        toast(t("generating"));
        JSONObject body = new JSONObject();
        put(body, "text", text);
        put(body, "engine", "nara");
        put(body, "voice", naraVoice);
        final String url = ttsUrl.replaceAll("/+$", "") + "/v1/synthesize";
        setBusy(true);
        pool.execute(() -> {
            try {
                byte[] audio = api.postUrl(url, body);
                File file = new File(getCacheDir(), "nara.wav");
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(audio);
                }
                ui.post(() -> {
                    setBusy(false);
                    play(file);
                });
            } catch (Exception error) {
                String message = error.getMessage() == null ? t("network_error") : error.getMessage();
                ui.post(() -> {
                    setBusy(false);
                    toast(message);
                });
            }
        });
    }

    private void play(File file) {
        try {
            player = new MediaPlayer();
            player.setDataSource(file.getAbsolutePath());
            player.setOnCompletionListener(mp -> stopAudio());
            player.prepare();
            player.start();
        } catch (Exception error) {
            toast(t("nara_off"));
        }
    }

    private void stopAudio() {
        if (tts != null) tts.stop();
        if (player != null) {
            try {
                player.stop();
            } catch (Exception ignored) {
            }
            player.release();
            player = null;
        }
    }

    private void showPay() {
        screen = SCREEN_PAY;
        buildNav(1);
        content.removeAllViews();
        content.addView(brand());
        content.addView(heading("💳 " + t("pay")));
        LinearLayout card = card();
        card.addView(text(t("loading"), 13, MUTED));
        content.addView(card);
        call("GET", "/api/payment", null,
                this::renderPay,
                error -> {
                    content.removeAllViews();
                    content.addView(brand());
                    content.addView(heading("💳 " + t("pay")));
                    LinearLayout box = card();
                    box.addView(text(error, 13, BAD));
                    content.addView(box);
                });
    }

    private void renderPay(JSONObject data) {
        content.removeAllViews();
        content.addView(brand());
        content.addView(heading("💳 " + t("pay")));

        LinearLayout card = card();
        String qr = data.optString("qr", "");
        if (!qr.isEmpty()) {
            ImageView view = new ImageView(this);
            view.setAdjustViewBounds(true);
            view.setScaleType(ImageView.ScaleType.FIT_CENTER);
            view.setBackground(box(Color.WHITE, dp(12), Color.TRANSPARENT));
            view.setPadding(dp(10), dp(10), dp(10), dp(10));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(230));
            lp.bottomMargin = dp(14);
            card.addView(view, lp);
            loadImage(qr, view);
        }
        card.addView(row(t("username"), data.optString("payee", "-")));
        card.addView(row(t("login_gmail"), user == null ? "-" : user.optString("email", "-")));

        String planId = null;
        JSONArray plans = data.optJSONArray("plans");
        if (plans != null && plans.length() > 0) {
            JSONObject plan = plans.optJSONObject(0);
            planId = plan.optString("id", null);
            card.addView(row(t("amount"), money(plan.optLong("amount", 0))));
        }
        content.addView(card);

        TextView msg = message();
        if (planId != null) {
            final String chosen = planId;
            Button submit = button(t("i_paid"), true);
            content.addView(submit);
            submit.setOnClickListener(v -> {
                JSONObject body = new JSONObject();
                put(body, "plan", chosen);
                setEnabled(submit, false);
                call("POST", "/api/payment", body,
                        result -> {
                            setEnabled(submit, true);
                            setMessage(msg, t("request_sent"), OK);
                        },
                        error -> {
                            setEnabled(submit, true);
                            setMessage(msg, error, BAD);
                        });
            });
        }
        content.addView(msg);

        JSONArray payments = data.optJSONArray("payments");
        if (payments != null && payments.length() > 0) {
            LinearLayout history = card();
            history.addView(text(t("history"), 13, MUTED));
            for (int i = 0; i < payments.length(); i++) {
                JSONObject payment = payments.optJSONObject(i);
                if (payment == null) continue;
                String date = new SimpleDateFormat("yyyy-MM-dd", Locale.US)
                        .format(new Date(payment.optLong("created_at", 0) * 1000L));
                history.addView(row(date, money(payment.optLong("amount", 0)) + " · " + payment.optString("status", "-")));
            }
            content.addView(history);
        }
    }
    private void showSettings() {
        screen = SCREEN_SETTINGS;
        buildNav(2);
        content.removeAllViews();
        content.addView(brand());
        content.addView(heading("⚙️ " + t("settings")));

        LinearLayout card = card();
        card.addView(text(t("theme"), 13, MUTED));
        card.addView(segmented(new String[]{t("dark"), t("light")}, darkTheme ? 0 : 1, index -> {
            darkTheme = index == 0;
            prefs.edit().putBoolean(KEY_THEME, darkTheme).apply();
            recreateUi();
        }));
        content.addView(card);

        LinearLayout langCard = card();
        langCard.addView(text(t("language"), 13, MUTED));
        langCard.addView(segmented(new String[]{"မြန်မာ", "English"}, "mm".equals(lang) ? 0 : 1, index -> {
            lang = index == 0 ? "mm" : "en";
            prefs.edit().putString(KEY_LANG, lang).apply();
            recreateUi();
        }));
        content.addView(langCard);

        LinearLayout sizeCard = card();
        sizeCard.addView(text(t("text_size"), 13, MUTED));
        sizeCard.addView(segmented(new String[]{t("small"), t("normal"), t("large")}, scaleIndex(), index -> {
            scale = index == 0 ? 0.88f : index == 1 ? 1f : 1.16f;
            prefs.edit().putFloat(KEY_SCALE, scale).apply();
            recreateUi();
        }));
        content.addView(sizeCard);

        LinearLayout serverCard = card();
        serverCard.addView(text(t("tts_server"), 13, MUTED));
        final EditText serverField = input(t("tts_server_hint"),
                InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        serverField.setText(ttsUrl);
        serverCard.addView(serverField);
        final TextView serverMsg = message();
        Button save = button(t("save"), false);
        save.setOnClickListener(v -> {
            ttsUrl = value(serverField);
            prefs.edit().putString(KEY_TTS_URL, ttsUrl).apply();
            naraConfigured = false;
            naraChecked = false;
            setMessage(serverMsg, t("saved"), OK);
            loadTtsEngines();
        });
        serverCard.addView(save);
        serverCard.addView(serverMsg);
        content.addView(serverCard);

        LinearLayout ttsCard = card();
        ttsCard.addView(text(t("tts_title"), 13, MUTED));
        ttsCard.addView(text(myanmarVoice ? t("tts_ready") : t("tts_missing"), 12, myanmarVoice ? OK : WARN));
        content.addView(ttsCard);
    }

    private int scaleIndex() {
        if (scale < 0.95f) return 0;
        if (scale > 1.05f) return 2;
        return 1;
    }

    private View segmented(String[] options, int selected, IntCallback callback) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(10), 0, 0);
        for (int i = 0; i < options.length; i++) {
            final int index = i;
            TextView chip = chip(options[i], index == selected);
            chip.setOnClickListener(v -> callback.run(index));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(44), 1f);
            lp.rightMargin = dp(6);
            row.addView(chip, lp);
        }
        return row;
    }

    private void showDocs() {
        screen = SCREEN_DOCS;
        buildNav(3);
        content.removeAllViews();
        content.addView(brand());
        content.addView(heading("📄 " + t("docs")));

        boolean mm = "mm".equals(lang);
        String[] titles = mm
                ? new String[]{"၁။ အကောင့်ဖွင့်ခြင်း", "၂။ ငွေပေးချေခြင်း", "၃။ အသံဖတ်ခြင်း", "၄။ ဆက်တင်", "၅။ အကူအညီ"}
                : new String[]{"1. Create an account", "2. Payment", "3. Speaking text", "4. Settings", "5. Support"};
        String[] bodies = mm
                ? new String[]{
                "Gmail လိပ်စာဖြင့် အကောင့်ဖွင့်ပါ။ ကုဒ် ၆ လုံး ရောက်လာပြီး အတည်ပြုပါ။ Admin အတည်ပြုပြီးရင် အသုံးပြုနိုင်ပါမယ်။",
                "KPay QR ကို scan ပြီး ပမာဏ လွှဲပါ။ ပြီးရင် \"ငွေလွှဲပြီးပါပြီ\" ကို နှိပ်ပါ။ Admin အတည်ပြုပြီးရင် သက်တမ်း တိုးပါမယ်။",
                "ပင်မ စာမျက်နှာမှာ မြန်မာစာ ရိုက်ထည့်ပြီး \"ဖတ်ပြရန်\" ကို နှိပ်ပါ။ ဖုန်းမှာ မြန်မာ အသံ မရှိရင် Android Settings > Text-to-speech မှာ ဒေါင်းလုဒ် လုပ်ပါ။",
                "အပြင်အဆင် (အမှောင်/အလင်း)၊ ဘာသာစကား (မြန်မာ/English)၊ စာလုံးအရွယ် ကို ရွေးနိုင်ပါတယ်။",
                "ပြဿနာ တွေ့ရင် Telegram bot @TTS_App_Accepbot မှာ ဆက်သွယ်ပါ။"}
                : new String[]{
                "Register with a Gmail address, then confirm the 6-digit code. Access opens after admin approval.",
                "Scan the KPay QR, transfer the amount, then tap \"I have paid\". Admin approval extends your access.",
                "On Home, type Myanmar text and tap Speak. If no Myanmar voice is installed, download one in Android Settings > Text-to-speech.",
                "Choose theme (dark/light), language (Myanmar/English) and text size.",
                "Contact the Telegram bot @TTS_App_Accepbot for help."};

        for (int i = 0; i < titles.length; i++) {
            LinearLayout card = card();
            TextView head = text(titles[i], 14, TEXT_COLOR);
            head.setTypeface(null, Typeface.BOLD);
            card.addView(head);
            TextView body = text(bodies[i], 13, MUTED);
            body.setPadding(0, dp(6), 0, 0);
            card.addView(body);
            content.addView(card);
        }
    }

    private void showAbout() {
        screen = SCREEN_ABOUT;
        buildNav(4);
        content.removeAllViews();
        content.addView(brand());
        content.addView(heading("ℹ️ " + t("about")));

        LinearLayout card = card();
        card.addView(row(t("app"), "Myanmar TTS"));
        card.addView(row(t("version"), BuildConfig.VERSION_NAME));
        card.addView(row(t("server"), "tts.amkyaw-dev.workers.dev"));
        card.addView(row(t("account"), user == null ? t("not_signed_in") : user.optString("email", "-")));
        card.addView(rowPill(t("status"), statusLabel(), isFree() ? OK : WARN));
        content.addView(card);

        LinearLayout health = card();
        health.addView(text(t("health"), 13, MUTED));
        final TextView healthValue = text(t("loading"), 12, MUTED);
        healthValue.setPadding(0, dp(6), 0, 0);
        health.addView(healthValue);
        content.addView(health);
        call("GET", "/api/health", null,
                data -> setMessage(healthValue,
                        "D1 " + (data.optBoolean("db") ? "✓" : "✗")
                                + " · Telegram " + (data.optBoolean("telegram") ? "✓" : "✗")
                                + " · Mail " + (data.optBoolean("mail") ? "✓" : "✗"), OK),
                error -> setMessage(healthValue, error, BAD));

        TextView credit = text("Cloudflare Workers · D1 · KV", 11, MUTED);
        credit.setGravity(Gravity.CENTER);
        credit.setPadding(0, dp(18), 0, 0);
        content.addView(credit);

        if (user != null) {
            Button out = button(t("sign_out"), false);
            out.setOnClickListener(v -> signOut());
            content.addView(out);
        }
    }

    private void signOut() {
        call("POST", "/api/auth/logout", new JSONObject(),
                data -> showAuth(),
                error -> showAuth());
    }

    private void buildNav(int active) {
        nav.removeAllViews();
        String[][] items = {
                {"🏠", t("home")},
                {"💳", t("pay")},
                {"⚙️", t("settings")},
                {"📄", t("docs")},
                {"ℹ️", t("about")},
        };
        for (int i = 0; i < items.length; i++) {
            final int index = i;
            LinearLayout item = column();
            item.setGravity(Gravity.CENTER);
            item.setPadding(0, dp(6), 0, dp(6));
            TextView icon = text(items[i][0], 17, index == active ? ACCENT : MUTED);
            icon.setGravity(Gravity.CENTER);
            TextView label = text(items[i][1], 10, index == active ? TEXT_COLOR : MUTED);
            label.setGravity(Gravity.CENTER);
            item.addView(icon);
            item.addView(label);
            item.setOnClickListener(v -> {
                if (index == 0) showHome();
                else if (index == 1) showPay();
                else if (index == 2) showSettings();
                else if (index == 3) showDocs();
                else showAbout();
            });
            nav.addView(item, new LinearLayout.LayoutParams(0, -1, 1f));
        }
    }

    private void recreateUi() {
        applyPalette();
        nav.setBackgroundColor(darkTheme ? Color.parseColor("#0B0714") : Color.WHITE);
        busyLayer.setBackgroundColor(darkTheme ? Color.parseColor("#B307050F") : Color.parseColor("#B3FFFFFF"));
        if (screen == SCREEN_SETTINGS) showSettings();
        else if (screen == SCREEN_HOME) showHome();
        else if (screen == SCREEN_DOCS) showDocs();
        else if (screen == SCREEN_ABOUT) showAbout();
        else if (screen == SCREEN_PAY) showPay();
        else if (screen == SCREEN_START) showStart();
        else showAuth();
    }

    private void applyPalette() {
        if (darkTheme) {
            BG = Color.parseColor("#07050F");
            CARD = Color.parseColor("#150F22");
            FIELD = Color.parseColor("#0F0A1B");
            LINE = Color.parseColor("#2A1F3D");
            TEXT_COLOR = Color.parseColor("#F5F3FF");
            MUTED = Color.parseColor("#A79AC8");
            ACCENT = Color.parseColor("#A855F7");
            GHOST = Color.parseColor("#C4B5FD");
        } else {
            BG = Color.parseColor("#F6F4FB");
            CARD = Color.parseColor("#FFFFFF");
            FIELD = Color.parseColor("#F1EDF9");
            LINE = Color.parseColor("#E2DBF2");
            TEXT_COLOR = Color.parseColor("#1B1230");
            MUTED = Color.parseColor("#6B5F8A");
            ACCENT = Color.parseColor("#7C3AED");
            GHOST = Color.parseColor("#5B21B6");
        }
        OK = Color.parseColor("#34D399");
        WARN = Color.parseColor("#F59E0B");
        BAD = Color.parseColor("#EF4444");
    }
    private boolean isAdmin() {
        return user != null && user.optBoolean("is_admin", false);
    }

    private boolean isFree() {
        return user != null && user.optBoolean("free", false);
    }

    private String statusLabel() {
        if (user == null) return "-";
        if (isAdmin()) return t("admin_free");
        if (isFree()) return t("active");
        if (!"active".equals(user.optString("status", "pending"))) return t("pending");
        return t("need_pay");
    }

    private String untilText() {
        if (user == null) return "-";
        long paidUntil = user.optLong("paid_until", 0);
        if (paidUntil <= 0) return "-";
        return new SimpleDateFormat("dd MMM yyyy", Locale.US).format(new Date(paidUntil * 1000L));
    }

    private void openUrl(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception ignored) {
        }
    }

    private void call(String method, String path, JSONObject body, Ok ok, Err err) {
        setBusy(true);
        pool.execute(() -> {
            try {
                JSONObject data = "POST".equals(method) ? api.post(path, body) : api.get(path);
                ui.post(() -> {
                    setBusy(false);
                    ok.run(data);
                });
            } catch (Exception error) {
                String message = error.getMessage() == null ? t("network_error") : error.getMessage();
                ui.post(() -> {
                    setBusy(false);
                    err.run(message);
                });
            }
        });
    }

    private void loadImage(String url, ImageView view) {
        pool.execute(() -> {
            try {
                byte[] bytes = api.bytes(url);
                Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bitmap != null) ui.post(() -> view.setImageBitmap(bitmap));
            } catch (Exception ignored) {
            }
        });
    }

    private void setBusy(boolean busy) {
        busyLayer.setVisibility(busy ? View.VISIBLE : View.GONE);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private int sp(int value) {
        return Math.max(10, Math.round(value * scale));
    }

    private GradientDrawable box(int color, int radius, int stroke) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(radius);
        if (stroke != Color.TRANSPARENT) drawable.setStroke(dp(1), stroke);
        return drawable;
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private LinearLayout card() {
        LinearLayout layout = column();
        layout.setBackground(box(CARD, dp(18), LINE));
        layout.setPadding(dp(16), dp(16), dp(16), dp(16));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(14);
        layout.setLayoutParams(lp);
        return layout;
    }

    private View brand() {
        TextView view = text("Myanmar TTS App", 14, MUTED);
        view.setTypeface(null, Typeface.BOLD);
        view.setPadding(0, 0, 0, dp(4));
        return view;
    }

    private TextView heading(String label) {
        TextView view = text(label, 21, TEXT_COLOR);
        view.setTypeface(null, Typeface.BOLD);
        view.setPadding(0, dp(6), 0, dp(6));
        return view;
    }

    private TextView text(String label, int size, int color) {
        TextView view = new TextView(this);
        view.setText(label);
        view.setTextSize(sp(size));
        view.setTextColor(color);
        view.setLineSpacing(dp(4), 1f);
        return view;
    }

    private TextView message() {
        TextView view = text("", 13, MUTED);
        view.setPadding(0, dp(12), 0, 0);
        return view;
    }

    private void setMessage(TextView view, String label, int color) {
        view.setText(label);
        view.setTextColor(color);
    }

    private void toast(String label) {
        Toast.makeText(this, label, Toast.LENGTH_LONG).show();
    }

    private EditText input(String hint, int type) {
        EditText view = new EditText(this);
        view.setHint(hint);
        view.setInputType(type);
        view.setTextSize(sp(15));
        view.setTextColor(TEXT_COLOR);
        view.setHintTextColor(MUTED);
        view.setBackground(box(FIELD, dp(12), LINE));
        view.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(10);
        view.setLayoutParams(lp);
        return view;
    }

    private Button button(String label, boolean primary) {
        Button view = new Button(this);
        view.setText(label);
        view.setAllCaps(false);
        view.setTextSize(sp(15));
        view.setTextColor(primary ? Color.WHITE : GHOST);
        view.setBackground(primary ? gradient() : box(Color.TRANSPARENT, dp(12), LINE));
        view.setMinHeight(dp(50));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(52));
        lp.topMargin = dp(12);
        view.setLayoutParams(lp);
        return view;
    }

    private GradientDrawable gradient() {
        GradientDrawable drawable = new GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.parseColor("#7C3AED"), ACCENT});
        drawable.setCornerRadius(dp(12));
        return drawable;
    }

    private TextView chip(String label, boolean active) {
        TextView view = new TextView(this);
        view.setText(label);
        view.setTextSize(sp(13));
        view.setGravity(Gravity.CENTER);
        view.setTextColor(active ? TEXT_COLOR : MUTED);
        view.setBackground(active
                ? box(darkTheme ? Color.parseColor("#2A1B45") : Color.parseColor("#EDE7FB"), dp(11), ACCENT)
                : box(Color.TRANSPARENT, dp(11), LINE));
        return view;
    }

    private View row(String label, String value) {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.HORIZONTAL);
        layout.setPadding(0, dp(10), 0, dp(10));
        TextView key = text(label, 13, MUTED);
        TextView val = text(value, 13, TEXT_COLOR);
        val.setGravity(Gravity.END);
        layout.addView(key, new LinearLayout.LayoutParams(-2, -2));
        layout.addView(val, new LinearLayout.LayoutParams(0, -2, 1f));
        return layout;
    }

    private View rowPill(String label, String value, int color) {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.HORIZONTAL);
        layout.setPadding(0, dp(10), 0, dp(10));
        TextView key = text(label, 13, MUTED);
        TextView pill = text(value, 12, color);
        pill.setTypeface(null, Typeface.BOLD);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.argb(40, Color.red(color), Color.green(color), Color.blue(color)));
        bg.setCornerRadius(dp(20));
        pill.setBackground(bg);
        pill.setPadding(dp(12), dp(5), dp(12), dp(5));
        LinearLayout wrapper = column();
        wrapper.setGravity(Gravity.END);
        wrapper.addView(pill);
        layout.addView(key, new LinearLayout.LayoutParams(-2, -2));
        layout.addView(wrapper, new LinearLayout.LayoutParams(0, -2, 1f));
        return layout;
    }

    private String value(EditText field) {
        return field.getText().toString().trim();
    }

    private void put(JSONObject body, String key, Object value) {
        try {
            body.put(key, value);
        } catch (Exception ignored) {
        }
    }

    private void setEnabled(Button button, boolean enabled) {
        button.setEnabled(enabled);
        button.setAlpha(enabled ? 1f : 0.55f);
    }

    private String money(long amount) {
        return String.format(Locale.US, "%,d MMK", amount);
    }

    private String t(String key) {
        String[] pair = TEXT.get(key);
        if (pair == null) return key;
        return "mm".equals(lang) ? pair[0] : pair[1];
    }

    @Override
    public void onBackPressed() {
        if (screen == SCREEN_PAY || screen == SCREEN_SETTINGS || screen == SCREEN_DOCS || screen == SCREEN_ABOUT) {
            showHome();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (player != null) {
            player.release();
            player = null;
        }
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        super.onDestroy();
    }
}
