// 메모 화면의 노트 목록과 연 노트 (memo.md 3-1). 노트 한 장의 저장·보내기는 session.ts가 맡고, 여기서는 목록·열기·알림을 잇는다.
import { create } from 'zustand'
import { askConfirm } from '@/features/settingsKit'
import { showToast } from '@/lib/toast'
import { memoUnsavedKey } from '@/lib/webOwner'
import { RESYNC_EVENT } from '@/lib/resync'
import { SHELL } from '@/shell'
import { t } from '@shared/i18n'
import type { MemoDeviceRef, MemoLine, MemoNoteSummary } from '@shared/memo'
import { newLineId } from './editor/lineId'
import { loadFailureOf, type MemoLoadFailure } from './memoView'
import { isOneColumn } from './phoneMemo'
import { MemoSession, type MemoBackup } from './session'

/** 이 창을 켤 때마다 새로 만드는 기기 이름 — 한 번에 한 기기만 쓰기(D4)에 쓴다 */
export const MEMO_DEVICE: MemoDeviceRef = { deviceId: newLineId(), deviceKind: SHELL === 'mobile' ? 'phone' : 'pc' }

const OPEN_KEY = 'office.memo.open'
const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, v: string | null) {
    try {
      if (v === null) localStorage.removeItem(key)
      else localStorage.setItem(key, v)
    } catch {
      // 저장소를 못 써도 쓰는 것은 계속된다
    }
  },
}
const backup: MemoBackup = { read: (id) => store.get(memoUnsavedKey(id)), write: (id, v) => store.set(memoUnsavedKey(id), v) }

interface MemoUi {
  notes: MemoNoteSummary[]
  load: 'loading' | 'ok' | MemoLoadFailure
  openId: string | null
  session: MemoSession | null
  openState: 'none' | 'loading' | 'ok' | MemoLoadFailure
  /** 본문에 커서를 둘 노트 — 새 메모를 누르면 바로 쓸 수 있게. n은 같은 노트를 다시 가리킬 때 */
  fresh: { id: string; n: number } | null
}
export const useMemoUi = create<MemoUi>(() => ({ notes: [], load: 'loading', openId: store.get(OPEN_KEY), session: null, openState: 'none', fresh: null }))
const set = useMemoUi.setState
const get = useMemoUi.getState

/** 저장·보내기가 남은 노트는 화면을 떠나도 들고 있는다 */
const sessions = new Map<string, MemoSession>()
let isPageShown = false
let listTimer: ReturnType<typeof setTimeout> | undefined

export async function loadNotes() {
  try {
    set({ notes: await window.office.memoList(), load: 'ok' })
  } catch (e) {
    const load = loadFailureOf(e)
    // 받아 둔 목록이 있으면 잠깐의 실패는 덮어 두지만, 예전 앱이면 무엇을 눌러도 안 되므로 알린다
    set((s) => ({ load: s.load === 'ok' && load === 'error' ? 'ok' : load }))
  }
}

export const liveNotes = (notes: readonly MemoNoteSummary[]) => notes.filter((n) => n.deletedAt === null).sort((a, b) => b.updatedAt - a.updatedAt)
export const deadNotes = (notes: readonly MemoNoteSummary[]) => notes.filter((n) => n.deletedAt !== null).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))

const focusNote = (id: string) => set((s) => ({ fresh: { id, n: (s.fresh?.n ?? 0) + 1 } }))

function dropIdle(keep: string | null) {
  for (const [id, s] of sessions) {
    if (id === keep || !s.isIdle) continue
    s.close()
    sessions.delete(id)
  }
}

function adopt(s: MemoSession) {
  s.hooks = {
    onSent: () => showToast({ kind: 'ok', title: t('memo.send.done') }),
    onSendSkipped: () => showToast({ kind: 'err', title: t('memo.send.skipped'), desc: t('memo.send.skippedDesc') }),
    // 그 노트를 보고 있지 않으면 알림에서 취소할 수 있게
    onCountdown: () => {
      if (isPageShown && get().openId === s.id) return
      showToast({ title: t('memo.send.soon'), ms: 5_000, actions: [{ label: t('common.cancel'), onClick: () => s.cancelSend() }] })
    },
  }
  sessions.set(s.id, s)
}

