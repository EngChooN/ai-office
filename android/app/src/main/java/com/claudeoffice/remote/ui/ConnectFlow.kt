// 폰 앱 연결 화면 (A안 phone-app: qr · pick-pc · connecting · fail).
// 공통 틀: 위 제목 줄 + 스크롤 본문 + 아래 고정 행동 버튼. 단계 목록(✓ 끝남 · ▶ 지금 · ! 실패 · ○ 아직)으로 어디까지 왔는지 보여 준다

package com.claudeoffice.remote.ui

import com.claudeoffice.remote.R
import com.claudeoffice.remote.S

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.claudeoffice.remote.data.PcInfo
import com.claudeoffice.remote.data.PcListState
import com.claudeoffice.remote.net.ApiError
import com.claudeoffice.remote.ui.theme.Office
import com.claudeoffice.remote.ui.theme.Radius
import com.claudeoffice.remote.ui.theme.Space
import com.claudeoffice.remote.ui.theme.Type
import kotlinx.coroutines.launch

// ── 공통 틀 ─────────────────────────────────────────

/** 위 제목 줄(56dp) + 스크롤 본문 + 아래 고정 버튼. navIcon이 있으면 왼쪽에 닫기/뒤로 */
@Composable
fun ConnectScaffold(
    title: String,
    navIcon: ImageVector? = null,
    onNav: (() -> Unit)? = null,
    action: (@Composable () -> Unit)? = null,
    foot: (@Composable ColumnScope.() -> Unit)? = null,
    body: @Composable ColumnScope.() -> Unit,
) {
    val c = Office.colors
    Column(Modifier.fillMaxSize().background(c.background)) {
        Row(Modifier.fillMaxWidth().height(56.dp).padding(horizontal = Space.s1), verticalAlignment = Alignment.CenterVertically) {
            if (navIcon != null && onNav != null) {
                IconButton(onClick = onNav, modifier = Modifier.size(48.dp)) { Icon(navIcon, contentDescription = S.get(R.string.cd_close), tint = c.onSurface) }
            } else {
                Spacer(Modifier.width(Space.s3))
            }
            Text(title, style = Type.titleMedium, color = c.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f).semantics { heading() })
            action?.invoke()
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(c.outline))
        Column(
            Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(Space.s4),
            verticalArrangement = Arrangement.spacedBy(Space.s4),
            content = body,
        )
        if (foot != null) {
            Box(Modifier.fillMaxWidth().height(1.dp).background(c.outline))
            Column(Modifier.fillMaxWidth().padding(horizontal = Space.s4, vertical = Space.s3), verticalArrangement = Arrangement.spacedBy(Space.s2), content = foot)
        }
    }
}

enum class StepMark { DONE, NOW, FAIL, TODO }

/** 단계 목록: ✓ 끝남(초록) · ▶ 지금(파랑, 굵게) · ! 실패(빨강) · ○ 아직(흐리게) */
@Composable
fun StepList(steps: List<Pair<StepMark, String>>) {
    val c = Office.colors
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        steps.forEach { (mark, text) ->
            val (sym, color) = when (mark) {
                StepMark.DONE -> "✓" to c.statusWorking
                StepMark.NOW -> "▶" to c.primary
                StepMark.FAIL -> "!" to c.statusError
                StepMark.TODO -> "○" to c.onSurfaceMuted
            }
            val textColor = when (mark) {
                StepMark.FAIL -> c.statusError
                StepMark.TODO -> c.onSurfaceMuted
                else -> c.onSurface
            }
            val weight = if (mark == StepMark.NOW || mark == StepMark.FAIL) FontWeight.SemiBold else FontWeight.Normal
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(sym, style = Type.bodyLarge, color = color, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.width(22.dp))
                Text(text, style = Type.bodyLarge, color = textColor, fontWeight = weight, modifier = Modifier.weight(1f))
            }
        }
    }
}

/** 첫 화면의 할 일 하나. isMain만 파랑으로 강조한다 */
class StartStep(val text: String, val note: String? = null, val isMain: Boolean = false)

/** 번호 붙은 할 일 목록 (첫 화면). 강조하지 않는 줄도 흐리게 하지 않는다 — 앱은 1번을 이미 했는지 모른다 */
@Composable
fun StartSteps(steps: List<StartStep>) {
    val c = Office.colors
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.s3)) {
        steps.forEachIndexed { i, s ->
            Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(Space.s3)) {
                Box(Modifier.size(28.dp).background(if (s.isMain) c.primary else c.fill, CircleShape), contentAlignment = Alignment.Center) {
                    Text("${i + 1}", style = Type.bodySmall, color = if (s.isMain) c.onPrimary else c.onSurface, fontWeight = FontWeight.Bold)
                }
                Column(Modifier.weight(1f).padding(top = 2.dp)) {
                    Text(s.text, style = Type.bodyLarge, color = if (s.isMain) c.primary else c.onSurface, fontWeight = if (s.isMain) FontWeight.Bold else FontWeight.Normal)
                    s.note?.let { Text(it, style = Type.bodySmall, color = c.onSurfaceMuted) }
                }
            }
        }
    }
}

