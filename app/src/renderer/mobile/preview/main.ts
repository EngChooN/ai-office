// 개발 미리보기 진입: 가짜 셸 → 모바일 진입(어댑터 설치 → 화면) 그대로 → 주소 쿼리로 보여 줄 화면을 고른다
import './fakeShell'
import '../main'
// PC 모양 빌드에서만: 연결 안내를 끝까지 눌러 보게 연결 함수를 가짜로 바꾼다 (window.office가 생긴 뒤, 화면이 그려지기 전)
import './fakeConnect'
import { useOffice, type View } from '@/store'
import { useMobileUi } from '../ui'
import { showToast } from '@/lib/toast'
import { useIslandUi } from '@/features/island/islandUi'
import { openWorkCard } from '@/features/work/workUi'
import { openExampleGallery } from '@/features/examples/exampleStore'
import { openManualAdd, openServices } from '@/features/knowhow/knowhowStore'
import { openTaskThread } from '@/features/roomWork/thread'
import { openOfficeAsk } from '@/map/officeAskOpen'
import { openPaper } from '@/map/office3d/papers3d'
import { demoPaper } from './demoGrow'
import type { Lang } from '@shared/i18n'

const p = new URLSearchParams(location.search)
// 촬영 도구용: 사무실 그림 속 자리를 찾지 않고 대기 표시를 누른 것처럼 질문·결재 판을 연다 (시안 3번 폰 확인)
;(window as unknown as { __openOfficeAsk: typeof openOfficeAsk }).__openOfficeAsk = openOfficeAsk
// grow=<레벨>: 회사 신문 한 장 (paper=1이면 펼쳐 둔다)
if (p.get('grow')) window.office.office3dPapers = () => Promise.resolve([demoPaper((p.get('demo') ?? 'ko') as Lang)])
// 첫 스냅샷이 들어온 뒤
setTimeout(() => {
  const s = useOffice.getState()
  if (p.get('view')) s.setView(p.get('view') as View)
  // room=t1: 그 대화방을 바로 연다 (팀 id · lab:<id> · group:<id>, 빈 값이면 전체 방)
  if (p.has('room')) s.openChatRoom(p.get('room') || null)
  // rh=1(이 방의 업무 기록 예시): 방을 따로 안 고르면 예시 데이터가 있는 랩 방을 연다
  else if (p.get('rh') === '1' && !p.get('view')) s.openChatRoom('lab:lab1')
  // thread=one|many|hidden(업무 대화방 예시)도 예시가 있는 랩 방을 연다
  else if (p.get('thread') && !p.get('view')) s.openChatRoom('lab:lab1')
  if (p.get('inside') === '1') s.setInside(true)
  if (p.get('select')) s.select(p.get('select'))
  if (p.get('hire') === '1') s.setHireOpen(true)
  if (p.get('more') === '1') useMobileUi.getState().setMoreOpen(true)
  // 메뉴 둘러보기(코치마크) 캡처용 — 단계는 click=다음,다음… 으로 넘긴다
  if (p.get('tour') === '1') s.requestTour()
  if (p.get('pconly')) void window.office.resumeInTerminal('s1').then(() => window.office.openClaudeLogin())
  // waiting=N: s1이 지금 방에서 일하는 중 + 대기 메시지 N건 (입력줄 위 대기 카드·작업 중 줄 겹침 확인용, 12-06). work=0이면 작업 중 줄은 다른 방
  const waitingCount = Number(p.get('waiting') ?? 0)
  if (waitingCount > 0) {
    const room = useOffice.getState().chatRoom ?? undefined
    const waiting = Array.from({ length: waitingCount }, (_, i) => ({ id: `pw${i}`, text: i === 0 ? '끝나면 보내기 버튼도 유리로 바꿔 주세요' : `대기 메시지 ${i + 1}번`, room }))
    useOffice.setState((st) => ({ staff: st.staff.map((x) => (x.id === 's1' ? { ...x, status: 'working', progress: { state: 'working', text: '입력줄 유리 마무리', room: p.get('work') === '0' ? 'elsewhere' : room, queued: waitingCount, waiting } } : x)) }))
  }
  // resv=N: 지금 방에 예약 카드 N건 (1 = 내일 9시 예약, 2 = + 놓친 반복 예약) — 입력줄 위 예약 카드 캡처용 (12-07 46절 A)
  const resvCount = Number(p.get('resv') ?? 0)
  if (resvCount > 0) {
    const room = useOffice.getState().chatRoom ?? null
    const at = Date.now() + 86_400_000
    const base = { room, enabled: true, lastRunDate: null, sentCount: 0, createdAt: Date.now() }
    const list = [
      { ...base, id: 'pr0', kind: 'once' as const, text: '내일 아침 회의 자료 정리해서 올려 주세요', at },
      { ...base, id: 'pr1', kind: 'repeat' as const, text: '오늘 한 일 요약해 주세요', time: '18:00', weekdays: [1, 2, 3, 4, 5], isMissed: true, missedAt: Date.now() - 3_600_000 },
    ].slice(0, resvCount)
    useOffice.setState({ chatReservations: list })
  }
  // card=rh1: 그 업무 카드 상세 창을 연다 (업무 보드 카드 상세 캡처용)
  if (p.get('card')) openWorkCard(p.get('card')!)
  // openthread=ds1: 그 업무의 업무 대화를 바로 연다 (그 업무가 있는 방으로 간다 — demo 이야기 캡처용)
  if (p.get('openthread')) void openTaskThread(p.get('openthread')!)
  // decorate=1: 사무실 꾸미기 판 (inside=1과 함께) · newtask=1: 새 업무 창 (폰 섬 자리·탭바 가림 캡처용, 12-10)
  if (p.get('paper') === '1') void openPaper()
  if (p.get('decorate') === '1') s.setDecorating(true)
  if (p.get('newtask') === '1') s.openNewTask()
  // examples=all: 업무 예시 전체 보기 · examples=first: 고용 직후 '김기획에게 첫 일을 시켜 보세요' (2.0 새 기능 업무 예시 모음)
  if (p.get('examples') === 'all') openExampleGallery()
  // capa=skill|service: '매뉴얼 추가' 가져오기 갈래 · 서비스 탭 (옛 능력 추가 창)
  if (p.get('capa') === 'skill') openManualAdd('import')
  if (p.get('capa') === 'service') openServices()
  if (p.get('examples') === 'first') openExampleGallery({ id: 's5', name: '김기획', role: '기획자' })
  markReady()
}, 400)

