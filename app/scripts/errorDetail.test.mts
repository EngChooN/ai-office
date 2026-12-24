// 오류 원문 '자세히' 접기 — 소스 확인: 공통 컴포넌트 하나, 안내 문장에 원문이 바로 섞이지 않음 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const read = (p: string) => fs.readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8')

test('ErrorDetail: 원문이 비면 안 그리고, 있으면 <details>+자세히 안에만 넣는다', () => {
  const src = read('renderer/features/ErrorDetail.tsx')
  assert.match(src, /if \(!text\) return null/)
  assert.match(src, /<details/)
  assert.match(src, /t\('v3set\.more'\)/)
})

test('안내 문장 키에는 오류 원문 자리({error}·{reason}·{detail})가 없다', () => {
  const keys: [string, string][] = [
    ['v3knowhow', 'v3know.manuals.loadFailDesc'], ['v3knowhow', 'v3know.knowledge.loadFailDesc'], ['v3knowhow', 'v3know.knowledge.saveFailDesc'],
    ['v3knowhow', 'v3know.new.failDesc'], ['v3knowhow', 'v3know.editor.saveFailDesc'], ['v3org', 'v3org.create.failOtherDesc'],
    ['settings', 'provider.codex.loginFailed'],
  ]
  for (const [file, key] of keys) {
    const line = read(`shared/i18n/dict/${file}.ts`).split('\n').find((l) => l.includes(`'${key}'`) || l.includes(`"${key}"`)) ?? ''
    const block = read(`shared/i18n/dict/${file}.ts`).split(line)[1]?.split('\n').slice(0, 5).join('\n') ?? ''
    assert.ok(line, key)
    assert.doesNotMatch(line + block.split('},')[0], /\{(error|reason|detail)\}/, key)
  }
})

test('화면: 원문은 ErrorDetail로만 보인다', () => {
  for (const f of ['ManualsPage', 'KnowledgePage', 'NewManualDialog', 'ManualEditor', 'OrgCreateDialog', 'OrgPage', 'OrgDialogs', 'StaffExportDialog', 'settingsKit', 'today/PendingDetail', 'schedule/ScheduleDetail']) {
    assert.match(read(`renderer/features/${f}.tsx`), /<ErrorDetail /, f)
  }
})

test('keep.askText: 사용자 눈에 git commit·커밋 말이 없다', () => {
  assert.doesNotMatch(read('shared/i18n/dict/v3tools.ts').split("'v3tools.keep.askText'")[1].split('},')[0], /git commit|커밋|コミット|提交/)
})
