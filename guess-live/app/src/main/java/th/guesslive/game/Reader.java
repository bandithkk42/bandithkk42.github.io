package th.guesslive.game;

import android.annotation.SuppressLint;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Message;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.CookieManager;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.webkit.ProfileStore;
import androidx.webkit.UserAgentMetadata;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Set;

/** ช่องที่เปิดหน้าไลฟ์ TikTok ของเจ้าของเครื่องไว้หลังเกม แล้วให้ assets/reader.js อ่านแชทกับของขวัญ */
final class Reader {
    private static final Set<String> TIKTOK = Collections.singleton("https://www.tiktok.com");
    private static final int OLDEST = 100;                    // รุ่นต่ำสุดของตัวแสดงเว็บที่หน้าเกมใช้ได้

    private final MainActivity app;
    private final FrameLayout root;
    private WebView web;
    private String way = "";
    private boolean front;

    Reader(MainActivity app, FrameLayout root) { this.app = app; this.root = root; }

    static boolean supported() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        return version(p) >= OLDEST && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER);
    }

    private static int version(PackageInfo p) {
        try { return p == null ? 0 : Integer.parseInt(p.versionName.split("\\.")[0]); } catch (NumberFormatException e) { return OLDEST; }
    }

    /** way: "desktop" = หน้าเว็บแบบคอม (มีกล่องแชท), "mobile" = แบบมือถือ (ทางสำรอง) */
    void open(String user, String way) {
        if (!user.matches("[A-Za-z0-9._-]{1,40}")) return;
        if (web == null || !way.equals(this.way)) {
            if (web != null) MainActivity.drop(web);
            this.way = way;
            web = make(!"mobile".equals(way));
            root.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            front(front);
        }
        web.loadUrl("https://www.tiktok.com/@" + Uri.encode(user) + "/live");
    }

    void close() { if (web != null) MainActivity.drop(web); web = null; }

    /** อยู่ข้างหน้า = คนไลฟ์กดใช้หน้า TikTok ได้, อยู่ข้างหลัง = ทำงานเงียบ ๆ และไม่แย่งแป้นพิมพ์ */
    void front(boolean on) {
        front = on;
        if (web == null) return;
        web.setFocusable(on);
        web.setFocusableInTouchMode(on);
        web.setImportantForAccessibility(on ? View.IMPORTANT_FOR_ACCESSIBILITY_YES : View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        if (on) web.requestFocus();
    }

    private void log(String text) {
        Log.i(MainActivity.TAG, text);
        try { app.toGame(new JSONObject().put("t", "log").put("text", text).toString()); } catch (JSONException e) { Log.w(MainActivity.TAG, e); }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView make(boolean desktop) {
        WebView w = new WebView(app);
        CookieManager cookies = CookieManager.getInstance();
        if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
            try {                                             // แยกคุกกี้และโปรเซสออกจากเกม หน้า TikTok หนักแค่ไหนเกมก็ไม่กระตุก
                cookies = ProfileStore.getInstance().getOrCreateProfile("tiktok").getCookieManager();
                WebViewCompat.setProfile(w, "tiktok");
            } catch (RuntimeException e) { log("แยกโปรไฟล์ไม่ได้: " + e); cookies = CookieManager.getInstance(); }
        }
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setSupportMultipleWindows(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(w, true);
        if (desktop) desktop(s);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, Collections.emptySet());
        if (WebViewFeature.isFeatureSupported(WebViewFeature.MUTE_AUDIO)) WebViewCompat.setAudioMuted(w, true);
        WebViewCompat.addWebMessageListener(w, "quizPort", TIKTOK, (view, message, origin, main, reply) -> { if (main && message.getData() != null) app.toGame(message.getData()); });
        WebViewCompat.addDocumentStartJavaScript(w, script(), TIKTOK);
        w.setWebViewClient(new Client());
        w.setWebChromeClient(new Chrome());
        return w;
    }

    /** ขอหน้าเว็บแบบคอม เหมือนเมนู "ไซต์เดสก์ท็อป" ของ Chrome */
    private void desktop(WebSettings s) {
        int v = version(WebView.getCurrentWebViewPackage());
        s.setUserAgentString("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" + v + ".0.0.0 Safari/537.36");
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) return;
        try {
            WebSettingsCompat.setUserAgentMetadata(s, new UserAgentMetadata.Builder(WebSettingsCompat.getUserAgentMetadata(s)).setPlatform("Linux").setPlatformVersion("").setModel("").setMobile(false).build());
        } catch (RuntimeException e) { log("ตั้งค่าหน้าคอมไม่ครบ: " + e); }
    }

    private String script() {
        try (InputStream in = app.getAssets().open("reader.js")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] part = new byte[16384];
            for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
            return out.toString("UTF-8");
        } catch (IOException e) { throw new IllegalStateException(e); }
    }

    private final class Client extends WebViewClient {
        /** ลิงก์ที่ชวนเปิดแอป TikTok (snssdk:// intent://) ไม่ต้องทำอะไร */
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { return !"https".equals(q.getUrl().getScheme()); }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) { if (q.isForMainFrame()) log("เปิดหน้าไม่ได้: " + e.getDescription()); }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
            MainActivity.drop(v);
            if (v == web) { web = null; log("หน้า TikTok หยุดทำงาน"); app.toGame("{\"t\":\"gone\"}"); }
            return true;
        }
    }

    private static final class Chrome extends WebChromeClient {
        @Override
        public boolean onConsoleMessage(ConsoleMessage m) { return true; }

        @Override
        public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, Message result) { return false; }

        @Override
        public boolean onJsAlert(WebView v, String url, String text, JsResult r) { r.cancel(); return true; }

        @Override
        public boolean onJsBeforeUnload(WebView v, String url, String text, JsResult r) { r.confirm(); return true; }
    }
}
