// 주간 신문 — 지난 한 주의 실제 기록으로 신문 한 부를 만든다. 글은 말 번호와 숫자로만 적어 두어 화면이 지금 언어로 푼다.
// 제목·기사·인터뷰는 나중에 AI가 덧쓴다(paperText.ts). 못 쓰면 여기서 정한 말 그대로다.
// 1면은 '얼마나 드문 일인가'로 고른다. 앞 주와 같은 특집은 쓰지 않고, 최근 여덟 부에 쓴 제목과 최근 세 부에 나온 코너는 쉰다. 테스트: scripts/office3dPaper.test.mts
import type { BuildKind, Office3dDoc } from './office3d.ts'
import { bondsOf, type BondLevel } from './office3dBonds.ts'
import { hashOf, yearOf } from './office3dEvents.ts'
import { seasonKey, seasonOf, type Season3d } from './office3dSeasons.ts'
import type { Site3dInfo, SiteColor, SiteKind } from './office3dSites.ts'
import { tastesOf, type Taste } from './office3dTastes.ts'
import { wishOrder, type WishKind } from './office3dWishes.ts'
import { todayKey } from './economy.ts'
import { isDoneNotQuit } from './taskQuit.ts'
import type { PaperText } from './paperText.ts'
import type { Lab, Meeting, Staff, Task } from './types.ts'

/** 네 가지 특집 */
export const SPECIALS = ['work', 'people', 'office', 'record'] as const
export type Special = (typeof SPECIALS)[number]
/** card = 소식이 적은 주의 엽서, extra = 호외 */
export type PaperKind = Special | 'card' | 'extra'
export const PAPER_KINDS = [...SPECIALS, 'extra'] as const

export interface Person {
  id: string
  name: string
  avatar: number
}
export type ExtraWhat = { what: 'days' | 'year' | 'level'; n: number } | { what: 'season'; season: Season3d }
export type Lead =
  | { kind: 'work'; name: string; steps: number; days: number; redo: number; word?: string; who?: Person; site?: { kind: SiteKind; color: SiteColor; stage: number } }
  | { kind: 'people'; pair?: [Person, Person]; meetings: number; shared: number; quip: number; hires: (Person & { day: number })[] }
  | { kind: 'office'; rooms: BuildKind[]; grades: number; items: string[]; spot?: { model: string; n: number }; quip: number }
  | { kind: 'record'; span: 'week' | 'day'; n: number; was: number; days: number[]; peak: { day: number; hour: number } | null; once: number }
  | { kind: 'card'; quip: number }
  | ({ kind: 'extra'; first?: string; staff: number; total: number } & ExtraWhat)

export const REAL_CORNERS = ['star', 'then', 'turn', 'meet', 'boss', 'things', 'town'] as const
export const FUN_CORNERS = ['talk', 'sky', 'ask', 'want', 'comic'] as const
export type Corner =
  | { key: 'star'; mode: 'done' | 'help' | 'once'; who: Person; n: number }
  | { key: 'then'; ago: 'month' | 'year'; title: string }
  | { key: 'turn'; title: string; n: number }
  | { key: 'meet'; topic: string; answer: string }
  | { key: 'boss'; n: number; sec: number }
  | { key: 'things'; labels: string[]; n: number }
  | { key: 'town'; name: string; site: SiteKind; stage: number; left: number | null }
  | { key: 'talk'; who: Person; v: number; taste: WishKind; like?: Taste }
  | { key: 'sky'; sky: 'sun' | 'wind' | 'rain'; v: number }
  | { key: 'ask'; who: Person; v: number }
  | { key: 'want'; who: Person; wish: WishKind }
  | { key: 'comic'; who: Person; v: number }
export type CornerKey = Corner['key']

/** 제목 묶음: 묶음마다 이만큼 준비해 둔다 */
export const TITLES = { work: 8, pair: 8, hire: 6, office: 8, record: 8, card: 9, extra: 5 } as const
export type TitleSet = keyof typeof TITLES
/** 재미 코너와 지면 속 한마디의 가짓수 */
export const QUIPS = { talk: 7, sky: 3, ask: 6, comic: 6, people: 6, office: 6, card: 6 } as const

