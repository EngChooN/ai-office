// 보고·결과물 화면 모델: 종류 칩·거르기·날짜 묶음·요약 숫자·배지 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GalleryEntry } from '../src/shared/gallery.ts'
import {
  DEFAULT_RESULTS_FILTER,
  RESULTS_PAGE,
  attachmentCount,
  currentItem,
  dayKeyOf,
  filterItems,
  filterResults,
  groupByDay,
  isFiltered,
  itemsFilterOf,
  itemsOf,
  mainKind,
  pickItem,
  resultBadge,
  resultKinds,
  resultsStats,
  reviewedAt,
  stepItem,
  viewerItems,
} from '../src/shared/resultsView.ts'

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

const DAY = 24 * HOUR
const ALL = { ...DEFAULT_RESULTS_FILTER, period: 'all' as const }

test('결과물 탭: 화면 2장·문서 1개는 카드 3개, 바뀐 파일·보고만 있는 업무는 카드가 없다', () => {
  const e = entry({ id: 'a', title: '첫 화면 고치기', images: [img('1'), img('2')], artifacts: [{ ...art('d'), title: '비교 문서', version: 3 }], files: [{ path: 'x.ts', added: 1, removed: 0 }] })
  const items = itemsOf(e)
  assert.deepEqual(
    items.map((i) => [i.kind, i.title, i.page, i.versions]),
    [
      ['screen', '첫 화면 고치기', [1, 2], 1],
      ['screen', '첫 화면 고치기', [2, 2], 1],
      ['doc', '비교 문서', null, 3],
    ],
  )
  assert.deepEqual(itemsOf(entry({ id: 'f', files: [{ path: 'x', added: 1, removed: 0 }] })), [])
  assert.deepEqual(itemsOf(entry({ id: 'r' })), [])
  // 업무 결과 문서도 문서 카드 (휴대폰에는 경로가 오지 않아 id로 가른다)
  const docs = itemsOf(entry({ id: 'w', docs: [{ ...img('w1'), name: 'a.docx' }, { ...img('w2'), name: 'b.xlsx' }] }))
  assert.deepEqual(
    docs.map((i) => [i.title, i.source.type === 'doc' && i.source.docKind]),
    [
      ['a.docx', 'docx'],
      ['b.xlsx', 'xlsx'],
    ],
  )
})

test('결과물 묶음 경계: 어제 0시까지 오늘·어제, 오늘 빼고 6일 전 0시까지 지난 7일, 그 앞은 그 전', () => {
  const today = new Date(2026, 11, 4).getTime()
  const kind = (at: number) => dayKeyOf(at, NOW, 'span').kind
  assert.equal(kind(NOW), 'recent')
  assert.equal(kind(today - DAY), 'recent')
  assert.equal(kind(today - DAY - 1), 'last7')
  assert.equal(kind(today - 6 * DAY), 'last7')
  assert.equal(kind(today - 6 * DAY - 1), 'before')
})

test('결과물 거르기: 종류·찾기·프로젝트·기간, 보고 탭의 파일·보고 조건은 무시한다', () => {
  const list = [
    entry({ id: 'a', title: '홈 화면', images: [img('1')], artifacts: [{ ...art('d'), title: '비교 시안' }], labId: 'L1' }),
    entry({ id: 'b', title: '매출', staffName: '류데이터', docs: [{ ...img('w'), name: '3분기.xlsx' }], finishedAt: NOW - 2 * HOUR }),
    entry({ id: 'old', title: '예전 화면', images: [img('2')], labId: 'L1', finishedAt: NOW - 60 * DAY }),
  ]
  const ids = (f: Partial<typeof ALL>) => filterItems(list, { ...DEFAULT_RESULTS_FILTER, ...f }, NOW).map((i) => i.key)
  assert.deepEqual(ids({}), ['a/image:1', 'a/artifact:d', 'b/doc:w'])
  assert.deepEqual(ids({ kind: 'screen' }), ['a/image:1'])
  assert.deepEqual(ids({ kind: 'doc' }), ['a/artifact:d', 'b/doc:w'])
  assert.deepEqual(ids({ query: '비교' }), ['a/artifact:d'])
  assert.deepEqual(ids({ query: '홈' }), ['a/image:1', 'a/artifact:d'])
  assert.deepEqual(ids({ query: '류데이터' }), ['b/doc:w'])
  assert.deepEqual(ids({ labId: 'L1', period: 'all', kind: 'screen' }), ['a/image:1', 'old/image:2'])
  for (const kind of ['file', 'report'] as const) {
    assert.equal(ids({ kind }).length, 3)
    assert.equal(itemsFilterOf({ ...DEFAULT_RESULTS_FILTER, kind }).kind, null)
  }
})

test('같은 결과물이 여러 업무에 있으면 가장 최근 것 하나만, 이름은 업무마다 다르다', () => {
  const list = [entry({ id: 'old', artifacts: [art('d')], finishedAt: NOW - 5 * HOUR }), entry({ id: 'new', artifacts: [{ ...art('d'), version: 2 }] })]
  const items = filterItems(list, ALL, NOW)
  assert.deepEqual(
    items.map((i) => [i.key, i.versions]),
    [['new/artifact:d', 2]],
  )
  assert.notEqual(itemsOf(list[0])[0].key, itemsOf(list[1])[0].key)
})

