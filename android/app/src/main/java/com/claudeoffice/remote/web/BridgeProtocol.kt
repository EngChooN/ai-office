// 화면(WebView 안의 PC 화면 모바일 빌드) ↔ 셸(Kotlin) 메시지. 계약은 docs/specs/android-bridge.md
// 화면 → 셸: OfficeBridge.postMessage(JSON 문자열)    셸 → 화면: OfficeBridge.onmessage (event.data = JSON 문자열)
// 메시지는 모두 한 줄 JSON이고, 요청 id마다 응답을 꼭 한 번 보낸다

package com.claudeoffice.remote.web

import com.claudeoffice.remote.R
import com.claudeoffice.remote.S

import com.claudeoffice.remote.net.ApiError
import com.claudeoffice.remote.net.protocolJson
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** 화면이 한 번에 보낼 수 있는 메시지 크기 (첨부 20MB를 base64로 담는 경우까지) */
const val BRIDGE_MESSAGE_MAX = 28 * 1024 * 1024

/** 메서드 이름: OfficeApi 이름 모양만 (서버가 목록과 대조한다) */
private val METHOD_NAME = Regex("^[A-Za-z][A-Za-z0-9]{0,63}$")
private val REQUEST_ID = Regex("^[A-Za-z0-9_.:-]{1,64}$")
private val FILE_ID = Regex("^[0-9a-fA-F-]{36}$")

/**
 * 화면이 ready features로 알린 것 중 PC에 그대로 알리는 능력 (헤더 X-Office-Capabilities, docs/specs/office-iso-tech.md 4-3절).
 * "iso-office" = 회사 레벨 11 이상을 그릴 수 있는 화면 — 없으면 PC가 레벨을 10으로 줄여 보낸다 (예전 번들이 빈 화면이 되지 않게).
 * 셸은 모르는 값을 넘기지 않는다
 */
val SCREEN_CAPABILITIES = setOf("iso-office")
const val CAPABILITIES_HEADER = "X-Office-Capabilities"

fun capabilitiesOf(features: Set<String>): Set<String> = features intersect SCREEN_CAPABILITIES

sealed interface BridgeRequest {
    /**
     * 화면이 준비됨 → 셸이 hello를 보내고 이벤트 스트림을 연다.
     * features: 화면이 스스로 하겠다고 알리는 것. "ime" = 키보드 높이를 insets 메시지·CSS --ime로 받아 화면이 직접 비킨다
     * (그러면 셸은 WebView 크기를 줄이지 않는다 — 두 쪽이 함께 올려 이중으로 뜨지 않게).
     * "iso-office" 등 SCREEN_CAPABILITIES에 있는 값은 /v2/call·/v2/events 요청 헤더로 PC에 알린다
     */
    data class Ready(val features: Set<String> = emptySet()) : BridgeRequest
    /** 화면이 "칩 자리 비울 수 있고 지금 제목 줄이 맨 위에 보인다"를 알림 (직원 패널·팝업·안내가 위를 덮으면 false).
     *  place: 칩을 놓을 자리(CSS px = dp) — 옛 화면은 보내지 않아 null(왼쪽 위 예전 자리).
     *  dark: 화면의 라이트/다크 — 칩 글자색을 화면 바탕에 맞춘다(12-21: 폰 다크·앱 라이트면 흰 글자가 묻혔다). 옛 화면은 null(폰 시스템 테마) */
    data class Chip(val show: Boolean, val place: ChipPlace? = null, val dark: Boolean? = null) : BridgeRequest
    /** window.office.<method>(...args) — POST /v2/call */
    data class Call(val id: String, val method: String, val args: JsonArray, val confirm: Boolean) : BridgeRequest
    /** 직원 브라우저 보기·조작 — POST /v2/browser. args에 입력한 글이 들어 있을 수 있어 기록에 남기지 않는다 */
    data class Browser(val id: String, val method: String, val args: JsonArray) : BridgeRequest {
        override fun toString() = "Browser(id=$id, method=$method)"
    }
    /** saveAttachments의 파일 하나 — POST /v2/attachments */
    data class Upload(val id: String, val name: String, val mime: String, val base64: String) : BridgeRequest
    /**
     * 휴대폰에 저장 (openAttachment·결과물 내려받기 대신).
     * isArtifact면 fileId는 결과물 id — GET /v2/artifacts/{id}[/{version}] (version null = 최신), 아니면 첨부 — GET /v2/files/{id}
     */
    data class Download(val id: String, val fileId: String, val name: String, val isArtifact: Boolean = false, val version: Int? = null) : BridgeRequest
    /** 결과물 원본 텍스트를 화면에 넘긴다 (저장 안 함, 화면이 격리 틀로만 그린다) — GET /v2/artifacts/{id}[/{version}] */
    data class Read(val id: String, val fileId: String, val version: Int? = null) : BridgeRequest
    /** 화면이 그린 결과물 문서를 셸에 맡기고 미리보기 주소를 받는다 (srcDoc은 화면 CSP를 물려받아 스크립트가 막힌다) */
    data class View(val id: String, val html: String) : BridgeRequest
    /** 셸이 보낸 back에 대한 답: 화면이 처리했는지 (시트 닫기·이전 화면 등) */
    data class BackResult(val handled: Boolean) : BridgeRequest
    /** 모양이 틀림 — id가 있으면 오류로 답한다 */
    data class Invalid(val id: String?, val reason: String) : BridgeRequest
}

