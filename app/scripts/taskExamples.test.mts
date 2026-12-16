// 업무 예시 모음 (renderer/features/examples/taskExamples.ts): 26개·글자 4개 언어·지시문 만들기·빈 칸·추천 담당 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { setLang } from '../src/shared/i18n/index.ts'
import { ROLE_PRESETS } from '../src/shared/types.ts'
import {
  buildInstruction,
  buildTitle,
  EX_ROLES,
  examplesForRole,
  missingFields,
  nextFillInit,
  pickAssignee,
  ROLE_PRESETS_OF,
  searchExamples,
  TASK_EXAMPLES,
} from '../src/renderer/features/examples/taskExamples.ts'
import { closeExampleFill, closeExampleGallery, openExampleFill, openExampleGallery, setFillHiring, useExampleUi } from '../src/renderer/features/examples/exampleStore.ts'

const D = DICT as Record<string, { ko: string; en: string; ja: string; zh: string } | undefined>
const has = (k: string) => {
  const e = D[k]
  return Boolean(e && e.ko && e.en && e.ja && e.zh)
}

test('예시 26개, id 겹침 없음, 탭마다 1개 이상', () => {
  assert.equal(TASK_EXAMPLES.length, 26)
  assert.equal(new Set(TASK_EXAMPLES.map((e) => e.id)).size, 26)
  for (const r of EX_ROLES) assert.ok(TASK_EXAMPLES.some((e) => e.role === r), r)
})

test('글자: 이름·설명·첫 문장·칸 이름·칸 예시·탭·결과 파일 줄이 4개 언어로 있다', () => {
  for (const e of TASK_EXAMPLES) {
    for (const k of ['title', 'desc', 'intro']) assert.ok(has(`taskEx.${e.id}.${k}`), `${e.id}.${k}`)
    for (const f of e.fields) {
      assert.ok(has(`taskEx.${e.id}.f.${f.key}`), `${e.id}.f.${f.key}`)
      assert.ok(has(`taskEx.${e.id}.f.${f.key}.ph`), `${e.id}.f.${f.key}.ph`)
    }
    assert.ok(e.fields.some((f) => f.isRequired), `${e.id} 필수 칸`)
  }
  for (const r of ['all', ...EX_ROLES]) assert.ok(has(`taskEx.role.${r}`), r)
  for (const f of ['docx', 'xlsx', 'pptx']) assert.ok(has(`taskEx.fmtLine.${f}`), f)
})

const ERRANDS = ['flightCompare', 'priceCompare', 'grantPdf', 'unsubscribe', 'subscriptionAudit', 'reviewDraft']

test('심부름 카드 6장의 지시문에 안전 문구가 4개 언어 모두 있다', () => {
  const safety = {
    ko: '주문·결제·예약 확정은 하지 말고, 로그인이 필요하면 대표에게 알려 줘. 결과는 표나 번호 목록으로.',
    en: 'Do not place orders, make payments or confirm bookings, and tell me if a login is needed. Give the result as a table or numbered list.',
    ja: '注文・支払い・予約の確定はせず、ログインが必要なら代表に知らせて。結果は表か番号つきリストで。',
    zh: '不要下单、付款或确认预订,需要登录时请告诉老板。结果用表格或编号列表给出。',
  }
  for (const id of ERRANDS) {
    assert.ok(TASK_EXAMPLES.some((e) => e.id === id), id)
    for (const l of ['ko', 'en', 'ja', 'zh'] as const) assert.ok(D[`taskEx.${id}.intro`]![l].endsWith(safety[l]), `${id}: ${l}`)
  }
})

test('첫 화면 카드 줄(ExampleShelf: 3장마다 1장, 6장)에 심부름 6장이 나온다', () => {
  const shelf = fs.readFileSync(new URL('../src/renderer/features/examples/ExampleCards.tsx', import.meta.url), 'utf8')
  assert.ok(shelf.includes('TASK_EXAMPLES.filter((_, i) => i % 3 === 0).slice(0, count)'), '첫 화면이 뽑는 방식이 바뀌면 순서도 다시 맞춰야 해요')
  assert.deepEqual(TASK_EXAMPLES.filter((_, i) => i % 3 === 0).slice(0, 6).map((e) => e.id), ERRANDS)
})