test('결과물 1,000건: 처음 50개만 보이고 묶음마다 전체 수는 그대로', () => {
  const list = Array.from({ length: 1000 }, (_, i) => entry({ id: `e${i}`, images: [img(`i${i}`)], finishedAt: NOW - i * HOUR }))
  const items = filterItems(list, ALL, NOW)
  const first = groupByDay(items, NOW, 'span', RESULTS_PAGE)
  assert.equal(first.reduce((n, g) => n + g.items.length, 0), 50)
  const all = groupByDay(items, NOW, 'span')
  assert.deepEqual(all.map((g) => g.key.kind), ['recent', 'last7', 'before'])
  assert.equal(all.reduce((n, g) => n + g.total, 0), 1000)
  assert.equal(first[0].total, all[0].total)
})

test('크게 보기 순서: 거른 목록을 따라 이전·다음, 목록에 없으면 같은 업무의 결과물', () => {
  const a = entry({ id: 'a', images: [img('1'), img('2')] })
  const b = entry({ id: 'b', artifacts: [art('d')], finishedAt: NOW - 2 * HOUR })
  const shown = filterItems([a, b], ALL, NOW)
  assert.equal(viewerItems(shown, shown[1]), shown)
  assert.equal(stepItem(shown, 'a/image:2', 1)?.key, 'b/artifact:d')
  assert.equal(stepItem(shown, 'a/image:1', -1), null)
  assert.equal(stepItem(shown, 'b/artifact:d', 1), null)
  const docsOnly = filterItems([a, b], { ...ALL, kind: 'doc' }, NOW)
  assert.deepEqual(
    viewerItems(docsOnly, itemsOf(a)[0]).map((i) => i.key),
    ['a/image:1', 'a/image:2'],
  )
})

test('크게 보던 결과물이 다른 업무로 다시 올라오면 새 버전을 따라가고 이전·다음도 새 목록에서 맞다', () => {
  const top = entry({ id: 'top', images: [img('1')], finishedAt: NOW - HOUR })
  const old = entry({ id: 'old', artifacts: [{ ...art('d'), version: 2 }], finishedAt: NOW - 3 * HOUR })
  const last = entry({ id: 'last', images: [img('2')], finishedAt: NOW - 4 * HOUR })
  const before = filterItems([top, old, last], ALL, NOW)
  const picked = pickItem(before, before[1])
  assert.equal(picked.isInList, true)
  assert.equal(currentItem([top, old, last], before, picked), before[1])
  const again = entry({ id: 'again', artifacts: [{ ...art('d'), version: 3 }], finishedAt: NOW - 2 * HOUR })
  const entries = [top, again, old, last]
  const shown = filterItems(entries, ALL, NOW)
  const now = currentItem(entries, shown, picked)
  assert.deepEqual([now.key, now.versions], ['again/artifact:d', 3])
  const list = viewerItems(shown, now)
  assert.equal(list, shown)
  assert.equal(stepItem(list, now.key, -1)?.key, 'top/image:1')
  assert.equal(stepItem(list, now.key, 1)?.key, 'last/image:2')
})

test('크게 보던 결과물이 같은 업무에서 버전만 오르면 새 버전을 보인다 (목록 안·밖 모두)', () => {
  const before = filterItems([entry({ id: 'a', artifacts: [art('d')] })], ALL, NOW)
  const entries = [entry({ id: 'a', artifacts: [{ ...art('d'), version: 2 }] })]
  const shown = filterItems(entries, ALL, NOW)
  assert.equal(currentItem(entries, shown, pickItem(before, before[0])), shown[0])
  assert.equal(currentItem(entries, shown, pickItem(before, before[0])).versions, 2)
  // 거른 목록에 없어도 업무에서 새 버전을 찾는다
  const outside = pickItem([], before[0])
  assert.equal(outside.isInList, false)
  assert.equal(currentItem(entries, [], outside).versions, 2)
})

test('보고에서 연 예전 업무의 결과물은 더 새것이 목록에 있어도 그 업무에 머문다', () => {
  const old = entry({ id: 'old', images: [img('1')], artifacts: [art('d')], finishedAt: NOW - 5 * HOUR })
  const entries = [entry({ id: 'new', artifacts: [{ ...art('d'), version: 2 }] }), old]
  const shown = filterItems(entries, ALL, NOW)
  const picked = pickItem(shown, itemsOf(old)[1])
  assert.equal(picked.isInList, false)
  const now = currentItem(entries, shown, picked)
  assert.deepEqual([now.key, now.versions], ['old/artifact:d', 1])
  assert.deepEqual(viewerItems(shown, now).map((i) => i.key), ['old/image:1', 'old/artifact:d'])
  // 그 업무가 지워져도 다른 업무로 건너뛰지 않는다
  assert.equal(currentItem([entries[0]], filterItems([entries[0]], ALL, NOW), picked), picked.item)
})

test('크게 보던 결과물이 거른 목록에서 빠지면 업무 → 같은 결과물 중 최근 것, 완전히 사라지면 열어 둔 그대로', () => {
  const a = entry({ id: 'a', artifacts: [art('d')], finishedAt: NOW - 5 * HOUR })
  const before = filterItems([a], ALL, NOW)
  const picked = pickItem(before, before[0])
  const b = entry({ id: 'b', artifacts: [{ ...art('d'), version: 2 }], finishedAt: NOW - 3 * HOUR })
  const c = entry({ id: 'c', artifacts: [{ ...art('d'), version: 3 }], finishedAt: NOW - 2 * HOUR })
  assert.equal(currentItem([c, b, a], [], picked).key, 'a/artifact:d')
  assert.equal(currentItem([c, b], [], picked).key, 'c/artifact:d')
  const other = entry({ id: 'x', images: [img('9')] })
  assert.equal(currentItem([other], filterItems([other], ALL, NOW), picked), picked.item)
  assert.equal(currentItem([], [], picked), picked.item)
})