private fun JsonObject.str(key: String) = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content
private fun JsonObject.num(key: String) = (this[key] as? JsonPrimitive)?.takeIf { !it.isString }?.content?.toDoubleOrNull()?.takeIf { it.isFinite() }

/** 화면이 알려 준 PC 칩 자리 (dp). x = 칩 왼쪽 끝, y = 칩 세로 가운데, w = 쓸 수 있는 폭.
 *  pad = 제목 줄처럼 칩 폭만큼 글자를 비켜야 하는 자리인지 (태블릿 메뉴판 맨 위 칸은 칩만 놓여 false) */
data class ChipPlace(val x: Int, val y: Int, val w: Int, val pad: Boolean)

private fun JsonObject.chipPlace(): ChipPlace? {
    val x = num("x") ?: return null
    val y = num("y") ?: return null
    val w = num("w") ?: return null
    if (x < 0 || y < 0 || w <= 0 || x > 4000 || y > 4000 || w > 4000) return null
    return ChipPlace(x.toInt(), y.toInt(), w.toInt(), (this["pad"] as? JsonPrimitive)?.content != "false")
}

/** 결과물 버전: 없으면 Ok(null) = 최신, 1~999999 정수가 아니면 null (요청을 거절한다 — PC의 /v2/artifacts 주소 모양과 같게) */
private fun JsonObject.version(): Result<Int?>? = when (val v = this["version"]) {
    null, JsonNull -> Result.success(null)
    is JsonPrimitive -> v.takeIf { !it.isString }?.content?.toIntOrNull()?.takeIf { it in 1..999_999 }?.let { Result.success(it) }
    else -> null
}

fun parseBridge(text: String): BridgeRequest {
    if (text.length > BRIDGE_MESSAGE_MAX) return BridgeRequest.Invalid(null, "too_large")
    val o = try {
        protocolJson.parseToJsonElement(text) as? JsonObject
    } catch (_: Exception) {
        null
    } ?: return BridgeRequest.Invalid(null, "not_json")
    val id = o.str("id")?.takeIf { REQUEST_ID.matches(it) }
    return when (o.str("type")) {
        "ready" -> BridgeRequest.Ready(
            ((o["features"] as? JsonArray).orEmpty()).mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content }.toSet(),
        )
        "call", "browser" -> {
            val method = o.str("method")?.takeIf { METHOD_NAME.matches(it) }
            val args = when (val a = o["args"]) {
                null, JsonNull -> JsonArray(emptyList())
                is JsonArray -> a
                else -> null
            }
            if (id == null || method == null || args == null) BridgeRequest.Invalid(id, "bad_call")
            else if (o.str("type") == "browser") BridgeRequest.Browser(id, method, args)
            else BridgeRequest.Call(id, method, args, (o["confirm"] as? JsonPrimitive)?.content == "true")
        }
        "upload" -> {
            val data = o.str("base64")
            if (id == null || data == null) BridgeRequest.Invalid(id, "bad_upload")
            else BridgeRequest.Upload(id, o.str("name").orEmpty().ifBlank { "file" }, o.str("mime").orEmpty(), data)
        }
        "download" -> {
            val fileId = o.str("fileId")?.takeIf { FILE_ID.matches(it) }
            val isArtifact = o.str("kind") == "artifact"
            val version = if (isArtifact) o.version() else Result.success(null)
            if (id == null || fileId == null || version == null) BridgeRequest.Invalid(id, "bad_download")
            else BridgeRequest.Download(id, fileId, o.str("name").orEmpty(), isArtifact, version.getOrNull())
        }
        "read" -> {
            val fileId = o.str("fileId")?.takeIf { FILE_ID.matches(it) }
            val version = o.version()
            if (id == null || fileId == null || version == null) BridgeRequest.Invalid(id, "bad_read")
            else BridgeRequest.Read(id, fileId, version.getOrNull())
        }
        "view" -> {
            val html = o.str("html")?.takeIf { it.length <= ARTIFACT_VIEW_MAX }
            if (id == null || html == null) BridgeRequest.Invalid(id, "bad_view") else BridgeRequest.View(id, html)
        }
        "chip" -> BridgeRequest.Chip((o["show"] as? JsonPrimitive)?.content == "true", o.chipPlace(), (o["dark"] as? JsonPrimitive)?.takeIf { !it.isString }?.content?.toBooleanStrictOrNull())
        "backResult" -> BridgeRequest.BackResult((o["handled"] as? JsonPrimitive)?.content == "true")
        else -> BridgeRequest.Invalid(id, "unknown_type")
    }
}

