// '지시문으로 다듬기' — 대충 적은 글을 직원에게 줄 지시문으로 다듬는 한 번짜리 AI 호출의 글 틀 (메모·새 업무 입력칸·폰 일 시키기가 같이 쓴다)
// 누를 때만 부른다. 원문은 절대 바꾸지 않고, 고르는 것(이걸로 바꾸기 / 그대로 두기)은 화면이 한다

import { LANG_NAMES, type Lang } from './i18n/index.ts'

/** 다듬을 수 있는 글 길이 상한 (글자) — AI 사용료·시간 때문에 */
export const REFINE_INPUT_MAX = 4000
/** 이 길이를 넘는 결과는 쓰지 않는다 (원문의 몇 배로 부풀면 실패로 본다) */
const REFINE_OUTPUT_FACTOR = 4

export type RefinePurpose = 'memo' | 'task' | 'chat'

export interface RefineResult {
  original: string
  revised: string
  /** 바뀐 곳이 없으면 true — 화면은 "이미 충분히 또렷해요"로 보인다 */
  isSame: boolean
}

const PURPOSE_HINT: Record<RefinePurpose, string> = {
  memo: '메모에 적은 일을 직원에게 시키는 글',
  task: '새 업무 카드에 적는 지시문',
  chat: '직원에게 보내는 지시',
}

export function refinePrompt(text: string, purpose: RefinePurpose, lang: Lang): { system: string; prompt: string } {
  const system = [
    '당신은 AI 직원에게 줄 지시문을 다듬는 도우미입니다.',
    '대표가 대충 적은 글을 직원이 바로 일할 수 있는 또렷한 지시문으로 고쳐 쓰세요.',
    '규칙: ① 원문에 없는 사실·숫자·이름·약속을 지어내지 않는다. ② 원문의 뜻과 요청 범위를 넓히지 않는다. ③ 무엇을·누구에게·언제까지·어떤 모습으로 끝나면 되는지가 원문에 있으면 앞에 또렷이 쓰고, 없으면 지어내지 말고 그대로 둔다. ④ 짧고 쉬운 말로 쓴다. ⑤ 설명·인사·따옴표 없이 다듬은 글만 출력한다.',
    `출력 언어: ${LANG_NAMES[lang]} (원문이 다른 언어면 원문 언어를 따른다).`,
  ].join('\n')
  return { system, prompt: `[${PURPOSE_HINT[purpose]}]\n\n${text}` }
}

/** AI 답에서 다듬은 글을 꺼낸다. 비었거나 너무 부푼 답은 null (실패로 본다) */
export function parseRefined(original: string, answer: string): RefineResult | null {
  let revised = String(answer ?? '').trim()
  // 코드 블록·따옴표로 감싸 온 경우 벗긴다
  const fence = revised.match(/^```[a-z]*\n([\s\S]*?)\n```$/i)
  if (fence) revised = fence[1].trim()
  if (/^["“].*["”]$/s.test(revised)) revised = revised.slice(1, -1).trim()
  if (!revised || revised.length > Math.max(400, original.length * REFINE_OUTPUT_FACTOR)) return null
  return { original, revised, isSame: revised === original.trim() }
}

/** 글이 비었거나 너무 길면 이유 문장, 괜찮으면 null */
export function refineInputError(text: unknown): string | null {
  if (typeof text !== 'string' || !text.trim()) return '다듬을 글을 먼저 적어 주세요.'
  if (text.length > REFINE_INPUT_MAX) return `글이 너무 길어요. ${REFINE_INPUT_MAX}자 안쪽으로 줄여 주세요.`
  return null
}
