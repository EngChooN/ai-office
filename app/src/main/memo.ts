// 메모(노트) 저장과 업무 잇기 — docs/specs/memo.md 3·9절
// Office가 부르는 작은 서비스다. 업무 카드에 닿는 일(만들기·시작·요청 붙이기)은 host로만 하고, 이 파일은 노트·시킨 기록·쓰는 기기 표시만 쥔다.
// 상태(진행 중·완료 …)는 저장하지 않는다: 줄 → 시킨 기록 → 업무 id → 지금 업무 카드에서 읽는다 (memoStateOf, shared/memo.ts).

import crypto from 'node:crypto'
import * as db from './db.ts'
import { t } from '../shared/i18n/index.ts'
import {
  busyLineIds,
  editedLineIds,
  memoCountsOf,
  memoDisplayTitle,
  memoEditBody,
  memoNoteChars,
  memoPlain,
  memoStateOf,
  MEMO_LIMITS,
  planMemoAssign,
  sanitizeMemoLines,
  type MemoAssignInput,
  type MemoAssignFailure,
  type MemoAssigned,
  type MemoAssignResult,
  type MemoRoomReject,
  type MemoChangedEvent,
  type MemoClaim,
  type MemoClaimInput,
  type MemoClaimResult,
  type MemoDeviceKind,
  type MemoDeviceRef,
  type MemoLine,
  type MemoLink,
  type MemoLinkEnd,
  type MemoLinkView,
  type MemoNote,
  type MemoNoteDetail,
  type MemoNoteSummary,
  type MemoSaveInput,
  type MemoSaveResult,
  type MemoSendEditInput,
  type MemoSendEditResult,
  type MemoSendEditSkip,
  type MemoStatus,
  type MemoUnmarkResult,
} from '../shared/memo.ts'
import type { Task, TaskRequest } from '../shared/types.ts'

export type MemoDeliver = { ok: true; requestId: string } | { ok: false; reason: 'done' | 'noTask' | 'noAssignee' }

/** 메모가 업무 쪽에 부탁하는 일 — Office가 채운다 (시험에서는 가짜로 바꿀 수 있다) */
export interface MemoHost {
  now(): number
  task(id: string): Task | undefined
  /** 일을 받을 수 있는 직원이 아니면(없음·빠른 대화) undefined */
  staff(id: string): { id: string; name: string; teamId: string | null; isPractice: boolean } | undefined
  /** 담당이 다른 일을 하는 중이라 줄 서 있는 카드인가 */
  isWaitingTurn(taskId: string): boolean
  /** 할 일 칸 카드가 아직 누군가의 손에 있는가 — 인터넷 끊김/한도로 보관 중·대기 메시지로 이어질 카드·하는 중. 줄 서기와 이것도 아니면 '멈춤' */
  isHeld(taskId: string): boolean
  /** 단체방에 시킬 때: 그 방의 지금 리더와 카드에 맞출 팀·프로젝트. 못 받는 방이면 까닭 */
  roomTarget(room: string): { ok: true; staffId: string; room: string; roomName: string; teamId: string | null; labId: string | null } | { ok: false; reason: MemoRoomReject }
  /** 직원에게 시킬 때 업무를 올릴 방 — 보고가 올라가는 방(소속 방), 없으면 전체 방('') */
  reportRoomOf(staffId: string): string
  /** 방 이름 (전체 방·없어진 방이면 null) */
  roomName(room: string): string | null
  /** 업무 카드가 올라 있는 방 ('' = 전체 방, 카드 방이 정해지지 않았으면 담당의 소속 방) — 카드가 없으면 null */
  cardRoomOf(taskId: string): string | null
  /** 보드 '할 일'에 카드를 만든다 (시작은 startCard에서) — room은 '이 방의 업무'에 보이게 카드에 싣는다 */
  createCard(input: { title: string; detail: string; teamId: string | null; labId?: string | null; room: string; assigneeId: string }): Task
  startCard(taskId: string, staffId: string): void
  /** 연결 기록을 못 남겼을 때 방금 만든 카드를 되돌린다 */
  discardCard(taskId: string): void
  /** 고친 글을 그 업무의 수정 요청 목록에 붙이고 담당에게 전한다 */
  deliverEdit(taskId: string, text: string, tag?: Record<string, string>): MemoDeliver
  changed(event: MemoChangedEvent): void
}

