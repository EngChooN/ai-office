// 휴대폰 뒤로 가기 명부 (mobile/backStack.ts): 맨 위 하나만 닫기 · 등록을 빠뜨린 창·메뉴·전체 화면 덮개 잡기
// 기대 동작 표: docs/design-refresh/v2-asks-2026-12/plan-back-browser.md 1절
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { addBackLayer, closeTopLayer, nextBackSeq, type BackLevel, type BackResult } from '../src/renderer/mobile/backStack.ts'

const SRC = path.resolve(import.meta.dirname, '../src/renderer')
const read = (p: string) => fs.readFileSync(path.join(SRC, p), 'utf8')

/** 열어 두고, 닫히면 명부에서 빠지는 가짜 화면 */
function open(name: string, log: string[], level: BackLevel = 'over', result?: BackResult) {
  const off = addBackLayer({
    level,
    seq: nextBackSeq(),
    close: () => {
      if (result !== undefined) return result
      log.push(name)
      off()
    },
  })
  return off
}

test('뒤로 한 번에 맨 위 하나만 닫는다 — 나중에 열린 것부터', () => {
  const log: string[] = []
  open('방', log, 'page')
  open('찾기', log, 'page')
  open('메뉴', log)
  for (const want of ['메뉴', '찾기', '방']) {
    assert.equal(closeTopLayer(), 'closed')
    assert.equal(log.at(-1), want)
  }
  assert.equal(log.length, 3)
  assert.equal(closeTopLayer(), 'none')
})

test('층이 순서보다 먼저다: 밑에서 화면이 새로 그려져도 사진 → 창 → 직원 패널 → 연습 안내 → 상세', () => {
  const log: string[] = []
  open('사진', log, 'cover')
  open('창', log, 'over')
  open('직원 패널', log, 'panel')
  open('연습', log, 'guide')
  open('상세', log, 'page')
  while (closeTopLayer() !== 'none');
  assert.deepEqual(log, ['사진', '창', '직원 패널', '연습', '상세'])
})

test('화면에 없는 것(false)은 건너뛰고, 닫지 못하게 막은 창은 뒤를 건드리지 않고, leave는 앱을 내린다', () => {
  const log: string[] = []
  open('목록', log, 'page')
  const hidden = open('숨은 버튼', log, 'page', false)
  assert.equal(closeTopLayer(), 'closed')
  assert.deepEqual(log, ['목록'])
  hidden()
  open('뒤 화면', log, 'page')
  // 저장 중인 창: close가 불려도 명부에 그대로 남는다
  const stuck = addBackLayer({ level: 'over', seq: nextBackSeq(), close: () => undefined })
  assert.equal(closeTopLayer(), 'closed')
  assert.equal(closeTopLayer(), 'closed')
  assert.deepEqual(log, ['목록'])
  stuck()
  // ‹ 버튼의 onClick이 값을 돌려줘도(goPrevView → true) 닫은 것으로 친다 — 앱이 내려가지 않게
  const leaky = addBackLayer({ level: 'over', seq: nextBackSeq(), close: (() => true) as unknown as () => BackResult })
  assert.equal(closeTopLayer(), 'closed')
  leaky()
  const first = open('첫 안내', log, 'over', 'leave')
  assert.equal(closeTopLayer(), 'leave')
  first()
  closeTopLayer()
})

// ── 등록 빠짐 잡기 ────────────────────────────────────

