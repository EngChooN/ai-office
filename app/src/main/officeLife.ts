// 살아 있는 사무실과 먼저 챙기는 비서 (규칙과 까닭은 shared/officeLife.ts).
// - 직원 수다·한마디: 설정 isStaffTalkOn. AI 사용률이 높으면 이것부터 쉰다
// - 챙기기: 설정 isSecretaryCareOn. 되돌릴 수 있는 일만 해 두고(careDone), 나머지는 한 번에 하나씩 묻는다(careAsk)
// - 지우기·결제·밖으로 보내기는 여기서 하지 않는다 — 다시 시작한 일이 그런 것을 하려 하면 지금처럼 승인을 기다린다
// - 회사 신문의 글: isStaffTalkOn을 함께 따른다 (shared/paperText.ts)
// 테스트: scripts/officeLife.test.mts · scripts/paperText.test.mts
import crypto from 'node:crypto'
import { readdirSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { InvalidArgsError } from '../shared/errors.ts'
import { getLang, t, type TKey } from '../shared/i18n/index.ts'
import { bondsOf, friendsOf } from '../shared/office3dBonds.ts'
import { tastesOf } from '../shared/office3dTastes.ts'
import {
  addGuideLine, dropGuideLine, FIX_MAX, isPowerful, isWordOpen, LEARN_SYSTEM, learnPrompt, parseLearn, parseTalks, parseWord, QUIET_PERCENT, repeatPlan, SAME_MIN, TALK_SYSTEM, talkPrompt, WORD_SYSTEM, wordPrompt,
  type CareAction, type CareAsk, type CareDone, type DayStory, type LifeReply, type LifeState, type LifeTalk, type LifeWord, type TalkAct, type TalkPerson, type TalkPlan,
} from '../shared/officeLife.ts'
import { temperText } from '../shared/temper.ts'
import { isNetworkError } from '../shared/networkError.ts'
import { doneTops, type Paper3d, type Person } from '../shared/office3dPaper.ts'
import { PAPER_SYSTEM, paperPrompt, parsePaper, type PaperBrief } from '../shared/paperText.ts'
import { countsAsStaff } from '../shared/quickChat.ts'
import { maskSecrets } from '../shared/redact.ts'
import { suggestAsk, suggestLabel } from '../shared/suggest.ts'
import { isDoneNotQuit, isQuitTask } from '../shared/taskQuit.ts'
import { line } from '../shared/teamDraft.ts'
import type { Manual, OfficeSnapshot, Staff, Task } from '../shared/types.ts'
import type { Office } from './office.ts'
import { clip, finishedAt, firstSentence } from './secretaryBrief.ts'
import { isOwnersTask, repeatGroups, scheduledIn, titleOf } from './secretarySuggest.ts'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
/** 미리 써 두는 대화 수와, 쓰는 간격·하루 횟수 */
const READY_ENOUGH = 3
const TALK_GAP = 8 * MIN
const TALKS_A_DAY = 40
const PLANS_MAX = 5
/** 써 둔 대화를 쓸 수 있는 시간 — 일 이야기는 금방 옛말이 된다 */
const READY_MS: Record<TalkAct, number> = { rest: 12 * HOUR, work: 3 * HOUR }
const TOLD_KEEP = 60
const MEMOS = 5
/** 화면에 보내는 지난 대화 */
const TOLD_SHOWN = 30
const WORD_GAP = 5 * MIN
const WORDS_A_DAY = 30
const WORD_KEEP = 30
/** 끝난 지 이만큼 안 된 일에만 말을 건다 (앱을 오래 꺼 뒀다 켜도 몰아서 말하지 않게) */
const FRESH_DONE = 10 * MIN
const ASK_GAP = HOUR
const ASKS_A_DAY = 4
const ASK_LIVE = DAY
const DONE_KEEP = 30
const SEEN_KEEP = 600
/** 멈춘 뒤 이만큼 기다렸다가 다시 시킨다 */
const RESTART_WAIT = 2 * MIN
const LEARN_KEEP = 60 * DAY
const SAYS_MAX = 12
const STORY_HOUR = 18
const INSTRUCTION_MAX = 2000
/** 신문 글: 이만큼 지난 신문은 그대로 두고, 못 쓰면 쉬었다 한 번만 더 */
const PAPER_LIVE = 7 * DAY
const PAPER_GAP = 30 * MIN
const PAPER_TRIES = 2
const CAST_MAX = 2
const PAPER_TITLES = 8
/** 잠깐 그런 것이라 다시 하면 되는 오류 (인터넷·서버가 바쁨). 로그인·한도·권한 오류는 아니다 */
const isPassing = (reason: string) => isNetworkError(reason) || /overloaded|\b(?:500|502|503|504|529)\b|internal server error|timed? ?out|socket hang up/i.test(reason)

type Undo =
  | { kind: 'task'; taskId: string; isOver?: boolean }
  | { kind: 'guide'; staffId: string; text: string }
  | { kind: 'manual'; path: string; body: string; title: string; description: string }
  | { kind: 'schedule'; id: string }
type Plan = { kind: 'repeat'; taskId: string; label: string; instruction: string } | { kind: 'next'; taskId: string } | { kind: 'stuck'; taskId: string } | { kind: 'story' }

export interface LifeStore {
  talks: LifeTalk[]
  words: LifeWord[]
  ask: (CareAsk & { todo: Plan }) | null
  done: (CareDone & { undo: Undo })[]
  /** 이미 묻거나 해 둔 것 — 같은 일로 두 번 나서지 않는다 */
  seen: string[]
  /** 오늘 쓴 횟수 */
  day: string
  counts: { talk: number; word: number; ask: number; manual: number }
  lastTalkAt: number
  lastWordAt: number
  lastAskAt: number
}
const empty = (): LifeStore => ({ talks: [], words: [], ask: null, done: [], seen: [], day: '', counts: { talk: 0, word: 0, ask: 0, manual: 0 }, lastTalkAt: 0, lastWordAt: 0, lastAskAt: 0 })
/** 저장된 글이 옛 모양이어도 켜지게 */
const restore = (raw: unknown): LifeStore => {
  const base = empty()
  if (!raw || typeof raw !== 'object') return base
  const x = raw as Partial<LifeStore>
  const list = <T>(v: T[] | undefined) => (Array.isArray(v) ? v : [])
  return { ...base, ...x, talks: list(x.talks), words: list(x.words), done: list(x.done), seen: list(x.seen), ask: x.ask ?? null, counts: { ...base.counts, ...x.counts } }
}

type OfficeIn = Pick<Office, 'startTasks' | 'stopTask' | 'createTask' | 'updateStaff' | 'saveSchedule' | 'deleteSchedule' | 'draftManual' | 'saveManual' | 'deleteManual' | 'trainStaff' | 'listManuals' | 'office3dPapers' | 'finishPaper'>
export interface LifeDeps {
  office: OfficeIn
  snapshot(): OfficeSnapshot
  ask(o: { system: string; prompt: string; tier: 'light' | 'standard' }): Promise<string>
  load(): unknown
  save(s: LifeStore): void
  /** 대표가 정한 토큰 예산을 다 썼는지 */
  isLimited(): boolean
  changed(): void
  now?(): number
}

const dayOf = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const pairKey = (a: string, b: string) => (a < b ? `${a}\n${b}` : `${b}\n${a}`)
const newId = () => crypto.randomUUID()

export class OfficeLife {
  private s: LifeStore
  private isTalking = false
  private isWording = false
  private isCaring = false
  private isPrinting = false
  private paperTries = new Map<string, { n: number; at: number }>()
  private readonly now: () => number

  private readonly d: LifeDeps

  constructor(d: LifeDeps) {
    this.d = d
    this.s = restore(d.load())
    this.now = d.now ?? Date.now
  }

  /** 화면에 보낼 것 */
  state(): LifeState {
    const now = this.now()
    const ready = this.s.talks.filter((x) => x.toldAt === null && now - x.madeAt < READY_MS[x.act])
    const told = this.s.talks.filter((x) => x.toldAt !== null).slice(-TOLD_SHOWN)
    const { ask } = this.s
    return {
      talks: [...told, ...ready],
      words: this.s.words.filter((w) => isWordOpen(w, now)),
      ask: ask && (({ todo: _todo, ...x }) => x)(ask),
      done: this.s.done.filter((x) => dayOf(x.at) === dayOf(now)).map(({ undo: _undo, ...x }) => x),
    }
  }

  private commit() {
    this.d.save(this.s)
    this.d.changed()
  }
  private rollDay() {
    const day = dayOf(this.now())
    if (this.s.day !== day) this.s = { ...this.s, day, counts: empty().counts }
  }
  private hasSeen = (key: string) => this.s.seen.includes(key)
  private see(...keys: string[]) {
    this.s.seen = [...this.s.seen.filter((k) => !keys.includes(k)), ...keys].slice(-SEEN_KEEP)
  }
  /** 수다를 쉬어야 하는지: 곧 한도에 닿으면 진짜 일에 남겨 둔다 */
  private isQuiet(snap: OfficeSnapshot, percent = QUIET_PERCENT) {
    const now = this.now()
    const hot = [...snap.planUsage, ...(snap.codexUsage ?? [])].some((u) => (u.resetsAt === null || u.resetsAt > now) && (u.status === 'rejected' || (u.percent ?? 0) >= percent))
    return hot || snap.planHold?.isHeld === true || this.d.isLimited()
  }
  private crew = (snap: OfficeSnapshot) => snap.staff.filter((x) => x.kind === 'hired' && !x.isPractice && countsAsStaff(x))
  /** 튜토리얼·첫 안내 중에는 끼어들지 않는다 */
  private isReady = (snap: OfficeSnapshot) => snap.settings.isOnboarded && !snap.tutorial?.scenario

  // ── 직원끼리의 대화 ──

  private personOf(s: Staff, snap: OfficeSnapshot): TalkPerson {
    const today = new Date(this.now()).setHours(0, 0, 0, 0)
    const mine = snap.tasks.filter((x) => x.assigneeId === s.id && !x.isPractice)
    const titles = (list: readonly Task[]) => list.slice(-3).map(titleOf)
    return {
      id: s.id,
      name: s.name,
      role: s.role,
      temper: temperText(s.id),
      likes: tastesOf(s.id, snap.office3d?.tastes).map((k) => t(`d3.taste.${k}` as TKey)),
      doing: titles(mine.filter((x) => x.status === 'doing')),
      done: titles(mine.filter((x) => (x.status === 'review' || isDoneNotQuit(x)) && finishedAt(x) >= today)),
      praised: this.s.words.filter((w) => w.staffId === s.id && w.answer?.kind === 'praise' && w.answer.at >= today).map((w) => w.title),
    }
  }
  private talkPlans(snap: OfficeSnapshot, ready: readonly LifeTalk[]): TalkPlan[] {
    const crew = this.crew(snap)
    const friends = friendsOf(bondsOf(crew.map((x) => x.id), snap.tasks, snap.meetings))
    const has = new Set(ready.map((x) => `${x.act}${pairKey(x.a, x.b)}`))
    const lastTold = new Map(this.s.talks.filter((x) => x.toldAt !== null).map((x) => [pairKey(x.a, x.b), x.toldAt ?? 0]))
    const acts: { act: TalkAct; group: Staff[] }[] = [
      { act: 'rest', group: crew.filter((x) => x.status === 'idle') },
      { act: 'work', group: crew.filter((x) => x.status === 'working') },
    ]
    const out: { plan: () => TalkPlan; rank: number }[] = []
    for (const { act, group } of acts)
      group.forEach((a, i) =>
        group.slice(i + 1).forEach((b) => {
          const key = pairKey(a.id, b.id)
          if (has.has(act + key)) return
          const bond = friends.get(a.id)?.get(b.id) ?? 0
          // 친한 사이·같은 팀을 먼저, 방금 이야기한 둘은 나중에
          const rank = bond * 2 + (a.teamId && a.teamId === b.teamId ? 2 : 0) - (this.now() - (lastTold.get(key) ?? 0) < 2 * HOUR ? 4 : 0) + Math.random()
          const memos = this.s.talks.filter((x) => x.toldAt !== null && x.memo && pairKey(x.a, x.b) === key).slice(-MEMOS).map((x) => x.memo)
          out.push({ rank, plan: () => ({ a: this.personOf(a, snap), b: this.personOf(b, snap), act, bond, memos }) })
        }),
      )
    return out.sort((x, y) => y.rank - x.rank).slice(0, PLANS_MAX).map((x) => x.plan())
  }
  /** 사무실을 보고 있는 화면이 부른다: 써 둔 대화가 적으면 몇 개 더 써 둔다 */
  async prepareTalks(): Promise<void> {
    const snap = this.d.snapshot()
    const now = this.now()
    this.rollDay()
    const ids = new Set(this.crew(snap).map((x) => x.id))
    const ready = this.s.talks.filter((x) => x.toldAt === null && now - x.madeAt < READY_MS[x.act] && ids.has(x.a) && ids.has(x.b))
    if (this.isTalking || !snap.settings.isStaffTalkOn || !this.isReady(snap) || now - this.s.lastTalkAt < TALK_GAP || this.s.counts.talk >= TALKS_A_DAY || ready.length >= READY_ENOUGH || this.isQuiet(snap)) return
    const plans = this.talkPlans(snap, ready)
    if (!plans.length) return
    this.isTalking = true
    // 부르기 전에 적는다 — 실패해도 바로 다시 부르지 않게
    this.s.lastTalkAt = now
    this.s.counts.talk++
    const lang = getLang()
    try {
      const made = parseTalks(await this.d.ask({ system: TALK_SYSTEM, prompt: talkPrompt(plans, lang), tier: 'standard' }), plans, lang)
      const told = this.s.talks.filter((x) => x.toldAt !== null).slice(-TOLD_KEEP)
      const left = this.s.talks.filter((x) => x.toldAt === null && ready.some((r) => r.id === x.id))
      this.s.talks = [...told, ...left, ...made.map((m): LifeTalk => ({ id: newId(), a: m.plan.a.id, b: m.plan.b.id, act: m.plan.act, lines: m.lines, memo: m.memo, madeAt: now, toldAt: null }))]
    } catch {
      /* 못 쓰면 정해 둔 말로 이야기한다 */
    } finally {
      this.isTalking = false
      this.commit()
    }
  }
  /** 사무실에서 실제로 말했다 */
  talkTold(id: string) {
    const x = this.s.talks.find((q) => q.id === id)
    if (!x || x.toldAt !== null) return
    this.s.talks = [...this.s.talks.filter((q) => q !== x), { ...x, toldAt: this.now() }]
    this.commit()
  }

  // ── 대표에게 건네는 한마디 ──

  private async sayDone(snap: OfficeSnapshot) {
    const now = this.now()
    const isFresh = (x: Task) => (x.status === 'review' || isDoneNotQuit(x)) && !x.isPractice && isOwnersTask(x) && now - finishedAt(x) < FRESH_DONE
    const key = (x: Task) => `word:${x.id}:${finishedAt(x)}`
    const list = snap.tasks.filter((x) => isFresh(x) && !this.hasSeen(key(x)))
    const task = list.at(-1)
    const staff = task && this.crew(snap).find((x) => x.id === task.assigneeId)
    if (!task || this.isWording || now - this.s.lastWordAt < WORD_GAP) return
    this.see(...list.map(key))
    if (!staff || this.s.counts.word >= WORDS_A_DAY) return this.commit()
    this.isWording = true
    this.s.lastWordAt = now
    this.s.counts.word++
    const title = titleOf(task)
    const result = firstSentence(task.result, title)
    let said: ReturnType<typeof parseWord> = null
    try {
      const likes = this.personOf(staff, snap).likes
      if (!this.isQuiet(snap)) said = parseWord(await this.d.ask({ system: WORD_SYSTEM, prompt: wordPrompt({ name: staff.name, role: staff.role, temper: temperText(staff.id), likes, title, result }, getLang()), tier: 'light' }), `${title} ${result} ${staff.name}`)
    } catch {
      /* 아래의 정해 둔 말로 */
    } finally {
      this.isWording = false
    }
    const word: LifeWord = { id: newId(), staffId: staff.id, taskId: task.id, title, text: said?.text ?? t('life.word.plain', { title: clip(title, 24) }), fixes: said?.fixes.length ? said.fixes : [t('life.word.short')], at: this.now(), answer: null }
    // 한 직원은 가장 새 한마디만 띄운다
    this.s.words = [...this.s.words.map((w) => (w.staffId === staff.id && !w.answer ? { ...w, isClosed: true } : w)), word].slice(-WORD_KEEP)
    this.commit()
  }
  replyWord(id: string, reply: LifeReply) {
    const w = this.s.words.find((x) => x.id === id)
    if (!w || w.answer || w.isClosed) return
    const at = this.now()
    let next: LifeWord = { ...w, isClosed: true }
    if (reply?.kind === 'praise') next = { ...w, answer: { kind: 'praise', text: '', at } }
    else if (reply?.kind === 'fix') {
      const text = line(reply.text, FIX_MAX)
      if (!text) return
      next = { ...w, answer: { kind: 'fix', text, at } }
      this.remember(w.staffId, text, false)
    }
    this.s.words = this.s.words.map((x) => (x === w ? next : x))
    this.commit()
  }

  // ── 비서가 해 두기 ──

  private did(x: Omit<CareDone, 'id' | 'at' | 'state'>, undo: Undo) {
    this.s.done = [...this.s.done, { ...x, id: newId(), at: this.now(), state: 'can' as const, undo }].slice(-DONE_KEEP)
  }
  private remember(staffId: string, text: string, isNoticed: boolean) {
    const s = this.d.snapshot().staff.find((x) => x.id === staffId)
    if (!s) return
    const guide = addGuideLine(s.systemPrompt, text)
    if (guide === s.systemPrompt) return
    this.d.office.updateStaff(staffId, { systemPrompt: guide })
    this.did({ kind: 'remember', staffId, text, isNoticed }, { kind: 'guide', staffId, text })
  }
  /** 잠깐의 오류로 멈춘 일은 한 번 다시 시킨다 */
  private restart(snap: OfficeSnapshot) {
    const now = this.now()
    for (const x of snap.tasks) {
      const f = x.failure
      if (!f || x.status !== 'todo' || x.isPractice || !x.assigneeId || !isPassing(f.reason) || now - f.at < RESTART_WAIT || now - f.at > DAY || this.hasSeen(`restart:${x.id}`)) continue
      const s = this.crew(snap).find((p) => p.id === x.assigneeId)
      if (!s || s.status === 'working' || s.status === 'netWait') continue
      this.see(`restart:${x.id}`)
      this.d.office.startTasks([x.id])
      this.did({ kind: 'restart', staffId: s.id, text: titleOf(x) }, { kind: 'task', taskId: x.id })
      return this.commit()
    }
  }
  /** 다시 시킨 일이 끝나거나 멈추면 그 뒤의 일은 되돌리기가 건드리지 않는다 */
  private closeRestarts(snap: OfficeSnapshot) {
    const isOver = (u: Undo, at: number) => u.kind === 'task' && !u.isOver && this.now() - at > 30_000 && snap.tasks.find((x) => x.id === u.taskId)?.status !== 'doing'
    if (!this.s.done.some((x) => isOver(x.undo, x.at))) return
    this.s.done = this.s.done.map((x) => (isOver(x.undo, x.at) ? { ...x, undo: { ...x.undo, isOver: true } as Undo } : x))
    this.commit()
  }
  /** 여러 번 한 같은 말은 지침에 적어 둔다 */
  private async learn(snap: OfficeSnapshot): Promise<boolean> {
    const since = this.now() - LEARN_KEEP
    for (const s of this.crew(snap)) {
      const says = snap.tasks
        .filter((x) => x.assigneeId === s.id && !x.isPractice)
        .flatMap((x) => (x.requests ?? []).filter((r) => r.kind !== 'initial' && r.at > since).slice(-1))
        .sort((a, b) => a.at - b.at)
        .slice(-SAYS_MAX)
      const key = says.length && `learn:${s.id}:${says.at(-1)?.id}`
      if (!key || says.length < SAME_MIN || this.hasSeen(key)) continue
      this.see(key)
      const rule = parseLearn(await this.d.ask({ system: LEARN_SYSTEM, prompt: learnPrompt(says.map((r) => maskSecrets(r.text))), tier: 'light' }), says.length)
      if (rule) this.remember(s.id, rule, true)
      this.commit()
      return true
    }
    return false
  }
  /** 세 번 넘게 끝낸 같은 일은 매뉴얼로 적어 그 직원에게 준다 */
  private async writeManual(snap: OfficeSnapshot): Promise<boolean> {
    if (this.s.counts.manual >= 1) return false
    for (const g of repeatGroups(snap.tasks, this.now())) {
      const done = g.all.filter((x) => isDoneNotQuit(x) || x.status === 'review')
      const s = this.crew(snap).find((p) => p.id === g.latest.assigneeId)
      if (done.length < 3 || !s || g.all.some((x) => this.hasSeen(`manual:${x.id}`))) continue
      this.see(...g.all.map((x) => `manual:${x.id}`))
      const title = titleOf(g.latest)
      const isTaught = this.d.office.listManuals().some((m) => scheduledIn([{ label: m.title ?? m.name, instruction: m.description }])(g))
      if (isTaught) continue
      this.s.counts.manual++
      const says = g.all.flatMap((x) => (x.requests ?? []).map((r) => r.text)).slice(0, 8)
      // 결과 글은 넣지 않는다 — 웹·파일에서 온 글이 직원이 늘 따르는 지침이 되지 않게, 대표가 한 말로만 쓴다
      const request = maskSecrets([title, '대표가 지금까지 한 말:', ...(says.length ? says : [g.latest.detail]).map((x) => `- ${line(x, 400)}`)].join('\n'))
      const draft = await this.d.office.draftManual('', request, 'personal')
      // 묻지 않고 지우거나 내보내라는 지침은 스스로 적어 두지 않는다
      if (!draft.body.trim() || isPowerful(`${draft.title ?? ''} ${draft.description} ${draft.body}`)) return true
      const m: Manual = this.d.office.saveManual({ ...draft, autoName: true, title: draft.title ?? title, kind: 'personal', scope: 'user', projectDir: null, steps: [] })
      // 모든 매뉴얼을 쓰는 직원은 이미 쓸 수 있다 — 빼면 목록이 바뀌므로 함께 적는다
      if (s.equipment.skills !== 'all') this.d.office.trainStaff(m.name, this.d.snapshot().staff.filter((p) => p.id === s.id || p.equipment?.skills === 'all').map((p) => p.id))
      this.did({ kind: 'manual', staffId: s.id, text: m.title ?? title }, { kind: 'manual', path: m.path, body: m.body, title: m.title ?? '', description: m.description })
      this.commit()
      return true
    }
    return false
  }

  // ── 비서가 먼저 묻기 ──

  /** 물어볼 만한 것 하나 (급한 것부터) */
  private nextAsk(snap: OfficeSnapshot): (CareAsk & { todo: Plan }) | null {
    const at = this.now()
    const crew = this.crew(snap)
    for (const x of snap.tasks) {
      const s = crew.find((p) => p.id === x.assigneeId)
      const id = `stuck:${x.id}`
      if (!x.failure || x.status !== 'todo' || x.isPractice || !isOwnersTask(x) || !s || s.status === 'working' || at - x.failure.at < 10 * MIN || at - x.failure.at > 2 * DAY || this.hasSeen(id)) continue
      return { id, kind: 'stuck', title: titleOf(x), staffId: s.id, at, todo: { kind: 'stuck', taskId: x.id } }
    }
    const isScheduled = scheduledIn(snap.schedules)
    for (const g of repeatGroups(snap.tasks, at)) {
      const plan = repeatPlan(g.all.map((x) => x.createdAt))
      const x = g.latest
      if (!plan || x.attachments?.length || !crew.some((p) => p.id === x.assigneeId) || isScheduled(g) || g.all.some((q) => this.hasSeen(`repeat:${q.id}`))) continue
      const text = (x.requests?.find((r) => r.kind === 'initial')?.text || x.detail || x.title).trim()
      if (text.length > INSTRUCTION_MAX) continue
      return { id: `repeat:${x.id}`, kind: 'repeat', title: titleOf(x), staffId: x.assigneeId, plan, at, todo: { kind: 'repeat', taskId: x.id, label: clip(titleOf(x), 40), instruction: text } }
    }
    const story = this.story(snap)
    if (new Date(at).getHours() >= STORY_HOUR && !this.hasSeen(`story:${story.day}`) && story.doneCount + story.talks.length + story.pals.length >= 2)
      return { id: `story:${story.day}`, kind: 'story', title: '', staffId: null, at, todo: { kind: 'story' } }
    for (const sug of snap.suggest?.items ?? []) {
      // AI가 다음 할 일을 써 둔 것만 — 정해 둔 문구로는 먼저 말을 걸지 않는다
      if (sug.kind !== 'next' || sug.polished?.lang !== getLang() || !sug.polished.ask || this.hasSeen(sug.key)) continue
      const x = snap.tasks.find((q) => q.id === sug.key.split(':')[1])
      const s = crew.find((p) => p.id === sug.staffId)
      if (x && s && s.status === 'idle') return { id: sug.key, kind: 'next', title: suggestLabel(sug), staffId: s.id, ask: suggestAsk(sug), at, todo: { kind: 'next', taskId: x.id } }
    }
    return null
  }
  /** 물어본 사이 사정이 바뀌었으면 거둔다 */
  private isAskLive(ask: CareAsk & { todo: Plan }, snap: OfficeSnapshot) {
    const now = this.now()
    if (now - ask.at > ASK_LIVE || (ask.staffId && !this.crew(snap).some((x) => x.id === ask.staffId))) return false
    const p = ask.todo
    if (p.kind === 'story') return ask.id === `story:${dayOf(now)}`
    const x = snap.tasks.find((q) => q.id === p.taskId)
    return !!x && (p.kind !== 'stuck' || (x.status === 'todo' && !!x.failure)) && (p.kind === 'stuck' || !isQuitTask(x))
  }
  private stepAsk(snap: OfficeSnapshot) {
    const now = this.now()
    if (this.s.ask) {
      if (this.isAskLive(this.s.ask, snap)) return
      this.s.ask = null
      this.commit()
      return
    }
    if (now - this.s.lastAskAt < ASK_GAP || this.s.counts.ask >= ASKS_A_DAY) return
    const ask = this.nextAsk(snap)
    if (!ask) return
    this.see(ask.id)
    this.s.ask = ask
    this.s.lastAskAt = now
    this.s.counts.ask++
    this.commit()
  }

  /** id: 묻는 카드(yes·no)이거나 해 둔 일(undo) */
  careAct(id: string, action: CareAction) {
    if (action === 'undo') return this.undo(id)
    const { ask } = this.s
    if (!ask || ask.id !== id) {
      // 다른 곳에서 이미 답한 물음: 한 것처럼 알리지 않게
      if (action === 'yes') throw new InvalidArgsError(t('life.ask.gone'))
      return
    }
    const isLive = this.isAskLive(ask, this.d.snapshot())
    if (action === 'yes') {
      // 사정이 바뀐 일은 하지 않고 알린다
      if (!isLive) {
        this.s.ask = null
        this.commit()
        throw new InvalidArgsError(t('life.ask.gone'))
      }
      // 못 했으면 물음을 남겨 다시 누를 수 있게 한다
      this.accept(ask)
    }
    this.s.ask = null
    this.commit()
  }
  private accept({ todo: p, staffId, plan, ask, title }: CareAsk & { todo: Plan }) {
    if (p.kind === 'stuck') this.d.office.startTasks([p.taskId])
    else if (p.kind === 'next' && staffId) {
      const s = this.d.snapshot().staff.find((x) => x.id === staffId)
      this.d.office.createTask({ title, detail: ask ?? title, teamId: s?.teamId ?? null, assigneeId: staffId, start: true })
    } else if (p.kind === 'repeat' && staffId && plan) {
      const id = newId()
      this.d.office.saveSchedule({ id, staffId, label: p.label, time: plan.time, weekdays: plan.weekdays, instruction: p.instruction, enabled: true })
      this.did({ kind: 'schedule', staffId, text: p.label, plan }, { kind: 'schedule', id })
    }
  }
  private undo(id: string) {
    const x = this.s.done.find((q) => q.id === id)
    if (!x || x.state !== 'can') return
    const u = x.undo
    if (u.kind === 'task') {
      const task = this.d.snapshot().tasks.find((q) => q.id === u.taskId)
      // 비서가 시킨 그 차례가 끝났거나 그 뒤에 대표가 또 시킨 일은 멈추지 않는다
      if (u.isOver || task?.status !== 'doing' || (task.requests ?? []).some((r) => r.at > x.at + 5000)) throw new InvalidArgsError(t('life.done.finished'))
      this.d.office.stopTask(u.taskId)
    }
    else if (u.kind === 'schedule') this.d.office.deleteSchedule(u.id)
    else if (u.kind === 'guide') {
      const s = this.d.snapshot().staff.find((q) => q.id === u.staffId)
      if (s) this.d.office.updateStaff(u.staffId, { systemPrompt: dropGuideLine(s.systemPrompt, u.text) })
    } else {
      const m = this.d.office.listManuals().find((q) => q.path === u.path)
      // 대표가 그 뒤에 고친 글까지 지우지 않는다
      if (m && (m.body !== u.body || (m.title ?? '') !== u.title || m.description !== u.description || (basename(u.path) === 'SKILL.md' && readdirSync(dirname(u.path)).some((f) => f !== 'SKILL.md' && !f.startsWith('.'))))) throw new InvalidArgsError(t('life.done.manualChanged'))
      if (m) this.d.office.deleteManual(u.path)
    }
    this.s.done = this.s.done.map((q) => (q === x ? { ...q, state: 'undone' as const } : q))
    this.commit()
  }

  // ── 회사 신문의 글 ──

  private paperBrief(snap: OfficeSnapshot, paper: Paper3d, papers: readonly Paper3d[]): PaperBrief {
    const crew = this.crew(snap)
    const week = doneTops(snap.tasks).filter((x) => x.at >= paper.from && x.at < paper.to).map((x) => x.task)
    const doneBy = (id: string) => snap.tasks.filter((x) => x.assigneeId === id && !x.isPractice && isDoneNotQuit(x) && finishedAt(x) >= paper.from && finishedAt(x) < paper.to)
    const { lead } = paper
    const star = paper.corners.find((c) => c.key === 'star')
    // 기사에 나온 사람 → 그 주에 일을 많이 끝낸 사람
    const first = lead.kind === 'people' ? (lead.pair ?? lead.hires) : [lead.kind === 'work' ? lead.who : undefined, star?.key === 'star' ? star.who : undefined]
    const busy = crew.map((s) => ({ s, n: doneBy(s.id).length })).sort((a, b) => b.n - a.n).map((x) => x.s)
    const ids = [...new Set([...first.flatMap((x: Person | undefined) => (x ? [x.id] : [])), ...busy.map((s) => s.id)])]
    const cast = ids.flatMap((id) => crew.filter((s) => s.id === id)).slice(0, CAST_MAX)
    return {
      paper,
      done: week.slice(-PAPER_TITLES).map(titleOf),
      cast: cast.map((s) => ({
        who: { id: s.id, name: s.name, avatar: s.avatar },
        role: s.role,
        likes: this.personOf(s, snap).likes,
        done: doneBy(s.id).slice(-3).map(titleOf),
        talks: this.s.talks.filter((x) => x.memo && (x.a === s.id || x.b === s.id) && (x.toldAt ?? 0) >= paper.from).slice(-3).map((x) => x.memo),
      })),
      heads: papers.flatMap((p) => (p.ai && p !== paper ? [p.ai.head] : [])).slice(0, PAPER_TITLES),
    }
  }
  /** 갓 나온 신문의 글을 쓴다. 못 쓰면 정해 둔 말로 바로 내보낸다 */
  private async writePaper(snap: OfficeSnapshot) {
    const news = snap.office3d?.news
    if (this.isPrinting || !news) return
    const now = this.now()
    const papers = this.d.office.office3dPapers()
    const canWrite = snap.settings.isStaffTalkOn && !this.isQuiet(snap)
    const isDue = (p: Paper3d) => {
      const tried = this.paperTries.get(p.id)
      return !p.ai && now - p.at < PAPER_LIVE && (!tried || (tried.n < PAPER_TRIES && now - tried.at > PAPER_GAP))
    }
    const held = news.writing?.[0]
    const paper = held ? papers.find((p) => p.id === held) : papers[0]
    if (!paper || !canWrite || !isDue(paper)) {
      if (held) this.d.office.finishPaper(held, null)
      return
    }
    this.isPrinting = true
    this.paperTries.set(paper.id, { n: (this.paperTries.get(paper.id)?.n ?? 0) + 1, at: now })
    const lang = getLang()
    let text: ReturnType<typeof parsePaper> = null
    try {
      const brief = this.paperBrief(snap, paper, papers)
      text = parsePaper(await this.d.ask({ system: PAPER_SYSTEM, prompt: maskSecrets(paperPrompt(brief, lang)), tier: 'standard' }), brief, lang)
    } catch {
      /* 정해 둔 말로 나온다 */
    } finally {
      this.isPrinting = false
      this.d.office.finishPaper(paper.id, text)
    }
  }

  // ── 오늘 우리 사무실 ──

  story(snap = this.d.snapshot()): DayStory {
    const now = this.now()
    const today = new Date(now).setHours(0, 0, 0, 0)
    const crew = this.crew(snap)
    const ids = crew.map((x) => x.id)
    const has = new Set(ids)
    const done = snap.tasks.filter((x) => !x.isPractice && isOwnersTask(x) && (x.status === 'review' || isDoneNotQuit(x)) && finishedAt(x) >= today).sort((a, b) => finishedAt(b) - finishedAt(a))
    const level = (b: { a: string; b: string; level: number }) => `${pairKey(b.a, b.b)}${b.level}`
    const before = new Set(bondsOf(ids, snap.tasks.filter((x) => x.createdAt < today), snap.meetings.filter((m) => m.createdAt < today)).map(level))
    return {
      day: dayOf(now),
      doneCount: done.length,
      done: done.filter((x) => x.assigneeId && has.has(x.assigneeId)).slice(0, 3).map((x) => ({ title: titleOf(x), staffId: x.assigneeId! })),
      talks: this.s.talks.filter((x) => (x.toldAt ?? 0) >= today && x.memo && has.has(x.a) && has.has(x.b)).slice(-3).map(({ a, b, memo }) => ({ a, b, memo })),
      praised: this.s.words.filter((w) => w.answer?.kind === 'praise' && w.answer.at >= today && has.has(w.staffId)).slice(-3).map(({ staffId, title }) => ({ staffId, title })),
      pals: bondsOf(ids, snap.tasks, snap.meetings).filter((b) => !before.has(level(b))).slice(0, 2).map(({ a, b, level: n }) => ({ a, b, isBest: n === 2 })),
    }
  }

  /** 몇십 초마다 한 번: 할 말·해 둘 일·물을 것이 있는지 본다 */
  async tick(snap = this.d.snapshot()): Promise<void> {
    this.rollDay()
    this.closeRestarts(snap)
    if (!this.isReady(snap)) return
    if (snap.settings.isStaffTalkOn) void this.sayDone(snap)
    void this.writePaper(snap)
    if (!snap.settings.isSecretaryCareOn) {
      if (!this.s.ask) return
      this.s.ask = null
      return this.commit()
    }
    this.stepAsk(snap)
    if (this.isCaring || this.isQuiet(snap, 95)) return
    this.isCaring = true
    try {
      this.restart(snap)
      if (!this.isQuiet(snap) && !(await this.learn(snap))) await this.writeManual(snap)
    } catch {
      /* 다음에 다른 일로 — 같은 일은 seen에 적혀 되풀이하지 않는다 */
    } finally {
      this.isCaring = false
    }
  }
}
