import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { watchSystemMode } from '@/lib/uiTheme'
import { loadPage } from '@/layout/pages'
import { startLiquidGlass } from '@/lib/liquidGlass'
import { startScrollFade } from '@/lib/scrollFade'

// OS별 여백·문구를 CSS(win: 변형)와 화면에서 나눠 쓰도록 <html>에 표시해 둔다
document.documentElement.dataset.platform = window.office.platform
watchSystemMode()

// 화면에서 난 오류를 피드백용 최근 오류 기록에 남긴다 (PC 앱 창만 officeErrors가 있다 — 메인이 가려서 넣는다)
if (window.officeErrors) {
  const report = window.officeErrors.report
  window.addEventListener('error', (e) => {
    if (/ResizeObserver loop/.test(e.message)) return // 화면 크기 바꿀 때 나는 무해한 경고
    report(e.error instanceof Error ? e.error.stack || e.message : e.message)
  })
  window.addEventListener('unhandledrejection', (e) => report(e.reason instanceof Error ? e.reason.stack || String(e.reason) : String(e.reason)))
}

// 바탕화면 비서 창(petPreload가 officePet을 준다)은 앱 화면을 불러오지 않고 비서 창 화면만 띄운다
const root = createRoot(document.getElementById('root')!)
if (window.officePet) {
  void import('./deskPet/PetRoot').then(({ PetRoot }) =>
    root.render(
      <StrictMode>
        <PetRoot />
      </StrictMode>,
    ),
  )
} else {
  // 작은 떠 있는 유리에 굴절을 건다(87절) — 못 쓰는 환경은 html[data-refract='off']로 지금 흐림 유리
  startLiquidGlass()
  // 스크롤 칸 끝이 잘려 보이지 않게 숨은 내용 쪽만 흐리게 (104절, 12-11 대표 A안·24px)
  startScrollFade()
  // 유리 모양 '약'(lib/liquidShape — 위아래 변이 솟은 모양·모서리 superellipse)은 끔: 보통 둥근 모서리(알약은 양 끝 반원)로 (98절, 12-11 대표 지시)
  // 첫 화면(store.ts의 처음 view = 오늘의 업무)은 App과 동시에 받기 시작해, 둘 다 오면 그린다 — 틀만 뜨고 본문이 비는 순간이 없게.
  // 받지 못해도 앱은 띄우고 그 자리는 "다시 시도" 안내로 (LoadErrorBoundary)
  const firstPage = loadPage('today').catch(() => {})
  // 예전 사무실로 보는 사람만: 도트 직원 그림(약 660KB)도 같이 — 첫 화면의 아바타부터 새 그림으로 (못 읽으면 옛 그림).
  // 3D로 보면 도트 그림은 읽지 않는다 (쓰게 되면 office3d/usePortrait3d loadPixelArt가 그때 읽는다)
  const isOld = import('./map/office3d/office3dMode').then((m) => !m.useOffice3dMode.getState().isOn).catch(() => true)
  const sheets = isOld.then((yes) => (yes ? import('./map/iso/pixelLabSprite').then((m) => m.preloadPixelLab()) : undefined)).catch(() => {})
  // 사무실 그림(png 240장)은 뒤에서 미리 읽기만 한다 — 첫 화면은 기다리지 않는다. 사무실 화면은 다 읽은 뒤에만 그린다(예전 그림이 잠깐 보이지 않게)
  void isOld.then((yes) => (yes ? import('./map/iso/officeSprite').then((m) => m.preloadOfficeArt()) : undefined)).catch(() => {})
  // 바탕화면 비서 옆 작은 창: 휴대폰 배치를 먼저 켠다
  const pocket = window.officePocket ? import('./pocket/install') : null
  void Promise.all([import('./App'), firstPage, sheets, pocket]).then(([{ default: App }]) =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
}