/** 그 기록의 줄들이 지금 어떤 글인지의 지문 — 보낸 요청에 같이 남겨 두고 다시 보낼 때 견준다 */
function editFingerprint(l: MemoLink, cur: Map<string, string>): string {
  const ids = [...new Set([...l.lineIds, ...l.baseLines.map((b) => b.id)])].sort()
  return crypto.createHash('sha1').update(JSON.stringify(ids.map((id) => [id, cur.get(id) ?? null]))).digest('hex')
}

const DAY_MS = 24 * 60 * 60_000
/** 업무 상태가 바뀔 때 알림을 묶는 시간 */
const LINK_NOTIFY_MS = 200
/** 다듬은 본문 상한 (다듬기 원문 4000자 × 결과 4배) */
const MEMO_ASSIGN_DETAIL_MAX = 16_000

export class MemoService {
  private claims = new Map<string, MemoClaim>()
  /** 업무 id → 노트 id들 (업무가 바뀌면 그 노트에 알리려고 메모리에 쥔다) */
  private taskNotes = new Map<string, Set<string>>()
  private pendingNotes = new Set<string>()
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(private host: MemoHost) {
    for (const l of db.loadMemoLinks()) this.indexLink(l)
    this.purgeExpired()
  }

  // ── 읽기 ──────────────────────────────────────────

  list(): MemoNoteSummary[] {
    this.purgeExpired()
    const links = db.loadMemoLinks()
    return db.loadMemoNotes().map((n) => this.summaryOf(n, links.filter((l) => l.noteId === n.id)))
  }

  get(id: string): MemoNoteDetail | null {
    const note = db.loadMemoNote(id)
    if (!note) return null
    if (note.deletedAt !== null && this.expired(note)) {
      this.purge(id)
      return null
    }
    return { note, links: this.viewsOf(note), claim: this.activeClaim(id) }
  }

  // ── 저장 ──────────────────────────────────────────

  save(input: MemoSaveInput): MemoSaveResult {
    const lines = sanitizeMemoLines(input?.lines)
    const device = this.deviceOf(input)
    if (!lines || typeof input.id !== 'string' || !input.id || input.id.length > 64 || typeof input.title !== 'string' || !device || !Number.isInteger(input.baseVersion) || input.baseVersion < 0) return { ok: false, reason: 'invalid' }
    if (lines.length > MEMO_LIMITS.lines || memoNoteChars(lines) > MEMO_LIMITS.noteChars) return { ok: false, reason: 'tooLong' }
    const title = input.title.trim().slice(0, MEMO_LIMITS.titleChars)
    const now = this.host.now()
    const cur = db.loadMemoNote(input.id)
    if (!cur) {
      if (input.baseVersion !== 0) return { ok: false, reason: 'gone' }
      const note: MemoNote = { id: input.id, title, lines, version: 1, createdAt: now, updatedAt: now, deletedAt: null }
      db.saveMemoNoteRow(note)
      this.setClaim(note.id, device, now)
      this.host.changed({ noteId: note.id, version: note.version, kind: 'saved', deviceId: device.deviceId })
      return { ok: true, note }
    }
    if (cur.deletedAt !== null) return { ok: false, reason: 'deleted', note: cur }
    // 다른 기기가 쓰는 중이면 거절 — 표시가 풀린 사이의 저장은 아래 버전 확인이 한 번 더 막는다
    const claim = this.activeClaim(cur.id)
    if (claim && claim.deviceId !== device.deviceId) return { ok: false, reason: 'claimed', note: cur, claim }
    if (input.baseVersion !== cur.version) return { ok: false, reason: 'conflict', note: cur }
    this.setClaim(cur.id, device, now)
    // 바뀐 게 없으면 버전을 올리지 않는다 (자동 저장이 헛돌아도 다른 기기를 깨우지 않게)
    if (cur.title === title && JSON.stringify(cur.lines) === JSON.stringify(lines)) return { ok: true, note: cur }
    const note: MemoNote = { ...cur, title, lines, version: cur.version + 1, updatedAt: now }
    db.saveMemoNoteRow(note)
    this.host.changed({ noteId: note.id, version: note.version, kind: 'saved', deviceId: device.deviceId })
    return { ok: true, note }
  }

