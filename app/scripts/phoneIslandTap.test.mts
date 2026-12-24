// 폰 알림 띠가 맨 위 줄('뒤로'·도움말)을 덮지 않는다 (12-09 오큐에이: 결재 카드·직원 대화창 '뒤로'가 안 눌림)
// 12-10: 알림은 섬 자리(맨 위 가운데)에 그대로 뜨고, 맨 위에 붙는 머리들이 섬 높이(--island-top)만큼 내려온다
// 12-11: 알림은 머리 위에 덮어 뜨고 머리를 내리지 않는다(대표 지시) — --island-top은 상태 표시줄 자리만
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const read = (path: string) => fs.readFileSync(new URL(`../src/renderer/${path}`, import.meta.url), 'utf8')
const css = read('index.css')
const toast = read('lib/toast.tsx')

test('폰 한 줄 알림은 섬 자리(맨 위)에 — 머리 줄 아래로 내리지 않는다', () => {
  assert.doesNotMatch(css, /\.isl-line\.isl-ph[^}]*margin-top/)
  assert.doesNotMatch(css, /\.isl-pill\.isl-ph[^}]*margin-top/)
})

test('알림이 와도 머리를 내리지 않는다 — 위 여백은 상태 표시줄 자리만 (12-11 대표 지시)', () => {
  assert.doesNotMatch(css, /\[data-island=/)
  assert.doesNotMatch(read('features/island/IslandView.tsx'), /dataset\.island/)
  assert.match(css, /:root \{ --island-top: env\(safe-area-inset-top, 0px\); \}/)
  assert.match(css, /\[data-layout='phone'\] \.island-top \{ padding-top: var\(--island-top\)/)
})

test('화면 맨 위에 붙는 폰 머리는 모두 섬 자리만큼 내려온다', () => {
  assert.match(read('layout/PhoneShell.tsx'), /'phone-head head-blur island-top /)
  for (const path of ['features/today/parts.tsx', 'features/staffList/StaffProfile.tsx']) assert.match(read(path), /<header className="island-top phone:flex hidden box-content h-16 /, path)
  const work = read('features/work/WorkDialog.tsx')
  assert.ok(work.includes("isFull && 'phone:pt-[calc(var(--island-top)+1rem)]'") && work.includes('phone:[--dlg-close-top:calc(var(--island-top)+0.5rem)]'), '전체 화면 창 머리·✕')
  assert.ok(read('features/StaffPanel.tsx').includes('phone:pt-[calc(var(--island-top)+0.5rem)]'), '직원 패널 머리')
})

test('폰 알림 틀은 손가락을 통과시키고 띠·알약·카드·뒤 어둠만 눌린다', () => {
  const host = toast.match(/export function ToastHost[\s\S]*?\n}\n/)![0]
  assert.ok(host.includes('[&_.island]:pointer-events-auto') && host.includes('[&_.isl-scrim]:pointer-events-auto'))
  assert.ok(!host.includes('*:pointer-events-auto'), '감싼 틀 전체가 눌리면 맨 위 줄 버튼이 막힌다')
})

// 12-10: 공통 틀(ui/page) 스크롤 칸이 @container라 옛 안드로이드 웹뷰(113)에선 그 안의 position:fixed가 스크롤 칸에 갇혔다 — 폰 고정 층은 PhoneLayer로 body에
test('폰 상세 새 화면·꾸미기 판은 PhoneLayer로 스크롤 칸 밖에 그린다', () => {
  for (const path of ['features/today/parts.tsx', 'features/staffList/StaffProfile.tsx']) assert.match(read(path), /<PhoneLayer isOn=\{isPhoneOpen\}>\s*<div className=\{cn\('min-w-0', isPhoneOpen \? 'phone:fixed/, path)
  assert.match(read('map/OfficeMap.tsx'), /<PhoneLayer isOn>\s*<DecorDrawer \/>/)
  assert.match(read('layout/PhoneLayer.tsx'), /isOn && isPhone \? createPortal\(children, document\.body\) : children/)
})
