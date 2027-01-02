// 12-09 메뉴 정리(E·B) 입구 검사: 직원 추가는 직원·조직 머리 한 곳, 폰 아래 탭에 업무 보드 없음 — pnpm test
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { test } from 'node:test'

const ROOT = new URL('../src/renderer/', import.meta.url).pathname
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return sources(p)
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [p] : []
  })
}
const filesWith = (re: RegExp) => sources(ROOT).filter((p) => re.test(readFileSync(p, 'utf8'))).map((p) => relative(ROOT, p)).sort()

test('고용 창을 바로 여는 곳은 직원·조직 화면(PC 머리·폰 위 막대 ＋)과 연습·첫 실행 안내, AI 팀 만들기 창의 [직접 만들기], 비서 링크뿐', () => {
  assert.deepEqual(filesWith(/setHireOpen\(true\)/), [
    'features/Dashboard.tsx',
    'features/Tutorial.tsx',
    'features/WaysIntro.tsx', // 처음 안내 끝 창 뒤 '이런 방법도 있어요' 한 장의 [첫 직원 데려오기]·직원이 필요한 카드 (처음 안내 2.0 12-2, 끝 창에서 옮김)
    'features/examples/ExampleFillDialog.tsx', // 업무 예시 '직원 뽑고 맡기기' — 고용 창에 다녀와 그 직원에게 맡긴다 (v2-features 기획서 §1.6)
    'features/life/LifeDialogs.tsx', // 새 기능 안내에서 연 AI 팀 만들기 창의 [직접 만들기] — 그 창을 닫고 고용 창으로 (01-03)
    'layout/PaneTools.tsx', // 3D 사무실의 좁은 기능 칸 — 폰 위 막대 ＋와 같은 자리
    'layout/PhoneShell.tsx',
    'lib/openView.ts', // 비서 답의 '직원 추가' 링크
    'mobile/preview/main.ts', // 폰 미리보기 개발 도구
  ])
  // AI 팀 만들기 창에서는 [직접 만들기] 하나만, 겹치지 않게 그 창을 닫고 연다
  const life = read('features/life/LifeDialogs.tsx')
  assert.equal(life.match(/setHireOpen\(true\)/g)?.length, 1)
  assert.match(life, /onManual=\{\(\) => \{\s*closeTeam\(\)\s*useOffice\.getState\(\)\.setHireOpen\(true\)/)
  // 폰은 직원 목록 화면 위 막대에서만
  const phone = read('layout/PhoneShell.tsx')
  assert.equal(phone.match(/setHireOpen\(true\)/g)?.length, 1)
  assert.match(phone, /isStaffList \? \(\s*<Button[^\n]*setHireOpen\(true\)/)
})

test("직원 추가 입구(data-tour=hire)는 직원·조직 머리 버튼 · 업무 연습 첫 걸음은 오늘의 업무 예시~'새 일 맡기기' 칸 묶음을 가리키고 그 화면으로 옮긴다", () => {
  assert.deepEqual(filesWith(/data-tour="hire"/), ['features/Dashboard.tsx', 'layout/PhoneShell.tsx'])
  const tut = read('features/Tutorial.tsx')
  assert.match(tut, /x1: 'today-ask-group'/)
  assert.match(tut, /if \(step === 'x1' \|\| step === 'x4'\) s\.setView\('today'\)/)
})

test('폰 아래 탭: 오늘의 업무·대화·결재함·사무실 + 더보기, 업무 모드는 사무실 대신 메모 (업무 보드는 오늘의 업무 탭 줄, 의견·후원은 도움말)', () => {
  const phone = read('layout/PhoneShell.tsx')
  assert.match(phone, /const PHONE_TABS: View\[\] = \['today', 'chat', 'inbox', 'map'\]/)
  assert.match(phone, /const WORK_TABS: View\[\] = \['today', 'chat', 'inbox', 'memo'\]/)
  assert.match(phone, /grid-cols-5/)
  // 3D 사무실에서는 탭 막대 대신 ⋯ 하나 — 펼친 메뉴에 새 업무·모든 묶음·도움말이 있어 나가는 길이 막히지 않는다 (12-30)
  assert.match(phone, /if \(isOfficeOnly \|\| \(view === 'map' && isOffice3d\)\) return <OfficeMenu ref=\{ref\}/)
  const menu = read('layout/OfficeMenu.tsx')
  assert.match(menu, /const HIDDEN = new Set\(\['map'\]\)/)
  assert.match(menu, /openNewTask\(\)/)
  assert.match(menu, /setHelpOpen\(true\)/)
  assert.match(menu, /useBackLayer\(isOpen, close\)/)
  assert.ok(!phone.includes('openDonate'))
})

test('메모 메뉴: 오늘의 업무 바로 아래, 업무 모드에서도 보이고, 숫자 없음, 미리 불러오지 않음, 휴대폰 앱에도 보임', async () => {
  const { NAV_GROUP_DEFS, visibleGroups } = await import('../src/renderer/features/navGroups.ts')
  const { t } = await import('../src/shared/i18n/index.ts')
  for (const isWorkMode of [false, true]) assert.deepEqual(visibleGroups(NAV_GROUP_DEFS, isWorkMode).filter((g) => !g.isTop).slice(0, 3).map((g) => g.id), ['today', 'memo', 'talk'])
  assert.deepEqual((['ko', 'en', 'ja', 'zh'] as const).map((lang) => t('nav.memo', undefined, lang)), ['메모', 'Memo', 'メモ', '备忘录'])
  const nav = read('features/nav.ts')
  const badges = nav.slice(nav.indexOf('export function useNavBadges'), nav.indexOf('export function useNavTabCounts'))
  assert.match(badges, /inbox: pending\.inbox/)
  assert.doesNotMatch(badges, /memo:/)
  assert.match(nav, /NAV_GROUPS: NavGroup\[\] = NAV_GROUP_DEFS\.map\(/)
  const pages = read('layout/pages.ts')
  assert.match(pages, /memo: \(\) => import\('@\/features\/memo\/MemoPage'\)/)
  assert.match(pages.slice(pages.indexOf('export function preloadPages')), /\.filter\(\(view\) => view !== 'memo'\)\.forEach/)
})

test('휴대폰 메모: 쓰기는 한 곳의 값으로 끄고(기본 끔) 시험용 앱만 켠다, 폰 틀은 글 쓰는 부품을 바로 불러오지 않는다', () => {
  const phone = read('features/memo/phoneMemo.ts')
  assert.match(phone, /const IS_PHONE_WRITE_READY = false\n/)
  assert.match(phone, /export const CAN_WRITE = !IS_TOUCH \|\| IS_PHONE_WRITE_READY \|\| IS_TEST_APP/)
  assert.doesNotMatch(phone, /from '[^']*(tiptap|memoStore|session|editor)/)
  const shell = read('layout/PhoneShell.tsx')
  assert.deepEqual(shell.match(/from '@\/features\/memo\/[^']+'/g), ["from '@/features/memo/phoneMemo'"])
  // 메모 화면 안에서는 쓰기 켬·끔을 이 값으로만 가른다
  for (const f of ['MemoPage.tsx', 'NoteEditor.tsx', 'NoteList.tsx', 'memoStore.ts', 'session.ts']) assert.doesNotMatch(read(`features/memo/${f}`), /IS_PHONE_WRITE_READY|MEMO_PHONE_WRITE/)
})

test('메모 다시 연결: 휴대폰·다른 PC 창이 이어지면 알리고, 메모가 듣고 새로 읽는다. 앱이 가려지면 저장한다', () => {
  for (const f of ['mobile/install.ts', 'remote/install.ts']) assert.match(read(f), /session\.onResync\(\(\) => \{\n\s+tellResync\(\)/)
  const store = read('features/memo/memoStore.ts')
  assert.match(store, /addEventListener\(RESYNC_EVENT/)
  assert.match(store, /addEventListener\('visibilitychange', \(\) => document\.visibilityState === 'hidden' && saveAll\(\)\)/)
})