  delete(id: string): MemoNote | null {
    const cur = db.loadMemoNote(id)
    if (!cur) return null
    if (cur.deletedAt !== null) return cur
    const note: MemoNote = { ...cur, deletedAt: this.host.now() }
    db.saveMemoNoteRow(note)
    this.claims.delete(id)
    this.host.changed({ noteId: id, version: note.version, kind: 'deleted' })
    return note
  }

  restore(id: string): MemoNote | null {
    const cur = db.loadMemoNote(id)
    if (!cur) return null
    if (cur.deletedAt === null) return cur
    if (this.expired(cur)) {
      this.purge(id)
      return null
    }
    const note: MemoNote = { ...cur, deletedAt: null }
    db.saveMemoNoteRow(note)
    this.host.changed({ noteId: id, version: note.version, kind: 'restored' })
    return note
  }

  /** 지운 메모를 완전히 지운다 (지운 메모만 — 살아 있는 노트는 먼저 지워야 한다) */
  purge(id: string): boolean {
    const cur = db.loadMemoNote(id)
    if (!cur || cur.deletedAt === null) return false
    for (const l of db.loadMemoLinksOfNote(id)) this.unindexLink(l)
    db.deleteMemoNoteRow(id)
    this.claims.delete(id)
    this.host.changed({ noteId: id, version: null, kind: 'purged' })
    return true
  }

  private expired(n: MemoNote): boolean {
    return n.deletedAt !== null && this.host.now() - n.deletedAt >= MEMO_LIMITS.trashDays * DAY_MS
  }

  /** 30일 지난 지운 메모를 완전히 지운다 */
  purgeExpired() {
    for (const n of db.loadMemoNotes()) if (this.expired(n)) this.purge(n.id)
  }

  // ── 한 번에 한 기기 (3-11, D4) ────────────────────

  private deviceOf(d: Partial<MemoDeviceRef> | undefined): MemoDeviceRef | null {
    if (!d || typeof d.deviceId !== 'string' || !d.deviceId || d.deviceId.length > 80) return null
    return { deviceId: d.deviceId, deviceKind: d.deviceKind === 'phone' ? 'phone' : 'pc' }
  }

  private setClaim(noteId: string, d: MemoDeviceRef, now: number) {
    const cur = this.claims.get(noteId)
    const claim: MemoClaim = { noteId, deviceId: d.deviceId, deviceKind: d.deviceKind, seenAt: now, expiresAt: now + MEMO_LIMITS.claimTtlMs }
    // 넘겨받기 요청 중이어도 쓰던 기기가 저장하는 동안은 요청을 그대로 둔다
    if (cur?.deviceId === d.deviceId && cur.handoffTo) claim.handoffTo = cur.handoffTo
    this.claims.set(noteId, claim)
    if (cur?.deviceId !== d.deviceId) this.host.changed({ noteId, version: null, kind: 'claim', deviceId: d.deviceId })
  }