export interface Paper3d {
  id: string
  no: number
  kind: PaperKind
  /** 나온 때 */
  at: number
  /** 다룬 한 주 [from, to) */
  from: number
  to: number
  title: { set: TitleSet; v: number }
  /** 이번 주에 끝낸 맨 위 업무 */
  done: number
  lead: Lead
  corners: Corner[]
  /** 사무실 화보의 사진 (JPEG data URL) — 화면이 찍어 보낸다 */
  image?: string
  /** AI가 쓴 제목·기사·인터뷰 */
  ai?: PaperText
}
/** 신문이 견줄 지난 모습 — 메인만 바꾼다 */
export interface News3d {
  /** 지난 신문 때의 방·방 단계·회사 레벨 */
  rooms: string[]
  grades: string[]
  level: number
  /** 마지막으로 살펴본 주의 월요일 */
  week: string
  /** 낸 호외 */
  extras: string[]
  /** 직원들이 놀이 기구를 쓴 수 (이번 주) */
  spots: Record<string, number>
  /** 아직 펴 보지 않은 신문, 최근 것부터 */
  unread: string[]
  /** 펴 본 특집 */
  kinds: string[]
  hasStand?: true
  /** AI가 글을 쓰는 중 — 다 쓰거나 못 쓸 때까지 나왔다고 알리지 않는다 */
  writing?: string[]
  /** AI가 마지막으로 글을 쓴 신문 (화면이 다시 읽는다) */
  written?: string
}
/** 나왔다고 알릴 신문, 최근 것부터 */
export const unreadPapers = (news: News3d | undefined) => news?.unread.filter((id) => !news.writing?.includes(id)) ?? []
export const STAND_ITEM = 'd3-newsStand'
/** 1년 치와 호외 */
export const PAPER_MAX = 64
const TITLE_REST = 8
const CORNER_REST = 3
const CORNERS_PER = 3
const DAY_MS = 86_400_000
const HOT_LEVELS = [10, 20]
/** 다 모으면 신문 가판대를 받는다 */
export const hasAllKinds = (kinds: readonly string[]) => PAPER_KINDS.every((k) => kinds.includes(k))

/** 그 주 월요일 0시 */
export function mondayOf(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime()
}
const weeksBefore = (monday: number, n: number) => {
  const d = new Date(monday)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7 * n).getTime()
}

export interface PaperIn {
  doc: Pick<Office3dDoc, 'rooms' | 'grades' | 'founded' | 'wishes' | 'starts' | 'tastes'>
  level: number
  staff: readonly Pick<Staff, 'id' | 'name' | 'avatar' | 'hiredAt' | 'isPractice'>[]
  tasks: readonly Task[]
  meetings: readonly Meeting[]
  labs: readonly Lab[]
  sites: readonly Site3dInfo[]
  /** 산 물건 (장부의 글 그대로) */
  bought: readonly { ts: number; label: string }[]
  /** 대표가 직접 답한 결재와 질문 */
  answers: readonly { asked: number | null; at: number }[]
}

// ── 업무 보드의 기록 읽기 ──

/** 끝낸 때. 기록이 없는 옛 카드는 마지막으로 바뀐 때 */
export const doneAt = (x: Pick<Task, 'history' | 'updatedAt'>) => x.history?.findLast((h) => h.state === 'done')?.at ?? x.updatedAt
const redoOf = (x: Pick<Task, 'history' | 'reworkAt'>) => Math.max(x.history?.filter((h) => h.note === 'rework').length ?? 0, x.reworkAt ? 1 : 0)
const isIn = (ts: number, from: number, to: number) => ts >= from && ts < to
type Done = { task: Task; at: number }
/** 끝낸 맨 위 업무. 나눠 맡긴 일은 하나로 센다 */
export const doneTops = (tasks: readonly Task[]): Done[] => tasks.filter((x) => !x.parentId && !x.isPractice && isDoneNotQuit(x)).map((task) => ({ task, at: doneAt(task) })).sort((a, b) => a.at - b.at)

