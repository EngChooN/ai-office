// PC 고르기: 위쪽 줄에 "지금 PC 이름 ▾" 칩, 누르면 전체 화면 라디오 목록(ConnectFlow.kt PcPickerScreen — 켜짐/꺼짐·처리 대기·마지막 연결).
// PC가 1대여도 칩을 보여 준다(추가 길이 눈에 띄게). 앱(네이티브) 쪽 줄이라 PC 화면(웹) 안쪽은 건드리지 않는다

package com.claudeoffice.remote.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Badge
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.claudeoffice.remote.R
import com.claudeoffice.remote.S
import com.claudeoffice.remote.data.PcInfo
import com.claudeoffice.remote.data.PcListState
import com.claudeoffice.remote.ui.theme.Office
import com.claudeoffice.remote.ui.theme.Radius
import com.claudeoffice.remote.ui.theme.Space
import com.claudeoffice.remote.ui.theme.Type

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PcBar(pcs: PcListState, onSwitch: (String) -> Unit, onAdd: () -> Unit, onFull: () -> Unit, modifier: Modifier = Modifier, onSettings: (() -> Unit)? = null, compact: Boolean = false, onChipWidth: (Int) -> Unit = {}, probe: (suspend (String) -> Boolean?)? = null, compactMaxWidth: Int? = null) {
    val current = pcs.current ?: return
    val c = Office.colors
    var open by remember { mutableStateOf(false) }
    // 칩은 화면 폭의 60%까지, 이름은 한 줄 말줄임 (320~360폭에서도 잘리지 않게)
    val maxChip = (LocalConfiguration.current.screenWidthDp * 0.6f).dp
    val others = pcs.items.filter { it.id != current.id }.sumOf { it.pending }

    if (compact) {
        // 화면 안에 얹는 작은 칩 — PC 메뉴판 맨 위 'PC 이름 ▾'와 같은 모양: 상자·테두리 없이 색 점 + 굵은 이름 + 가는 꺾쇠 (114절, 12-11 대표 지시 "pc처럼").
        // 누르는 곳은 높이 48dp 전체, 화면이 알린 자리 가운데에 놓인다(WebShell). 폭은 화면이 준 폭(없으면 화면의 30%)까지,
        // 그 폭이 좁으면(태블릿 아이콘 메뉴판 56) 이름 없이 점·꺾쇠만 — PC 좁은 메뉴판과 같다
        val maxCompact = (compactMaxWidth?.toFloat() ?: (LocalConfiguration.current.screenWidthDp * 0.3f).coerceAtMost(220f)).dp
        val showName = (compactMaxWidth ?: Int.MAX_VALUE) >= 80
        val density = androidx.compose.ui.platform.LocalDensity.current
        Box(
            modifier
                .height(48.dp)
                .widthIn(max = maxCompact)
                .onSizeChanged { onChipWidth(with(density) { it.width.toDp().value.toInt() }) }
                .clip(Radius.lg)
                .clickable { open = true }
                .semantics { contentDescription = S.get(R.string.pc_switch_cd) + ", " + current.name }
                .padding(horizontal = if (compactMaxWidth == null) Space.s3 else 4.dp),
            contentAlignment = Alignment.Center,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(8.dp).background(dotColor(current), androidx.compose.foundation.shape.CircleShape))
                Spacer(Modifier.width(7.dp))
                if (showName) {
                    Text(current.name, style = Type.label.copy(fontSize = androidx.compose.ui.unit.TextUnit(15f, androidx.compose.ui.unit.TextUnitType.Sp), fontWeight = androidx.compose.ui.text.font.FontWeight.Bold), color = c.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                    Spacer(Modifier.width(6.dp))
                }
                Icon(Icons.Filled.KeyboardArrowDown, contentDescription = null, tint = c.onSurfaceMuted, modifier = Modifier.size(16.dp))
            }
            // 다른 PC에 결재 대기가 있으면 칩 오른쪽 위에 작은 점 (숫자는 PC 목록에서)
            if (others > 0) Box(Modifier.align(Alignment.TopEnd).offset(x = 2.dp, y = 8.dp).size(8.dp).background(c.statusWaitingFill, androidx.compose.foundation.shape.CircleShape))
        }
    } else Row(modifier.fillMaxWidth().heightIn(min = 48.dp).padding(horizontal = Space.s4), verticalAlignment = Alignment.CenterVertically) {
        Row(
            Modifier
                .widthIn(max = maxChip)
                .heightIn(min = 40.dp)
                .background(c.surface, Radius.lg)
                .border(1.dp, c.outline, Radius.lg)
                .clickable { open = true }
                .semantics { contentDescription = S.get(R.string.pc_switch_cd) + ", " + current.name }
                .padding(start = Space.s3, end = Space.s1),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StatusDot(dotColor(current))
            Spacer(Modifier.width(Space.s2))
            Text(current.name, style = Type.label, color = c.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
            Icon(Icons.Filled.ArrowDropDown, contentDescription = null, tint = c.onSurfaceMuted)
        }
        // 다른 PC에 결재 대기가 있으면 칩 옆에 작은 배지
        if (others > 0) {
            Spacer(Modifier.width(Space.s2))
            Badge(containerColor = c.statusWaitingFill, contentColor = c.onStatusWaitingFill) { Text("$others", style = Type.labelTiny) }
        }
    }

    if (open) {
        // 전체 화면 창으로 띄운다 (태블릿·폴드에서도 화면 폭을 그대로 채운다)
        androidx.compose.ui.window.Dialog(
            onDismissRequest = { open = false },
            properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
        ) {
            val dialogWindow = (androidx.compose.ui.platform.LocalView.current.parent as? androidx.compose.ui.window.DialogWindowProvider)?.window
            // 밝은 바탕이면 상태 표시줄 글자를 어둡게 (창이 따로라 앱 설정을 물려받지 않는다 · 창이 붙은 뒤에 적용해야 남는다)
            val isLight = c.background.luminance() > 0.5f
            androidx.compose.runtime.LaunchedEffect(dialogWindow, isLight) {
                dialogWindow?.let { w ->
                    androidx.core.view.WindowCompat.getInsetsController(w, w.decorView).apply {
                        isAppearanceLightStatusBars = isLight
                        isAppearanceLightNavigationBars = isLight
                    }
                }
            }
            dialogWindow?.let {
                it.setDimAmount(0f)
                it.setLayout(android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT)
            }
            Box(Modifier.fillMaxSize().background(c.background).systemBarsPadding()) {
                PcPickerScreen(
                    pcs,
                    onPick = { id -> open = false; onSwitch(id) },
                    // 3대가 차면 안내 창
                    onAdd = { open = false; if (pcs.isFull) onFull() else onAdd() },
                    onClose = { open = false },
                    // PC 화면(웹)에는 설정 탭이 없다 — 연결 끊기·이름 바꾸기는 여기서 연다
                    onSettings = onSettings?.let { s -> { open = false; s() } },
                    probe = probe,
                )
            }
        }
    }
}

@Composable
private fun dotColor(pc: PcInfo) = if (pc.paused) Office.colors.statusWaiting else Office.colors.statusWorking