  /** 지금 유효한 쓰는 기기 — 30초가 지났으면 풀고, 넘겨받기를 기다리던 기기가 있으면 시간이 지난 뒤 그 기기로 넘긴다 */
  private activeClaim(noteId: string): MemoClaim | null {
    const c = this.claims.get(noteId)
    if (!c) return null
    const now = this.host.now()
    const handoffDue = c.handoffTo && now - c.handoffTo.at >= MEMO_LIMITS.handoffWaitMs
    if (c.handoffTo && (handoffDue || c.expiresAt <= now)) {
      this.setHolder(noteId, c.handoffTo)
      return this.claims.get(noteId) ?? null
    }
    if (c.expiresAt <= now) {
      this.claims.delete(noteId)
      this.host.changed({ noteId, version: null, kind: 'claim' })
      return null
    }
    return c
  }

  private setHolder(noteId: string, d: { deviceId: string; deviceKind: MemoDeviceKind }) {
    const now = this.host.now()
    this.claims.set(noteId, { noteId, deviceId: d.deviceId, deviceKind: d.deviceKind, seenAt: now, expiresAt: now + MEMO_LIMITS.claimTtlMs })
    this.host.changed({ noteId, version: null, kind: 'claim', deviceId: d.deviceId })
  }

  claim(input: MemoClaimInput): MemoClaimResult {
    const device = this.deviceOf(input)
    const note = typeof input?.noteId === 'string' ? db.loadMemoNote(input.noteId) : undefined
    if (!device || !note) return { ok: false, reason: 'gone' }
    if (note.deletedAt !== null) return { ok: false, reason: 'deleted' }
    const cur = this.activeClaim(note.id)
    if (!cur || cur.deviceId === device.deviceId) {
      this.setClaim(note.id, device, this.host.now())
      return { ok: true, claim: this.claims.get(note.id) as MemoClaim, note: db.loadMemoNote(note.id) ?? note }
    }
    if (!input.takeOver) return { ok: false, claim: cur, isHandoff: false }
    // [여기서 쓰기]: 쓰던 기기가 저장하고 내려놓길(release) 잠깐 기다린다 — 글을 잃지 않게
    if (cur.handoffTo?.deviceId !== device.deviceId) {
      const next: MemoClaim = { ...cur, handoffTo: { deviceId: device.deviceId, deviceKind: device.deviceKind, at: this.host.now() } }
      this.claims.set(note.id, next)
      this.host.changed({ noteId: note.id, version: null, kind: 'claim', deviceId: device.deviceId })
      return { ok: false, claim: next, isHandoff: true }
    }
    return { ok: false, claim: cur, isHandoff: true }
  }

  release(noteId: string, device: MemoDeviceRef) {
    const d = this.deviceOf(device)
    const cur = this.claims.get(String(noteId ?? ''))
    if (!d || !cur || cur.deviceId !== d.deviceId) return
    if (cur.handoffTo) this.setHolder(cur.noteId, cur.handoffTo)
    else {
      this.claims.delete(cur.noteId)
      this.host.changed({ noteId: cur.noteId, version: null, kind: 'claim', deviceId: d.deviceId })
    }
  }

  // ── 상태·요약 ─────────────────────────────────────

  /** 지금 시작을 거는 중인 카드 (같은 호출 안에서만) */
  private starting = new Set<string>()

  statusOf(link: MemoLink): MemoStatus {
    const task = this.host.task(link.taskId)
    return memoStateOf(task, { isWaitingTurn: task ? this.host.isWaitingTurn(task.id) : false, isHeld: task ? this.starting.has(task.id) || this.host.isHeld(task.id) : false, end: link.end, quitAt: link.quitAt })
  }

  private viewsOf(note: MemoNote, links = db.loadMemoLinksOfNote(note.id)): MemoLinkView[] {
    const present = new Set(note.lines.map((l) => l.id))
    return links
      .filter((l) => l.end !== 'unmarked')
      .map((link) => {
        const status = this.statusOf(link)
        const task = this.host.task(link.taskId)
        const staff = task?.assigneeId ? this.host.staff(task.assigneeId) : undefined
        const presentLineIds = link.lineIds.filter((id) => present.has(id))
        const isEdited = presentLineIds.length > 0 && editedLineIds(link, note.lines).length > 0
        const room = task ? this.host.cardRoomOf(task.id) : null
        return {
          link,
          status,
          taskTitle: task?.title ?? null,
          room,
          roomName: room ? this.host.roomName(room) : null,
          // 퇴사해 없는 담당은 비운다 — 다시 시도할 사람이 없으면 [업무 보기]만 나온다
          staffId: staff?.id ?? null,
          staffName: staff?.name ?? null,
          presentLineIds,
          isTextGone: presentLineIds.length === 0,
          isEdited,
          canSendEdit: isEdited && status.state !== null && status.state !== 'done' && !status.taskGone,
        }
      })
  }

