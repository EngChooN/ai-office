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

test('고용 창을 바로 여는 곳은 직원·조직 화면(PC 머리·폰 위 막대 ＋)과 연습·첫 실행 안내, 비서 링크뿐', () => {
  assert.deepEqual(filesWith(/setHireOpen\(true\)/), [
    'components/markdown.tsx', // 비서 답의 '직원 추가' 링크
    'features/Dashboard.tsx',
    'features/Onboarding.tsx',
    'features/Tutorial.tsx',
    'features/examples/ExampleFillDialog.tsx', // 업무 예시 '직원 뽑고 맡기기' — 고용 창에 다녀와 그 직원에게 맡긴다 (v2-features 기획서 §1.6)
    'layout/PhoneShell.tsx',
    'mobile/preview/main.ts', // 폰 미리보기 개발 도구
  ])
  // 폰은 직원 목록 화면 위 막대에서만
  const phone = read('layout/PhoneShell.tsx')
  assert.equal(phone.match(/setHireOpen\(true\)/g)?.length, 1)
  assert.match(phone, /isStaffList \? \(\s*<Button[^\n]*setHireOpen\(true\)/)
})

test("연습 '직원 추가' 단계(data-tour=hire)는 직원·조직 머리 버튼을 가리키고, 그 단계에서 직원·조직 화면으로 옮긴다", () => {
  assert.deepEqual(filesWith(/data-tour="hire"/), ['features/Dashboard.tsx', 'layout/PhoneShell.tsx'])
  const tut = read('features/Tutorial.tsx')
  assert.match(tut, /p1: 'hire'/)
  assert.match(tut, /if \(step === 'p1'\) s\.setView\('dashboard'\)/)
})

test('폰 아래 탭: 오늘의 업무·대화·결재함 + 더보기 (업무 보드는 오늘의 업무 탭 줄, 의견·후원은 도움말)', () => {
  const phone = read('layout/PhoneShell.tsx')
  assert.match(phone, /const PHONE_TABS: View\[\] = \['today', 'chat', 'inbox'\]/)
  assert.match(phone, /grid-cols-4/)
  assert.ok(!phone.includes('openDonate'))
})
