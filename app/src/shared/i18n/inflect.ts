/**
 * 값에 따라 모양이 바뀌는 말: 한국어 조사 묶음('{name}이(가)')과 영어 단수·복수('{n} people', '{n} file(s)').
 * 사전 문구는 그대로 두고 `t()`가 값을 채우기 직전에 여기서 고른다.
 */
type Vars = Record<string, string | number>

/** 끝소리: true 받침 있음 · 'ㄹ' · false 없음 · null 알 수 없음(영문·한자 등 읽는 법을 정할 수 없는 글자) */
export function finalSound(word: string): boolean | 'ㄹ' | null {
  // 끝의 따옴표·괄호·마침표·그림 글자는 소리가 없으니 건너뛴다
  const ch = word.match(/[\p{L}\p{N}](?=[^\p{L}\p{N}]*$)/u)?.[0]
  if (!ch) return null
  const code = ch.charCodeAt(0) - 0xac00
  if (code >= 0 && code <= 11171) return code % 28 === 8 ? 'ㄹ' : code % 28 !== 0
  // 영·일·이·삼·사·오·육·칠·팔·구
  return /[0-9]/.test(ch) ? ([true, 'ㄹ', false, true, false, false, true, 'ㄹ', 'ㄹ', false] as const)[Number(ch)] : null
}

/** 조사 묶음 → [받침 있을 때, 없을 때] */
const PAIRS: Record<string, readonly [string, string]> = {
  '이(가)': ['이', '가'],
  '을(를)': ['을', '를'],
  '은(는)': ['은', '는'],
  '와(과)': ['과', '와'],
  '(으)로': ['으로', '로'],
}
const KO = /\{(\w+)\}([”’"'」』)\]]*)(이\(가\)|을\(를\)|은\(는\)|와\(과\)|\(으\)로)/g

function koParticles(text: string, vars: Vars) {
  return text.replace(KO, (m, k: string, close: string, pair: string) => {
    const sound = k in vars ? finalSound(String(vars[k])) : null
    // 읽는 법을 모르면(파일 경로·영문 이름) 틀린 조사를 고르느니 묶음 그대로 둔다
    if (sound === null) return m
    const [closed, open] = PAIRS[pair]
    return `{${k}}${close}${sound === false || (sound === 'ㄹ' && pair === '(으)로') ? open : closed}`
  })
}

/** 하나일 때 뒤따르는 동사 */
const SINGULAR_VERB: Record<string, string> = { are: 'is', need: 'needs', go: 'goes', come: 'comes', get: 'gets' }
const isOne = (v: string | number | undefined) => String(v).trim() === '1'

function enPlurals(text: string, vars: Vars) {
  return text
    .replace(/\{(\w+)\} people\b/g, (m, k: string) => (isOne(vars[k]) ? `{${k}} person` : m))
    .replace(/\{(\w+)\} (project|step|team)s\b(?!\/)/g, (m, k: string, word: string) => (isOne(vars[k]) ? `{${k}} ${word}` : m))
    // 결과 문구는 뒤따르는 동사(are)와 가리키는 말(them)까지 함께 맞춘다
    .replace(/\{(\w+)\} results\b(?!\/)( are\b| · open them\b)?/g, (m, k: string, rest: string | undefined) =>
      isOne(vars[k]) ? `{${k}} result${rest ? (rest === ' are' ? ' is' : ' · open it') : ''}` : m,
    )
    .replace(/\{(\w+)\}((?: [\w/-]+){1,3})\(s\)( (?:are|need|go|come|get)\b)?/g, (m, k: string, words: string, verb: string | undefined) => {
      if (!(k in vars)) return m
      if (!isOne(vars[k])) return `{${k}}${words}s${verb ?? ''}`
      return `{${k}}${words}${verb ? ` ${SINGULAR_VERB[verb.trim()]}` : ''}`
    })
}

/** 값을 채우기 전에 문구를 값에 맞춘다 (한국어·영어만) */
export const inflect = (text: string, vars: Vars | undefined, lang: string) => (!vars ? text : lang === 'ko' ? koParticles(text, vars) : lang === 'en' ? enPlurals(text, vars) : text)