  private summaryOf(note: MemoNote, links: MemoLink[]): MemoNoteSummary {
    const first = note.lines.find((l) => memoPlain(l.text).trim())
    return {
      id: note.id,
      title: note.title,
      displayTitle: memoDisplayTitle(note),
      preview: first ? memoPlain(first.text).trim().replace(/\s+/g, ' ').slice(0, 100) : '',
      version: note.version,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      deletedAt: note.deletedAt,
      lineCount: note.lines.length,
      counts: memoCountsOf(links.filter((l) => l.end !== 'unmarked').map((l) => this.statusOf(l))),
    }
  }

  // ── 일 시키기 (memo.assign) ───────────────────────

  assign(input: MemoAssignInput): MemoAssignResult {
    const note = typeof input?.noteId === 'string' ? db.loadMemoNote(input.noteId) : undefined
    if (!note || note.deletedAt !== null) return { ok: false, reason: 'noNote' }
    if (input.baseVersion !== undefined && input.baseVersion !== note.version) return { ok: false, reason: 'conflict', note }
    // 단체방: 방이 오면 그 방의 지금 리더가 받는다 (직원 칸은 무시 — 예전 화면이 함께 보낸 값)
    const wantsRoom = input.room !== undefined
    let target: { room: string; roomName: string | null; teamId: string | null; labId: string | null } | undefined
    let staffId = input.staffId
    if (wantsRoom) {
      const t = typeof input.room === 'string' ? this.host.roomTarget(input.room) : ({ ok: false, reason: 'noRoom' } as const)
      if (!t.ok) return { ok: false, reason: t.reason }
      staffId = t.staffId
      target = { room: t.room, roomName: t.roomName, teamId: t.teamId, labId: t.labId }
    }
    const staff = typeof staffId === 'string' ? this.host.staff(staffId) : undefined
    if (!staff) return { ok: false, reason: wantsRoom ? 'noLeader' : 'noStaff' }
    // 연습 직원에게는 메모로 시킬 수 없다 (N15)
    if (staff.isPractice) return { ok: false, reason: 'practice' }
    const ids = Array.isArray(input.lineIds) ? input.lineIds.filter((x): x is string => typeof x === 'string') : []
    if (!ids.length) return { ok: false, reason: 'noLines' }
    if (ids.length > MEMO_LIMITS.assignLines) return { ok: false, reason: 'tooMany' }
    const roomForStaff = this.host.reportRoomOf(staff.id)
    const busy = busyLineIds(this.viewsOf(note))
    const plan = planMemoAssign({ noteTitle: memoDisplayTitle(note), lines: note.lines, lineIds: ids, mode: input.mode === 'bundle' ? 'bundle' : 'each', busy, title: input.title })
    if (!plan.drafts.length) return { ok: false, reason: 'allRejected', rejected: plan.rejected }
    // 다듬은 본문 (업무 한 장일 때만) — '어디서 온 글' 머리 줄은 남기고 본문만 바꾼다
    const refined = typeof input.detail === 'string' ? input.detail.trim().slice(0, MEMO_ASSIGN_DETAIL_MAX) : ''
    if (refined && plan.drafts.length === 1) {
      const d = plan.drafts[0]
      const cut = d.detail.indexOf('\n\n')
      plan.drafts[0] = { ...d, detail: cut >= 0 ? `${d.detail.slice(0, cut)}\n\n${refined}` : refined }
    }
    const created: MemoAssigned[] = []
    const failed: MemoAssignFailure[] = []
    const byId = new Map(note.lines.map((l) => [l.id, l]))
    for (let i = 0; i < plan.drafts.length; i++) {
      const draft = plan.drafts[i]
      try {
        const card = this.host.createCard({
          title: draft.title,
          detail: draft.detail,
          teamId: target ? target.teamId : staff.teamId,
          ...(target ? { labId: target.labId } : {}),
          room: target ? target.room : roomForStaff,
          assigneeId: staff.id,
        })
        const link: MemoLink = {
          id: crypto.randomUUID(),
          noteId: note.id,
          taskId: card.id,
          lineIds: draft.lineIds,
          bundle: draft.bundle,
          sentText: draft.detail,
          // 함께 고른 글도 기준 글에 넣는다 — 그 글을 고치면 이 업무에도 전한다 (줄에 다는 상태 표시는 lineIds만 보므로 그대로)
          baseLines: [...draft.lineIds, ...(draft.alongLineIds ?? [])].flatMap((id) => (byId.get(id) ? [{ id, text: (byId.get(id) as MemoLine).text }] : [])),
          sentAt: this.host.now(),
          end: 'none',
          quitAt: null,
          editSentAt: null,
        }
        // 만든 즉시 연결 기록 — 앱이 꺼져도 '업무는 갔는데 연결이 없는' 상태가 남지 않게 시작보다 먼저 남긴다 (9-4)
        try {
          db.saveMemoLinkRow(link)
        } catch (e) {
          this.host.discardCard(card.id)
          throw e
        }
        this.indexLink(link)
        created.push({ linkId: link.id, taskId: card.id, title: card.title, lineIds: link.lineIds })
        // 시키는 순간 잠깐 '할 일'인 카드를 '멈춤'으로 읽지 않게 — 시작이 끝날 때까지 차례 기다림으로 본다
        this.starting.add(card.id)
        try {
          this.host.startCard(card.id, staff.id)
        } catch (e) {
          // 카드와 연결은 이미 있다 — 시작만 못 했으니 보드에서 다시 시작할 수 있다
          console.error('[memo] startCard', e)
        } finally {
          this.starting.delete(card.id)
        }
      } catch (e) {
        failed.push({ lineIds: draft.lineIds, reason: 'error', message: e instanceof Error ? e.message : String(e) })
        for (const rest of plan.drafts.slice(i + 1)) failed.push({ lineIds: rest.lineIds, reason: 'notStarted' })
        break
      }
    }
    if (created.length) this.host.changed({ noteId: note.id, version: note.version, kind: 'links' })
    const room = target ? target.room : roomForStaff
    return {
      ok: created.length > 0 && failed.length === 0,
      created,
      failed,
      rejected: plan.rejected,
      total: plan.drafts.length,
      note,
      to: { staffId: staff.id, staffName: staff.name, room, roomName: target ? target.roomName : this.host.roomName(room) },
    }
  }

