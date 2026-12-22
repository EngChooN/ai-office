// PC 화면 모바일 빌드를 띄우는 WebView 셸 (안드로이드 1.1)
// - 화면은 APK 안 자산만 연다(WebViewAssetLoader). 그 밖의 주소는 모두 막고, WebView는 PC에 직접 나가지 않는다
// - 화면의 window.office 호출은 브리지 → Kotlin(지문 고정 HTTPS)으로만 PC에 간다
// - 브리지는 자산 출처(https://appassets.androidplatform.net)의 최상위 프레임에서 온 메시지만 받는다

package com.claudeoffice.remote.web

import com.claudeoffice.remote.R
import com.claudeoffice.remote.S

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.JsPromptResult
import android.webkit.MimeTypeMap
import android.webkit.JsResult
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.background
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.foundation.layout.imeAnimationTarget
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.runtime.setValue
import androidx.compose.runtime.getValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.claudeoffice.remote.BuildConfig
import com.claudeoffice.remote.data.OfficeRepository
import com.claudeoffice.remote.net.ApiError
import com.claudeoffice.remote.net.ApiResult
import java.io.ByteArrayInputStream
import java.util.UUID
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

const val ASSET_HOST = "appassets.androidplatform.net"
const val ASSET_ORIGIN = "https://$ASSET_HOST"

/** 첨부 하나의 상한 (v2 규격 7-1, 서버도 같은 값으로 거절한다) */
private const val UPLOAD_MAX = 20 * 1024 * 1024

/** 화면이 기다리는 130초보다 조금 먼저 답한다 (answerInTime) */
private const val BRIDGE_ANSWER_MS = 125_000L

/** 화면 자산 위치: assets/<root>/<entry>. 릴리스는 web/mobile.html(최가독의 모바일 빌드) */
data class WebEntry(val root: String, val page: String) {
    val url get() = "$ASSET_ORIGIN/app/$page"
}

object WebBundle {
    /** APK에 PC 화면 모바일 빌드가 들어 있으면 그 입구 (없으면 null → 네이티브 화면) */
    fun find(context: Context): WebEntry? {
        val files = runCatching { context.assets.list("web")?.toSet() }.getOrNull().orEmpty()
        return listOf("mobile.html", "index.html").firstOrNull { it in files }?.let { WebEntry("web", it) }
    }
}

/** 자산 응답에 붙이는 보안 머리글. connect-src 'self' — 화면 코드가 PC나 인터넷에 직접 나가지 못한다. 틀(iframe)은 결과물 미리보기 주소만 */
internal const val CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; " +
    "worker-src 'self' blob:; object-src 'none'; frame-src https://appassets.androidplatform.net/artifact-view/; base-uri 'none'; form-action 'none'"

internal fun mimeOf(path: String): String = when (path.substringAfterLast('.', "").lowercase()) {
    "html" -> "text/html"
    "js", "mjs" -> "text/javascript"
    "css" -> "text/css"
    "json", "map" -> "application/json"
    "svg" -> "image/svg+xml"
    "png" -> "image/png"
    "jpg", "jpeg" -> "image/jpeg"
    "webp" -> "image/webp"
    "gif" -> "image/gif"
    "woff2" -> "font/woff2"
    "woff" -> "font/woff"
    "ttf" -> "font/ttf"
    "wasm" -> "application/wasm"
    "mp3" -> "audio/mpeg"
    "ogg" -> "audio/ogg"
    "wav" -> "audio/wav"
    "txt", "md" -> "text/plain"
    else -> "application/octet-stream"
}

/** office-file 주소에서 첨부 id만 꺼낸다 (UUID 모양만, 경로 문자는 받지 않는다) */
internal fun officeFileId(url: Uri): String? {
    val raw = when {
        url.scheme == "office-file" && url.host == "file" -> url.path?.trimStart('/')
        url.scheme == "https" && url.host == ASSET_HOST && url.path?.startsWith("/office-file/") == true ->
            url.path!!.removePrefix("/office-file/")
        else -> null
    } ?: return null
    return raw.takeIf { Regex("^[0-9a-fA-F-]{36}$").matches(it) }
}

/** 화면 속 링크(직원 메시지의 주소 등)를 기기 브라우저로 넘겨도 되는지 — http·https 바깥 주소만 (자산 출처·다른 스킴은 아님) */
internal fun isExternalLink(scheme: String?, host: String?): Boolean =
    (scheme == "http" || scheme == "https") && !host.isNullOrEmpty() && host != ASSET_HOST

