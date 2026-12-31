/** 같은 글이면 늘 같은 수 — 날짜·직원 번호로 고를 때 쓴다 */
export function hashOf(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}