  /** 완료된 줄을 [표시 떼기]로 보통 줄로 되돌린다 (3-8 — 되풀이하는 일) */
  unmark(noteId: string, linkId: string): MemoUnmarkResult {
    const link = db.loadMemoLink(linkId)
    if (!link || link.noteId !== noteId || link.end === 'unmarked') return { ok: false, reason: 'noLink' }
    if (this.statusOf(link).state !== 'done') return { ok: false, reason: 'notDone' }
    db.saveMemoLinkRow({ ...link, end: 'unmarked' })
    this.unindexLink(link)
    this.host.changed({ noteId, version: null, kind: 'links' })
    return { ok: true }
  }

  // ── 고친 글 보내기 (3-7) ──────────────────────────

  sendEdit(input: MemoSendEditInput): MemoSendEditResult {
    const result: MemoSendEditResult = { sent: [], skipped: [] }
    const note = typeof input?.noteId === 'string' ? db.loadMemoNote(input.noteId) : undefined
    const ids = Array.isArray(input?.linkIds) ? [...new Set(input.linkIds.filter((x): x is string => typeof x === 'string'))] : []
    const skip = (linkId: string, reason: MemoSendEditSkip) => result.skipped.push({ linkId, reason })
    if (!note) {
      for (const id of ids) skip(id, 'noLink')
      return result
    }
    // 같은 업무에 달린 기록은 요청 하나로 모은다
    const byTask = new Map<string, MemoLink[]>()
    for (const id of ids) {
      const link = db.loadMemoLink(id)
      if (!link || link.noteId !== note.id || link.end === 'unmarked') {
        skip(id, 'noLink')
        continue
      }
      const status = this.statusOf(link)
      if (status.released) skip(id, 'released')
      else if (status.taskGone) skip(id, status.state === 'done' ? 'done' : 'noTask')
      else if (status.state === 'done') skip(id, 'done')
      else if (!editedLineIds(link, note.lines).length) skip(id, 'unchanged')
      else byTask.set(link.taskId, [...(byTask.get(link.taskId) ?? []), link])
    }
    const cur = new Map(note.lines.map((l) => [l.id, l.text]))
    // 보낸 글이 새 기준이 된다 — '시킨 뒤 고침' 표시가 풀리고, 그 줄을 다시 고치면 다시 보낸다. editSentAt은 보낸 요청의 시각
    const record = (l: MemoLink, at: number) =>
      db.saveMemoLinkRow({ ...l, baseLines: l.baseLines.map((b) => (cur.has(b.id) ? { id: b.id, text: cur.get(b.id) as string } : b)), editSentAt: at })
    for (const [taskId, links] of byTask) {
      // 전달은 됐는데 기록 저장이 실패한 기록: 업무 요청 목록에 그 기록의 현재 글과 같은 지문으로 붙은, 마지막 기록 이후의 요청이 남아 있으면 다시 전하지 않고 기록만 채운다
      const sums = new Map(links.map((l) => [l.id, editFingerprint(l, cur)]))
      const reqs = this.host.task(taskId)?.requests ?? []
      const already = new Map<string, TaskRequest>()
      for (const l of links) {
        const hit = [...reqs].reverse().find((r) => r.memoEdit && l.id in r.memoEdit)
        if (hit && hit.at > (l.editSentAt ?? 0) && hit.memoEdit?.[l.id] === sums.get(l.id)) already.set(l.id, hit)
      }
      const fresh = links.filter((l) => !already.has(l.id))
      if (fresh.length) {
        const keep = new Set(fresh.flatMap((l) => [...l.lineIds, ...l.baseLines.map((b) => b.id)]))
        const body = memoEditBody({ lineIds: [...keep] }, note.lines)
        const out = this.host.deliverEdit(taskId, `${t('officeMsg.memoEditRequest')}\n\n${body}`, Object.fromEntries(fresh.map((l) => [l.id, sums.get(l.id) as string])))
        if (!out.ok) {
          for (const l of fresh) skip(l.id, out.reason)
        } else {
          const at = this.host.task(taskId)?.requests?.find((r) => r.id === out.requestId)?.at ?? this.host.now()
          for (const l of fresh) record(l, at)
          result.sent.push({ taskId, linkIds: fresh.map((l) => l.id), requestId: out.requestId })
        }
      }
      // 이미 전해진 기록은 기록만 채운다 (요청 id별로 묶어 보고)
      const byReq = new Map<string, MemoLink[]>()
      for (const l of links) {
        const r = already.get(l.id)
        if (!r) continue
        record(l, r.at)
        byReq.set(r.id, [...(byReq.get(r.id) ?? []), l])
      }
      for (const [requestId, ls] of byReq) result.sent.push({ taskId, linkIds: ls.map((l) => l.id), requestId })
    }
    if (result.sent.length) this.host.changed({ noteId: note.id, version: null, kind: 'links' })
    return result
  }