private fun blocked() = WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(ByteArray(0)))

/** assets/<root>/ 아래만 내준다 (다른 자산·상위 폴더는 못 본다) */
private class AppAssets(private val context: Context, private val root: String) : WebViewAssetLoader.PathHandler {
    override fun handle(path: String): WebResourceResponse? {
        if (path.split('/').any { it == ".." } || path.startsWith("/")) return blocked()
        val stream = runCatching { context.assets.open("$root/$path") }.getOrNull() ?: return null
        val mime = mimeOf(path)
        val headers = buildMap {
            put("X-Content-Type-Options", "nosniff")
            if (mime == "text/html") put("Content-Security-Policy", CSP)
        }
        return WebResourceResponse(mime, if (mime.startsWith("text/") || mime.endsWith("json")) "utf-8" else null, 200, "OK", headers, stream)
    }
}

/** 결과물 미리보기 문서: 화면이 view로 맡긴 것만, 결과물 CSP(sandbox)를 붙여 내준다 */
private class ArtifactViewAssets(private val views: ArtifactViews) : WebViewAssetLoader.PathHandler {
    override fun handle(path: String): WebResourceResponse {
        val html = views.get(path) ?: return blocked()
        val headers = mapOf("Content-Security-Policy" to ARTIFACT_CSP, "X-Content-Type-Options" to "nosniff", "Cache-Control" to "no-store")
        return WebResourceResponse("text/html", "utf-8", 200, "OK", headers, ByteArrayInputStream(html.toByteArray(Charsets.UTF_8)))
    }
}