test('직무 탭은 실제 직무(ROLE_PRESETS)로만 맞춘다 — 백엔드 개발자는 개발자 탭', () => {
  const all = new Set<string>(ROLE_PRESETS)
  for (const r of EX_ROLES) for (const p of ROLE_PRESETS_OF[r]) assert.ok(all.has(p), p)
})

test('매뉴얼 예시와 같은 주제(회의록·고객 메일·일일 보고·버그 수정)는 없다', () => {
  setLang('ko')
  const titles = TASK_EXAMPLES.map((e) => D[`taskEx.${e.id}.title`]!.ko).join(' ')
  for (const w of ['회의', '메일 답장', '일일 보고', '버그']) assert.ok(!titles.includes(w), w)
})

test('지시문: 첫 문장 + 채운 칸만 + 결과 파일 줄, 빈 선택 칸은 뺀다', () => {
  setLang('ko')
  const ex = TASK_EXAMPLES.find((e) => e.id === 'compare')!
  const text = buildInstruction(ex, { ours: 'AI Office', rivals: '노션 AI, 코파일럿' }, 'xlsx', 0)
  assert.equal(text, ['우리 서비스와 경쟁 서비스 3곳을 가격·강점·약점으로 비교해 표로 정리해 줘.', '• 우리 서비스: AI Office', '• 비교할 경쟁사 3곳: 노션 AI, 코파일럿', '결과는 엑셀 파일로 줘.'].join('\n'))
  assert.ok(!buildInstruction(ex, { ours: 'A' }, 'text', 0).includes('결과는'))
  // 여러 줄 값은 한 줄로, 파일 칸은 첨부만 있어도 줄이 생김
  const tidy = TASK_EXAMPLES.find((e) => e.id === 'tableClean')!
  assert.match(buildInstruction(tidy, {}, 'xlsx', 2), /• 엑셀\/CSV 파일: 첨부한 파일 2개/)
  const sched = TASK_EXAMPLES.find((e) => e.id === 'schedule')!
  assert.match(buildInstruction(sched, { todos: '시안\n검토' }, 'text', 0), /• 할 일 목록: 시안 \/ 검토/)
  setLang('en')
  assert.match(buildInstruction(ex, { ours: 'X' }, 'docx', 0), /^Compare our service/)
  setLang('ko')
})

test('빈 필수 칸: 글이나(파일 칸은) 첨부가 있으면 채운 것', () => {
  const tidy = TASK_EXAMPLES.find((e) => e.id === 'tableClean')!
  assert.deepEqual(missingFields(tidy, {}, 0).map((f) => f.key), ['file'])
  assert.deepEqual(missingFields(tidy, {}, 1), [])
  assert.deepEqual(missingFields(tidy, { file: '  ' }, 0).map((f) => f.key), ['file'])
  const ex = TASK_EXAMPLES.find((e) => e.id === 'compare')!
  assert.deepEqual(missingFields(ex, { ours: 'A' }, 3).map((f) => f.key), ['rivals'])
})

test('업무 제목: 카드 이름 + 짧은 첫 필수 값', () => {
  setLang('ko')
  const ex = TASK_EXAMPLES.find((e) => e.id === 'market')!
  assert.equal(buildTitle(ex, { topic: '반려동물 보험' }), '시장 조사 한 장 요약: 반려동물 보험')
  assert.equal(buildTitle(ex, { topic: 'x'.repeat(40) }), '시장 조사 한 장 요약')
  assert.equal(buildTitle(ex, {}), '시장 조사 한 장 요약')
})

test('추천 담당: 직무 맞고 쉬는 → 직무 맞는 → 쉬는 → 아무나', () => {
  const ex = TASK_EXAMPLES.find((e) => e.id === 'compare')! // 기획자
  const busy = new Set(['b', 'c'])
  const isBusy = (s: { id: string }) => busy.has(s.id)
  const a = { id: 'a', role: '마케터' }
  const b = { id: 'b', role: '기획자' }
  const c = { id: 'c', role: '기획자' }
  const d = { id: 'd', role: '기획자' }
  assert.equal(pickAssignee([a, b, d], ex, isBusy)?.id, 'd')
  assert.equal(pickAssignee([a, b], ex, isBusy)?.id, 'b')
  assert.equal(pickAssignee([a, { id: 'c', role: 'QA' }], ex, isBusy)?.id, 'a')
  assert.equal(pickAssignee([{ id: 'c', role: 'QA' }], ex, isBusy)?.id, 'c')
  assert.equal(pickAssignee([], ex, isBusy), undefined)
  assert.equal(pickAssignee([a, c, { id: 'e', role: '기획자 겸 PM' }], ex, isBusy)?.id, 'e')
})