  // ── 업무 쪽에서 오는 신호 ─────────────────────────

  private indexLink(l: MemoLink) {
    const set = this.taskNotes.get(l.taskId) ?? new Set()
    set.add(l.noteId)
    this.taskNotes.set(l.taskId, set)
  }

  private unindexLink(l: MemoLink) {
    if (!db.loadMemoLinksOfTask(l.taskId).some((x) => x.id !== l.id && x.end !== 'unmarked' && x.noteId === l.noteId)) this.taskNotes.get(l.taskId)?.delete(l.noteId)
    if (!this.taskNotes.get(l.taskId)?.size) this.taskNotes.delete(l.taskId)
  }

  /** 업무 카드가 바뀜 — 이 업무에 이어진 노트에게 '상태가 바뀌었을 수 있다'고 묶어서 알린다 (본문은 싣지 않는다) */
  onTaskChanged(taskId: string) {
    const notes = this.taskNotes.get(taskId)
    if (!notes?.size) return
    for (const n of notes) this.pendingNotes.add(n)
    if (this.timer) return
    this.timer = setTimeout(() => {
      this.timer = null
      const ids = [...this.pendingNotes]
      this.pendingNotes.clear()
      for (const noteId of ids) this.host.changed({ noteId, version: null, kind: 'links' })
    }, LINK_NOTIFY_MS)
    this.timer.unref?.()
  }