/** 저장 못 한 글이 있으면 떠나기 전에 한 번 묻는다 (3-10). 떠나도 글은 들고 있다가 다시 저장한다 */
async function mayLeave(): Promise<boolean> {
  const s = get().session
  if (!s) return true
  if (await s.flush()) return true
  if (s.state.isGone || s.state.lock) return true
  return askConfirm({ title: t('memo.leave.title'), desc: t('memo.leave.desc'), confirmLabel: t('memo.leave.go'), cancelLabel: t('memo.leave.stay') })
}

export async function openNote(id: string | null, opts: { isFresh?: boolean; isForced?: boolean } = {}) {
  const cur = get().session
  if (cur && cur.id === id) return
  if (cur && !opts.isForced && !(await mayLeave())) return
  // 목록으로 돌아가면 방금 쓴 글이 목록에도 보이게 새로 읽는다
  if (cur) void cur.leave().then(() => {
    // 목록으로 나왔으면 방금 본 노트는 들고 있는다 — PC와 끊겨도 다시 열어 읽게 (3-11)
    dropIdle(get().openId ?? cur.id)
    if (!id) void loadNotes()
  })
  store.set(OPEN_KEY, id)
  set({ openId: id, session: null, openState: id ? 'loading' : 'none' })
  if (id && opts.isFresh) focusNote(id)
  if (!id) return
  const kept = sessions.get(id)
  if (kept) {
    set({ session: kept, openState: 'ok' })
    void kept.refresh()
    return
  }
  try {
    const detail = await window.office.memoGet(id)
    if (get().openId !== id) return
    if (!detail || detail.note.deletedAt !== null) {
      store.set(OPEN_KEY, null)
      set({ openId: null, openState: 'none' })
      return
    }
    const known = sessions.get(id)
    const s = known ?? new MemoSession(detail, window.office, MEMO_DEVICE, backup)
    if (!known) adopt(s)
    set({ session: s, openState: 'ok' })
  } catch (e) {
    if (get().openId === id) set({ openState: loadFailureOf(e) })
  }
}

export async function createNote(title = '', lines?: MemoLine[]) {
  // 지금 연 노트가 아직 비어 있으면 또 만들지 않는다
  const cur = get().session
  if (!lines && cur && cur.canEdit && !cur.state.title.trim() && cur.state.lines.every((l) => !l.text.trim())) return focusNote(cur.id)
  if (!(await mayLeave())) return
  const id = newLineId() + newLineId()
  try {
    const r = await window.office.memoSave({ id, title, lines: lines ?? [{ id: newLineId(), kind: 'text', indent: 0, text: '' }], baseVersion: 0, ...MEMO_DEVICE })
    if (!r.ok) throw new Error(r.reason)
  } catch {
    showToast({ kind: 'err', title: t('memo.new.fail') })
    return
  }
  await loadNotes()
  await openNote(id, { isFresh: true, isForced: true })
}

export async function deleteNote(note: MemoNoteSummary) {
  const s = sessions.get(note.id)
  const open = s ? s.state.links.filter((v) => v.status.state && v.status.state !== 'done').length : note.counts.open
  if (open > 0 && !(await askConfirm({ title: t('memo.delete.title'), desc: t('memo.delete.desc', { n: open }), confirmLabel: t('common.delete'), isDanger: true }))) return
  try {
    await s?.flush()
    await window.office.memoDelete(note.id)
  } catch {
    showToast({ kind: 'err', title: t('memo.delete.fail') })
    return
  }
  s?.close()
  sessions.delete(note.id)
  if (get().openId === note.id) {
    set({ session: null, openId: null, openState: 'none' })
    const next = isOneColumn() ? undefined : liveNotes(get().notes).find((n) => n.id !== note.id)
    await openNote(next?.id ?? null, { isForced: true })
  }
  await loadNotes()
  showToast({ title: t('memo.delete.done'), ms: 6_000, actions: [{ label: t('memo.undo'), onClick: () => void restoreNote(note.id) }] })
}

export async function restoreNote(id: string) {
  const r = await window.office.memoRestore(id).catch(() => null)
  if (!r) showToast({ kind: 'err', title: t('memo.restore.fail') })
  await loadNotes()
  if (r) await openNote(id)
}