test('빈칸 창 초기화: 고용 창에 다녀와도(그동안 held가 빔) 같은 nonce면 입력 유지, 새로 열면 초기화', () => {
  // 창이 그려질 때마다 held(숨긴 동안·닫힌 뒤는 null)를 넣고 초기화한 횟수를 센다
  const replay = (seq: ({ nonce: number } | null)[]) => {
    let done: number | null = null
    return seq.map((h) => {
      const r = nextFillInit(h, done)
      done = r.doneNonce
      return r.isReset
    })
  }
  const a = { nonce: 1 }
  // 열기 → 고용 창(숨김, 닫힘 시간 뒤 held 빔) → 돌아옴: 처음 한 번만
  assert.deepEqual(replay([a, null, a]), [true, false, false])
  assert.deepEqual(replay([a, null, null, { nonce: 1 }]), [true, false, false, false])
  // 닫고 다른(또는 같은) 예시를 새로 열면 nonce가 달라 초기화
  assert.deepEqual(replay([a, null, { nonce: 2 }]), [true, false, true])
  assert.deepEqual(replay([a, { nonce: 2 }]), [true, true])
})

test('빈칸 창 실제 흐름: 고용 창 왕복만 입력 유지, 닫고 새로 열면 (다른 예시든 같은 예시든) 비움', () => {
  // 화면과 같은 조건으로 held를 만든다: 고용 창에 다녀오는 동안은 숨김(null)
  let done: number | null = null
  const step = () => {
    const f = useExampleUi.getState().fill
    const r = nextFillInit(f && !f.isHiring ? f : null, done)
    done = r.doneNonce
    return r.isReset
  }
  closeExampleGallery()
  closeExampleFill()
  // 1. 열기 → 입력 → 고용 창 왕복 → 값 유지
  openExampleFill('market')
  assert.equal(step(), true)
  setFillHiring(true)
  assert.equal(step(), false)
  setFillHiring(false)
  assert.equal(step(), false, '고용 창에 다녀오면 입력 유지')
  // 2. 닫기 → 다른 예시 열기 → 빈칸
  closeExampleFill()
  assert.equal(step(), false)
  openExampleFill('blog')
  assert.equal(step(), true, '다른 예시를 새로 열면 비움')
  // 3. 닫기 → 같은 예시 다시 열기 → 빈칸
  closeExampleFill()
  assert.equal(step(), false)
  openExampleFill('blog')
  assert.equal(step(), true, '같은 예시라도 새로 열면 비움')
  // 전체 보기를 거쳐 열어도 마찬가지
  closeExampleFill()
  openExampleGallery()
  openExampleFill('blog')
  assert.equal(step(), true, '전체 보기를 거쳐 새로 열어도 비움')
  closeExampleFill()
})

test('고용 직후 첫 일: 그 직무 카드, 모자라면 자유 직무로 3장', () => {
  assert.deepEqual(examplesForRole('기획자').map((e) => e.id), ['compare', 'ideas', 'schedule'])
  assert.deepEqual(examplesForRole('백엔드 개발자').map((e) => e.id), ['copyCheck', 'tableClean', 'receipts'])
  assert.deepEqual(examplesForRole('바리스타').map((e) => e.id), ['tableClean', 'receipts', 'translate'])
})

test('심부름 직원의 첫 일은 심부름 카드부터, 다른 직무는 그대로', () => {
  assert.deepEqual(examplesForRole('심부름 직원').map((e) => e.id), ['unsubscribe', 'subscriptionAudit', 'reviewDraft'])
  assert.deepEqual(examplesForRole('리서처').map((e) => e.id), ['market', 'summary', 'recommend'])
})

test('검색: 이름·설명·직무에서 찾는다', () => {
  setLang('ko')
  assert.deepEqual(searchExamples(TASK_EXAMPLES, '엑셀').map((e) => e.id), ['tableClean'])
  assert.ok(searchExamples(TASK_EXAMPLES, '마케터').length === 3)
  assert.equal(searchExamples(TASK_EXAMPLES, '없는말zz').length, 0)
  assert.equal(searchExamples(TASK_EXAMPLES, '  ').length, 26)
})