const dayIndex = (ts: number) => (new Date(ts).getDay() + 6) % 7
function peakOf(done: readonly Done[]) {
  const count = new Map<string, { day: number; hour: number; n: number }>()
  for (const { at } of done) {
    const [day, hour] = [dayIndex(at), new Date(at).getHours()]
    const slot = count.get(`${day}:${hour}`) ?? { day, hour, n: 0 }
    slot.n++
    count.set(`${day}:${hour}`, slot)
  }
  const [top] = [...count.values()].sort((a, b) => b.n - a.n)
  // 한 건뿐이면 '몰린 때'가 아니다
  return top && top.n > 1 ? { day: top.day, hour: top.hour } : null
}

// ── 지난 신문과 겹치지 않게 고르기 ──

/** 최근에 쓰지 않은 것 가운데 하나. 다 썼으면 가장 오래전에 쓴 것 */
function freshPick(size: number, used: readonly number[], seed: string): number {
  const all = Array.from({ length: size }, (_, i) => i)
  const free = all.filter((i) => !used.includes(i))
  if (free.length) return free[hashOf(seed) % free.length]
  // used는 최근 것이 앞이다
  return all.reduce((a, b) => (used.indexOf(b) > used.indexOf(a) ? b : a))
}

interface Candidate {
  kind: Special
  score: number
  set: TitleSet
  lead: Lead
}
/** 같은 특집이 자주 나왔으면 그만큼 덜 드문 일이다 */
const HABIT = 12

