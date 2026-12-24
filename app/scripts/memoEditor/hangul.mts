// 두벌식 자판으로 칠 때 거치는 조합 단계 (실제 입력기는 아니고 흉내)
// ── 두벌식: 글자 → 자모 단계. '하나'는 ㅎ 하 한 | 하(확정) 나 (도깨비불)
const L = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const T = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']
const V1: Record<string, string> = { ㅘ: 'ㅗ', ㅙ: 'ㅗ', ㅚ: 'ㅗ', ㅝ: 'ㅜ', ㅞ: 'ㅜ', ㅟ: 'ㅜ', ㅢ: 'ㅡ' }
const T2: Record<string, string> = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' }
const join2 = (a: string, b: string) => (a ? Object.keys(T2).find((k) => T2[k] === a + b) : T.includes(b) ? b : undefined)
const syl = (l: string, v: string, t = '') => String.fromCharCode(0xac00 + (L.indexOf(l) * 21 + V.indexOf(v)) * 28 + T.indexOf(t))
export const isHan = (c: string) => c >= '가' && c <= '힣'
const split = (c: string) => { const n = c.charCodeAt(0) - 0xac00; return [L[Math.floor(n / 588)], V[Math.floor((n % 588) / 28)], T[n % 28]] }
/** [['set'|'commit', 글자]] */
export function steps(word: string) {
  const out: ['set' | 'commit', string][] = []; let stolen = false
  const cs = [...word].map(split)
  cs.forEach(([l, v, t], i) => {
    if (!stolen) out.push(['set', l])
    if (V1[v]) out.push(['set', syl(l, V1[v])])
    out.push(['set', syl(l, v)])
    if (T2[t]) out.push(['set', syl(l, v, T2[t][0])])
    if (t) out.push(['set', syl(l, v, t)])
    const j = cs[i + 1] && join2(t, cs[i + 1][0])
    stolen = !!j
    if (j) out.push(['set', syl(l, v, j)])
    out.push(['commit', syl(l, v, t)])
  })
  return out
}