@OptIn(ExperimentalLayoutApi::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebShell(
    repo: OfficeRepository, entry: WebEntry, modifier: Modifier = Modifier,
    /** 제목 줄 안에 얹는 PC 칩 (화면이 "pc-chip"을 알리고 칩 자리가 보일 때만 그린다). 둘째 값 = 칩 최대 폭(dp, null이면 기본) */
    chip: (@Composable (Modifier, Int?, (Int) -> Unit) -> Unit)? = null,
    onChipMode: (Boolean) -> Unit = {},
) {
    val activity = LocalContext.current as Activity
    val scope = rememberCoroutineScope()
    val isTablet = LocalConfiguration.current.screenWidthDp >= 840
    // 키보드가 WebView 아래를 가리는 높이 (CSS px = dp). 시스템 바 높이는 셸이 이미 비켜 두었으므로 뺀다
    val density = androidx.compose.ui.platform.LocalDensity.current
    val imeDp = with(density) {
        // 키보드가 올라오는 동안의 중간 높이가 아니라 도착할 높이를 쓴다 — 화면 크기를 프레임마다 다시 계산하지 않고 한 번만 바꾼다
        val ime = WindowInsets.imeAnimationTarget.getBottom(this)
        val nav = WindowInsets.navigationBars.getBottom(this)
        (ime - nav).coerceAtLeast(0).toDp().value.toInt()
    }
    val fileCallback = remember { arrayOfNulls<ValueCallback<Array<Uri>>>(1) }

    // 첨부: 사진은 시스템 사진 선택기, 그 밖은 파일 선택기 (권한 없이 고른 것만 읽는다)
    val pickMedia = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(10)) { uris ->
        fileCallback[0]?.onReceiveValue(uris.toTypedArray())
        fileCallback[0] = null
    }
    val pickDocs = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        fileCallback[0]?.onReceiveValue(uris.toTypedArray())
        fileCallback[0] = null
    }

    val bridge = remember { Bridge(activity, repo, scope) }
    // 화면 엔진이 멈추거나 처음 화면을 못 불러오면 빈 화면 대신 안내를 띄우고, 누르면 새 WebView로 다시 연다
    var failed by remember { mutableStateOf(false) }
    var reloadKey by remember { mutableIntStateOf(0) }
    val webView = remember(reloadKey) {
        createWebView(activity, entry, repo.webQuery(), bridge, onFailed = { failed = true }) { callback, accept ->
            fileCallback[0]?.onReceiveValue(null)
            fileCallback[0] = callback
            val isImageOnly = accept.isNotEmpty() && accept.all { it.startsWith("image/") }
            if (isImageOnly) pickMedia.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            else pickDocs.launch(accept.filter { it.contains('/') }.ifEmpty { listOf("*/*") }.toTypedArray())
        }
    }
    bridge.isTablet = isTablet
    // 화면이 키보드를 직접 처리하면(features "ime") 높이만 알려 주고, 아니면 셸이 WebView를 키보드 위까지 줄인다
    LaunchedEffect(imeDp, bridge.isImeByScreen) { if (bridge.isImeByScreen) bridge.sendInsets(imeDp, webView) }

    // 이벤트 스트림은 화면이 보이는 동안만 연다 (백그라운드 알림은 v1 15분 조회)
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner, webView) {
        val obs = LifecycleEventObserver { _, e ->
            when (e) {
                Lifecycle.Event.ON_START -> bridge.onForeground()
                Lifecycle.Event.ON_STOP -> {
                    bridge.onBackground()
                    // 화면에서 본 결정은 알림을 다시 띄우지 않게 v1 목록으로 표시해 둔다
                    scope.launch { repo.refresh() }
                }
                else -> Unit
            }
        }
        owner.lifecycle.addObserver(obs)
        onDispose {
            owner.lifecycle.removeObserver(obs)
            bridge.close()
            // 화면이 종료·PC 전환 직전 입력을 저장소에 적게 한 뒤 닫는다 (글은 입력 즉시 저장되고, 이건 마지막 안전장치)
            // 저장이 끝났다는 응답(콜백)을 받은 뒤 닫는다. 응답이 없으면 1초 뒤 닫는다
            var closed = false
            val close = { if (!closed) { closed = true; webView.destroy() } }
            webView.evaluateJavascript("(function(){window.dispatchEvent(new Event('pagehide'));return true})()") { close() }
            webView.postDelayed({ close() }, 1000)
        }
    }

    // 뒤로 가기: 화면이 먼저 처리(시트 닫기·이전 화면). 처리하지 않으면 앱을 뒤로 보낸다
    BackHandler {
        scope.launch {
            // 화면이 멈춘 안내가 떠 있으면 답할 화면이 없으니 바로 내린다
            if (failed || !bridge.askBack()) {
                if (webView.canGoBack()) webView.goBack() else activity.moveTaskToBack(true)
            }
        }
    }

    val config = LocalConfiguration.current
    // 기기 크기가 아니라 화면(웹)이 칩 자리를 비워 주는지로 정한다 — 폰 제목 줄이든 태블릿·폴드의 PC형 상단 바든 칩을 얹는다
    val isPortraitPhone = chip != null
    val isChipMode = isPortraitPhone && !failed && bridge.hasPcChip && bridge.isChipSlot
    // 위 별도 PC 줄은 화면이 칩을 지원하거나 아직 ready 전(불러오는 중)이면 없앤다 — 팝업·직원 패널이 제목 줄을 덮어 칩이 잠시 숨어도 별도 줄로 되돌리지 않는다
    val noSeparateBar = isPortraitPhone && !failed && (bridge.hasPcChip || !bridge.isReadySeen)
    SideEffect { onChipMode(noSeparateBar) }
    DisposableEffect(Unit) { onDispose { onChipMode(false) } }
    var chipWidth by remember { mutableStateOf(0) }
    val place = bridge.chipPlace
    // 칩이 차지하는 폭(왼쪽 끝부터, dp)을 화면에 알려 제목 줄이 그만큼 비킨다. 칩을 안 그리거나 비킬 글자가 없는 자리(태블릿 메뉴판)면 0
    val chipRight = when {
        !isChipMode -> 0
        place == null -> chipWidth
        !place.pad -> 0
        else -> place.x + chipWidth
    }
    LaunchedEffect(chipRight, bridge.readyTick) { bridge.sendChip(chipRight, webView) }

    Box(modifier = modifier.fillMaxSize()) {
        key(webView) {
            AndroidView(
                modifier = Modifier.fillMaxSize().then(if (bridge.isImeByScreen) Modifier else Modifier.padding(bottom = (imeDp).dp)),
                factory = { webView.also { (it.parent as? ViewGroup)?.removeView(it) } },
            )
        }
        // 화면이 알린 자리에 칩 가운데를 맞춘다 (칩 누르는 곳 높이 48 → 세로 가운데에서 24 위). 자리를 안 알리는 옛 화면은 왼쪽 위
        if (isChipMode && !failed) {
            // 글자를 비키지 않는 자리(태블릿 메뉴판 맨 위 칸)는 칸 폭 가운데에, 제목 줄은 제목 글자와 같은 왼쪽에
            val x = if (place == null) 0 else if (place.pad) place.x else place.x + ((place.w - chipWidth) / 2).coerceAtLeast(0)
            val at = if (place == null) Modifier.align(Alignment.TopStart)
            else Modifier.align(Alignment.TopStart).offset(x = x.dp, y = (place.y - 24).coerceAtLeast(0).dp)
            // 칩은 화면(웹) 제목 줄 위에 얹히니 글자색은 폰 시스템이 아니라 화면 테마를 따른다
            com.claudeoffice.remote.ui.theme.OfficeTheme(dark = bridge.chipDark ?: androidx.compose.foundation.isSystemInDarkTheme()) {
                chip!!(at, place?.w) { chipWidth = it }
            }
        }
        if (failed) {
            Column(
                modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(stringResource(R.string.web_failed_title), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onBackground, textAlign = TextAlign.Center)
                Text(stringResource(R.string.web_failed_body), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
                Button(onClick = {
                    bridge.resetForReload()
                    failed = false
                    reloadKey++
                }) { Text(stringResource(R.string.web_failed_reload)) }
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
private fun createWebView(
    activity: Activity,
    entry: WebEntry,
    query: String,
    bridge: Bridge,
    onFailed: () -> Unit,
    chooseFiles: (ValueCallback<Array<Uri>>, List<String>) -> Unit,
): WebView {
    // 릴리스에서는 크롬 원격 디버깅을 끈다
    WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
    val loader = WebViewAssetLoader.Builder()
        .setDomain(ASSET_HOST)
        .addPathHandler("/app/", AppAssets(activity, entry.root))
        .addPathHandler(ARTIFACT_VIEW_PATH, ArtifactViewAssets(bridge.views))
        .build()

    return WebView(activity).apply {
        // 높이를 "내용에 맞춤"으로 두면 WebView가 vh를 0으로 계산한다(100vh·h-screen이 접힘) → 부모를 꽉 채움으로
        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            setGeolocationEnabled(false)
            mediaPlaybackRequiresUserGesture = true
            cacheMode = WebSettings.LOAD_NO_CACHE
        }
        webViewClient = object : WebViewClient() {
            // 처음 화면(최상위 프레임)을 못 불러옴 — 하위 자원 오류는 무시
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: android.webkit.WebResourceError) {
                if (request.isForMainFrame) onFailed()
            }

            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, errorResponse: WebResourceResponse) {
                if (request.isForMainFrame && errorResponse.statusCode >= 400) onFailed()
            }

            // 렌더 프로세스가 죽거나 메모리 부족으로 회수됨 — true를 돌려 앱이 같이 죽지 않게 하고 다시 불러오기를 안내한다
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                onFailed()
                return true
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                officeFileId(url)?.let { return bridge.officeFile(it) }
                // 결과물 미리보기의 외부 라이브러리 (세 CDN만). 화면 CSP는 script-src 'self'라 화면 코드는 여전히 못 불러온다
                if (!request.isForMainFrame && url.scheme == "https" && url.host in ARTIFACT_CDN_HOSTS) return null
                // 자산만 연다. 그 밖(인터넷·PC 주소·content://·file://)은 모두 막는다
                if (url.scheme == "https" && url.host == ASSET_HOST) return loader.shouldInterceptRequest(url) ?: blocked()
                return blocked()
            }

            // 화면 밖으로 나가는 탐색은 막는다 (자산 안 이동만 허용). 사람이 누른 http·https 링크는 기기 브라우저로 넘긴다
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (request.isForMainFrame && request.hasGesture() && isExternalLink(url.scheme, url.host)) {
                    try {
                        activity.startActivity(Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE))
                    } catch (_: ActivityNotFoundException) {
                    }
                    return true
                }
                if (url.scheme != "https" || url.host != ASSET_HOST) return true
                // 미리보기 틀(iframe)은 맡긴 문서 주소로만 연다
                return !(url.path?.startsWith("/app/") == true || (!request.isForMainFrame && url.path?.startsWith(ARTIFACT_VIEW_PATH) == true))
            }
        }
        webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                chooseFiles(callback, params.acceptTypes.filter { it.isNotBlank() })
                return true
            }

            // 화면의 confirm·alert·prompt를 네이티브 창으로 (없으면 confirm이 늘 false라 QR 다시 만들기 등이 막힌다)
            override fun onJsAlert(view: WebView, url: String, message: String, result: JsResult): Boolean {
                AlertDialog.Builder(activity).setMessage(message)
                    .setPositiveButton(S.get(R.string.btn_ok)) { _, _ -> result.confirm() }
                    // 알릴 뿐인 창이라 뒤로 가기·바깥 누름도 확인으로 닫는다
                    .setOnCancelListener { result.confirm() }.show()
                return true
            }

            override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
                AlertDialog.Builder(activity).setMessage(message)
                    .setPositiveButton(S.get(R.string.btn_ok)) { _, _ -> result.confirm() }
                    .setNegativeButton(S.get(R.string.btn_cancel)) { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }.show()
                return true
            }

            override fun onJsPrompt(view: WebView, url: String, message: String, defaultValue: String?, result: JsPromptResult): Boolean {
                val input = EditText(activity).apply { setText(defaultValue.orEmpty()) }
                AlertDialog.Builder(activity).setMessage(message).setView(input)
                    .setPositiveButton(S.get(R.string.btn_ok)) { _, _ -> result.confirm(input.text.toString()) }
                    .setNegativeButton(S.get(R.string.btn_cancel)) { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }.show()
                return true
            }

            // 화면 콘솔은 디버그 빌드에서만 logcat으로 (릴리스는 화면 글이 기기 기록에 남지 않게)
            override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                if (BuildConfig.DEBUG) android.util.Log.d("OfficeWeb", "${message.messageLevel()} ${message.message()} (${message.sourceId()}:${message.lineNumber()})")
                return true
            }

            // 카메라·마이크·위치는 화면에 주지 않는다
            override fun onPermissionRequest(request: PermissionRequest) = request.deny()
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) =
                callback.invoke(origin, false, false)
        }

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(this, "OfficeBridge", setOf(ASSET_ORIGIN)) { _, message, origin, isMainFrame, reply ->
                // 자산 출처의 최상위 프레임만 (iframe·다른 출처는 무시)
                if (isMainFrame && origin.toString() == ASSET_ORIGIN) bridge.receive(message.data ?: "", reply)
            }
            // 크기가 정해진 뒤에 연다: 높이 0일 때 열면 vh(100vh·h-screen)가 0으로 굳어 화면이 접힌다
            addOnLayoutChangeListener(object : android.view.View.OnLayoutChangeListener {
                override fun onLayoutChange(v: android.view.View, l: Int, t: Int, r: Int, b: Int, ol: Int, ot: Int, or: Int, ob: Int) {
                    if (b - t <= 0 || r - l <= 0) return
                    v.removeOnLayoutChangeListener(this)
                    loadUrl(entry.url + query)
                }
            })
        } else {
            loadDataWithBaseURL(null, "<p style='font-family:sans-serif;padding:24px'>" + S.get(R.string.webview_old) + "</p>", "text/html", "utf-8", null)
        }
    }
}

