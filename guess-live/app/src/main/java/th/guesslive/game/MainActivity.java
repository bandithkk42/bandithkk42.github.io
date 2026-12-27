package th.guesslive.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * เปลือกของเกม: ช่องบนคือเกม (ไฟล์ใน assets/game) ช่องล่างที่ถูกบังไว้คือหน้าไลฟ์ TikTok ของเจ้าของเครื่อง
 * แอปนี้ไม่มีเซิร์ฟเวอร์ ไม่ส่งข้อมูลไปที่ไหน นอกจากเปิดหน้าเว็บ TikTok เหมือนเบราว์เซอร์ทั่วไป
 */
public final class MainActivity extends Activity {
    static final String TAG = "GuessLive";
    private static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/game/index.html";
    private static final int NIGHT = 0xFF1B0F3F;

    private FrameLayout root;
    private WebView game;
    private Reader reader;
    private Button back;
    private int insetTop, insetBottom;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);   // เฉพาะตอนสร้างแบบ DEBUG=1
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        root = new FrameLayout(this);
        root.setBackgroundColor(NIGHT);
        setContentView(root);
        root.setOnApplyWindowInsetsListener(this::insets);
        fullScreen();
        if (!Reader.supported()) { askForUpdate(); return; }
        back = backButton();
        openGame(HOME);
    }

    // ---------------------------------------------------------------- หน้าจอ

    private void fullScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /** เว้นที่ให้รูกล้องด้านบน และดันเกมขึ้นเมื่อแป้นพิมพ์เปิด */
    private WindowInsets insets(View v, WindowInsets w) {
        int keyboard = 0;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets hole = w.getInsetsIgnoringVisibility(WindowInsets.Type.displayCutout());
            insetTop = hole.top;
            insetBottom = hole.bottom;
            keyboard = w.getInsets(WindowInsets.Type.ime()).bottom;
        } else {
            if (Build.VERSION.SDK_INT >= 28 && w.getDisplayCutout() != null) insetTop = w.getDisplayCutout().getSafeInsetTop();
            if (w.getSystemWindowInsetBottom() > 160 * getResources().getDisplayMetrics().density) keyboard = w.getSystemWindowInsetBottom();
        }
        if (root.getPaddingBottom() != keyboard) root.setPadding(0, 0, 0, keyboard);
        tellInsets();
        return w;
    }

    private void tellInsets() {
        if (game == null) return;
        float d = getResources().getDisplayMetrics().density;
        game.evaluateJavascript("(s=>{if(s){s.setProperty('--inset-top','" + Math.round(insetTop / d) + "px');s.setProperty('--inset-bottom','" + Math.round(insetBottom / d) + "px')}})(document.documentElement?.style)", null);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullScreen();
    }

    private Button backButton() {
        float d = getResources().getDisplayMetrics().density;
        Button b = new Button(this);
        b.setText(R.string.back_to_game);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(20);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(0xFFE2392C);
        shape.setCornerRadius(28 * d);
        b.setBackground(shape);
        b.setElevation(8 * d);
        b.setOnClickListener(v -> showGame());
        b.setVisibility(View.GONE);
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.round(56 * d), Gravity.BOTTOM);
        int gap = Math.round(16 * d);
        at.setMargins(gap, 0, gap, gap);
        root.addView(b, at);
        return b;
    }

    // ---------------------------------------------------------------- ช่องของเกม

    @SuppressLint("SetJavaScriptEnabled")
    private void openGame(String url) {
        WebView w = new WebView(this);
        w.setBackgroundColor(NIGHT);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setVerticalScrollBarEnabled(false);
        w.setHorizontalScrollBarEnabled(false);
        w.setLongClickable(false);
        w.setHapticFeedbackEnabled(false);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        w.addJavascriptInterface(new Bridge(), "Android");
        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d(TAG, m.messageLevel() + " " + m.message() + " " + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        w.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) { return asset(q.getUrl()); }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { return true; }

            @Override
            public void onPageFinished(WebView v, String url) { tellInsets(); }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                Log.w(TAG, "game renderer gone, crashed=" + detail.didCrash());
                drop(v);
                if (v == game) { game = null; if (!isDestroyed()) openGame(HOME + "?resume"); }
                return true;
            }
        });
        game = w;
        root.addView(w, root.indexOfChild(back), new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        w.loadUrl(url);
        w.requestFocus();
    }

    private static final Map<String, String> TYPES = new HashMap<>();

    static {
        String[] all = {"html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "webp", "image/webp", "woff2", "font/woff2"};
        for (int i = 0; i < all.length; i += 2) TYPES.put(all[i], all[i + 1]);
    }

    /** ไฟล์ของเกมมาจากในแอปเท่านั้น หน้าของเกมออกอินเทอร์เน็ตไม่ได้ */
    private WebResourceResponse asset(Uri uri) {
        String path = uri.getPath() == null ? "" : uri.getPath();
        if (HOST.equals(uri.getHost()) && path.startsWith("/game/") && !path.contains("..")) {
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            try {
                WebResourceResponse r = new WebResourceResponse(type, "utf-8", getAssets().open(path.substring(1)));
                r.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-cache"));
                return r;
            } catch (IOException missing) { /* ไม่มีไฟล์นี้ */ }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    /** ส่งข้อความจากหน้าไลฟ์ให้เกม */
    void toGame(String json) {
        if (game != null) game.evaluateJavascript("window.fromReader&&fromReader(" + JSONObject.quote(json) + ")", null);
    }

    /** สิ่งที่หน้าเกมสั่งแอปได้ */
    private final class Bridge {
        @JavascriptInterface
        public void openLive(String user, String way) {
            runOnUiThread(() -> {
                if (reader == null) reader = new Reader(MainActivity.this, root);
                reader.open(user, way);
            });
        }

        @JavascriptInterface
        public void closeLive() { runOnUiThread(() -> { if (reader != null) { reader.close(); reader = null; } }); }

        @JavascriptInterface
        public void showTikTok() { runOnUiThread(MainActivity.this::showTikTok); }

        @JavascriptInterface
        public void leave() { runOnUiThread(MainActivity.this::finishAndRemoveTask); }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText(getString(R.string.app_name), text)));
        }

        @JavascriptInterface
        public String info() {
            JSONObject o = new JSONObject();
            try {
                PackageInfo me = getPackageManager().getPackageInfo(getPackageName(), 0), web = WebViewCompat.getCurrentWebViewPackage(MainActivity.this);
                o.put("app", me.versionName).put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT).put("phone", Build.MANUFACTURER + " " + Build.MODEL);
                o.put("webview", web == null ? "?" : web.packageName + " " + web.versionName).put("ownProcess", WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE));
            } catch (JSONException | android.content.pm.PackageManager.NameNotFoundException e) { Log.w(TAG, e); }
            return o.toString();
        }
    }

    // ---------------------------------------------------------------- สลับไปดูหน้า TikTok (ยืนยันตัวตน / ล็อกอิน)

    private void showTikTok() {
        if (reader == null || game == null) return;
        game.setVisibility(View.GONE);
        reader.front(true);
        back.setVisibility(View.VISIBLE);
    }

    private void showGame() {
        back.setVisibility(View.GONE);
        if (reader != null) reader.front(false);
        if (game != null) { game.setVisibility(View.VISIBLE); game.requestFocus(); }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (back != null && back.getVisibility() == View.VISIBLE) { showGame(); return; }
        if (game == null) { super.onBackPressed(); return; }
        game.evaluateJavascript("!!(window.goBack&&goBack())", handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
    }

    @Override
    protected void onDestroy() {
        if (reader != null) reader.close();
        if (game != null) drop(game);
        super.onDestroy();
    }

    static void drop(WebView w) {
        if (w.getParent() instanceof ViewGroup) ((ViewGroup) w.getParent()).removeView(w);
        w.destroy();
    }

    // ---------------------------------------------------------------- ตัวแสดงเว็บของเครื่องเก่าเกินไป

    private void askForUpdate() {
        PackageInfo web = WebViewCompat.getCurrentWebViewPackage(this);
        String name = web == null ? "com.google.android.webview" : web.packageName;
        float d = getResources().getDisplayMetrics().density;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        int gap = Math.round(28 * d);
        box.setPadding(gap, gap, gap, gap);
        TextView text = new TextView(this);
        text.setText(R.string.old_webview);
        text.setTextColor(Color.WHITE);
        text.setTextSize(20);
        text.setGravity(Gravity.CENTER);
        text.setPadding(0, 0, 0, gap);
        Button go = new Button(this);
        go.setText(R.string.update);
        go.setOnClickListener(v -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + name))); } catch (ActivityNotFoundException e) { Log.w(TAG, e); }
        });
        box.addView(text);
        box.addView(go);
        root.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }
}
