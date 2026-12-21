// 시안 4번 '지시문으로 다듬기'·10번 '이 파일로 계획 만들기' 화면의 판단 (화면 없이 시험하려고 순수 함수로 뺀다)
// 글귀는 화면(t)이 고른다 — 여기서는 잠금 까닭·줄임·채울 글 합치기만 정한다
import { REFINE_INPUT_MAX } from './refineInstruction.ts'

/** 다듬기 버튼이 잠긴 까닭 — 빈칸·너무 긺·다듬는 중. 누를 수 있으면 null */
export type RefineLock = 'empty' | 'tooLong' | 'busy'

export function refineLockOf(text: string, isBusy: boolean): RefineLock | null {
  if (isBusy) return 'busy'
  if (!text.trim()) return 'empty'
  if (text.length > REFINE_INPUT_MAX) return 'tooLong'
  return null
}

/**
 * 다듬은 결과를 지금 보여 줄지 — 결과가 나온 뒤 원문을 고쳤으면 옛 원문 기준이라 닫는다.
 * (받아 둔 원문과 지금 칸의 글이 같을 때만 보인다)
 */
export const isRefineFresh = (basis: string | null, text: string): boolean => basis !== null && basis === text

/** 한 줄 입력칸에 넣을 글 — 줄바꿈을 띄어쓰기로 (입력칸은 줄바꿈을 지워 버려 말이 붙는다) */
export const toOneLine = (text: string): string =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ')

/** 이보다 크면 '큰 파일은 AI를 더 많이 써요' (10MB) */
export const BIG_FILE_BYTES = 10 * 1024 * 1024

export const isBigFile = (size: number | undefined): boolean => typeof size === 'number' && size >= BIG_FILE_BYTES

/**
 * 긴 파일 이름 가운데 줄임 — 앞쪽과 '끝+확장자'를 남긴다 ("금요일 휴무…최종.xlsx").
 * max는 글자 수(… 포함). 짧으면 그대로
 */
export function middleEllipsis(name: string, max = 20): string {
  const chars = [...name]
  if (chars.length <= max) return name
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 && name.length - dot <= 8 ? [...name.slice(dot)] : []
  const room = Math.max(2, max - 1 - ext.length)
  const tailLen = Math.min(Math.floor(room / 3), chars.length - ext.length)
  const headLen = room - tailLen
  const stem = chars.slice(0, chars.length - ext.length)
  const head = stem.slice(0, headLen).join('').trimEnd()
  const tail = stem.slice(stem.length - tailLen).join('').trimStart()
  return `${head}…${tail}${ext.join('')}`
}

/** 계획 버튼 모양 — 첨부가 없으면 숨김, 1개면 '이 파일로', 여러 개면 '파일 n개로' */
export const filePlanButtonKind = (count: number): 'hidden' | 'one' | 'many' => (count <= 0 ? 'hidden' : count === 1 ? 'one' : 'many')

/**
 * 계획 요청을 입력칸에 넣는 방법 — 비었으면 바로 채우고, 이미 글이 있으면 덮어쓰지 않고 [뒤에 추가]/[취소]를 묻는다.
 * 같은 요청이 이미 들어 있으면 아무것도 안 한다
 */
export function filePlanFill(current: string, request: string): { kind: 'fill'; text: string } | { kind: 'ask' } | { kind: 'already' } {
  const now = current.trim()
  if (!now) return { kind: 'fill', text: request }
  if (now.includes(request)) return { kind: 'already' }
  return { kind: 'ask' }
}

/** [뒤에 추가] — 지금 글 뒤에 한 칸 띄우고 요청을 붙인다 (한 줄 입력칸) */
export const appendRequest = (current: string, request: string): string => {
  const now = current.trimEnd()
  return now ? `${now} ${request}` : request
}

/** 다듬기를 기다리는 최대 시간 — 넘으면 '오래 걸려 멈췄어요'(원문 그대로). AI가 답하지 않아도 '다듬는 중'이 끝나지 않는 일을 막는다 */
export const REFINE_TIMEOUT_MS = 90_000

/** 시간 제한을 둔 기다림: 제한 안에 끝나면 그 값, 넘으면 'timeout' 오류 */
export function withRefineTimeout<T>(p: Promise<T>, ms = REFINE_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    p.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e: unknown) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}