/** 옅은 바탕의 안내 상자 */
@Composable
private fun HintBox(text: String) {
    val c = Office.colors
    Text(text, style = Type.bodySmall, color = c.onSurfaceMuted, modifier = Modifier.fillMaxWidth().background(c.surface, Radius.lg).padding(Space.s3))
}

// ── 연결 중 ─────────────────────────────────────────

/**
 * 연결 중. waitingApproval이면 PC 앞 허락을 기다리는 단계 (새 휴대폰 첫 연결 — PC가 approval_pending으로 답한다).
 * address는 QR의 주소, onStop은 '연결 그만두기'
 */
@Composable
fun ConnectingScreen(address: String, waitingApproval: Boolean, onStop: () -> Unit) {
    val c = Office.colors
    ConnectScaffold(
        title = S.get(R.string.conn_ing_title),
        navIcon = Icons.AutoMirrored.Filled.ArrowBack, onNav = onStop,
        foot = { SecondaryButton(S.get(R.string.conn_stop), onStop, Modifier.fillMaxWidth()) },
    ) {
        Column(Modifier.fillMaxWidth().padding(top = Space.s5, bottom = Space.s2), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Space.s3)) {
            CircularProgressIndicator(color = c.primary, strokeWidth = 6.dp, modifier = Modifier.size(64.dp))
            Text(S.get(if (waitingApproval) R.string.conn_ing_wait_head else R.string.conn_ing_head), style = Type.titleMedium, color = c.onSurface, textAlign = TextAlign.Center)
            MutedText(S.get(if (waitingApproval) R.string.conn_ing_wait_sub else R.string.conn_ing_sub))
        }
        StepList(
            listOf(
                StepMark.DONE to S.get(R.string.conn_step_qr),
                if (waitingApproval) StepMark.DONE to S.get(R.string.conn_step_found, address) else StepMark.NOW to S.get(R.string.conn_step_find),
                (if (waitingApproval) StepMark.NOW else StepMark.TODO) to S.get(R.string.conn_step_approve),
                StepMark.TODO to S.get(R.string.conn_step_open),
            ),
        )
        if (waitingApproval) HintBox(S.get(R.string.conn_approve_note))
    }
}

// ── 실패 ─────────────────────────────────────────

private class FailText(val short: String, val title: String, val body: String, val isQrProblem: Boolean)

private fun failText(error: ApiError, isLanOnly: Boolean, isTailscale: Boolean): FailText = when (error) {
    ApiError.QrExpired -> FailText(S.get(R.string.fail_short_expired), S.get(R.string.fail_expired_t), S.get(R.string.fail_expired_b), true)
    ApiError.ApprovalDenied -> FailText(S.get(R.string.fail_short_denied), S.get(R.string.fail_denied_t), S.get(R.string.fail_denied_b), true)
    ApiError.ApprovalTimeout -> FailText(S.get(R.string.fail_short_timeout), S.get(R.string.fail_timeout_t), S.get(R.string.fail_timeout_b), true)
    ApiError.Unauthorized -> FailText(S.get(R.string.fail_short_key), S.get(R.string.qr_fail_title), S.get(R.string.qr_unauthorized), true)
    ApiError.TokenRevoked -> FailText(S.get(R.string.fail_short_key), S.get(R.string.qr_fail_title), S.get(R.string.qr_revoked), true)
    ApiError.PhoneOffline -> FailText(S.get(R.string.fail_short_unreach), S.get(R.string.state_offline_title), S.get(R.string.state_offline_body), false)
    ApiError.RemoteOff -> FailText(S.get(R.string.fail_short_unreach), S.get(R.string.state_connfail_title), S.get(R.string.state_connfail_remoteoff), false)
    ApiError.Unreachable -> FailText(
        S.get(R.string.fail_short_unreach), S.get(R.string.state_connfail_title),
        S.get(if (isTailscale) R.string.state_connfail_unreach_ts else if (isLanOnly) R.string.state_connfail_unreach_lo else R.string.state_connfail_unreach), false,
    )
    else -> FailText(S.get(R.string.fail_short_other), S.get(R.string.state_connfail_title), S.get(R.string.state_connfail_retry_body), false)
}

/** 이 화면이 맡는 실패인지 (인증서 불일치·버전·응답 이상은 따로 자세한 안내 화면이 있다) */
fun isPlainConnectFail(error: ApiError) = when (error) {
    ApiError.PinMismatch, ApiError.NeedsAppUpdate, ApiError.NeedsPcUpdate, is ApiError.BadResponse -> false
    else -> true
}