/** 화면 메시지 처리: v2 호출·첨부·저장과 이벤트 전달 */
private class Bridge(
    private val activity: Activity,
    private val repo: OfficeRepository,
    private val scope: CoroutineScope,
) : EventSink {
    private val main = Handler(Looper.getMainLooper())
    private var reply: JavaScriptReplyProxy? = null
    private var isReady = false
    private var isForeground = true
    private val backQueue = BackQueue()
    /** 화면이 키보드 높이를 직접 처리하는지 (ready의 features "ime") — 바뀌면 셸 패딩이 다시 그려진다 */
    var isImeByScreen by androidx.compose.runtime.mutableStateOf(false)
        private set
    private var lastIme = -1
    private var lastChip = -1
    /** 화면이 ready를 보낼 때마다 늘어난다 (화면이 다시 읽히면 칩 폭을 다시 알리기 위함) */
    var readyTick by androidx.compose.runtime.mutableStateOf(0)
        private set
    /** 화면이 제목 줄에 PC 칩 자리를 비워 줄 수 있는지 (ready의 features "pc-chip") */
    var hasPcChip by androidx.compose.runtime.mutableStateOf(false)
        private set
    /** 이 화면에서 ready를 한 번이라도 받았는지 (불러오는 동안 별도 PC 줄이 깜빡이지 않게) */
    var isReadySeen by androidx.compose.runtime.mutableStateOf(false)
        private set
    /** 화면이 알린 "지금 칩 자리(왼쪽 위)에 제목 줄이 보인다" — 덮이면 false (ready마다 다시 알린다) */
    var isChipSlot by androidx.compose.runtime.mutableStateOf(false)
        private set
    /** 화면이 알린 칩 자리 (폰 제목 줄 가운데·태블릿 메뉴판 맨 위 칸). null이면 왼쪽 위 예전 자리 */
    var chipPlace by androidx.compose.runtime.mutableStateOf<ChipPlace?>(null)
        private set
    /** 화면이 알린 라이트/다크 (칩 색). null이면 폰 시스템 테마 — 자리를 알리면서 테마는 안 보내는 옛 화면 */
    var chipDark by androidx.compose.runtime.mutableStateOf<Boolean?>(null)
        private set
    /** 같은 요청 id를 다시 보내면 같은 Idempotency-Key — PC가 한 번만 처리한다 */
    private val session = UUID.randomUUID().toString()
    var isTablet = false
    /** 결과물 미리보기 문서 (view로 맡긴 것) */
    val views = ArtifactViews()

    /** 화면이 ready로 알린 능력 (SCREEN_CAPABILITIES 안에서만) — /v2/call·/v2/events 헤더로 PC에 알린다 */
    @Volatile private var screenCapabilities: Set<String> = emptySet()

    private val stream = EventStream(repo::currentClient, this, scope, capabilities = { screenCapabilities })
    private val reporter = GraceReporter(scope) { state, reason -> post(BridgeOut.connection(state, reason)) }

    init {
        // 네트워크가 바뀌면 (와이파이↔LTE) 옛 소켓을 버리고 바로 다시 붙는다
        scope.launch { repo.networkAvailable.collect { stream.reconnectNow() } }
        // 설정에서 알림 받지 않는 시간을 바꾸면 화면에도 바로 알린다 (처음 값은 ready 때 보낸다)
        scope.launch { repo.quiet.collect { q -> if (isReady) post(BridgeOut.quiet(q.isOn, q.startMin, q.endMin)) } }
    }

    fun receive(text: String, proxy: JavaScriptReplyProxy) {
        reply = proxy
        when (val r = parseBridge(text)) {
            is BridgeRequest.Ready -> {
                isReady = true
                isImeByScreen = "ime" in r.features
                hasPcChip = "pc-chip" in r.features
                isReadySeen = true
                isChipSlot = false
                lastChip = -1
                readyTick++
                val caps = capabilitiesOf(r.features)
                // 화면을 다시 읽어 능력이 바뀌었으면 이벤트 스트림도 새 헤더로 다시 붙는다 (연결 단위로 판정)
                val isChanged = caps != screenCapabilities
                screenCapabilities = caps
                post(BridgeOut.hello(BuildConfig.VERSION_NAME, isTablet))
                repo.quiet.value.let { q -> post(BridgeOut.quiet(q.isOn, q.startMin, q.endMin)) }
                reporter.reset()
                if (isForeground) {
                    if (isChanged && stream.isRunning) stream.stop()
                    // 이미 붙어 있으면 다시 붙어서 새 화면이 hello·snapshot·open을 받게 한다
                    if (stream.isRunning) stream.reconnectNow() else stream.start()
                }
            }
            is BridgeRequest.Call -> scope.launch {
                val key = UUID.nameUUIDFromBytes("$session:${r.id}".toByteArray()).toString()
                answerInTime(r.id) {
                    when (val res = repo.v2Call(r.method, r.args, r.confirm, key, screenCapabilities)) {
                        is ApiResult.Ok -> BridgeOut.ok(r.id, res.value)
                        is ApiResult.Fail -> BridgeOut.fail(r.id, res.error)
                    }
                }
            }
            is BridgeRequest.Browser -> scope.launch {
                val key = UUID.nameUUIDFromBytes("$session:${r.id}".toByteArray()).toString()
                answerInTime(r.id) {
                    // 앱이 내려가 있으면 그림을 묻지 않는다 — 데이터를 쓰지 않고, PC도 안 보는 것으로 친다
                    val res = if (r.method == "watch" && !isForeground) ApiResult.Fail(ApiError.PhoneOffline) else repo.v2Browser(r.method, r.args, key)
                    when (res) {
                        is ApiResult.Ok -> BridgeOut.ok(r.id, res.value)
                        is ApiResult.Fail -> BridgeOut.fail(r.id, res.error)
                    }
                }
            }
            is BridgeRequest.Upload -> scope.launch {
                val bytes = withContext(Dispatchers.Default) { runCatching { Base64.decode(r.base64, Base64.DEFAULT) }.getOrNull() }
                answerInTime(r.id) {
                    when {
                        bytes == null -> BridgeOut.fail(r.id, 0, "invalid_upload", S.get(R.string.bridge_file_read))
                        bytes.size > UPLOAD_MAX -> BridgeOut.fail(r.id, 413, "payload_too_large", S.get(R.string.bridge_file_too_big))
                        else -> when (val res = repo.v2Upload(r.name, r.mime, bytes)) {
                            is ApiResult.Ok -> BridgeOut.ok(r.id, res.value)
                            is ApiResult.Fail -> BridgeOut.fail(r.id, res.error)
                        }
                    }
                }
            }
            is BridgeRequest.Download -> scope.launch {
                answerInTime(r.id) {
                    val res = if (r.isArtifact) repo.v2Artifact(r.fileId, r.version) else repo.v2File(r.fileId)
                    when (res) {
                        is ApiResult.Fail -> BridgeOut.fail(r.id, res.error)
                        is ApiResult.Ok -> if (r.isArtifact && res.value.bytes.size > ARTIFACT_MAX) {
                            BridgeOut.fail(r.id, 413, "payload_too_large", S.get(R.string.bridge_save_failed))
                        } else {
                            val name = downloadName(res.value.disposition, r.name, r.fileId)
                            // 결과물은 PC가 text/plain으로 보낸다 — 그대로 두면 .html·.md 뒤에 .txt가 붙을 수 있어 확장자로 고른다
                            val mime = if (r.isArtifact) MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "text/plain" else res.value.mime
                            // 125초 제한에 걸려도 저장은 끝까지 하고 알린다 — 중간에 끊겨 반쪽 파일이 남지 않게 (실패하면 saveToDownloads가 지운다)
                            val saved = withContext(NonCancellable) {
                                withContext(Dispatchers.IO) { saveToDownloads(activity, name, mime, res.value.bytes) }
                                    .also { if (it) Toast.makeText(activity, S.get(R.string.download_saved, name), Toast.LENGTH_SHORT).show() }
                            }
                            if (saved) BridgeOut.ok(r.id, kotlinx.serialization.json.JsonPrimitive(name))
                            else BridgeOut.fail(r.id, 0, "save_failed", S.get(R.string.bridge_save_failed))
                        }
                    }
                }
            }
            is BridgeRequest.Read -> scope.launch {
                answerInTime(r.id) {
                    val res = repo.v2Artifact(r.fileId, r.version)
                    when (res) {
                        is ApiResult.Fail -> BridgeOut.fail(r.id, res.error)
                        is ApiResult.Ok -> if (res.value.bytes.size > ARTIFACT_MAX) {
                            BridgeOut.fail(r.id, 413, "payload_too_large", S.get(R.string.bridge_send_failed))
                        } else {
                            BridgeOut.ok(r.id, buildJsonObject {
                                put("name", downloadName(res.value.disposition, "", r.fileId))
                                put("text", res.value.bytes.toString(Charsets.UTF_8))
                            })
                        }
                    }
                }
            }
            is BridgeRequest.View -> post(BridgeOut.ok(r.id, buildJsonObject { put("url", "$ASSET_ORIGIN$ARTIFACT_VIEW_PATH${views.put(r.html)}") }))
            is BridgeRequest.Chip -> {
                isChipSlot = r.show
                chipPlace = r.place
                if (r.dark != null) chipDark = r.dark
            }
            is BridgeRequest.BackResult -> backQueue.answer(r.handled)
            is BridgeRequest.Invalid -> r.id?.let { post(BridgeOut.fail(it, 0, "invalid_message", S.get(R.string.bridge_bad_request))) }
        }
    }

    /** 첨부 그림·파일 (office-file 주소). WebView의 별도 스레드에서 불린다 */
    fun officeFile(id: String): WebResourceResponse {
        val res = runBlocking { repo.v2File(id) }
        return if (res is ApiResult.Ok) {
            WebResourceResponse(
                res.value.mime.substringBefore(';').trim(), null, 200, "OK",
                mapOf("Cache-Control" to "private, max-age=3600", "X-Content-Type-Options" to "nosniff"),
                ByteArrayInputStream(res.value.bytes),
            )
        } else {
            WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }
    }

    suspend fun askBack(): Boolean {
        if (!isReady) return false
        return backQueue.ask { post(BridgeOut.back()) }
    }

    /** 키보드 높이를 화면에 알린다: insets 메시지 + CSS 변수 --ime (화면이 둘 중 무엇을 써도 같은 값) */
    fun sendInsets(imeDp: Int, view: WebView) {
        if (!isReady || imeDp == lastIme) return
        lastIme = imeDp
        post(BridgeOut.insets(imeDp))
        main.post { view.evaluateJavascript("document.documentElement.style.setProperty('--ime','${imeDp}px')", null) }
    }

    fun sendChip(widthDp: Int, view: WebView) {
        if (!isReady || widthDp == lastChip) return
        lastChip = widthDp
        main.post {
            view.evaluateJavascript(
                if (widthDp > 0) "(function(){var d=document.documentElement;d.style.setProperty('--pc-chip','${widthDp}px');d.dataset.pcchip=''})()"
                else "(function(){var d=document.documentElement;d.style.removeProperty('--pc-chip');delete d.dataset.pcchip})()",
                null,
            )
        }
    }

    fun onForeground() {
        isForeground = true
        // 이미 붙는 중(지연 대기)이면 깨우고, 멈춰 있었으면 새로 연다
        if (isReady) if (stream.isRunning) stream.reconnectNow() else stream.start()
    }

    fun onBackground() {
        isForeground = false
        stream.stop()
    }

    fun close() = stream.stop()

    /** 새 WebView로 다시 열기 전: 옛 화면에 묶인 상태를 비운다 (새 화면이 ready를 다시 보낸다) */
    fun resetForReload() {
        isReady = false
        reply = null
        lastIme = -1
        lastChip = -1
        hasPcChip = false
        isReadySeen = false
        isChipSlot = false
        chipPlace = null
        chipDark = null
        backQueue.reset()
    }

    // ── EventSink ──
    override fun onEvent(name: String, data: String) {
        BridgeOut.event(name, data)?.let(::post)
    }

    override fun onHello(resync: Boolean) {
        if (resync) post(BridgeOut.resync())
    }

    override fun onState(state: String, reason: String?) {
        reporter.report(state, reason)
    }

    // 스트림이 다시 열렸다 = PC에 닿는다. 셸이 들고 있던 "닿지 않음"을 지운다 (화면은 connection으로 따로 안다)
    // 스트림이 시작할 때 잡은 연결 식별자(from)를 그대로 받는다 — 여기서 currentClient()를 다시 읽으면 이미 B로 바뀐 뒤의 A 신호가 B에 붙는다
    override fun onOpened(from: com.claudeoffice.remote.net.RemoteClient) {
        main.post { repo.markReachableFrom(from) }
    }

    override fun onFatal(error: com.claudeoffice.remote.net.ApiError, from: com.claudeoffice.remote.net.RemoteClient) {
        reporter.report("closed", appCode(error))
        // 실행할 때 화면 PC가 아직 from일 때만 반영한다
        main.post { repo.applyV2ErrorFrom(from, error) }
    }

    /**
     * 화면(bridge.ts)은 130초 동안 답이 없으면 '휴대폰 앱이 답하지 않아요'로 끝낸다 (BRIDGE_TIMEOUT_MS).
     * PC 호출은 길을 바꿔 가며 그보다 오래 걸릴 수 있어, 그 전에 이유(PC가 늦음)를 담아 먼저 답한다 (v1-diff 1659)
     */
    private suspend fun answerInTime(id: String, block: suspend () -> String) {
        post(withTimeoutOrNull(BRIDGE_ANSWER_MS) { block() } ?: BridgeOut.fail(id, 0, "pc_slow", S.get(R.string.bridge_pc_slow)))
    }

    private fun post(text: String) {
        main.post { runCatching { reply?.postMessage(text) } }
    }
}

/** 휴대폰의 다운로드 폴더에 저장 (Android 10+는 권한 없이 MediaStore, 그 전은 앱 전용 다운로드 폴더) */
private fun saveToDownloads(context: Context, name: String, mime: String, bytes: ByteArray): Boolean = runCatching {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        // 다 쓰기 전에는 숨겨 두고(IS_PENDING), 쓰다 실패하면 지운다 — 다운로드 폴더에 반쪽 파일이 보이지 않게
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            put(MediaStore.Downloads.MIME_TYPE, mime.substringBefore(';'))
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val resolver = context.contentResolver
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
        val isWritten = runCatching { resolver.openOutputStream(uri)?.use { it.write(bytes) } != null }.getOrDefault(false)
        if (!isWritten) {
            runCatching { resolver.delete(uri, null, null) }
            return false
        }
        resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
    } else {
        val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: return false
        val file = java.io.File(dir, name)
        runCatching { file.writeBytes(bytes) }.onFailure { file.delete(); return false }
    }
    true
}.getOrDefault(false)