function candidates({ from, to, input, news, done, week }: { from: number; to: number; input: PaperIn; news: News3d; done: readonly Done[]; week: readonly Done[] }, vOf: (key: 'people' | 'office') => number): Candidate[] {
  const { tasks, staff, meetings, labs, doc, sites } = input
  const out: Candidate[] = []
  const personOf = (id: string | null | undefined): Person | null => {
    const s = staff.find((x) => x.id === id)
    return s ? { id: s.id, name: s.name, avatar: s.avatar } : null
  }

  // 일: 끝낸 목표·프로젝트 → 여럿이 나눠 한 일 → 손이 많이 간 일
  const isWorked = (x: Task) => !x.isPractice && isDoneNotQuit(x)
  const ended = labs.flatMap((lab): Candidate[] => {
    if (lab.isPractice) return []
    const mine = done.filter((x) => x.task.labId === lab.id)
    const start = doc.starts?.[lab.id]
    const finished = lab.endedAt && isIn(lab.endedAt, from, to) ? lab.endedAt : start?.isDone && mine.length && isIn(mine[mine.length - 1].at, from, to) ? mine[mine.length - 1].at : null
    if (!finished || !mine.length) return []
    const site = sites.find((s) => s.id === lab.id)
    const started = Math.min(...mine.map((x) => x.task.createdAt))
    return [{ kind: 'work', score: 90, set: 'work', lead: { kind: 'work', name: lab.name, steps: mine.length, days: Math.max(1, Math.ceil((finished - started) / DAY_MS)), redo: mine.reduce((n, x) => n + redoOf(x.task), 0), ...wordOf(mine.map((x) => x.task)), ...(site || !personOf(lab.leadId) ? {} : { who: personOf(lab.leadId)! }), ...(site ? { site: { kind: site.kind, color: site.color, stage: site.stage } } : {}) } }]
  })
  const single = week
    .map(({ task, at }): Candidate => {
      const kids = tasks.filter((x) => x.parentId === task.id && isWorked(x)).length
      const redo = redoOf(task)
      const site = sites.find((s) => s.id === task.labId)
      return {
        kind: 'work',
        score: (kids >= 3 ? 60 : 16) + Math.min(12, kids * 2 + redo * 3),
        set: 'work',
        lead: { kind: 'work', name: task.title, steps: Math.max(1, kids), days: Math.max(1, Math.ceil((at - task.createdAt) / DAY_MS)), redo, ...wordOf([task]), ...(personOf(task.assigneeId) ? { who: personOf(task.assigneeId)! } : {}), ...(site ? { site: { kind: site.kind, color: site.color, stage: site.stage } } : {}) },
      }
    })
    .sort((a, b) => b.score - a.score)
  out.push(...[...ended, ...single].slice(0, 1))

  // 사람: 새로 친해진 둘 → 새 직원 → 이번 주에 가장 많이 함께한 둘
  const ids = staff.filter((s) => !s.isPractice).map((s) => s.id)
  const inWeek = { tasks: tasks.filter((x) => isIn(x.createdAt, from, to)), meetings: meetings.filter((m) => m.kind !== 'demo' && !m.isPractice && isIn(m.createdAt, from, to)) }
  const real = meetings.filter((m) => !m.isPractice)
  const levelOf = (before: number) => new Map(bondsOf(ids, tasks.filter((x) => x.createdAt < before), real.filter((m) => m.createdAt < before)).map((b) => [`${b.a}/${b.b}`, b.level]))
  const [was, is] = [levelOf(from), levelOf(to)]
  const together = (a: string, b: string) => {
    const both = (x: Task, y: Task) => (x.assigneeId === a && y.assigneeId === b) || (x.assigneeId === b && y.assigneeId === a)
    const kids = inWeek.tasks.filter((x) => x.parentId)
    return {
      meetings: inWeek.meetings.filter((m) => m.participantIds.includes(a) && m.participantIds.includes(b)).length,
      shared: new Set(kids.flatMap((x) => (tasks.some((y) => y.id !== x.id && (y.id === x.parentId || y.parentId === x.parentId) && both(x, y)) ? [x.parentId] : []))).size,
    }
  }
  const hires = staff.filter((s) => !s.isPractice && isIn(s.hiredAt, from, to)).map((s) => ({ id: s.id, name: s.name, avatar: s.avatar, day: dayIndex(s.hiredAt) }))
  const pairs = [...is]
    .map(([key, level]) => {
      const [a, b] = key.split('/')
      const up = level > (was.get(key) ?? 0) ? level : (0 as BondLevel | 0)
      return { a, b, up, ...together(a, b) }
    })
    .filter((p) => p.meetings + p.shared > 0)
    .sort((x, y) => y.up - x.up || y.meetings + y.shared - (x.meetings + x.shared) || (x.a + x.b < y.a + y.b ? -1 : 1))
  const [top] = pairs
  const [a, b] = [personOf(top?.a), personOf(top?.b)]
  if (a && b) out.push({ kind: 'people', score: Math.max([14, 50, 70][top.up], hires.length ? 55 : 0), set: 'pair', lead: { kind: 'people', pair: [a, b], meetings: top.meetings, shared: top.shared, quip: vOf('people'), hires } })
  else if (hires.length) out.push({ kind: 'people', score: 55, set: 'hire', lead: { kind: 'people', meetings: 0, shared: 0, quip: vOf('people'), hires } })

  // 사무실: 지은 방 → 올린 방 → 새 물건
  const rooms = doc.rooms.filter((r) => !news.rooms.includes(r.id)).map((r) => r.kind)
  const grades = gradesOf(doc).filter((g) => !news.grades.includes(g)).length
  const items = input.bought.filter((x) => isIn(x.ts, from, to)).map((x) => x.label)
  const [hot] = Object.entries(news.spots).sort((x, y) => y[1] - x[1])
  if (rooms.length || grades || items.length)
    out.push({ kind: 'office', score: rooms.length ? 65 : grades ? 55 : 30, set: 'office', lead: { kind: 'office', rooms, grades, items: [...new Set(items)].slice(0, 3), ...(hot ? { spot: { model: hot[0], n: hot[1] } } : {}), quip: vOf('office') } })

  // 기록: 지난 우리와 견준다. 견줄 주가 두 번은 있어야 기록이라 부른다
  const before = done.filter((x) => x.at < from)
  const byWeek = new Map<number, number>()
  const byDay = new Map<string, number>()
  for (const x of before) {
    byWeek.set(mondayOf(x.at), (byWeek.get(mondayOf(x.at)) ?? 0) + 1)
    byDay.set(todayKey(new Date(x.at)), (byDay.get(todayKey(new Date(x.at))) ?? 0) + 1)
  }
  const days = Array.from({ length: 7 }, (_, i) => week.filter((x) => dayIndex(x.at) === i).length)
  const once = week.filter((x) => !redoOf(x.task)).length
  if (byWeek.size >= 2) {
    const [bestWeek, bestDay, topDay] = [Math.max(...byWeek.values()), Math.max(...byDay.values()), Math.max(...days)]
    const record = { kind: 'record', days, peak: peakOf(week), once } as const
    if (week.length >= 3 && week.length > bestWeek) out.push({ kind: 'record', score: 75, set: 'record', lead: { ...record, span: 'week', n: week.length, was: bestWeek } })
    else if (topDay >= 3 && topDay > bestDay) out.push({ kind: 'record', score: 45, set: 'record', lead: { ...record, span: 'day', n: topDay, was: bestDay } })
  }
  return out
}