/**
 * 새 QR 연결 실패 — 원인 상자(QR 만료·거절 등) + 단계 목록 + 아래 [새 QR 찍기]·[이전 연결로 돌아가기].
 * 닿지 않은 경우처럼 다시 해 볼 만하면 [다시 시도]가 맨 앞에 온다
 */
@Composable
fun ConnectFailScreen(
    error: ApiError,
    onRetry: () -> Unit,
    onScan: () -> Unit,
    onClose: () -> Unit,
    onBackToPrevious: (() -> Unit)?,
    tried: List<com.claudeoffice.remote.net.Endpoint> = emptyList(),
    isLanOnly: Boolean = false,
    isTailscale: Boolean = false,
) {
    val c = Office.colors
    val t = failText(error, isLanOnly, isTailscale)
    ConnectScaffold(
        title = S.get(R.string.fail_title),
        navIcon = Icons.Filled.Close, onNav = onClose,
        foot = {
            if (!t.isQrProblem) PrimaryButton(S.get(R.string.btn_retry), onRetry, Modifier.fillMaxWidth())
            if (t.isQrProblem) PrimaryButton(S.get(R.string.btn_scan_new_qr), onScan, Modifier.fillMaxWidth())
            else SecondaryButton(S.get(R.string.btn_scan_new_qr), onScan, Modifier.fillMaxWidth())
            onBackToPrevious?.let { SecondaryButton(S.get(R.string.btn_back_to_prev), it, Modifier.fillMaxWidth()) }
        },
    ) {
        Column(Modifier.fillMaxWidth().padding(top = Space.s4), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Space.s3)) {
            Box(Modifier.size(64.dp).background(c.statusError.copy(alpha = 0.12f), CircleShape), contentAlignment = Alignment.Center) {
                Text("!", style = Type.titleLarge, color = c.statusError, fontWeight = FontWeight.ExtraBold)
            }
            Text(S.get(R.string.fail_head), style = Type.titleMedium, color = c.onSurface, textAlign = TextAlign.Center)
        }
        // 원인 상자 (화면 읽기 프로그램은 바로 읽는다)
        Column(
            Modifier.fillMaxWidth().background(c.statusError.copy(alpha = 0.08f), Radius.lg).border(1.dp, c.statusError.copy(alpha = 0.35f), Radius.lg).padding(Space.s3)
                .semantics { liveRegion = androidx.compose.ui.semantics.LiveRegionMode.Polite },
            verticalArrangement = Arrangement.spacedBy(Space.s1),
        ) {
            Text("! " + t.title, style = Type.bodyLarge, color = c.statusError, fontWeight = FontWeight.SemiBold)
            Text(t.body, style = Type.bodySmall, color = c.onSurface)
        }
        StepList(
            listOf(
                StepMark.DONE to S.get(R.string.fail_step_scan),
                StepMark.FAIL to S.get(R.string.fail_step_check, t.short),
                StepMark.TODO to S.get(R.string.conn_step_open),
            ),
        )
        triedText(tried)?.let { MutedText(it) }
        if (onBackToPrevious != null) MutedText(S.get(R.string.qr_fail_note_prev))
        HintBox(S.get(R.string.fail_hint))
    }
}

// ── PC 고르기 (전체 화면) ─────────────────────────────────

/** 마지막 연결 시각: 오늘 14:20 · 어제 22:10 · 11월 28일 */
fun lastConnectedText(at: Long, now: Long = System.currentTimeMillis()): String? {
    if (at <= 0) return null
    val day = { t: Long -> java.util.Calendar.getInstance().apply { timeInMillis = t }.let { it.get(java.util.Calendar.YEAR) * 1000 + it.get(java.util.Calendar.DAY_OF_YEAR) } }
    val yesterday = java.util.Calendar.getInstance().apply { timeInMillis = now; add(java.util.Calendar.DAY_OF_YEAR, -1) }.timeInMillis
    return when (day(at)) {
        day(now) -> S.get(R.string.pick_last_today, clock(at))
        day(yesterday) -> S.get(R.string.pick_last_yesterday, clock(at))
        else -> {
            val locale = java.util.Locale.getDefault()
            val pattern = android.text.format.DateFormat.getBestDateTimePattern(locale, "MMMd")
            S.get(R.string.pick_last_date, java.text.SimpleDateFormat(pattern, locale).format(java.util.Date(at)))
        }
    }
}

/**
 * PC 고르기: 연결한 적 있는 PC를 라디오 목록으로 (켜짐/꺼짐 · 처리 대기 · 마지막 연결).
 * 열 때 PC마다 켜져 있는지 한 번씩 물어본다(probe). 아래 [○○에 연결]·[새 QR 찍기]
 */
