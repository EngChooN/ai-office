// 설정 (디자인 3-7): 연결된 PC · 알림 지연 안내와 배터리 최적화 · 연결 끊기(기기에서 열쇠 지우기)

package com.claudeoffice.remote.ui

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import com.claudeoffice.remote.Lang
import com.claudeoffice.remote.R
import com.claudeoffice.remote.S

import androidx.compose.foundation.clickable
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Switch
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.LineBreak
import com.claudeoffice.remote.RemoteApp
import com.claudeoffice.remote.work.QuietHours
import com.claudeoffice.remote.ui.theme.Radius
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.foundation.layout.height
import androidx.compose.ui.text.style.TextOverflow
import com.claudeoffice.remote.data.PcListState
import com.claudeoffice.remote.store.MAX_ALIAS
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.claudeoffice.remote.BuildConfig
import com.claudeoffice.remote.update.CheckState
import com.claudeoffice.remote.update.UpdateManager
import com.claudeoffice.remote.data.OfficeState
import com.claudeoffice.remote.data.Reach
import com.claudeoffice.remote.net.PROTOCOL_VERSION
import com.claudeoffice.remote.ui.theme.Office
import com.claudeoffice.remote.ui.theme.Space
import com.claudeoffice.remote.ui.theme.Type

@Composable
fun SettingsTab(state: OfficeState, pcs: PcListState, onForget: () -> Unit, onRename: (String, String) -> Unit, onBack: (() -> Unit)? = null) {
    val c = Office.colors
    val context = LocalContext.current
    var exempt by remember { mutableStateOf(isBatteryExempt(context)) }
    var confirm by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf(false) }
    val pcName = pcs.current?.name ?: ""
    ResumeEffect { exempt = isBatteryExempt(context) }

    Column(Modifier.fillMaxSize()) {
        if (onBack != null) BackTitle(S.get(R.string.cd_settings), onBack) else ScreenTitle(S.get(R.string.cd_settings))
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = Space.s4),
            verticalArrangement = Arrangement.spacedBy(Space.s3),
        ) {
            LanguageCard()
            UpdateCard()
            OfficeCard {
                Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) {
                    MutedText(S.get(R.string.settings_connected_pc))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(pcName.ifBlank { "—" }, style = Type.titleMedium, color = c.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        if (pcs.current != null) PlainTextButton(S.get(R.string.pc_rename), { renaming = true })
                    }
                    MutedText(state.address.ifBlank { "—" })
                    when (state.route) {
                        com.claudeoffice.remote.net.Route.LAN -> MutedText(S.get(R.string.settings_route_lan))
                        com.claudeoffice.remote.net.Route.EXTERNAL -> MutedText(S.get(R.string.settings_route_ext))
                        null -> Unit
                    }
                    val (dot, label) = when {
                        state.gate != null -> c.statusWaiting to S.get(R.string.settings_conn_paused)
                        state.reach == Reach.OK && state.lastSuccessAt > 0 -> c.statusWorking to S.get(R.string.settings_conn_ok, clockWithDay(state.lastSuccessAt))
                        state.lastSuccessAt > 0 -> c.statusIdle to S.get(R.string.settings_conn_unreach, clockWithDay(state.lastSuccessAt))
                        else -> c.statusIdle to S.get(R.string.settings_conn_unchecked)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        StatusDot(dot)
                        Spacer(Modifier.width(Space.s1))
                        Text(label, style = Type.label, color = dot)
                    }
                    MutedText(S.get(R.string.settings_versions, state.serverVersion.ifBlank { "—" }, BuildConfig.VERSION_NAME, PROTOCOL_VERSION))
                    // 연결 끊기는 이 PC 카드 안에 둔다 (카드 제목에 PC 이름이 있어 어느 PC인지 분명하다)
                    Spacer(Modifier.height(Space.s2))
                    DangerOutlineButton(S.get(R.string.btn_disconnect_pc), { confirm = true }, Modifier.fillMaxWidth())
                    MutedText(S.get(R.string.settings_disconnect_hint))
                }
            }
            OfficeCard {
                Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                    Text(S.get(R.string.settings_notifications), style = Type.titleMedium, color = c.onSurface)
                    MutedText(S.get(R.string.settings_notifications_hint))
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = 48.dp).clickable { openBatterySettings(context) },
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(S.get(R.string.settings_battery_opt), style = Type.bodyLarge, color = c.onSurface, modifier = Modifier.weight(1f))
                        if (exempt) Text(S.get(R.string.settings_off), style = Type.label, color = c.statusWorking)
                        else Text(S.get(R.string.settings_on_arrow), style = Type.label, color = c.statusWaiting)
                    }
                    QuietHoursRows()
                }
            }
            Spacer(Modifier.heightIn(min = Space.s5))
        }
    }
    if (confirm) {
        AlertDialog(
            onDismissRequest = { confirm = false },
            title = { Text(S.get(R.string.dlg_disconnect_title, pcName), style = Type.titleMedium) },
            text = { Text(S.get(R.string.dlg_disconnect_body), style = Type.bodyLarge) },
            confirmButton = {
                PlainTextButton(S.get(R.string.btn_disconnect), {
                    confirm = false
                    onForget()
                }, color = c.statusError)
            },
            dismissButton = { PlainTextButton(S.get(R.string.btn_cancel), { confirm = false }, color = c.onSurfaceMuted) },
            containerColor = c.surface,
        )
    }
    if (renaming) {
        val cur = pcs.current
        var text by remember { mutableStateOf(cur?.alias.orEmpty()) }
        AlertDialog(
            onDismissRequest = { renaming = false },
            title = { Text(S.get(R.string.pc_rename_title), style = Type.titleMedium) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                    OutlinedTextField(text, { text = it.take(MAX_ALIAS) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    MutedText(S.get(R.string.pc_rename_hint))
                }
            },
            confirmButton = {
                PlainTextButton(S.get(R.string.btn_save), {
                    renaming = false
                    if (cur != null) onRename(cur.id, text)
                })
            },
            dismissButton = { PlainTextButton(S.get(R.string.btn_cancel), { renaming = false }, color = c.onSurfaceMuted) },
            containerColor = c.surface,
        )
    }
}