const WORD_MAX = 60
/** 대표가 일을 고쳐 달라고 한 말. 처음 맡긴 말은 길고 제목과 겹쳐서 쓰지 않는다 */
function wordOf(tasks: readonly Task[]): { word?: string } {
  const said = tasks.flatMap((x) => x.requests ?? []).filter((r) => r.kind !== 'initial' && r.state === 'done' && r.text.trim())
  const text = said[said.length - 1]?.text.trim().replace(/\s+/g, ' ')
  return text && [...text].length <= WORD_MAX ? { word: text } : {}
}
export const gradesOf = (doc: Pick<Office3dDoc, 'grades'>) => Object.entries(doc.grades).map(([k, g]) => `${k}=${g}`)

// ── 뒷면의 코너 ──

function corners({ from, to, input, papers, no, week, done, lead }: { from: number; to: number; input: PaperIn; papers: readonly Paper3d[]; no: number; week: readonly Done[]; done: readonly Done[]; lead: Lead }): Corner[] {
  const { staff, tasks, meetings, sites, doc } = input
  const crew = staff.filter((s) => !s.isPractice)
  const personOf = (s: (typeof crew)[number]): Person => ({ id: s.id, name: s.name, avatar: s.avatar })
  // 같은 직원이 여러 코너에 겹쳐 나오지 않게 번갈아 부른다
  const order = [...crew].sort((a, b) => hashOf(`${no}/${a.id}`) - hashOf(`${no}/${b.id}`)).map(personOf)
  let turn = 0
  const someone = () => order[turn++ % order.length]
  const lastV = (key: CornerKey) => papers.flatMap((p) => p.corners.flatMap((c) => (c.key === key && 'v' in c ? [c.v] : [])))
  const pick = (key: 'talk' | 'sky' | 'ask' | 'comic') => freshPick(QUIPS[key], lastV(key).slice(0, QUIPS[key] - 1), `${key}/${no}`)
  const resting = new Set(papers.slice(0, CORNER_REST).flatMap((p) => p.corners.map((c) => c.key)))
  const leadName = lead.kind === 'work' ? lead.name : null

  const star = (): Corner | null => {
    const byWho = (list: readonly (string | null)[]) => {
      const count = new Map<string, number>()
      for (const id of list) if (id) count.set(id, (count.get(id) ?? 0) + 1)
      return [...count].sort((a, b) => b[1] - a[1]).flatMap(([id, n]) => { const s = crew.find((x) => x.id === id); return s ? [{ who: personOf(s), n }] : [] })[0]
    }
    const parentOf = new Map(tasks.map((x) => [x.id, x.assigneeId]))
    const rows = {
      done: byWho(week.map((x) => x.task.assigneeId)),
      help: byWho(tasks.filter((x) => x.parentId && isDoneNotQuit(x) && isIn(doneAt(x), from, to) && parentOf.get(x.parentId) !== x.assigneeId).map((x) => x.assigneeId)),
      once: byWho(week.filter((x) => !redoOf(x.task)).map((x) => x.task.assigneeId)),
    }
    const modes = ['done', 'help', 'once'] as const
    const lastMode = papers.flatMap((p) => p.corners).find((c) => c.key === 'star')?.mode
    const from0 = lastMode ? modes.indexOf(lastMode) + 1 : 0
    const mode = [0, 1, 2].map((i) => modes[(from0 + i) % 3]).find((m) => rows[m])
    return mode ? { key: 'star', mode, ...rows[mode]! } : null
  }
  const then = (): Corner | null => {
    for (const [ago, weeks] of [['year', 52], ['month', 4]] as const) {
      const old = done.find((x) => isIn(x.at, weeksBefore(from, weeks), weeksBefore(to, weeks)))
      if (old) return { key: 'then', ago, title: old.task.title }
    }
    return null
  }
  const turned = (): Corner | null => {
    const [x] = week.filter((q) => redoOf(q.task) >= 1 && q.task.title !== leadName).sort((p, q) => redoOf(q.task) - redoOf(p.task))
    return x ? { key: 'turn', title: x.task.title, n: redoOf(x.task) } : null
  }
  const meet = (): Corner | null => {
    for (const m of meetings)
      for (const d of m.decisions ?? []) if (!m.isPractice && d.answer?.trim() && isIn(d.ts, from, to)) return { key: 'meet', topic: m.topic, answer: [...d.answer.trim().replace(/\s+/g, ' ')].slice(0, WORD_MAX).join('') }
    return null
  }
  const boss = (): Corner | null => {
    const mine = input.answers.filter((x) => isIn(x.at, from, to))
    const waits = mine.flatMap((x) => (x.asked && x.at >= x.asked ? [x.at - x.asked] : []))
    return mine.length >= 2 && waits.length ? { key: 'boss', n: mine.length, sec: Math.max(1, Math.round(Math.min(...waits) / 1000)) } : null
  }
  const things = (): Corner | null => {
    const mine = input.bought.filter((x) => isIn(x.ts, from, to))
    return mine.length && lead.kind !== 'office' ? { key: 'things', labels: [...new Set(mine.map((x) => x.label))].slice(0, 3), n: mine.length } : null
  }
  const town = (): Corner | null => {
    const s = sites.find((x) => isIn(x.at, from, to) && x.stage > 0)
    return s ? { key: 'town', name: s.name, site: s.kind, stage: s.stage, left: s.left } : null
  }
  const talk = (): Corner | null => {
    if (!order.length) return null
    const who = someone()
    return { key: 'talk', who, v: pick('talk'), taste: wishOrder(who.id, doc.tastes)[0], like: tastesOf(who.id, doc.tastes)[0] }
  }
  const sky = (): Corner | null => {
    const past = papers.filter((p) => p.kind !== 'extra').slice(0, 4).map((p) => p.done)
    const usual = past.length ? past.reduce((x, y) => x + y, 0) / past.length : 3
    return { key: 'sky', sky: week.length > usual * 1.5 ? 'rain' : week.length >= Math.max(1, usual * 0.7) ? 'wind' : 'sun', v: pick('sky') }
  }
  const ask = (): Corner | null => (order.length ? { key: 'ask', who: someone(), v: pick('ask') } : null)
  const want = (): Corner | null => {
    const w = doc.wishes?.open[0]
    const s = w && crew.find((x) => x.id === w.id)
    return w && s ? { key: 'want', who: personOf(s), wish: w.kind } : null
  }
  const comic = (): Corner | null => (order.length ? { key: 'comic', who: someone(), v: pick('comic') } : null)

  const makers: Record<CornerKey, () => Corner | null> = { star, then, turn: turned, meet, boss, things, town, talk, sky, ask, want, comic }
  const draw = (keys: readonly CornerKey[], n: number): Corner[] => {
    // 가장 오래 쉰 코너부터
    const rest = (k: CornerKey) => { const i = papers.findIndex((p) => p.corners.some((c) => c.key === k)); return i < 0 ? papers.length + 1 : i }
    const list = keys.filter((k) => !resting.has(k)).sort((x, y) => rest(y) - rest(x) || hashOf(`${no}/${x}`) - hashOf(`${no}/${y}`))
    const got: Corner[] = []
    for (const k of list) {
      if (got.length >= n) break
      const c = makers[k]()
      if (c) got.push(c)
    }
    return got
  }
  const real = draw(REAL_CORNERS, CORNERS_PER - 1)
  return [...real, ...draw(FUN_CORNERS, real.length ? 1 : 2)]
}

