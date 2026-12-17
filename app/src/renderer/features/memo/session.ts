// 노트 한 장의 저장·한 기기만 쓰기·고친 글 보내기 (memo.md 3-7·3-10·3-11). 화면 없이 도는 장치라 시험(scripts/memoSession.test.mts)이 그대로 쓴다.
// 화면을 떠나도 저장 못 한 글과 보낼 글이 남아 있으면 계속 들고 있다가 저장·보내기를 마친다 — 글을 잃지 않게.
import { MEMO_LIMITS, editedLineIds, isMemoOpen, isSameMemoText, memoNoteChars, memoPlain, type MemoDeviceKind, type MemoDeviceRef, type MemoLine, type MemoLinkView, type MemoNote, type MemoNoteDetail } from '../../../shared/memo.ts'
import type { OfficeApi } from '../../../shared/types.ts'

export type MemoApi = Pick<OfficeApi, 'memoGet' | 'memoSave' | 'memoClaim' | 'memoRelease' | 'memoSendEdit'>

/** 저장 못 한 글을 이 기기에 잠깐 적어 두는 곳 — 앱이 꺼져도 다음에 열 때 이어 저장한다 */
export interface MemoBackup {
  read(id: string): string | null
  write(id: string, text: string | null): void
}

export type MemoSaveState = 'saved' | 'dirty' | 'saving' | 'failed' | 'tooLong'
/** waiting 고치는 중 · countdown 곧 보냄(취소할 수 있음) · sending 보내는 중 · failed 못 보냄(저절로 다시) */
export type MemoSendPhase = 'idle' | 'waiting' | 'countdown' | 'sending' | 'failed'

export interface MemoSessionState {
  title: string
  lines: MemoLine[]
  version: number
  updatedAt: number
  save: MemoSaveState
  links: MemoLinkView[]
  /** 다른 기기가 쓰는 중 — 읽기만 */
  lock: { kind: MemoDeviceKind; isMoving: boolean } | null
  /** 다른 기기에서 먼저 고쳐 저장이 거절됨 — 내 글 보관 / 새 글 받기를 고를 때까지 멈춘다 */
  conflict: MemoNote | null
  isGone: boolean
  /** 바깥에서 글이 통째로 바뀐 횟수 — 바뀌면 편집칸을 새로 만든다 */
  epoch: number
  send: MemoSendPhase
}

export const SAVE_IDLE_MS = 1_000
/** 쉬지 않고 쳐도 이만큼마다 한 번은 저장한다 */
export const SAVE_MAX_MS = 5_000
export const RETRY_MS = 4_000
const SEND_RETRY_MS = 10_000
const CLAIM_EVERY_MS = 10_000
const TAKE_OVER_TRIES = 12
const TAKE_OVER_MS = 400

export interface MemoSessionHooks {
  onSent?(count: number): void
  onSendSkipped?(): void
  /** 곧 보낸다 — 이 노트가 화면에 없을 때 알림으로 취소할 길을 준다 */
  onCountdown?(): void
}

export class MemoSession {
  readonly id: string
  state: MemoSessionState
  hooks: MemoSessionHooks = {}
  private api: MemoApi
  private device: MemoDeviceRef
  private backup: MemoBackup
  private listeners = new Set<() => void>()
  /** 글이 바뀔 때마다 +1. savedRev와 같으면 다 저장된 것 */
  private rev = 0
  private savedRev = 0
  private firstDirtyAt = 0
  private saveTimer: ReturnType<typeof setTimeout> | undefined
  private saving: Promise<boolean> | null = null
  private claimedAt = 0
  private lockTimer: ReturnType<typeof setTimeout> | undefined
  /** 시킨 기록마다, 내가 이 기기에서 고친 줄 — 다른 기기에서 고쳤거나 열 때 이미 달랐던 줄은 저절로 보내지 않는다 */
  private touched = new Map<string, Set<string>>()
  private cursor: string | null = null
  private sendTimer: ReturnType<typeof setTimeout> | undefined
  private isClosed = false

