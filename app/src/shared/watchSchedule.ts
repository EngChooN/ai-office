import { DICT } from './i18n/dict/index.ts'

// '페이지 지켜보기' 예약에 주소가 적혔는지 — 화면의 저장 단추와 main의 saveSchedule이 같은 규칙을 쓴다

const BODIES = Object.values(DICT['schedule.preset.watchInstruction']) as string[]
/** 예시 끝의 적을 자리: '주소: (여기에 적어 주세요)' */
const SLOT = /[^\s。]+\s*[(（][^()（）]*[)）]$/
const SLOTS = BODIES.map((b) => SLOT.exec(b)?.[0] ?? '').filter(Boolean)
/** 적을 자리의 괄호 앞까지 — 안내 괄호만 지우고 저장하려는 것도 알아본다 */
const HEADS = BODIES.map((b) => b.replace(/\s*[(（][^()（）]*[)）]$/, ''))

const ADDRESS = /https?:\/\/\S|localhost|\d+(?:\.\d+){3}|[\p{L}\p{N}-]+\.\p{L}{2,}/u
const NOTE_FILE = /[^\s'"「“]+\.md/g

/** 페이지 지켜보기 예시로 만든 지시인데 볼 주소가 없으면 true. 다른 지시는 늘 false */
export function isWatchAddressMissing(instruction: string): boolean {
  const slot = SLOTS.find((s) => instruction.includes(s))
  const head = HEADS.find((h) => instruction.includes(h))
  if (!slot && !head) return false
  // 예시 글에 든 기록 파일 이름(watch-notes.md)은 주소로 치지 않는다
  let rest = instruction
  if (head) rest = rest.replace(head, ' ')
  if (slot) rest = rest.replace(slot, ' ')
  return !/https?:\/\/\S/.test(rest) && !ADDRESS.test(rest.replace(NOTE_FILE, ' '))
}
