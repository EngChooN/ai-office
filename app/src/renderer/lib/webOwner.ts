// 안드로이드 셸은 여러 PC가 같은 저장소(localStorage)를 쓴다. 셸이 주소에 `?pc=<이 PC>&pcs=<저장된 PC들>`을 실어 주면
// 다른 PC가 쓰던 화면 설정·읽음 표시는 지우고, 작성 중인 글(drafts:v1:<PC>)과 저장 못 한 메모는 PC별로 남긴다 (A→B→A에서 A 글이 돌아온다)
// 데스크톱 빌드는 pc가 없어 아무것도 하지 않는다

export const OWNER_KEY = 'ai-office:webOwner'
export const LEGACY_KEY = 'ai-office:drafts:v1'
export const DRAFT_PREFIX = 'ai-office:drafts:v1:'
/** 저장 못 한 메모 — 데스크톱은 `<앞머리><노트>`, 안드로이드 셸은 `<PC용 앞머리><PC>:<노트>` (PcBook.kt purgeDraftScript와 같은 이름) */
const MEMO_UNSAVED = 'office.memo.unsaved:'
export const MEMO_UNSAVED_PC_PREFIX = 'office.memo.unsaved.pc:'
/** 본 앱 안내 번호 (features/OfficeNoticeToast) — PC를 오가도 못 본 안내를 놓치지 않게 PC별로 */
const NOTICE_SEEN_PREFIX = 'office:noticeSeen:'
/** PC가 바뀌어도 남기는 기기 단위 값 — 본 업데이트 소식 버전은 폰 앱 하나에 한 번만 보이면 된다 (WhatsNew의 SEEN_KEY · LATER_KEY) */
/** office:phoneIntro — 휴대폰 '연결 직후 한 장'도 폰 앱 하나에 한 번 (lib/phoneIntro.ts) */
export const DEVICE_KEYS: ReadonlySet<string> = new Set(['office:lastSeenVersion', 'office:newsTourLater', 'office:phoneIntro'])

type KeyStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

export function ownerFromSearch(search: string): { pc: string; pcs: string[] } {
  const q = new URLSearchParams(search)
  const pc = q.get('pc') ?? ''
  const pcs = (q.get('pcs') ?? '').split(',').filter(Boolean)
  return { pc, pcs }
}

/** 이 PC의 글 보관 키 (pc가 없으면 데스크톱 키) */
export function draftKey(pc: string): string {
  return pc ? DRAFT_PREFIX + pc : LEGACY_KEY
}

// 화면을 켤 때의 주소로 정한다 (drafts.ts의 STORE_KEY와 같은 기준)
const bootPc = typeof location === 'undefined' ? '' : ownerFromSearch(location.search).pc

/** 저장 못 한 메모의 보관 키 (pc가 없으면 데스크톱 키) */
export function memoUnsavedKey(noteId: string, pc = bootPc): string {
  return pc ? `${MEMO_UNSAVED_PC_PREFIX}${pc}:${noteId}` : MEMO_UNSAVED + noteId
}

/** 본 앱 안내 번호의 보관 키 */
export const noticeSeenKey = (pc = bootPc) => NOTICE_SEEN_PREFIX + pc

/** 주인이 바뀌었으면 글 보관 키만 남기고 지운다. 저장되지 않은 PC의 글(연결 끊긴 PC)도 지운다 */
export function cleanForOwner(store: KeyStore, pc: string, pcs: string[]): void {
  if (!pc) return
  const keep = new Set(pcs.concat(pc))
  const memoHeads = [...keep].map((id) => memoUnsavedKey('', id))
  const keys: string[] = []
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i)
    if (k) keys.push(k)
  }
  const owner = store.getItem(OWNER_KEY)
  const changed = owner !== pc
  for (const k of keys) {
    if (k === OWNER_KEY || k === LEGACY_KEY || DEVICE_KEYS.has(k)) continue
    if (k.startsWith(DRAFT_PREFIX)) {
      if (!keep.has(k.slice(DRAFT_PREFIX.length))) store.removeItem(k)
    } else if (k.startsWith(MEMO_UNSAVED_PC_PREFIX)) {
      if (!memoHeads.some((head) => k.startsWith(head))) store.removeItem(k)
    } else if (k.startsWith(NOTICE_SEEN_PREFIX)) {
      if (!keep.has(k.slice(NOTICE_SEEN_PREFIX.length))) store.removeItem(k)
    } else if (changed) store.removeItem(k)
  }
  // 이전 버전(PC 구분 없음)의 글: 새 PC 보관함에 '같은 내용'으로 옮겨진 것이 확인된 뒤에만 원본을 지운다.
  // 쓰기가 실패하면 주인 표시도 적지 않아 다음 실행에서 다시 시도하고, 보관함에 다른 내용이 이미 있으면 원본을 그대로 둔다 (손실 없음 우선)
  const legacy = store.getItem(LEGACY_KEY)
  let moved = false
  if (legacy !== null) {
    const target = draftKey(pc)
    try {
      if (store.getItem(target) === null) store.setItem(target, legacy)
    } catch {
      return
    }
    const now = store.getItem(target)
    if (now === null) return
    moved = now === legacy
  }
  if (changed) store.setItem(OWNER_KEY, pc)
  if (moved) store.removeItem(LEGACY_KEY)
}

/** 켤 때 주인 PC 기록이 있었는지 — 청소가 새 주인을 적기 전에 본다 (이미 쓰던 폰인지 가릴 때, lib/phoneIntro.ts) */
export let hadOwnerAtBoot = false

function run() {
  try {
    if (typeof localStorage === 'undefined' || typeof location === 'undefined') return
    hadOwnerAtBoot = localStorage.getItem(OWNER_KEY) !== null
    const { pc, pcs } = ownerFromSearch(location.search)
    cleanForOwner(localStorage, pc, pcs)
  } catch {
    /* 저장소 사용 불가 — 그대로 진행 */
  }
}
run()