  /**
   * 업무 카드가 지워지기 직전 (deleteTask·deleteTasks) — 연결 기록의 끝난 모양을 남긴다 (9-5).
   * 완료된 카드가 사라진 것은 '완료 후 정리'(cleaned)라 취소로 보이지 않고, 그 밖(취소·삭제·그만둠)은 cancelled.
   * 이 호출이 빠져도 읽을 때 '카드 없음 = 취소'로 계산하므로 표시는 풀린다 (안전망)
   */
  onTaskRemoved(taskId: string, task: Task | undefined, reason: 'delete' | 'cleanup' = 'delete') {
    const links = db.loadMemoLinksOfTask(taskId)
    if (!links.length) return
    for (const l of links) {
      if (l.end !== 'none') continue
      const quit = Boolean(l.quitAt || task?.plan?.quitAt)
      const isFinished = task ? task.status === 'done' && !task.failure : false
      const end: MemoLinkEnd = !quit && (reason === 'cleanup' || isFinished) ? 'cleaned' : 'cancelled'
      db.saveMemoLinkRow({ ...l, end })
    }
    this.taskNotes.delete(taskId)
    for (const noteId of new Set(links.map((l) => l.noteId))) this.host.changed({ noteId, version: null, kind: 'links' })
  }

  /** 합쳐서 사라지는 카드의 표시를 남은 카드로 옮긴다 (9-5 remap) */
  onTasksMerged(keepId: string, mergedIds: string[]) {
    for (const id of mergedIds) {
      const links = db.loadMemoLinksOfTask(id)
      if (!links.length) continue
      db.moveMemoLinksToTask(id, keepId)
      this.taskNotes.delete(id)
      for (const l of links) this.indexLink({ ...l, taskId: keepId })
      for (const noteId of new Set(links.map((l) => l.noteId))) this.host.changed({ noteId, version: null, kind: 'links' })
    }
  }

  /** 업무를 그만두기로 닫음 / 그만두기를 되돌림 — 표시가 풀렸다가 돌아온다 (저장하는 것은 이 표시 하나뿐) */
  onTaskQuit(taskId: string, at: number) {
    this.markQuit(taskId, at)
  }

  onTaskReopened(taskId: string) {
    this.markQuit(taskId, null)
  }

  private markQuit(taskId: string, at: number | null) {
    const links = db.loadMemoLinksOfTask(taskId).filter((l) => (l.quitAt ?? null) !== at)
    for (const l of links) db.saveMemoLinkRow({ ...l, quitAt: at })
    for (const noteId of new Set(links.map((l) => l.noteId))) this.host.changed({ noteId, version: null, kind: 'links' })
  }
}