// 준비 신호 (캡처 스크립트가 기다린다): 첫 스냅샷의 예시 데이터가 화면 상태에 들어가고, 위 옵션을 적용한 화면이 두 프레임 그려진 뒤 <html data-preview-ready="1">
function markReady() {
  const done = () => requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.dataset.previewReady = '1')))
  const isLoaded = () => useOffice.getState().staff.length > 0
  if (isLoaded()) return done()
  const stop = useOffice.subscribe(() => {
    if (!isLoaded()) return
    stop()
    done()
  })
}
// click=글자1,글자2: 그 글자가 든 첫 버튼을 차례로 누른다 (회의 카드 열기·"더 보기" 같은 화면 안 상태 캡처용)
p.get('click')
  ?.split(',')
  .forEach((label, i) =>
    setTimeout(
      () => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(label))?.click(),
      1000 + i * 500,
    ),
  )
if (p.get('scroll') === 'bottom') setTimeout(() => document.querySelectorAll('main .overflow-y-auto').forEach((el) => el.scrollTo({ top: el.scrollHeight })), 1500)
// sync=old|fail|first: 첫 화면 '마지막 확인' 줄 상태 · quiet=1: 22:00~08:00 알림 받지 않는 시간을 켜고 그동안 생긴 결재 2건 (시안 6번 폰)
if (p.get('sync') || p.get('quiet'))
  setTimeout(() => {
    const now = Date.now()
    const mode = p.get('sync')
    useMobileUi.setState({
      lastSyncAt: mode === 'first' ? null : mode === 'old' ? now - 2 * 3600_000 : now - 3 * 60_000,
      isSyncFailed: mode === 'fail',
      ...(p.get('quiet') ? { quiet: { isOn: true, startMin: 22 * 60, endMin: 8 * 60 } } : {}),
    })
    if (p.get('quiet')) {
      // 지금 시각과 상관없이 '방금 끝난 쉬는 시간'이 되게 구간을 지금 앞뒤로 잡는다
      const m = new Date(now).getHours() * 60 + new Date(now).getMinutes()
      useMobileUi.setState({ quiet: { isOn: true, startMin: (m + 1440 - 600) % 1440, endMin: (m + 1440 - 60) % 1440 } })
      useOffice.setState((st) => ({ staff: st.staff.map((x, i) => (x.approvals.length ? { ...x, approvals: x.approvals.map((a) => ({ ...a, createdAt: now - (120 + i) * 60_000 })) } : x)) }))
    }
  }, 1500)