  constructor(detail: MemoNoteDetail, api: MemoApi, device: MemoDeviceRef, backup: MemoBackup) {
    this.id = detail.note.id
    this.api = api
    this.device = device
    this.backup = backup
    const n = detail.note
    this.state = { title: n.title, lines: n.lines, version: n.version, updatedAt: n.updatedAt, save: 'saved', links: detail.links, lock: null, conflict: null, isGone: n.deletedAt !== null, epoch: 0, send: 'idle' }
    this.applyClaim(detail)
    this.restoreBackup()
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb)
    return () => void this.listeners.delete(cb)
  }
  getState = () => this.state
  private set(patch: Partial<MemoSessionState>) {
    this.state = { ...this.state, ...patch }
    for (const cb of this.listeners) cb()
  }

  get isDirty() {
    return this.rev !== this.savedRev
  }
  get canEdit() {
    return !this.state.lock && !this.state.conflict && !this.state.isGone
  }
  /** 들고 있을 까닭이 없으면 정리해도 된다 */
  get isIdle() {
    return !this.isDirty && !this.saving && !this.state.conflict && this.state.send === 'idle'
  }

  // ── 쓰기와 저장 ───────────────────────────────────

  edit(patch: { title?: string; lines?: MemoLine[] }) {
    if (!this.canEdit) return
    if (patch.lines) this.noteTouched(patch.lines)
    this.rev++
    const wasDirty = this.state.save !== 'saved' && this.state.save !== 'saving'
    if (!wasDirty || !this.firstDirtyAt) this.firstDirtyAt = Date.now()
    this.set({ ...patch, save: this.state.save === 'failed' ? 'failed' : 'dirty' })
    if (this.state.save === 'failed') this.writeBackup()
    this.touchClaim()
    this.schedule(Math.max(0, Math.min(SAVE_IDLE_MS, this.firstDirtyAt + SAVE_MAX_MS - Date.now())))
    if (patch.lines) this.checkSend(true)
  }

  private schedule(ms: number) {
    clearTimeout(this.saveTimer)
    if (this.isClosed) return
    this.saveTimer = setTimeout(() => void this.flush(), ms)
  }

  /** 한 번 고치고 바로 저장한 뒤 내려놓는다 — 체크만 하는 화면(휴대폰 쓰기 끔)이 다른 기기의 쓰기를 30초 막지 않게 */
  async editOnce(patch: { title?: string; lines?: MemoLine[] }): Promise<void> {
    this.edit(patch)
    if ((await this.flush()) && !this.isDirty) await this.putDown()
  }

  /** 지금 글을 저장한다. 다 저장됐으면 true */
  async flush(): Promise<boolean> {
    clearTimeout(this.saveTimer)
    while (this.isDirty) {
      if (this.state.lock || this.state.conflict || this.state.isGone) return false
      this.saving ??= this.saveOnce().finally(() => {
        this.saving = null
      })
      if (!(await this.saving)) return false
    }
    return true
  }

  private async saveOnce(): Promise<boolean> {
    const { title, lines, version } = this.state
    const rev = this.rev
    if (lines.length > MEMO_LIMITS.lines || memoNoteChars(lines) > MEMO_LIMITS.noteChars) {
      this.writeBackup()
      this.set({ save: 'tooLong' })
      return false
    }
    this.firstDirtyAt = 0
    if (this.state.save !== 'failed') this.set({ save: 'saving' })
    try {
      const r = await this.api.memoSave({ id: this.id, title, lines, baseVersion: version, ...this.device })
      if (r.ok) {
        this.savedRev = rev
        this.claimedAt = Date.now()
        this.backup.write(this.id, null)
        this.set({ version: r.note.version, updatedAt: r.note.updatedAt, save: this.isDirty ? 'dirty' : 'saved' })
        return true
      }
      if (r.reason === 'conflict') {
        // 글이 같으면 다툴 것이 없다 — 버전만 맞춘다 (저장은 됐는데 답을 못 받은 경우)
        if (r.note.title === title.trim() && JSON.stringify(r.note.lines) === JSON.stringify(lines)) {
          this.savedRev = rev
          this.backup.write(this.id, null)
          this.set({ version: r.note.version, updatedAt: r.note.updatedAt, save: this.isDirty ? 'dirty' : 'saved' })
          return true
        }
        this.writeBackup()
        this.set({ conflict: r.note, save: 'failed' })
      } else if (r.reason === 'claimed') {
        this.writeBackup()
        this.set({ lock: { kind: r.claim.deviceKind, isMoving: false }, save: 'failed' })
        this.watchLock(r.claim.expiresAt)
      } else if (r.reason === 'deleted' || r.reason === 'gone') {
        this.writeBackup()
        this.set({ isGone: true, save: 'failed' })
      } else {
        this.writeBackup()
        this.set({ save: r.reason === 'tooLong' ? 'tooLong' : 'failed' })
        if (r.reason !== 'tooLong') this.schedule(RETRY_MS)
      }
      return false
    } catch {
      this.writeBackup()
      this.set({ save: 'failed' })
      this.schedule(RETRY_MS)
      return false
    }
  }

  private writeBackup() {
    this.backup.write(this.id, JSON.stringify({ title: this.state.title, lines: this.state.lines, baseVersion: this.state.version }))
  }

  /** 창이 닫히거나 앱이 가려질 때(휴대폰은 그대로 꺼질 수 있다) — 저장 요청을 보내고, 답을 못 받을 수 있으니 적어도 둔다 */
  saveOnExit() {
    if (!this.isDirty) return
    this.writeBackup()
    void this.flush()
  }

  private restoreBackup() {
    const raw = this.backup.read(this.id)
    if (!raw) return
    try {
      const b = JSON.parse(raw) as { title: string; lines: MemoLine[]; baseVersion: number }
      if (!Array.isArray(b.lines) || typeof b.title !== 'string') throw new Error('bad backup')
      if (b.title.trim() === this.state.title && JSON.stringify(b.lines) === JSON.stringify(this.state.lines)) return this.backup.write(this.id, null)
      // 그사이 다른 기기에서 고쳤으면 버전이 달라 저장이 거절되고, 대표가 고르게 된다
      this.state = { ...this.state, title: b.title, lines: b.lines, version: b.baseVersion, save: 'dirty' }
      this.rev++
      this.schedule(0)
    } catch {
      this.backup.write(this.id, null)
    }
  }

  // ── 다른 기기 ─────────────────────────────────────

  private applyClaim(d: MemoNoteDetail) {
    const c = d.claim
    clearTimeout(this.lockTimer)
    if (c && c.deviceId !== this.device.deviceId) {
      this.state = { ...this.state, lock: { kind: c.deviceKind, isMoving: this.state.lock?.isMoving ?? false } }
      this.watchLock(c.expiresAt)
    } else if (this.state.lock) this.state = { ...this.state, lock: null }
    if (c && c.deviceId === this.device.deviceId && c.handoffTo) void this.yieldTo()
  }

  /** 쓰던 기기가 가만히 있으면 저절로 풀린다 — 그때 다시 본다 */
  private watchLock(expiresAt: number) {
    clearTimeout(this.lockTimer)
    if (this.isClosed) return
    this.lockTimer = setTimeout(() => void this.refresh(), Math.max(500, expiresAt - Date.now() + 200))
  }

  /** 쓰는 중이라고 알린다 — 고칠 때만. 30초 가만히 있으면 저절로 풀리게 따로 이어 알리지 않는다 */
  private touchClaim() {
    const now = Date.now()
    if (now - this.claimedAt < CLAIM_EVERY_MS) return
    this.claimedAt = now
    this.api.memoClaim({ noteId: this.id, ...this.device }).then(
      (r) => {
        if (r.ok || 'reason' in r) return
        this.claimedAt = 0
        this.set({ lock: { kind: r.claim.deviceKind, isMoving: false } })
        this.watchLock(r.claim.expiresAt)
      },
      () => {
        this.claimedAt = 0
      },
    )
  }

  /** 다른 기기에서 [여기서 쓰기]를 눌렀다 — 저장하고 내려놓는다 */
  private async yieldTo() {
    await this.flush()
    this.claimedAt = 0
    await this.api.memoRelease(this.id, this.device).catch(() => {})
    await this.refresh()
  }

  /** [여기서 쓰기] */
  async takeOver(): Promise<boolean> {
    if (!this.state.lock) return true
    this.set({ lock: { ...this.state.lock, isMoving: true } })
    for (let i = 0; i < TAKE_OVER_TRIES; i++) {
      try {
        const r = await this.api.memoClaim({ noteId: this.id, takeOver: true, ...this.device })
        if (r.ok) {
          clearTimeout(this.lockTimer)
          this.claimedAt = Date.now()
          this.set({ lock: null })
          this.receive(r.note)
          this.checkSend(false)
          if (this.isDirty) void this.flush()
          return true
        }
        if ('reason' in r) break
      } catch {
        break
      }
      await new Promise((res) => setTimeout(res, TAKE_OVER_MS))
    }
    if (this.state.lock) this.set({ lock: { ...this.state.lock, isMoving: false } })
    void this.refresh()
    return false
  }

  /** 저장된 글이 더 새것이면 받는다. 내가 고치던 글이 있으면 건드리지 않는다 — 저장할 때 버전이 걸러 준다 */
  private receive(note: MemoNote) {
    if (note.version <= this.state.version || this.isDirty || this.saving) return
    this.handOver(note.lines)
    this.set({ title: note.title, lines: note.lines, version: note.version, updatedAt: note.updatedAt, epoch: this.state.epoch + 1 })
  }

  /**
   * 다른 기기의 글로 바뀔 때 보낼 몫을 가른다: 그 기기가 고친 일은 그쪽이 다 고친 뒤 보낸다(쓰다 만 글이 가거나 두 번 가지 않게).
   * 내가 고치고 아직 못 보낸 나머지 일은 남겨 여기서 보낸다. 지운 줄은 그쪽이 보내지 않으므로 셈하지 않는다
   */
  private handOver(next: readonly MemoLine[]) {
    const mine = new Map(this.state.lines.map((l) => [l.id, l.text]))
    const theirs = new Map(next.map((l) => [l.id, l.text]))
    for (const v of this.state.links) {
      if (!this.touched.has(v.link.id)) continue
      const isTaken = [...this.baseIds(v)].some((id) => {
        const now = theirs.get(id)
        return now !== undefined && memoPlain(now).trim() !== '' && !isSameMemoText(now, mine.get(id) ?? '')
      })
      if (isTaken) this.touched.delete(v.link.id)
    }
  }

  /** 끊겼다가 다시 이어짐 — 못 저장한 글부터 저장하고 새 글을 받는다 */
  async resume(): Promise<void> {
    await this.flush()
    await this.refresh()
  }

  async refresh(): Promise<void> {
    if (this.isClosed) return
    let d: MemoNoteDetail | null
    try {
      d = await this.api.memoGet(this.id)
    } catch {
      return
    }
    if (this.isClosed) return
    if (!d) return this.set({ isGone: true })
    this.applyClaim(d)
    this.set({ links: d.links, isGone: d.note.deletedAt !== null })
    this.receive(d.note)
    // 다른 기기가 쓰는 동안 저장이 막혔던 글 — 잠금이 풀리면 저절로 저장한다(그사이 글이 바뀌었으면 겹침으로 고르게 된다)
    if (this.state.save === 'failed' && this.isDirty && this.canEdit && !this.saving) void this.flush()
    this.checkSend(false)
  }

  /** 저장이 거절된 뒤: 내 글은 새 메모로 보관하고(keepMine) 최신 글을 받는다 */
  async settleConflict(copy: { id: string; title: string; lines: MemoLine[] } | null): Promise<boolean> {
    const latest = this.state.conflict
    if (!latest) return true
    if (copy) {
      const r = await this.api.memoSave({ ...copy, baseVersion: 0, ...this.device }).catch(() => null)
      if (!r?.ok) return false
    }
    this.savedRev = this.rev
    this.handOver(latest.lines)
    this.backup.write(this.id, null)
    this.set({ conflict: null, save: 'saved', title: latest.title, lines: latest.lines, version: latest.version, updatedAt: latest.updatedAt, epoch: this.state.epoch + 1 })
    await this.refresh()
    return true
  }

  /** 노트를 떠남 — 저장하고 쓰는 중 표시를 내려놓는다 */
  async leave(): Promise<void> {
    this.setCursor(null)
    const ok = await this.flush()
    if (ok) await this.putDown()
  }

  /** 쓰는 중 표시를 내려놓는다 */
  private async putDown() {
    if (!this.claimedAt) return
    this.claimedAt = 0
    await this.api.memoRelease(this.id, this.device).catch(() => {})
  }

  close() {
    this.isClosed = true
    clearTimeout(this.saveTimer)
    clearTimeout(this.lockTimer)
    clearTimeout(this.sendTimer)
  }

  // ── 고친 글 한 번 보내기 (3-7, 8절 D3·D8) ──────────

  private baseIds(v: MemoLinkView) {
    return new Set([...v.link.lineIds, ...v.link.baseLines.map((b) => b.id)])
  }

  private noteTouched(next: readonly MemoLine[]) {
    if (!this.state.links.length) return
    const before = new Map(this.state.lines.map((l) => [l.id, l.text]))
    const changed = new Set(next.filter((l) => before.has(l.id) && !isSameMemoText(before.get(l.id) as string, l.text)).map((l) => l.id))
    if (!changed.size) return
    for (const v of this.state.links) {
      const ids = v.link.baseLines.flatMap((b) => (changed.has(b.id) ? [b.id] : []))
      if (ids.length) this.touched.set(v.link.id, new Set([...(this.touched.get(v.link.id) ?? []), ...ids]))
    }
  }

  /** 보낼 것: 안 끝난 일에 달린 줄 가운데, 내가 고쳐서 시킬 때 글과 달라진 것이 있는 기록 (굵게만·원래대로·다 지운 줄은 뺀다) */
  pending(): MemoLinkView[] {
    if (!this.touched.size) return []
    return this.state.links.filter((v) => isMemoOpen(v.status) && !v.status.taskGone && editedIn(v, this.state.lines).some((id) => this.touched.get(v.link.id)?.has(id)))
  }

  /** 쓰는 자리가 옮겨 감 (편집칸을 벗어나면 null) */
  setCursor(lineId: string | null) {
    if (this.cursor === lineId) return
    this.cursor = lineId
    this.checkSend(false)
  }

  private checkSend(isEdit: boolean) {
    const list = this.pending()
    const phase = this.state.send
    if (phase === 'sending') return
    if (!list.length) {
      if (phase !== 'idle') this.stopSend()
      return
    }
    if (isEdit || phase === 'idle') {
      // 고치는 중 — 마지막으로 고친 때부터 10초. 세고 있던 5초도 처음으로 돌린다
      this.wait(MEMO_LIMITS.editIdleMs, () => this.startCountdown())
      if (this.state.send !== 'waiting') this.set({ send: 'waiting' })
    }
    const isInside = this.cursor !== null && list.some((v) => this.baseIds(v).has(this.cursor as string))
    if (this.state.send === 'waiting' && !isInside) this.startCountdown()
  }

  private wait(ms: number, run: () => void) {
    clearTimeout(this.sendTimer)
    if (!this.isClosed) this.sendTimer = setTimeout(run, ms)
  }

  private stopSend() {
    clearTimeout(this.sendTimer)
    this.set({ send: 'idle' })
  }

  private startCountdown() {
    this.wait(MEMO_LIMITS.editUndoMs, () => void this.sendPending())
    this.set({ send: 'countdown' })
    this.hooks.onCountdown?.()
  }

  /** [취소] — 보내지 않는다. '시킨 뒤 고침'은 남고, 그 줄을 다시 고치면 다시 보낸다 */
  cancelSend() {
    this.touched.clear()
    this.stopSend()
  }

  private async sendPending() {
    const ids = this.pending().map((v) => v.link.id)
    if (!ids.length) return this.stopSend()
    const ok = await this.sendEdits(ids)
    if (!ok && !this.isClosed) {
      this.set({ send: 'failed' })
      this.wait(SEND_RETRY_MS, () => void this.sendPending())
    }
  }

  /** 고친 글을 지금 보낸다. 통신이 됐으면 true (보내지 못한 까닭이 있으면 onSendSkipped로 알린다) */
  async sendEdits(linkIds: string[]): Promise<boolean> {
    clearTimeout(this.sendTimer)
    this.set({ send: 'sending' })
    const fail = () => (this.set({ send: 'idle' }), false)
    if (!(await this.flush())) return fail()
    const sentText = new Map(this.state.lines.map((l) => [l.id, l.text]))
    let r
    try {
      r = await this.api.memoSendEdit({ noteId: this.id, linkIds })
    } catch {
      return fail()
    }
    // 보내는 사이 또 고친 줄은 남겨 다음에 보낸다
    const now = new Map(this.state.lines.map((l) => [l.id, l.text]))
    const handled = new Set([...r.sent.flatMap((s) => s.linkIds), ...r.skipped.map((s) => s.linkId)])
    for (const id of handled) for (const line of this.touched.get(id) ?? []) if (now.get(line) === sentText.get(line)) this.touched.get(id)?.delete(line)
    if (r.sent.length) this.hooks.onSent?.(r.sent.length)
    if (r.skipped.some((s) => s.reason !== 'unchanged')) this.hooks.onSendSkipped?.()
    this.set({ send: 'idle' })
    await this.refresh()
    return true
  }
}

/** 시킨 뒤 글자가 달라진 줄 — 다 지워 빈 줄은 '지운 것'이라 뺀다 (3-7) */
export function editedIn(v: MemoLinkView, lines: readonly MemoLine[]): string[] {
  const blank = new Set(lines.filter((l) => !memoPlain(l.text).trim()).map((l) => l.id))
  return editedLineIds(v.link, lines).filter((id) => !blank.has(id))
}