@Composable
fun PcPickerScreen(
    pcs: PcListState,
    onPick: (String) -> Unit,
    onAdd: () -> Unit,
    onClose: () -> Unit,
    onSettings: (() -> Unit)?,
    probe: (suspend (String) -> Boolean?)?,
) {
    val c = Office.colors
    var selected by remember { mutableStateOf(pcs.currentId) }
    // null 키 = 아직 확인 중. 값 null = 알 수 없음
    val online = remember { mutableStateMapOf<String, Boolean?>() }
    val checking = remember { mutableStateMapOf<String, Boolean>() }
    LaunchedEffect(pcs.items.map { it.id }) {
        if (probe == null) return@LaunchedEffect
        pcs.items.forEach { pc ->
            checking[pc.id] = true
            launch {
                online[pc.id] = probe(pc.id) ?: pc.isOnline
                checking[pc.id] = false
            }
        }
    }
    val sel = pcs.items.firstOrNull { it.id == selected } ?: pcs.current
    ConnectScaffold(
        title = S.get(R.string.pick_title),
        navIcon = Icons.Filled.Close, onNav = onClose,
        action = onSettings?.let { open ->
            {
                IconButton(onClick = open, modifier = Modifier.size(48.dp)) {
                    Icon(Icons.Outlined.Settings, contentDescription = S.get(R.string.cd_settings), tint = c.onSurfaceMuted)
                }
            }
        },
        foot = {
            if (sel != null) {
                val label = if (sel.id == pcs.currentId) S.get(R.string.pick_keep, sel.name) else S.get(R.string.pick_connect, sel.name)
                PrimaryButton(label, { if (sel.id == pcs.currentId) onClose() else onPick(sel.id) }, Modifier.fillMaxWidth())
            }
            SecondaryButton("＋ " + S.get(R.string.btn_scan_new_qr), onAdd, Modifier.fillMaxWidth())
        },
    ) {
        Text(S.get(R.string.pick_desc), style = Type.bodyLarge, color = c.onSurface)
        Column(Modifier.fillMaxWidth().selectableGroup(), verticalArrangement = Arrangement.spacedBy(Space.s2)) {
            pcs.items.forEach { pc ->
                val isOn = if (online.containsKey(pc.id)) online[pc.id] else pc.isOnline
                PcRadioRow(pc, isSelected = pc.id == sel?.id, isCurrent = pc.id == pcs.currentId, isOnline = isOn, isChecking = checking[pc.id] == true && !online.containsKey(pc.id)) {
                    selected = pc.id
                }
            }
        }
    }
}

@Composable
private fun PcRadioRow(pc: PcInfo, isSelected: Boolean, isCurrent: Boolean, isOnline: Boolean?, isChecking: Boolean, onClick: () -> Unit) {
    val c = Office.colors
    val (statusText, statusColor) = when {
        pc.paused -> S.get(R.string.pick_paused) to c.statusWaiting
        isOnline == true -> S.get(R.string.pick_on) to c.statusWorking
        isOnline == false -> S.get(R.string.pick_off) to c.statusError
        isChecking -> S.get(R.string.pick_checking) to c.onSurfaceMuted
        else -> S.get(R.string.pick_unknown) to c.onSurfaceMuted
    }
    val pending = if (pc.pending > 0) S.get(R.string.pick_pending, pc.pending) else ""
    Row(
        Modifier.fillMaxWidth().heightIn(min = 72.dp)
            .background(c.surface, Radius.xl)
            .border(if (isSelected) 2.dp else 1.dp, if (isSelected) c.primary else c.outline, Radius.xl)
            .selectable(selected = isSelected, onClick = onClick, role = Role.RadioButton)
            .padding(horizontal = Space.s4, vertical = 14.dp),
        horizontalArrangement = Arrangement.spacedBy(Space.s3),
    ) {
        // 라디오 점 22dp (선택되면 굵은 파란 테)
        Box(
            Modifier.padding(top = 1.dp).size(22.dp)
                .border(if (isSelected) 7.dp else 1.5.dp, if (isSelected) c.primary else c.onSurfaceMuted, CircleShape),
        )
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Space.s2)) {
                Text(pc.name, style = Type.bodyLarge, color = c.onSurface, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                if (isCurrent) StatusBadge(S.get(R.string.pick_now), c.primary)
            }
            Row {
                Text(statusText, style = Type.bodySmall, color = statusColor)
                if (pending.isNotEmpty()) Text(" · $pending", style = Type.bodySmall, color = if (pc.pending > 0) c.statusWaiting else c.onSurfaceMuted)
            }
            lastConnectedText(pc.lastSuccessAt)?.let { Text(it, style = Type.bodySmall, color = c.onSurfaceMuted) }
        }
    }
}
