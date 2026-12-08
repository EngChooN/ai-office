// 두 방향으로 옮기기 (office-renewal/design-final.md 3단계) — 가구는 r0(↙)·r3(↘)만 남는다. 저장된 r1·r2를 한 번 바꾼다
// 책상 세트(의자가 r1·r2)는 세트째 180°(rotateSeatSet 두 번), 나머지는 r1→r3·r2→r0 제자리. 안 놓이면 서랍(grid에서 뺌, 삭제 아님)
// 하나씩 옮기고, 앞서 옮긴 결과가 반영된 상태로 canPlace — 옮긴 것끼리 겹치지 않는다. electron·DB를 쓰지 않는다
import { specOf, type GridItem, type Rot } from './furniture.ts'
import { canPlace } from './place.ts'
import { rotateSeatSet, seatSetOf } from './seats.ts'

/** 홀수 → 3, 짝수 → 0. 발자국은 짝·홀이 같아 칸은 그대로 */
export const twoDirRot = (rot: Rot): Rot => (rot % 2 === 1 ? 3 : 0)
const isOldRot = (rot: Rot) => rot === 1 || rot === 2

export interface TwoDirResult {
  /** 바뀐 grid (원래 순서, 서랍에 넣은 것만 빠짐) */
  grid: GridItem[]
  /** 안 놓여 서랍으로 간 가구 (서랍 개수 = owned − grid라 grid에서 빼면 서랍이다) */
  stowed: GridItem[]
}

/** 저장 grid의 r1·r2를 r0·r3으로. 이미 두 방향뿐이면 같은 배열 내용을 돌려준다(멱등) */
export function toTwoDir(grid: readonly GridItem[], level: number): TwoDirResult {
  let cur: GridItem[] = [...grid]
  const stowed: GridItem[] = []
  const without = (uids: readonly string[]) => cur.filter((g) => !uids.includes(g.uid))
  const fits = (items: readonly GridItem[], it: GridItem) => canPlace({ level, floor: it.floor, items }, it).ok
  // 자리를 바꿔 끼운다 (원래 순서 유지)
  const put = (next: readonly GridItem[]) => {
    const byUid = new Map(next.map((g) => [g.uid, g]))
    cur = cur.map((g) => byUid.get(g.uid) ?? g)
  }
  const stow = (olds: readonly GridItem[]) => {
    stowed.push(...olds)
    cur = without(olds.map((g) => g.uid))
  }

  for (const { uid } of grid) {
    const it = cur.find((g) => g.uid === uid)
    if (!it || !isOldRot(it.rot)) continue
    const kind = specOf(it.itemId).kind
    const set = kind === 'desk' || kind === 'chair' ? seatSetOf(cur, uid) : [it]
    const chair = set.length === 2 ? set.find((g) => specOf(g.itemId).kind === 'chair') : undefined
    const desk = set.length === 2 ? set.find((g) => specOf(g.itemId).kind === 'desk') : undefined
    if (chair && desk && isOldRot(chair.rot)) {
      // 세트째 180° — 의자 r1→r3·r2→r0, 책상은 +2 뒤 짝·홀 정리(2×1은 발자국 같음)
      const [d1, c1] = rotateSeatSet(...rotateSeatSet(desk, chair, 1), 1)
      const nd = { ...d1, rot: twoDirRot(d1.rot) }
      const rest = without([desk.uid, chair.uid])
      const isOk = fits(rest, nd) && fits([...rest, nd], c1) && seatSetOf([...rest, nd, c1], c1.uid).length === 2
      if (isOk) put([nd, c1])
      else stow([desk, chair])
      continue
    }
    const next = { ...it, rot: twoDirRot(it.rot) }
    if (fits(without([uid]), next)) put([next])
    else stow([it])
  }
  return { grid: cur, stowed }
}