// ime=300: 키보드가 그 높이(px)만큼 열린 것처럼 (셸 insets 대신 --ime·data-keyboard를 직접)
const imeHeight = Number(p.get('ime') ?? 0)
if (imeHeight > 0)
  setTimeout(() => {
    document.documentElement.style.setProperty('--ime', `${imeHeight}px`)
    document.documentElement.dataset.keyboard = ''
    useMobileUi.setState({ isKeyboardOpen: true })
  }, 1200)
// 대화상자 안의 "폴더 선택"처럼, 열린 대화상자 위에 경로 입력 시트를 띄운다
if (p.get('path') === '1') setTimeout(() => void window.office.pickFolder(), 1500)

// 0.9.0 업데이트 안내는 PC 화면에서만 뜬다 — 캡처용으로 따로 띄운다 (upgrade=1)
if (p.get('upgrade') === '1') {
  void Promise.all([import('react'), import('react-dom/client'), import('@/features/RemoteUpgradeNotice')]).then(([{ createElement }, { createRoot }, { RemoteUpgradeNotice }]) => {
    const host = document.body.appendChild(document.createElement('div'))
    createRoot(host).render(createElement(RemoteUpgradeNotice))
  })
}

// 맥 창처럼 보기 (mac=1): 신호등 세 점을 창 맨 위 44px 줄의 자리(main MAC_TRAFFIC_LIGHTS)에 그려 두 줄 머리를 확인한다
if (p.get('mac') === '1') {
  const lights = document.body.appendChild(document.createElement('div'))
  lights.style.cssText = 'position:fixed;left:16px;top:15px;z-index:9999;display:flex;gap:8px;pointer-events:none'
  for (const c of ['#ff5f57', '#febc2e', '#28c840']) lights.appendChild(document.createElement('i')).style.cssText = `width:12px;height:12px;border-radius:50%;background:${c};box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)`
}

// PC 창 머리 알약 (pcisl=1): 휴대폰 틀에는 없는 PC 아일랜드를 맨 위 44px 줄에 띄운다 — 알약 옆 칩(완전 자율 auto=1) 확인용. 평소 알약은 알림이 없어야 보이니 fresh=1과 함께
if (p.get('pcisl') === '1') {
  void Promise.all([import('react'), import('react-dom/client'), import('@/lib/toast')]).then(([{ createElement }, { createRoot }, { Island }]) => {
    if (document.getElementById('pc-isl-preview')) return
    const host = document.body.appendChild(document.createElement('div'))
    host.id = 'pc-isl-preview'
    host.className = 'app-top'
    host.style.cssText = 'position:fixed;inset:0 0 auto 0;height:44px;z-index:9999'
    createRoot(host).render(createElement(Island))
  })
}

// 다이나믹 아일랜드 펼친 카드 (isl=open, island=… 와 함께): 1.2초 뒤 연다. isl=dismiss는 나중에 쓸 자리
if (p.get('isl') === 'open') setTimeout(() => useIslandUi.getState().open(), 1200)

// 알림 알약 캡처용 (toast=ok|err|line): 1초 뒤 알림을 띄운다
const toastKind = p.get('toast')
if (toastKind)
  setTimeout(() => {
    if (toastKind === 'line') showToast('업무를 추가했어요')
    else if (toastKind === 'err') showToast({ kind: 'err', title: '업무를 보내지 못했어요', desc: '연결을 확인하고 다시 보내 주세요', actions: [{ label: '다시 보내기', onClick: () => {} }] })
    else showToast({ kind: 'ok', title: '검토를 마쳤어요', desc: '‘사무실만 봐도 일이 보이게’ 업무가 완료로 옮겨졌어요', taskId: useOffice.getState().tasks[0]?.id })
  }, 1000)