/** 결과물 원본 상한 — PC의 V2_ARTIFACT_MAX(5MB)와 같다 (셸도 한 번 더 막는다) */
const val ARTIFACT_MAX = 5 * 1024 * 1024

/** 맡기는 문서 상한 (글자 수) — 원본 5MB가 마크다운→HTML로 늘어나는 몫까지 */
const val ARTIFACT_VIEW_MAX = 2 * ARTIFACT_MAX

/** 결과물 미리보기 주소의 경로 (자산 출처 아래, 화면 CSP의 frame-src는 이 경로만 허용) */
const val ARTIFACT_VIEW_PATH = "/artifact-view/"

/** 결과물이 외부 라이브러리를 불러올 수 있는 곳 — 화면의 ARTIFACT_CDNS(app/src/shared/artifact.ts)와 같게 */
val ARTIFACT_CDN_HOSTS = setOf("cdnjs.cloudflare.com", "unpkg.com", "cdn.jsdelivr.net")

/**
 * 미리보기 문서 응답의 CSP — 화면의 ARTIFACT_CSP(app/src/shared/artifact.ts)와 같게.
 * sandbox로 앱과 다른 출처(opaque)에 가둬 OfficeBridge·자산에 닿지 못하고, 인라인 스크립트·세 CDN만 허용한다
 */
val ARTIFACT_CSP: String = ARTIFACT_CDN_HOSTS.joinToString(" ") { "https://$it" }.let { cdns ->
    "default-src 'none'; script-src 'unsafe-inline' $cdns; style-src 'unsafe-inline' $cdns; img-src data: blob:; " +
        "font-src data: $cdns; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; sandbox allow-scripts allow-forms"
}

/** 맡은 미리보기 문서 — 최근 몇 개만 메모리에 둔다 (WebView 스레드에서도 읽으므로 잠근다) */
class ArtifactViews(private val keep: Int = 4) {
    private val docs = LinkedHashMap<String, String>()

    @Synchronized fun put(html: String): String {
        val token = java.util.UUID.randomUUID().toString()
        docs[token] = html
        while (docs.size > keep) docs.remove(docs.keys.first())
        return token
    }

    /** 경로(토큰)로 찾는다. UUID 모양이 아니면 null */
    @Synchronized fun get(token: String): String? = token.takeIf { FILE_ID.matches(it) }?.let { docs[it] }
}

/**
 * 휴대폰에 저장할 이름: PC가 준 Content-Disposition의 filename*(UTF-8 퍼센트 인코딩)을 먼저, 없으면 화면이 준 이름, 그것도 없으면 id.
 * 경로 문자(/ \)·제어 문자는 _로, 앞쪽 점은 빼고(숨김 파일·상위 폴더 이름이 되지 않게), 120자까지
 */
fun downloadName(disposition: String?, fallback: String, fileId: String): String {
    val fromPc = disposition?.let { Regex("filename\\*=UTF-8''([^;]+)", RegexOption.IGNORE_CASE).find(it)?.groupValues?.get(1) }
        ?.let { runCatching { java.net.URLDecoder.decode(it.trim().replace("+", "%2B"), "UTF-8") }.getOrNull() }
    val raw = listOf(fromPc, fallback).firstOrNull { !it.isNullOrBlank() } ?: fileId
    return raw.replace(Regex("[/\\\\\\x00-\\x1f]"), "_").trimStart('.').take(120).ifBlank { fileId }
}

// ── 셸 → 화면 ─────────────────────────────────────────