/** 알림 받지 않는 시간 (시안 12개 6번 폰): 스위치(기본 꺼짐) + 시작·종료 시각. 꺼져 있으면 시각 칸은 흐리게 잠근다 */
@Composable
private fun QuietHoursRows() {
    val c = Office.colors
    val context = LocalContext.current
    val repo = (context.applicationContext as RemoteApp).repository
    val q by repo.quiet.collectAsStateWithLifecycle()
    HorizontalDivider(color = c.outline)
    Row(
        Modifier.fillMaxWidth().heightIn(min = 48.dp).toggleable(value = q.isOn, role = Role.Switch) { repo.setQuietHours(q.copy(isOn = it)) },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(S.get(R.string.settings_quiet_title), style = Type.titleMedium, color = c.onSurface, modifier = Modifier.weight(1f))
        Switch(checked = q.isOn, onCheckedChange = null)
    }
    Text(S.get(R.string.settings_quiet_hint), style = Type.bodySmall.copy(lineBreak = LineBreak(LineBreak.Strategy.HighQuality, LineBreak.Strictness.Normal, LineBreak.WordBreak.Phrase)), color = c.onSurfaceMuted)
    Row(horizontalArrangement = Arrangement.spacedBy(Space.s3)) {
        TimeBox(S.get(R.string.settings_quiet_start), q.startMin, q.isOn, Modifier.weight(1f)) { repo.setQuietHours(q.copy(startMin = it)) }
        TimeBox(S.get(if (q.isOvernight) R.string.settings_quiet_end_next else R.string.settings_quiet_end), q.endMin, q.isOn, Modifier.weight(1f)) { repo.setQuietHours(q.copy(endMin = it)) }
    }
    if (!q.isOn) MutedText(S.get(R.string.settings_quiet_off_note))
}

/** 시각 칸 한 개: 이름 + 큰 시각. 누르면 시계 고르기(24시간) */
@Composable
private fun TimeBox(label: String, minute: Int, enabled: Boolean, modifier: Modifier, onPick: (Int) -> Unit) {
    val c = Office.colors
    val context = LocalContext.current
    val tone = if (enabled) c.onSurface else c.onSurfaceMuted
    Column(
        modifier.heightIn(min = 64.dp).alpha(if (enabled) 1f else 0.5f).clip(Radius.lg).background(c.surfaceMuted).border(1.dp, c.outline, Radius.lg)
            .clickable(enabled = enabled, role = Role.Button) {
                android.app.TimePickerDialog(context, { _, h, m -> onPick(h * 60 + m) }, minute / 60, minute % 60, true).show()
            }
            .padding(horizontal = Space.s3, vertical = Space.s2),
    ) {
        Text(label, style = Type.bodySmall, color = c.onSurfaceMuted)
        Text(QuietHours.hhmm(minute), style = Type.titleLarge, color = tone)
    }
}

/** 앱 언어 고르기 — 고르면 저장하고 바로 새 언어로 다시 그린다. 언어 이름은 그 언어의 글자로 보인다 */
@Composable
private fun LanguageCard() {
    val c = Office.colors
    val activity = LocalContext.current.findActivity() ?: return
    val saved = Lang.saved(activity)
    OfficeCard {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) {
            Text(S.get(R.string.settings_language), style = Type.titleMedium, color = c.onSurface)
            Lang.CODES.forEach { code ->
                val label = when (code) {
                    "ko" -> "한국어"
                    "en" -> "English"
                    "ja" -> "日本語"
                    "zh" -> "中文(简体)"
                    else -> S.get(R.string.lang_auto)
                }
                Row(
                    Modifier.fillMaxWidth().heightIn(min = 48.dp).clickable { if (code != saved) Lang.set(activity, code) },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(label, style = Type.bodyLarge, color = c.onSurface, modifier = Modifier.weight(1f))
                    if (code == saved) Text("✓", style = Type.bodyLarge, color = c.primary)
                }
            }
        }
    }
}

/** 업데이트 확인 — 현재 버전, [지금 확인], 결과 */
@Composable
private fun UpdateCard() {
    val c = Office.colors
    val context = LocalContext.current
    val ui by UpdateManager.ui.collectAsStateWithLifecycle()
    OfficeCard {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
            Text(S.get(R.string.update_settings_title), style = Type.titleMedium, color = c.onSurface)
            MutedText(S.get(R.string.update_current, ui.current))
            val result = when (ui.state) {
                CheckState.CHECKING -> S.get(R.string.update_checking)
                CheckState.UP_TO_DATE -> S.get(R.string.update_up_to_date)
                CheckState.AVAILABLE -> ui.latest?.let { S.get(R.string.update_available, it.version) }
                CheckState.FAILED -> S.get(R.string.update_failed)
                CheckState.IDLE -> null
            }
            if (result != null) Text(result, style = Type.bodyLarge, color = c.onSurface)
            Row(horizontalArrangement = Arrangement.spacedBy(Space.s2)) {
                OutlineButton(S.get(R.string.update_check_now), { UpdateManager.checkNow(context) }, enabled = ui.state != CheckState.CHECKING)
                val latest = ui.latest
                if (ui.state == CheckState.AVAILABLE && latest != null) PrimaryButton(S.get(R.string.update_download), { UpdateManager.download(context, latest) })
            }
        }
    }
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}