// ── 한 부 만들기 ──

/** 지난 신문에서 이 묶음의 제목으로 쓴 번호, 최근 것부터 */
const usedTitles = (papers: readonly Paper3d[], set: TitleSet) => papers.slice(0, TITLE_REST).flatMap((p) => (p.title.set === set ? [p.title.v] : []))
const nextNo = (papers: readonly Paper3d[]) => (papers[0]?.no ?? 0) + 1

/** 월요일에 나오는 신문. papers는 최근 것이 앞이다. 일도 꾸미기도 없던 주에는 null */
export function weekPaper(input: PaperIn, news: News3d, papers: readonly Paper3d[], monday: number, now: number): Paper3d | null {
  const [from, to] = [weeksBefore(monday, 1), monday]
  const done = doneTops(input.tasks).filter((x) => x.at < to)
  const week = done.filter((x) => x.at >= from)
  const no = nextNo(papers)
  const id = todayKey(new Date(monday))
  const quips = (key: 'people' | 'office' | 'card') => {
    const used = papers.flatMap((p) => (p.lead.kind === key && 'quip' in p.lead ? [p.lead.quip] : []))
    return freshPick(QUIPS[key], used.slice(0, QUIPS[key] - 1), `${key}/${no}`)
  }
  const all = candidates({ from, to, input, news, done, week }, quips)
  const made = input.doc.rooms.filter((r) => !news.rooms.includes(r.id)).length + gradesOf(input.doc).filter((g) => !news.grades.includes(g)).length + input.bought.filter((x) => isIn(x.ts, from, to)).length
  if (!week.length && !made) return null
  const weekly = papers.filter((p) => p.kind !== 'extra')
  const last = weekly.find((p) => p.kind !== 'card')?.kind
  const recent = weekly.slice(0, TITLE_REST)
  // 끝낸 프로젝트에 일을 더 해도 같은 이야기를 또 싣지 않는다
  const toldWork = new Set(papers.flatMap((p) => (p.lead.kind === 'work' ? [p.lead.name] : [])))
  const [best] = all
    .filter((c) => c.kind !== last && !(c.lead.kind === 'work' && toldWork.has(c.lead.name)))
    .map((c) => ({ ...c, score: c.score - HABIT * recent.filter((p) => p.kind === c.kind).length }))
    .sort((a, b) => b.score - a.score)
  const isThin = week.length + made < 3 && (!best || best.score < 30)
  const { kind, set, lead }: Pick<Candidate, 'set' | 'lead'> & { kind: PaperKind } = best && !isThin ? best : { kind: 'card', set: 'card', lead: { kind: 'card', quip: quips('card') } }
  return {
    id,
    no,
    kind,
    at: now,
    from,
    to,
    title: { set, v: freshPick(TITLES[set], usedTitles(papers, set), `${set}/${no}`) },
    done: week.length,
    lead,
    corners: corners({ from, to, input, papers, no, week, done, lead }).slice(0, kind === 'card' ? 1 : CORNERS_PER),
  }
}