object BridgeOut {
    fun hello(appVersion: String, isTablet: Boolean): String = buildJsonObject {
        put("type", "hello")
        put("platform", "android")
        put("appVersion", appVersion)
        put("protocol", 2)
        put("isTablet", isTablet)
    }.toString()

    fun ok(id: String, result: JsonElement): String = buildJsonObject {
        put("type", "result")
        put("id", id)
        put("ok", true)
        put("result", result)
    }.toString()

    /**
     * 실패: status·code·message는 서버 오류 본문 그대로(pc_only의 alternative, blocked의 reason 포함).
     * 응답을 못 받은 경우는 status 0, code는 앱이 붙인 이름(unreachable 등)
     */
    fun fail(id: String, status: Int, code: String, message: String, alternative: String? = null, reason: String? = null): String = buildJsonObject {
        put("type", "result")
        put("id", id)
        put("ok", false)
        put("error", buildJsonObject {
            put("status", status)
            put("code", code)
            put("message", message)
            if (alternative != null) put("alternative", alternative)
            if (reason != null) put("reason", reason)
        })
    }.toString()

    fun fail(id: String, e: ApiError): String = when (e) {
        is ApiError.Remote -> fail(id, e.status, e.code, e.message, bodyString(e.body, "alternative"), bodyString(e.body, "reason"))
        else -> fail(id, 0, appCode(e), appMessage(e))
    }

    /** data는 서버가 보낸 JSON 그대로 (한 번 해석해 깨진 값은 보내지 않는다) */
    fun event(name: String, data: String): String? {
        val parsed = try {
            protocolJson.parseToJsonElement(data)
        } catch (_: Exception) {
            return null
        }
        return buildJsonObject {
            put("type", "event")
            put("name", name)
            put("data", parsed)
        }.toString()
    }

    fun connection(state: String, reason: String? = null): String = buildJsonObject {
        put("type", "connection")
        put("state", state)
        if (reason != null) put("reason", reason)
    }.toString()

    /** 이벤트를 놓쳤다 — 화면이 chatHistory()·timeline()으로 빈 구간을 다시 읽는다 (v2 8-3절) */
    fun resync(): String = """{"type":"resync"}"""

    fun back(): String = """{"type":"back"}"""

    /** 알림 받지 않는 시간 (시안 6번 폰) — 화면 첫 화면이 '쉬는 동안 기다리는 일'을 셀 때 쓴다. start·end는 하루 중 분 */
    fun quiet(on: Boolean, start: Int, end: Int): String = buildJsonObject {
        put("type", "quiet")
        put("on", on)
        put("start", start)
        put("end", end)
    }.toString()

    /** 키보드·시스템 바가 WebView를 가리는 높이 (CSS px). 화면이 features에 "ime"를 알렸을 때만 보낸다 */
    fun insets(ime: Int): String = buildJsonObject {
        put("type", "insets")
        put("ime", ime)
    }.toString()

    /** 오류 본문의 문자열 필드 하나 (pc_only의 alternative, blocked의 reason) */
    private fun bodyString(body: String?, key: String): String? = try {
        ((body?.let { protocolJson.parseToJsonElement(it) } as? JsonObject)?.get(key) as? JsonPrimitive)?.takeIf { it.isString }?.content
    } catch (_: Exception) {
        null
    }
}

/** 응답을 못 받은 오류의 이름 (화면이 문구를 고른다) */
fun appCode(e: ApiError): String = when (e) {
    ApiError.PhoneOffline -> "phone_offline"
    ApiError.RemoteOff -> "remote_off"
    ApiError.Unreachable -> "unreachable"
    ApiError.PinMismatch -> "pin_mismatch"
    ApiError.TokenRevoked -> "token_revoked"
    ApiError.Unauthorized -> "unauthorized"
    is ApiError.Locked -> "auth_locked"
    ApiError.NeedsPcUpdate -> "protocol_unsupported"
    is ApiError.RateLimited -> "rate_limited"
    is ApiError.Unavailable -> "office_unavailable"
    ApiError.ServerError -> "internal_error"
    is ApiError.BadResponse -> "bad_response"
    else -> "app_error"
}

fun appMessage(e: ApiError): String = when (e) {
    ApiError.PhoneOffline -> S.get(R.string.state_offline_title)
    ApiError.RemoteOff, ApiError.Unreachable -> S.get(R.string.state_unreach_title)
    is ApiError.RateLimited -> S.get(R.string.bridge_rate)
    ApiError.ServerError -> S.get(R.string.bridge_server_error)
    else -> S.get(R.string.bridge_send_failed)
}
