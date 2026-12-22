package com.hilhasah.words

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.View
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.PlayGamesSdk
import com.google.android.gms.games.SnapshotsClient
import com.google.android.gms.games.snapshot.Snapshot
import com.google.android.gms.games.snapshot.SnapshotMetadataChange
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var ready = false
    private val pendingJs = mutableListOf<String>()
    private val host = "appassets.androidplatform.net"

    // ads
    private lateinit var consent: ConsentInformation
    private val adsStarted = AtomicBoolean(false)
    private var rewarded: RewardedAd? = null
    private var interstitial: InterstitialAd? = null
    private var loadingRewarded = false
    private var loadingInterstitial = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.setBackgroundColor(0xFF2B2350.toInt())
        web.overScrollMode = View.OVER_SCROLL_NEVER
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            textZoom = 100
        }
        web.addJavascriptInterface(Bridge(), "Android")
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                val u = req.url
                if (u.host != host) return null
                val path = (u.path ?: "/").removePrefix("/").ifEmpty { "index.html" }
                return try {
                    val type = mime(path)
                    WebResourceResponse(type, if (type.startsWith("text") || type.endsWith("javascript")) "utf-8" else null, assets.open(path))
                } catch (e: Exception) {
                    WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null)
                }
            }
            override fun onPageFinished(view: WebView?, url: String?) {
                ready = true
                val queued = pendingJs.toList(); pendingJs.clear()
                queued.forEach { web.evaluateJavascript(it, null) }
            }
        }
        // Android 15+ draws edge to edge: keep the page clear of the status and navigation bars.
        web.setOnApplyWindowInsetsListener { v, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val b = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                v.setPadding(b.left, b.top, b.right, b.bottom)
            }
            insets
        }
        setContentView(web)
        web.loadUrl("https://$host/index.html")
        // Android 13+ delivers Back through OnBackInvokedDispatcher; with targetSdk 36 onBackPressed() is no longer called.
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT) { handleBack() }
        }
        gatherConsent()
        if (gamesOn) PlayGamesSdk.initialize(this)
    }

    /* ---------- Google Play Games: sign in with Google + progress in Saved Games ---------- */
    private val gamesOn = BuildConfig.GAMES_APP_ID.isNotBlank()
    private val saveName = "hilha-progress"

    private fun gcb(id: String, ok: Boolean, data: String? = null) =
        js("window.__gcb&&__gcb(${JSONObject.quote(id)},$ok,${if (data == null) "null" else JSONObject.quote(data)})")

    private fun gamesPlayer(id: String, interactive: Boolean) {
        if (!gamesOn) { gcb(id, false); return }
        val c = PlayGames.getGamesSignInClient(this)
        (if (interactive) c.signIn() else c.isAuthenticated).addOnCompleteListener { t ->
            if (!t.isSuccessful || t.result?.isAuthenticated != true) { gcb(id, false); return@addOnCompleteListener }
            PlayGames.getPlayersClient(this).currentPlayer.addOnCompleteListener { p ->
                val pl = if (p.isSuccessful) p.result else null
                if (pl == null) gcb(id, false)
                else gcb(id, true, JSONObject().put("id", pl.playerId).put("name", pl.displayName).toString())
            }
        }
    }

    /** Opens the save slot; with HIGHEST_PROGRESS Google keeps the copy with more stages done when two phones disagree. */
    private fun openSave(id: String, then: (SnapshotsClient, Snapshot) -> Unit) {
        if (!gamesOn) { gcb(id, false); return }
        val client = PlayGames.getSnapshotsClient(this)
        client.open(saveName, true, SnapshotsClient.RESOLUTION_POLICY_HIGHEST_PROGRESS).addOnCompleteListener { t ->
            val r = if (t.isSuccessful) t.result else null
            val conflict = r?.conflict
            if (conflict != null) {
                val keep = if (conflict.snapshot.metadata.progressValue >= conflict.conflictingSnapshot.metadata.progressValue) conflict.snapshot else conflict.conflictingSnapshot
                client.resolveConflict(conflict.conflictId, keep).addOnCompleteListener { openSave(id, then) }
                return@addOnCompleteListener
            }
            val s = r?.data
            if (s == null) gcb(id, false) else try { then(client, s) } catch (e: Exception) { gcb(id, false) }
        }
    }

    private fun gamesLoad(id: String) = openSave(id) { client, s ->
        val bytes = s.snapshotContents.readFully()
        client.discardAndClose(s)
        gcb(id, true, if (bytes.isEmpty()) null else String(bytes, Charsets.UTF_8))
    }

    private fun gamesSave(id: String, data: String, progress: Long) = openSave(id) { client, s ->
        s.snapshotContents.writeBytes(data.toByteArray(Charsets.UTF_8))
        val change = SnapshotMetadataChange.Builder().setDescription("حلّها صح! — $progress مرحلة").setProgressValue(progress).build()
        client.commitAndClose(s, change).addOnCompleteListener { gcb(id, it.isSuccessful) }
    }

    private fun gamesDelete(id: String) = openSave(id) { client, s ->
        val meta = s.metadata.freeze()
        client.discardAndClose(s).addOnCompleteListener { client.delete(meta).addOnCompleteListener { gcb(id, it.isSuccessful) } }
    }

    private fun handleBack() {
        if (!ready) { finish(); return }
        web.evaluateJavascript("window.gameBack?gameBack():false") { if (it != "true") finish() }
    }

    private fun mime(p: String) = when (p.substringAfterLast('.', "").lowercase()) {
        "html" -> "text/html"; "js" -> "application/javascript"; "css" -> "text/css"
        "json" -> "application/json"; "png" -> "image/png"; "jpg", "jpeg" -> "image/jpeg"
        "ttf" -> "font/ttf"; "svg" -> "image/svg+xml"; else -> "application/octet-stream"
    }

    /** Runs JS now, or once the page has loaded (results can arrive before that). */
    private fun js(code: String) = runOnUiThread { if (ready) web.evaluateJavascript(code, null) else pendingJs.add(code) }

    /* ---------- consent (UMP) then ads ---------- */
    private fun gatherConsent() {
        consent = UserMessagingPlatform.getConsentInformation(this)
        val params = ConsentRequestParameters.Builder().build()
        consent.requestConsentInfoUpdate(this, params, {
            UserMessagingPlatform.loadAndShowConsentFormIfRequired(this) { _ ->
                if (consent.canRequestAds()) startAds()
            }
        }, { _ -> if (consent.canRequestAds()) startAds() })
        if (consent.canRequestAds()) startAds()
    }

    private fun startAds() {
        if (adsStarted.getAndSet(true)) return
        MobileAds.initialize(this) { loadRewarded(); loadInterstitial() }
    }

    private fun loadRewarded() {
        if (loadingRewarded || rewarded != null || !adsStarted.get()) return
        loadingRewarded = true
        RewardedAd.load(this, BuildConfig.AD_REWARDED, AdRequest.Builder().build(), object : RewardedAdLoadCallback() {
            override fun onAdLoaded(ad: RewardedAd) { rewarded = ad; loadingRewarded = false }
            override fun onAdFailedToLoad(e: LoadAdError) { rewarded = null; loadingRewarded = false; web.postDelayed({ loadRewarded() }, 30_000) }
        })
    }

    private fun loadInterstitial() {
        if (loadingInterstitial || interstitial != null || !adsStarted.get()) return
        loadingInterstitial = true
        InterstitialAd.load(this, BuildConfig.AD_INTERSTITIAL, AdRequest.Builder().build(), object : InterstitialAdLoadCallback() {
            override fun onAdLoaded(ad: InterstitialAd) { interstitial = ad; loadingInterstitial = false }
            override fun onAdFailedToLoad(e: LoadAdError) { interstitial = null; loadingInterstitial = false; web.postDelayed({ loadInterstitial() }, 60_000) }
        })
    }

    private fun showRewardedNow() {
        val ad = rewarded ?: run { js("window.onRewardedResult&&onRewardedResult(false)"); loadRewarded(); return }
        var earned = false
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() { rewarded = null; js("window.onRewardedResult&&onRewardedResult($earned)"); loadRewarded() }
            override fun onAdFailedToShowFullScreenContent(e: AdError) { rewarded = null; js("window.onRewardedResult&&onRewardedResult(false)"); loadRewarded() }
        }
        ad.show(this) { earned = true }
    }

    private fun showInterstitialNow() {
        val ad = interstitial ?: run { js("window.onInterstitialClosed&&onInterstitialClosed()"); loadInterstitial(); return }
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() { interstitial = null; js("window.onInterstitialClosed&&onInterstitialClosed()"); loadInterstitial() }
            override fun onAdFailedToShowFullScreenContent(e: AdError) { interstitial = null; js("window.onInterstitialClosed&&onInterstitialClosed()"); loadInterstitial() }
        }
        ad.show(this)
    }

    /* ---------- lifecycle ---------- */
    override fun onPause() { if (ready) web.evaluateJavascript("window.gamePause&&gamePause()", null); web.onPause(); super.onPause() }
    override fun onResume() {
        super.onResume(); web.onResume()
        if (ready) web.evaluateJavascript("window.gameResume&&gameResume()", null)
    }
    override fun onDestroy() { super.onDestroy() }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() = handleBack()   // Android 8–12

    inner class Bridge {
        private val vib: Vibrator? by lazy {
            if (Build.VERSION.SDK_INT >= 31) (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
            else @Suppress("DEPRECATION") (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)
        }
        @JavascriptInterface fun vibrate(pattern: String) {
            val v = vib ?: return
            if (!v.hasVibrator()) return
            val parts = pattern.split(",").mapNotNull { it.trim().toLongOrNull() }.take(12)
            if (parts.isEmpty()) return
            val t = LongArray(parts.size + 1); for (i in parts.indices) t[i + 1] = parts[i].coerceIn(0, 800)
            runOnUiThread { v.vibrate(VibrationEffect.createWaveform(t, -1)) }
        }
        // ads
        @JavascriptInterface fun isRewardedReady(): Boolean { if (rewarded == null) runOnUiThread { loadRewarded() }; return rewarded != null }
        @JavascriptInterface fun showRewarded() = runOnUiThread { showRewardedNow() }
        @JavascriptInterface fun isInterstitialReady(): Boolean { if (interstitial == null) runOnUiThread { loadInterstitial() }; return interstitial != null }
        @JavascriptInterface fun showInterstitial() = runOnUiThread { showInterstitialNow() }
        @JavascriptInterface fun privacyOptionsRequired(): Boolean =
            ::consent.isInitialized && consent.privacyOptionsRequirementStatus == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
        @JavascriptInterface fun showPrivacyOptions() = runOnUiThread { UserMessagingPlatform.showPrivacyOptionsForm(this@MainActivity) { _ -> } }
        // Google account (Play Games) + cloud progress
        @JavascriptInterface fun gamesEnabled(): Boolean = gamesOn
        @JavascriptInterface fun gamesSignIn(id: String) = runOnUiThread { gamesPlayer(id, true) }
        @JavascriptInterface fun gamesCheck(id: String) = runOnUiThread { gamesPlayer(id, false) }
        @JavascriptInterface fun gamesLoad(id: String) = runOnUiThread { this@MainActivity.gamesLoad(id) }
        @JavascriptInterface fun gamesSave(id: String, data: String, progress: Int) = runOnUiThread { this@MainActivity.gamesSave(id, data, progress.toLong()) }
        @JavascriptInterface fun gamesDelete(id: String) = runOnUiThread { this@MainActivity.gamesDelete(id) }
        // sharing
        @JavascriptInterface fun shareText(text: String) = runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, text) }
            startActivity(Intent.createChooser(send, "شارك عبر"))
        }
        // «بلّغ عن خطأ»: an e-mail to REPORT_EMAIL when it is set, otherwise (or with no mail app) the share sheet
        @JavascriptInterface fun sendReport(subject: String, body: String) = runOnUiThread {
            val to = BuildConfig.REPORT_EMAIL
            if (to.isNotBlank()) {
                val mail = Intent(Intent.ACTION_SENDTO, android.net.Uri.parse("mailto:")).apply {
                    putExtra(Intent.EXTRA_EMAIL, arrayOf(to)); putExtra(Intent.EXTRA_SUBJECT, subject); putExtra(Intent.EXTRA_TEXT, body)
                }
                try { startActivity(mail); return@runOnUiThread } catch (_: android.content.ActivityNotFoundException) {}
            }
            val send = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_SUBJECT, subject); putExtra(Intent.EXTRA_TEXT, body) }
            startActivity(Intent.createChooser(send, "أرسل البلاغ عبر"))
        }
        // daily reminder: ask = may show the notification-permission prompt (only on a user gesture)
        @JavascriptInterface fun setReminder(on: Boolean, ask: Boolean) = runOnUiThread {
            Reminder.setEnabled(this@MainActivity, on)
            if (on && ask && Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 7)
            }
        }
    }
}
