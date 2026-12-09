// 보고·결과물 화면 (시안 report/a/results.js) — 목록 거르기·종류·날짜 묶음·요약 숫자. 화면 없이 시험한다 (scripts/resultsView.test.mts)
import { filterGallery, type GalleryEntry, type GalleryPeriod } from './gallery.ts'

/** 결과 종류: 문서(아티팩트·워드·엑셀·PPT) · 화면(캡처) · 파일(바뀐 파일) · 보고(첨부 없이 보고만) */
export type ResultKind = 'doc' | 'screen' | 'file' | 'report'
export const RESULT_KINDS: ResultKind[] = ['doc', 'screen', 'file', 'report']

type Entry = Pick<GalleryEntry, 'images' | 'artifacts' | 'docs' | 'files'>

const docCount = (e: Entry) => (e.artifacts?.length ?? 0) + (e.docs?.length ?? 0)

/** 줄에 붙는 종류 칩 [종류, 수] — 화면 → 문서 → 파일 순. 첨부가 하나도 없으면 [['report', 0]] */
export function resultKinds(e: Entry): [ResultKind, number][] {
  const out: [ResultKind, number][] = []
  if (e.images.length) out.push(['screen', e.images.length])
  if (docCount(e)) out.push(['doc', docCount(e)])
  if (e.files.length) out.push(['file', e.files.length])
  return out.length ? out : [['report', 0]]
}

/** 첨부(화면·문서·파일) 수 */
export const attachmentCount = (e: Entry) => e.images.length + docCount(e) + e.files.length

/** 요약 숫자용 대표 종류 하나: 화면이 있으면 화면, 문서·파일이 있으면 문서·파일, 아니면 보고 (합이 결과 수와 같게) */
export function mainKind(e: Entry): 'screen' | 'docFile' | 'report' {
  if (e.images.length) return 'screen'
  if (docCount(e) || e.files.length) return 'docFile'
  return 'report'
}

export interface ResultsFilter {
  /** 제목·담당으로 찾기 */
  query: string
  period: GalleryPeriod
  kind: ResultKind | null
  labId: string | null
}

export const DEFAULT_RESULTS_FILTER: ResultsFilter = {
  query: '',
  period: 'month',
  kind: null,
  labId: null,
}

/** 기본값과 다른 조건이 있는지 ('필터 지우기'를 보일지) */
export const isFiltered = (f: ResultsFilter) => f.query.trim() !== '' || f.period !== DEFAULT_RESULTS_FILTER.period || f.kind !== null || f.labId !== null

/** 조건에 맞는 결과 — 끝난 시각 최근 순 */
export function filterResults(entries: GalleryEntry[], f: ResultsFilter, now: number): GalleryEntry[] {
  const q = f.query.trim().toLowerCase()
  return filterGallery(entries, { period: f.period, labId: f.labId ?? undefined }, now).filter(
    (e) => (!q || e.title.toLowerCase().includes(q) || e.staffName.toLowerCase().includes(q)) && (!f.kind || resultKinds(e).some(([k]) => k === f.kind)),
  )
}

const startOfDay = (ms: number) => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
const DAY = 24 * 60 * 60 * 1000

/** 날짜 묶음 열쇠 — day: 하루씩(오늘·어제·그 날), range: 큰 묶음(오늘·이번 주·이번 달·지난달·그 달) */
export type DayKey = { kind: 'today' } | { kind: 'yesterday' } | { kind: 'day'; at: number } | { kind: 'week' } | { kind: 'month' } | { kind: 'lastMonth' } | { kind: 'monthOf'; at: number }

export function dayKeyOf(at: number, now: number, mode: 'day' | 'range'): DayKey {
  const today = startOfDay(now)
  if (at >= today) return { kind: 'today' }
  if (mode === 'day') return at >= today - DAY ? { kind: 'yesterday' } : { kind: 'day', at: startOfDay(at) }
  // 이번 주 = 오늘 빼고 지난 7일 안
  if (at >= today - 6 * DAY) return { kind: 'week' }
  const d = new Date(now)
  const thisMonth = new Date(d.getFullYear(), d.getMonth(), 1).getTime()
  const lastMonth = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime()
  if (at >= thisMonth) return { kind: 'month' }
  if (at >= lastMonth) return { kind: 'lastMonth' }
  const m = new Date(at)
  return {
    kind: 'monthOf',
    at: new Date(m.getFullYear(), m.getMonth(), 1).getTime(),
  }
}

const keyId = (k: DayKey) => ('at' in k ? `${k.kind}:${k.at}` : k.kind)

export interface DayGroup<E> {
  key: DayKey
  items: E[]
  /** 이 묶음에 든 전체 수 (보이는 것만 잘라 내도 그대로) */
  total: number
}

/**
 * 날짜별로 묶는다 (entries는 최근 순). 기간이 '전체'면 큰 묶음 + 건수, 아니면 하루씩.
 * limit: 앞에서부터 이만큼만 보이고, 묶음 total은 자르기 전 수
 */
export function groupByDay<E extends { finishedAt: number }>(entries: E[], now: number, mode: 'day' | 'range', limit = Infinity): DayGroup<E>[] {
  const groups = new Map<string, DayGroup<E>>()
  entries.forEach((e, i) => {
    const key = dayKeyOf(e.finishedAt, now, mode)
    const id = keyId(key)
    const g = groups.get(id) ?? { key, items: [], total: 0 }
    g.total++
    if (i < limit) g.items.push(e)
    groups.set(id, g)
  })
  return [...groups.values()].filter((g) => g.items.length > 0)
}

/** 한 번에 보이는 줄 수 ('50건 더 보기') */
export const RESULTS_PAGE = 50

export interface ResultsStats {
  total: number
  report: number
  screen: number
  docFile: number
}

/** 오른쪽 '최근 30일' 숫자 — 대표 종류로 나눠 합이 결과 수와 같다 */
export function resultsStats(entries: GalleryEntry[], now: number): ResultsStats {
  const recent = filterGallery(entries, { period: 'month' }, now)
  const s: ResultsStats = {
    total: recent.length,
    report: 0,
    screen: 0,
    docFile: 0,
  }
  for (const e of recent) s[mainKind(e)]++
  return s
}

/** 업무 카드 상태로 본 배지: 카드가 검토 중이면 검토 대기, 대표가 그만둔 기획·함께 닫힌 하위면 그만둠, 끝났거나 카드가 없어졌으면 완료 */
export function resultBadge(taskStatus: string | undefined, isQuit = false): 'review' | 'done' | 'quit' {
  return taskStatus === 'review' ? 'review' : isQuit ? 'quit' : 'done'
}

/** 업무 카드 단계 기록에서 마지막으로 검토를 거쳐 '완료'가 된 시각 (검토 완료) — 대화 지시 카드처럼 검토 없이 끝난 완료는 뺀다 */
export function reviewedAt(history: { state: string; at: number }[] | undefined): number | null {
  if (!history) return null
  for (let i = history.length - 1; i > 0; i--) if (history[i].state === 'done' && history[i - 1].state === 'review') return history[i].at
  return null
}

/** 검토를 끝내고 막 모인 결과로 볼 시간 (상세 위 완료 상자) */
export const JUST_DONE_MS = 10 * 60 * 1000

/** 보고 본문을 접어 보일 줄 수 */
export const REPORT_CLAMP_LINES = 3

/** 보고 본문 줄 수 (빈 줄 빼고) — '더 보기 (전체 n줄)' */
export const reportLines = (body: string) => body.split('\n').filter((l) => l.trim() !== '').length