export async function purgeNote(note: MemoNoteSummary) {
  if (!(await askConfirm({ title: t('memo.purge.title'), desc: t('memo.purge.desc'), confirmLabel: t('memo.trash.purge'), isDanger: true }))) return
  const ok = await window.office.memoPurge(note.id).catch(() => false)
  if (!ok) showToast({ kind: 'err', title: t('memo.delete.fail') })
  await loadNotes()
}

/** 저장이 겹쳤을 때: 내 글을 새 메모로 보관하거나 버리고 최신 글을 받는다 */
export async function settleConflict(s: MemoSession, isKeepMine: boolean) {
  const { title, lines } = s.state
  const copy = isKeepMine ? { id: newLineId() + newLineId(), title: t('memo.conflict.copyTitle', { title: title.trim() || t('memo.untitled') }), lines: lines.map((l) => ({ ...l, id: newLineId() })) } : null
  const ok = await s.settleConflict(copy)
  if (!ok) showToast({ kind: 'err', title: t('memo.conflict.fail') })
  else if (copy) showToast({ kind: 'ok', title: t('memo.conflict.kept') })
  await loadNotes()
}

/** 지난번에 저장 못 하고 적어 둔 글은 그 노트를 열지 않아도 저장을 마친다 (앱이 꺼졌거나 PC를 바꿨다 돌아왔을 때) */
async function saveLeftovers() {
  for (const n of liveNotes(get().notes)) {
    if (sessions.has(n.id) || get().openId === n.id || backup.read(n.id) === null) continue
    const detail = await window.office.memoGet(n.id).catch(() => null)
    if (detail && !sessions.has(n.id) && get().openId !== n.id) adopt(new MemoSession(detail, window.office, MEMO_DEVICE, backup))
  }
}

let isConnected = false
/** 메모 알림·창 닫힘을 듣는다 — 메모 화면을 처음 열 때 한 번. 화면을 떠나도 남은 저장·보내기를 위해 계속 듣는다 */
function connect() {
  if (isConnected) return
  isConnected = true
  window.office.onMemoChanged((e) => {
    if (isPageShown) {
      clearTimeout(listTimer)
      listTimer = setTimeout(() => void loadNotes(), 250)
    }
    const isOwnSave = e.kind === 'saved' && e.deviceId === MEMO_DEVICE.deviceId
    if (isOwnSave) return
    for (const [id, s] of sessions) if (e.noteId === null || e.noteId === id) void s.refresh()
  })
  const saveAll = () => sessions.forEach((s) => s.saveOnExit())
  window.addEventListener('pagehide', saveAll)
  window.addEventListener('beforeunload', saveAll)
  // 휴대폰은 앱을 내린 뒤 알림 없이 꺼질 수 있다 (lib/drafts.ts와 같은 때)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveAll())
  // 휴대폰·다른 PC 창: 끊긴 사이 놓친 알림을 메운다
  window.addEventListener(RESYNC_EVENT, () => {
    sessions.forEach((s) => void s.resume())
    if (!isPageShown) return
    void loadNotes()
    const { openId, openState } = get()
    if (openState !== 'none' && openState !== 'loading' && openState !== 'ok') void openNote(openId, { isForced: true })
  })
}

/** 메모 화면이 열려 있는 동안 — 돌려주는 함수로 떠난다 */
export function enterPage() {
  connect()
  isPageShown = true
  // 폰은 목록부터 (9-15). 목록을 읽는 사이 사용자가 여는 노트를 닫지 않게 읽기 전에 정한다
  if (!get().session) set((s) => ({ openId: isOneColumn() ? null : s.openId, openState: 'none' }))
  void loadNotes().then(() => {
    void saveLeftovers()
    const { openId, openState, notes, session } = get()
    if (session) return void session.refresh()
    // 읽는 사이 사용자가 노트를 열었다 (본문은 아직 안 왔거나 못 받았을 수 있다)
    if (openState !== 'none' || isOneColumn()) return
    const live = liveNotes(notes)
    const first = live.find((n) => n.id === openId) ?? live[0]
    if (first) void openNote(first.id, { isForced: true })
    else set({ openId: null, openState: 'none' })
  })
  return () => {
    isPageShown = false
    void get().session?.leave()
  }
}
