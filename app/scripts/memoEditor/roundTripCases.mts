// 저장한 줄 목록 → 편집기 → 줄 목록 왕복에서 번호와 내용이 그대로인지 (memo.md 9-2)
import assert from 'node:assert/strict'
import type { MemoLine } from '../../src/shared/memo.ts'
import type { MemoPage } from './launch.mts'
import type { Check } from '../memoEditor.test.mts'

let seq = 0
type Rest = Partial<Omit<MemoLine, 'id' | 'text'>>
const line = (kind: MemoLine['kind'], text: string, rest: Rest = {}): MemoLine => ({ id: `line${++seq}`, kind, indent: 0, text, ...rest })
const text = (s: string, rest?: Rest) => line('text', s, rest)
const head = (s: string, level: 1 | 2, rest?: Rest) => line('heading', s, { level, ...rest })
const list = (s: string, rest?: Rest) => line('list', s, rest)
const num = (s: string, rest?: Rest) => line('list', s, { ordered: true, ...rest })
const todo = (s: string, checked = false, rest?: Rest) => line('todo', s, { checked, ...rest })
const sub = { indent: 1 } as const

const CASES: [string, MemoLine[]][] = [
  ['모든 줄 종류', [head('큰 제목', 1), head('작은 제목', 2), text('보통 글'), list('목록'), num('번호 하나'), num('번호 둘'), todo('할 일'), todo('끝낸 일', true)]],
  ['들여쓰기: 종류마다 같은 종류 아래', [list('목록'), list('딸린 목록', sub), num('번호'), num('딸린 번호', sub), todo('할 일'), todo('딸린 할 일', true, sub), todo('다음 할 일')]],
  ['할 일 아래 들여 쓴 글', [todo('할 일', true), text('설명 하나', sub), text('설명 둘', sub), todo('다음'), text('밖의 글')]],
  ['할 일 아래 목록·번호·제목', [todo('할 일'), list('가', sub), list('나', sub), num('다', sub), head('라', 2, sub), text('마', sub), list('바', sub), todo('다음')]],
  ['굵게: 처음·가운데·끝·여러 곳·줄 전체', [text('**처음** 글'), text('가**운**데'), text('글 **끝**'), text('**하나** 둘 **셋**'), head('**제목 전체**', 1), todo('**할** 일'), text('굵게 아닌 별 * 하나, 2 ** 3')]],
  ['빈 줄: 처음·연달아·끝·목록 안', [text(''), text('글'), text(''), text(''), head('', 1), list(''), todo(''), text('', sub), todo('', true), text('')]],
  ['줄 안 줄바꿈', [text('위\n아래'), text('\n앞뒤\n'), text('둘\n\n연달아'), todo('할 일\n둘째'), text('딸린\n글', sub), text('**굵게**\n**이어서**')]],
  ['공백과 특수 글자', [text('  앞뒤 공백  '), text('두  칸'), text('<b>꼬리표</b> & "따옴표"'), text('# 제목 아님'), text('- 목록 아님'), text('[ ] 할 일 아님'), text('👩‍💻 그림 글자')]],
  ['글자로 쓴 별표', [text('2\u2060*\u2060\u2060*\u20603\u2060*\u2060\u2060*\u20604'), text('**a\u2060*\u2060**'), text('값 2*3')]],
  ['한 줄뿐', [todo('하나', true)]],
]

export function roundTripCases(page: () => MemoPage, check: Check) {
  for (const [name, lines] of CASES)
    check(`왕복 ${name}`, async () => {
      const { now, reopened } = await page().roundTrip(lines)
      assert.deepEqual(now, lines, '쓰던 편집기에 넣었을 때')
      assert.deepEqual(reopened, lines, '새로 열었을 때')
    })
  check('왕복 한 노트에 모두 모아', async () => {
    const all = CASES.flatMap(([, l]) => l)
    const { now, reopened } = await page().roundTrip(all)
    assert.deepEqual(now, all)
    assert.deepEqual(reopened, all)
  })
  check('왕복 빈 목록 → 번호가 붙은 빈 줄 하나', async () => {
    const { now } = await page().roundTrip([])
    assert.equal(now.length, 1)
    assert.ok(now[0].id)
    assert.deepEqual({ ...now[0], id: '' }, { id: '', kind: 'text', indent: 0, text: '' })
  })
}
