export interface DiffLine {
  kind: 'same' | 'add' | 'del'
  text: string
}
/** 두 글을 줄로 견준다 (가장 길게 이어지는 같은 줄을 남긴다). 짧은 글용 — 줄 수의 곱만큼 셈한다 */
export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before.split('\n')
  const b = after.split('\n')
  /** len[i][j] = a[i..]와 b[j..]에서 같은 줄의 가장 긴 수 */
  const len = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1])
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i] })
      i++
      j++
    } else if (i < a.length && (j === b.length || len[i + 1][j] >= len[i][j + 1])) out.push({ kind: 'del', text: a[i++] })
    else out.push({ kind: 'add', text: b[j++] })
  }
  return out
}