/** 드문 날의 호외. 이미 낸 것은 다시 내지 않는다 */
export function extraPaper(input: PaperIn, news: News3d, papers: readonly Paper3d[], now: number): { paper: Paper3d; key: string } | null {
  const day = todayKey(new Date(now))
  const year = yearOf(input.doc.founded, day)
  const hot = HOT_LEVELS.find((n) => news.level < n && input.level >= n)
  const season = seasonOf(day)
  const all: [string, ExtraWhat][] = []
  if (year) all.push('years' in year ? [`year:${year.years}`, { what: 'year', n: year.years }] : [`days:${year.days}`, { what: 'days', n: year.days }])
  if (hot) all.push([`level:${hot}`, { what: 'level', n: hot }])
  if (season) all.push([`season:${seasonKey(day)}`, { what: 'season', season }])
  const next = all.find(([key]) => !news.extras.includes(key))
  if (!next) return null
  const [key, what] = next
  const done = doneTops(input.tasks)
  const today = new Date(now)
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const first = done[0]?.task.title
  return {
    key,
    paper: {
      id: `x:${key}`,
      no: nextNo(papers),
      kind: 'extra',
      at: now,
      from,
      to: now,
      title: { set: 'extra', v: freshPick(TITLES.extra, usedTitles(papers, 'extra'), `extra/${key}`) },
      done: done.filter((x) => x.at >= from).length,
      lead: { kind: 'extra', ...what, ...(first ? { first } : {}), staff: input.staff.filter((s) => !s.isPractice).length, total: done.length },
      corners: [],
    },
  }
}

