// 주소(IP)+연결 코드로 연결하는 화면 (설계서 8절). QR을 못 찍을 때(카메라 없음·원격)의 대안

package com.claudeoffice.remote.ui

import com.claudeoffice.remote.R
import com.claudeoffice.remote.S

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.claudeoffice.remote.net.PairError
import com.claudeoffice.remote.net.PairFailure
import com.claudeoffice.remote.net.PairPlace
import com.claudeoffice.remote.net.pairPlaceOf
import com.claudeoffice.remote.net.QrPayload
import com.claudeoffice.remote.net.RecordingTransport
import com.claudeoffice.remote.net.checkPairInput
import com.claudeoffice.remote.net.isPairCode
import com.claudeoffice.remote.net.pairWithHost
import com.claudeoffice.remote.net.resolvePairAddress
import com.claudeoffice.remote.net.toPayload
import com.claudeoffice.remote.ui.theme.Office
import com.claudeoffice.remote.ui.theme.Radius
import com.claudeoffice.remote.ui.theme.Space
import com.claudeoffice.remote.ui.theme.Type
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** 한 번 교환해 QR과 같은 QrPayload를 만든다. 실패하면 PairFailure */
suspend fun pairByAddress(hostText: String, portText: String, code: String, clientName: String): QrPayload {
    val (h, port) = resolvePairAddress(hostText, portText)
    checkPairInput(h, port, code)
    val r = withContext(Dispatchers.IO) { pairWithHost(RecordingTransport(h, port), code, clientName) }
    return r.toPayload(h, port)
}

@Composable
fun ManualConnectScreen(onPayload: (QrPayload) -> Unit, onClose: () -> Unit) {
    val c = Office.colors
    val scope = rememberCoroutineScope()
    var host by rememberSaveable { mutableStateOf("") }
    var code by rememberSaveable { mutableStateOf("") }
    var port by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    // PC에 닿지 않음: 한 줄 오류 대신 장소별 안내 + [다시 시도] (시안 5번 폰). 그때 넣은 주소로 장소를 고른다
    var unreachAt by remember { mutableStateOf<PairPlace?>(null) }

    fun message(e: PairFailure) = when (e.error) {
        PairError.BAD_HOST -> S.get(R.string.manual_err_host)
        PairError.BAD_PORT -> S.get(R.string.manual_err_port)
        PairError.BAD_CODE -> S.get(R.string.manual_err_code)
        PairError.UNREACHABLE -> S.get(R.string.manual_err_unreachable)
        PairError.CLOSED -> S.get(R.string.manual_err_closed)
        PairError.SPKI_MISMATCH -> S.get(R.string.manual_err_mismatch)
        PairError.SERVER_PROOF_MISMATCH -> S.get(R.string.manual_err_server_proof)
        PairError.WRONG_CODE -> e.remaining?.let { S.get(R.string.manual_err_wrong, it) } ?: S.get(R.string.manual_err_wrong_plain)
        PairError.FULL -> S.get(R.string.manual_err_full)
        PairError.FAILED -> S.get(R.string.manual_err_failed)
    }

    val colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = c.primary, unfocusedBorderColor = c.outlineInput,
        focusedContainerColor = c.surface, unfocusedContainerColor = c.surface, disabledContainerColor = c.surface,
    )

    Column(
        Modifier.fillMaxSize().background(c.background).verticalScroll(rememberScrollState()).padding(horizontal = Space.s5),
        verticalArrangement = Arrangement.spacedBy(Space.s3),
    ) {
        Spacer(Modifier.height(Space.s5))
        Text(S.get(R.string.manual_title), style = Type.titleLarge, color = c.onSurface)
        Text(S.get(R.string.manual_intro), style = Type.bodySmall.copy(lineBreak = WORD_BREAK), color = c.onSurfaceMuted)
        OutlinedTextField(
            value = host, onValueChange = { host = it.take(255); error = null; unreachAt = null }, enabled = !busy, singleLine = true,
            label = { Text(S.get(R.string.manual_host_label)) },
            placeholder = { Text(S.get(R.string.manual_host_hint)) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
            modifier = Modifier.fillMaxWidth(), textStyle = Type.bodyLarge, shape = Radius.lg, colors = colors,
        )
        OutlinedTextField(
            value = code, onValueChange = { code = it.filter { ch -> ch.isLetterOrDigit() || ch == '-' || ch == ' ' }.take(20); error = null; unreachAt = null }, enabled = !busy, singleLine = true,
            label = { Text(S.get(R.string.manual_code_label)) },
            supportingText = if (code.isNotBlank() && !isPairCode(code)) {
                { Text(S.get(R.string.manual_code_short), style = Type.bodySmall, color = c.onSurfaceMuted) }
            } else null,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Ascii, capitalization = KeyboardCapitalization.Characters),
            modifier = Modifier.fillMaxWidth(), textStyle = Type.bodyLarge, shape = Radius.lg, colors = colors,
        )
        OutlinedTextField(
            value = port, onValueChange = { port = it.filter(Char::isDigit).take(5); error = null; unreachAt = null }, enabled = !busy, singleLine = true,
            label = { Text(S.get(R.string.manual_port_label)) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.fillMaxWidth(), textStyle = Type.bodyLarge, shape = Radius.lg, colors = colors,
        )
        error?.let { Text(it, style = Type.bodyLarge.copy(lineBreak = WORD_BREAK), color = c.statusError) }
        unreachAt?.let { UnreachableHelp(it) }
        PrimaryButton(
            if (busy) S.get(R.string.manual_checking) else if (unreachAt != null) S.get(R.string.btn_retry) else S.get(R.string.manual_connect),
            {
                busy = true
                error = null
                unreachAt = null
                scope.launch {
                    try {
                        val p = pairByAddress(host, port, code, android.os.Build.MODEL ?: "phone")
                        onPayload(p)
                    } catch (e: PairFailure) {
                        if (e.error == PairError.UNREACHABLE) unreachAt = pairPlaceOf(host) else error = message(e)
                    } finally {
                        busy = false
                    }
                }
            },
            Modifier.fillMaxWidth(),
            enabled = !busy && host.isNotBlank() && isPairCode(code),
        )
        PlainTextButton(S.get(R.string.btn_go_back), onClose, Modifier.fillMaxWidth(), enabled = !busy)
        Spacer(Modifier.height(Space.s5))
    }
}

