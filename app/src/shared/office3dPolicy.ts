// 회사 방침 — 사무실 분위기만 바꾼다. 직원의 말과 몸짓, 자리를 뜨는 횟수가 달라지고 실제 일·비용·지시에는 영향이 없다.
// 테스트: scripts/office3dGrowth.test.mts
export const POLICIES_3D = ['free', 'focus', 'talk', 'rest', 'cheer'] as const
export type Policy3d = (typeof POLICIES_3D)[number]
export const isPolicy3d = (v: unknown): v is Policy3d => POLICIES_3D.includes(v as Policy3d)

export interface Tempo3d {
  /** 자리를 뜨는 간격 (1이 보통, 클수록 드물다) */
  outing: number
  /** 자리를 뜰 때 음료를 뽑으러 갈 확률 */
  drink: number
  /** 이야기 간격과, 한 번에 이야기하는 쌍의 수 */
  chat: number
  chats: number
  /** 다 같이 힘내자고 외치는 간격(초). 없으면 하지 않는다 */
  shout?: readonly [number, number]
}
export const TEMPO_3D: Record<Policy3d, Tempo3d> = {
  free: { outing: 1, drink: 0.4, chat: 1, chats: 2 },
  focus: { outing: 2.6, drink: 0.4, chat: 2.6, chats: 1 },
  talk: { outing: 0.8, drink: 0.3, chat: 0.35, chats: 4 },
  rest: { outing: 0.5, drink: 0.75, chat: 0.8, chats: 2 },
  cheer: { outing: 1, drink: 0.4, chat: 0.8, chats: 2, shout: [16, 28] },
}
/** 깃발 색 */
export const POLICY_COLORS: Record<Exclude<Policy3d, 'free'>, string> = { focus: '#5B9BEF', talk: '#f2b84c', rest: '#7fc79a', cheer: '#f08aa6' }
/** 방침마다 직원이 하는 혼잣말 수 (문구 d3.talk.mood.<방침>.<n>) */
export const MOOD_LINES = 2