export const freshNews = (input: Pick<PaperIn, 'doc' | 'level'>, week: string): News3d => ({ rooms: input.doc.rooms.map((r) => r.id), grades: gradesOf(input.doc), level: input.level, week, extras: [], spots: {}, unread: [], kinds: [] })

/** 오늘 나올 신문을 만든다. 바뀐 것이 없으면 null. 여러 주 쉬었다 켜면 지난주 것만 낸다 */
export function pressRun(input: PaperIn, was: News3d | undefined, papers: readonly Paper3d[], now: number): { news: News3d; papers: Paper3d[] } | null {
  const monday = mondayOf(now)
  const week = todayKey(new Date(monday))
  let news = was ?? { ...freshNews(input, ''), extras: [] }
  let out = [...papers]
  const isNewWeek = news.week !== week
  if (isNewWeek) {
    const paper = weekPaper(input, news, out, monday, now)
    if (paper) out = [paper, ...out.filter((p) => p.id !== paper.id)]
    news = { ...news, ...(paper ? { unread: [paper.id, ...news.unread] } : {}), rooms: input.doc.rooms.map((r) => r.id), grades: gradesOf(input.doc), week, spots: {} }
  }
  const extra = extraPaper(input, news, out, now)
  if (extra) {
    out = [extra.paper, ...out]
    news = { ...news, unread: [extra.paper.id, ...news.unread], extras: [...news.extras, extra.key] }
  }
  // 지금 레벨보다 낮은 기념 레벨을 뒤늦게 알리지 않게 호외를 낸 뒤에 적는다
  if (input.level !== news.level) news = { ...news, level: input.level }
  return isNewWeek || extra || news !== was ? { news, papers: out.slice(0, PAPER_MAX) } : null
}

export type NewsEdit = { read: string } | { spots: Record<string, number> } | { photo: { id: string; image: string } }
const SPOTS_MAX = 60
/** 화면이 센 놀이 기구 이용을 더한다. 이상한 값은 버린다 */
export function addSpots(news: News3d, more: Record<string, unknown>): News3d {
  const spots = { ...news.spots }
  for (const [model, n] of Object.entries(more)) {
    if (!/^[\w-]{1,40}$/.test(model) || typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 500) continue
    if (!(model in spots) && Object.keys(spots).length >= SPOTS_MAX) continue
    spots[model] = (Object.hasOwn(spots, model) ? spots[model] : 0) + n
  }
  return { ...news, spots }
}
