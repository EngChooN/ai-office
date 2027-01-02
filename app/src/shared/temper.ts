// 직원 성격: 이름처럼 직원마다 늘 같다 (id에서 정한다 — 고르거나 저장할 것이 없다).
// 데모데이 발표와 직원끼리의 잡담 말투에 쓴다. 대표가 업무 지침에 말투를 적었으면 그것이 먼저다.
// 업무 보고에는 쓰지 않는다 — 보고는 설정의 보고 말투를 따른다. 테스트: scripts/temper.test.mts
interface Temper {
  /** 프롬프트에 그대로 넣는 말 */
  text: string
  /** 몸짓 크기 0~1 (데모데이 무대) */
  energy: number
}
export const TEMPERS: readonly Temper[] = [
  { text: '활발하고 신나게 말한다. 감탄을 잘하고 듣는 사람까지 들뜨게 한다', energy: 1 },
  { text: '차분하고 또박또박 말한다. 서두르지 않고 차례대로 짚는다', energy: 0.35 },
  { text: '수줍음이 많다. 조심스럽게 시작하지만 잘한 일은 작게 자랑한다', energy: 0.15 },
  { text: '농담을 좋아한다. 일 이야기에도 가벼운 농담을 하나 섞는다', energy: 0.85 },
  { text: '꼼꼼하다. 왜 그렇게 했는지 작은 이유까지 챙겨 말한다', energy: 0.4 },
  { text: '다정하다. 듣는 사람과 쓸 사람을 먼저 생각하고 고마움을 잘 표현한다', energy: 0.55 },
  { text: '자신감이 넘친다. 결론부터 시원하게 말한다', energy: 0.9 },
  { text: '느긋하다. 편안한 말로 천천히, 비유를 들어 말한다', energy: 0.3 },
]
function temperOf(staffId: string): Temper {
  let h = 2166136261
  for (const c of staffId) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  return TEMPERS[(h >>> 0) % TEMPERS.length]
}
export const temperText = (staffId: string) => temperOf(staffId).text
export const energyOf = (staffId: string) => temperOf(staffId).energy