/** 파일을 맨 바깥 함수(부품)마다 나눈다. 앞의 import·상수는 '' */
function components(src: string): { name: string; body: string }[] {
  return src.split(/^(?=(?:export )?(?:default )?(?:async )?function \w|(?:export )?const [A-Z]\w* = )/m).map((body) => ({ name: body.match(/^(?:export )?(?:default )?(?:async )?(?:function|const) (\w+)/)?.[1] ?? '', body }))
}
const REGISTERS = /\buse(?:BackLayer|BackButton|SlashKeys)\(/
/** 뒤로 가기로 닫혀야 할 것의 표시: 창·메뉴·고르기 목록, 화면 전체 덮개, 폰에서 화면을 덮는 상세 */
const OPENS = /(?<!\[)role="(?:dialog|alertdialog|menu|listbox)"|(?<![\w:-])fixed inset-0|(?:phone|max-md):fixed (?:phone|max-md):inset-0|DialogPrimitive\.Content\b/

/** 스스로 등록하지 않아도 되는 것 — 까닭을 적는다 */
const ELSEWHERE: Record<string, string> = {
  'components/image-viewer.tsx Viewer': '사진을 넘기면 새로 만들어져 바깥 ImageViewerHost가 등록한다',
  'components/slash-menu.tsx SlashMenu': '여닫기를 쥔 useSlashKeys가 등록한다',
  'features/Onboarding.tsx OnbFrame': '단계를 쥔 Onboarding이 등록한다',
  'features/ChatRoomRail.tsx ChatRoomRail': 'PC 마우스 올림 목록 — 폰에는 없다',
  'features/secretary/QuickSecretary.tsx QuickSecretary': '창(공용 Dialog) 안에 늘 보이는 찾은 결과 — 창과 함께 닫힌다',
  'features/work/NewTaskDialog.tsx NewTaskDialog': '창 안 물음 줄 — 폰에서는 숨는다(phone:hidden)',
}
const PC_ONLY = /^(deskPet|map\/iso\/preview)\//

const files = (fs.readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.tsx') && !PC_ONLY.test(f))
const missing = (sources: [string, string][]) => sources.flatMap(([f, src]) => components(src).filter((c) => OPENS.test(c.body) && !REGISTERS.test(c.body)).map((c) => `${f} ${c.name}`))

test('창·메뉴·전체 화면 덮개를 그리는 부품은 모두 뒤로 가기 명부에 등록한다', () => {
  const found = missing(files.map((f) => [f, read(f)]))
  assert.deepEqual(found.filter((x) => !(x in ELSEWHERE)), [], '이 부품에 useBackLayer(isOpen, close)를 넣으세요 (mobile/backStack.ts)')
  // 고쳐서 필요 없어진 예외는 지운다
  assert.deepEqual(Object.keys(ELSEWHERE).filter((x) => !found.includes(x)), [])
})

test('등록을 빠뜨린 부품을 실제로 잡는다', () => {
  const bad = 'function Ok() {\n  useBackLayer(true, close)\n  return <div role="menu" />\n}\nexport function Bad() {\n  return <div className="fixed inset-0 z-50" />\n}\n'
  assert.deepEqual(missing([['x.tsx', bad]]), ['x.tsx Bad'])
})

/** 1-1 표 32줄: 그 화면을 여는 부품이 등록돼 있는지 (여러 줄이 한 부품을 함께 쓴다) */
const TABLE: [string, string, string, RegExp][] = [
  ['1~3 사진 상세', 'components/image-viewer.tsx', 'ImageViewerHost', /useBackLayer\(items\.length > 0, close, 'cover'\)/],
  ['4 사진·결과물 모음', 'features/RoomMedia.tsx', 'RoomMediaPanel', /useBackLayer\(true, onClose, 'page'\)/],
  ['5 방 안에서 찾기', 'features/ChatExtras.tsx', 'SearchField', /useBackLayer\(true, onClose, 'page'\)/],
  ['6·7 ＋ 메뉴·받는 업무', 'features/ChatPage.tsx', 'MenuSheet', /useBackLayer\(true, onClose\)/],
  ['8 예약 보내기', 'features/ChatExtras.tsx', 'ReserveMenu', /useBackLayer\(true, onClose\)/],
  ['9 @ 고르기', 'components/slash-menu.tsx', 'useSlashKeys', /useBackLayer\(query !== null && !isClosed/],
  ['10·11 방 → 목록', 'features/talkKit.tsx', 'RoomBackButton', /useBackButton\(onClick\)/],
  ['12 알림 카드', 'features/island/IslandView.tsx', 'IslandCard', /useBackLayer\(!isClosing, close\)/],
  ['13 직원 ⋯', 'features/staffPanel/PanelMenu.tsx', 'PanelMenu', /useBackLayer\(isOpen, close\)/],
  ['14~17·19~22 상세', 'features/today/parts.tsx', 'DetailFrame', /useBackButton\(onBack, isPhoneOpen\)/],
  ['18 직원 상세', 'features/staffList/StaffProfile.tsx', 'ProfileFrame', /useBackButton\(onBack, isPhoneOpen\)/],
  ['23 서비스 상세', 'features/capability/ServiceTab.tsx', 'ServiceDetail', /useBackButton\(onBack\)/],
  ['24 사무실 안', 'map/OfficeMap.tsx', 'OfficeMap', /useBackLayer\(isInsideWanted, .*setInside\(false\), 'page'\)/],
  ['25 꾸미기', 'map/OfficeMap.tsx', 'OfficeMap', /useBackLayer\(isInsideWanted && isDecorating, .*setDecorating\(false\), 'page'\)/],
  ['3D 사무실 안', 'map/office3d/Office3dView.tsx', 'Stage', /useBackLayer\(isInsideWanted, .*setInside\(false\), 'page'\)/],
  ['3D 사무실 꾸미기', 'map/office3d/Office3dView.tsx', 'Stage', /useBackLayer\(isDecorating, stepBack, 'page'\)/],
  ['3D 사무실 기능 창', 'map/office3d/Office3dWindow.tsx', 'WindowBody', /useBackLayer\(!isGhost && !isLow, \(\) => stepBack\(win\)\)/],
  ['26 질문·결재 판', 'map/OfficeAskPanel.tsx', 'AskPanel', /useBackLayer\(true, .*closeOfficeAsk, 'page'\)/],
  ['27 찾기 칸', 'components/ui/phone-search.tsx', 'usePhoneSearch', /useBackSearch\(/],
  ['27 탭 줄 찾기', 'components/filter-menu.tsx', 'TabSearch', /useBackSearch\(/],
  ['28 둘러보기', 'features/CoachTour.tsx', 'CoachTour', /useBackLayer\(isOpen, stop\)/],
  ['29 연습 안내', 'features/Tutorial.tsx', 'TutorialGuide', /useBackLayer\(\s*running,[\s\S]*?askConfirm\([\s\S]*?'guide'/],
  ['30 첫 실행 안내', 'features/Onboarding.tsx', 'Onboarding', /useBackLayer\(isShown, [\s\S]*?return 'leave'/],
  ['31 발표 크게 보기', 'features/DemoStage.tsx', 'ZoomedSlide', /useBackLayer\(true, onClose, 'page'\)/],
  ['32 사진·움짤 저장', 'features/sceneExport/SceneExport.tsx', 'ExportPopover', /useBackLayer\(true, onClose\)/],
  // 1-2: 고치기 전에도 맞던 것
  ['공용 창', 'components/ui/dialog.tsx', 'DialogContent', /useBackLayer\(el !== null, .*'Escape'/],
  ['공용 메뉴', 'components/pop-menu.tsx', 'PopMenu', /useBackLayer\(isOpen, close\)/],
  ['직원 패널', 'features/StaffPanel.tsx', 'PanelBody', /useBackLayer\(true, handleBack, 'panel'\)/],
  ['업무 대화방', 'features/roomWork/ThreadHead.tsx', 'ThreadHead', /useBackButton\(closeThread\)/],
]
test('기대 동작 표의 화면마다 등록 자리가 있다', () => {
  for (const [row, file, name, want] of TABLE) {
    const own = components(read(file)).find((c) => c.name === name)
    assert.ok(own, `${row}: ${file}에 ${name}이 없다`)
    assert.match(own.body, want, row)
  }
})

test('뒤로 가기는 명부 → 지난 화면 하나로 끝나고, 홈에서는 앱을 내린다', () => {
  const install = read('mobile/install.ts')
  assert.match(install, /const result = flushSync\(closeTopLayer\)\n\s*return result === 'none' \? goPrevView\(\) : result === 'closed'/)
  assert.doesNotMatch(install, /querySelectorAll\('\[role=/) // 화면을 뒤져 추측하지 않는다
  const history = read('mobile/viewHistory.ts')
  assert.match(history, /if \(s\.view === HOME\) return useMobileUi\.setState\(\{ history: \[\] \}\)/)
  assert.match(history, /if \(useOffice\.getState\(\)\.view === HOME\) return false/)
})