/** 한국어도 글자마다 꺾지 않고 낱말(어절) 단위로 줄을 바꾼다 ('연결 코/드' 방지, 시안 5번 폰 검수) */
private val WORD_BREAK = LineBreak(LineBreak.Strategy.HighQuality, LineBreak.Strictness.Normal, LineBreak.WordBreak.Phrase)

/** PC에 닿지 않았을 때: 제목 + 앱 열림 확인(입력은 그대로) + 넣은 주소의 장소에 맞는 확인 한 줄. 모르면 두 장소 모두. PC가 꺼졌다고 단정하지 않는다 */
@Composable
private fun UnreachableHelp(place: PairPlace) {
    val c = Office.colors
    val body = Type.bodyLarge.copy(lineBreak = WORD_BREAK)
    Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
        Text(S.get(R.string.manual_fail_title), style = Type.titleMedium.copy(lineBreak = WORD_BREAK), color = c.statusError)
        Text(S.get(R.string.manual_fail_body), style = body, color = c.onSurface)
        val rows = when (place) {
            PairPlace.WIFI -> listOf(R.string.manual_fail_wifi_head to R.string.manual_fail_wifi_line)
            PairPlace.TAILSCALE -> listOf(R.string.manual_fail_ts_head to R.string.manual_fail_ts_line)
            PairPlace.UNKNOWN -> listOf(R.string.manual_fail_wifi_head to R.string.manual_fail_wifi_line, R.string.manual_fail_ts_head_short to R.string.manual_fail_ts_line)
        }
        rows.forEach { (head, line) ->
            Column {
                Text(S.get(head), style = body.copy(fontWeight = FontWeight.SemiBold), color = c.onSurface)
                Text(S.get(line), style = Type.bodySmall.copy(lineBreak = WORD_BREAK), color = c.onSurfaceMuted)
            }
        }
    }
}
