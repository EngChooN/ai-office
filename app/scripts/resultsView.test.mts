// 보고·결과물 화면 모델: 종류 칩·거르기·날짜 묶음·요약 숫자·배지 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GalleryEntry } from '../src/shared/gallery.ts'
import { DEFAULT_RESULTS_FILTER, attachmentCount, filterResults, groupByDay, isFiltered, mainKind, resultBadge, resultKinds, resultsStats, reviewedAt } from '../src/shared/resultsView.ts'

const NOW = new Date(2026, 11, 4, 15, 0).getTime()
const HOUR = 3_600_000
const img = (id: string) => ({
  id,
  name: `${id}.png`,
  path: '',
  mime: 'image/png',
  size: 1,
})
const art = (id: string) => ({
  id,
  title: id,
  kind: 'md' as const,
  version: 1,
  name: `${id}.md`,
  size: 1,
})
const entry = (p: Partial<GalleryEntry> & { id: string }): GalleryEntry => ({
  title: p.id,
  staffId: 's1',
  staffName: '백서버',
  teamId: null,
  labId: null,
  summary: '',
  links: [],
  images: [],
  files: [],
  finishedAt: NOW - HOUR,
  ...p,
})

test('종류 칩: 화면·문서·파일 순, 첨부가 없으면 보고 하나', () => {
  assert.deepEqual(resultKinds(entry({ id: 'a', images: [img('1'), img('2')], artifacts: [art('d')] })), [
    ['screen', 2],
    ['doc', 1],
  ])
  assert.deepEqual(resultKinds(entry({ id: 'b', files: [{ path: 'x', added: 1, removed: 0 }] })), [['file', 1]])
  assert.deepEqual(resultKinds(entry({ id: 'c' })), [['report', 0]])
  assert.equal(attachmentCount(entry({ id: 'a', images: [img('1')], artifacts: [art('d')] })), 2)
  // 업무 결과 문서(워드·엑셀·PPT)도 '문서'로 센다
  const docEntry = entry({ id: 'd', artifacts: [art('d')], docs: [{ ...img('w'), name: 'a.docx' }] })
  assert.deepEqual(resultKinds(docEntry), [['doc', 2]])
  assert.equal(attachmentCount(docEntry), 2)
  assert.equal(mainKind(entry({ id: 'e', docs: [{ ...img('x'), name: 'b.xlsx' }] })), 'docFile')
})

test('대표 종류로 나눈 요약 숫자는 합이 결과 수와 같고, 30일 넘은 것은 빠진다', () => {
  const list = [entry({ id: 'a', images: [img('1')], artifacts: [art('d')] }), entry({ id: 'b', artifacts: [art('d')] }), entry({ id: 'c' }), entry({ id: 'old', finishedAt: NOW - 40 * 24 * HOUR })]
  assert.equal(mainKind(list[0]), 'screen')
  assert.deepEqual(resultsStats(list, NOW), {
    total: 3,
    report: 1,
    screen: 1,
    docFile: 1,
  })
})

test('찾기는 제목·담당 이름, 종류·프로젝트·기간을 함께 거른다', () => {
  const list = [
    entry({
      id: 'home',
      title: '홈페이지 검토',
      images: [img('1')],
      labId: 'L1',
    }),
    entry({ id: 'sales', title: '주간 매출 요약', staffName: '류데이터' }),
    entry({
      id: 'old',
      title: '예전 검토',
      finishedAt: NOW - 60 * 24 * HOUR,
      images: [img('2')],
      labId: 'L1',
    }),
  ]
  const f = { ...DEFAULT_RESULTS_FILTER }
  assert.equal(isFiltered(f), false)
  assert.deepEqual(
    filterResults(list, { ...f, query: '검토' }, NOW).map((e) => e.id),
    ['home'],
  )
  assert.deepEqual(
    filterResults(list, { ...f, query: '류데이터' }, NOW).map((e) => e.id),
    ['sales'],
  )
  assert.deepEqual(
    filterResults(list, { ...f, query: '검토', period: 'all', kind: 'screen', labId: 'L1' }, NOW).map((e) => e.id),
    ['home', 'old'],
  )
  assert.deepEqual(
    filterResults(list, { ...f, kind: 'report' }, NOW).map((e) => e.id),
    ['sales'],
  )
  assert.equal(isFiltered({ ...f, kind: 'doc' }), true)
})

test('날짜 묶음: 하루씩(오늘·어제·그 날) / 전체 기간은 큰 묶음 + 자르기 전 건수', () => {
  const at = (d: number, h = 10) => new Date(2026, 11, d, h).getTime()
  const list = [at(4, 14), at(4, 11), at(3), at(1), at(1, 9), new Date(2026, 10, 30).getTime(), new Date(2026, 10, 12).getTime(), new Date(2026, 8, 2).getTime()].map((finishedAt, i) => ({ id: String(i), finishedAt }))
  const days = groupByDay(list.slice(0, 5), NOW, 'day')
  assert.deepEqual(
    days.map((g) => [g.key.kind, g.items.length]),
    [
      ['today', 2],
      ['yesterday', 1],
      ['day', 2],
    ],
  )
  const ranges = groupByDay(list, NOW, 'range', 4)
  assert.deepEqual(
    ranges.map((g) => [g.key.kind, g.items.length, g.total]),
    [
      ['today', 2, 2],
      ['week', 2, 4],
    ],
  )
  const all = groupByDay(list, NOW, 'range')
  assert.deepEqual(
    all.map((g) => g.key.kind),
    ['today', 'week', 'lastMonth', 'monthOf'],
  )
})

test('배지: 검토 중 카드만 검토 대기, 끝났거나 카드가 없으면 완료 · 검토 완료 시각은 마지막 done', () => {
  assert.equal(resultBadge('review'), 'review')
  assert.equal(resultBadge('done'), 'done')
  assert.equal(resultBadge(undefined), 'done')
  assert.equal(
    reviewedAt([
      { state: 'review', at: 1 },
      { state: 'done', at: 2 },
      { state: 'working', at: 3 },
      { state: 'done', at: 4 },
    ]),
    2,
  )
  assert.equal(reviewedAt([{ state: 'review', at: 1 }]), null)
  // 대화 지시 카드는 검토 없이 바로 완료 — 검토 완료 시각이 없다
  assert.equal(reviewedAt([{ state: 'working', at: 1 }, { state: 'done', at: 2 }]), null)
})
