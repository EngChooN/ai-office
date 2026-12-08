// 외관 동네(exteriorBlocks·exteriorTraffic)가 함께 쓰는 좌표와 낮밤 색 입히기.
// 예전 코드 그림 외관(땅 판·이웃 건물·차·사람)은 새 그림 동네로 바뀌어 지웠다 (2026-12-08, dev-reference 54절)
import type { TimeOfDay } from '@shared/dayNight'
import { HH, HW } from '../../../shared/iso/grid.ts'
import type { Cv } from './isoArt.ts'

type RGBA = [number, number, number, number]
export type Pt = [number, number]

const hex = (c: string): RGBA => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255]
const mix = (x: RGBA, to: string, t: number): RGBA => {
  const y = hex(to)
  return [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * t)).concat(x[3]) as RGBA
}

/** 칸 (gx, gy) 높이 z의 논리 px — o는 칸 (0, 0) 꼭짓점 */
export const P = (o: Pt, gx: number, gy: number, z: number): Pt => [o[0] + (gx - gy) * HW, o[1] + (gx + gy) * HH - z]

// ── 밤: 불빛(따뜻하고 밝은 노랑)만 남기고 남색으로 42% 어둡게 ──
const isLit = (c: RGBA) => c[0] > 150 && c[1] > 120 && c[2] < 150 && c[0] - c[2] > 60
export function nightTint(cv: Cv) {
  for (let i = 0; i < cv.w * cv.h; i++) {
    if (!cv.has(i)) continue
    const c = cv.read(i) as RGBA
    if (!isLit(c)) cv.write(i, mix(c, '#1a2150', 0.42))
  }
}

// ── 저녁: 시안(docs/design/office-ideation)의 노을빛(#ff9f6b)을 24% 얹는다. 불빛은 그대로 ──
export function eveningTint(cv: Cv) {
  for (let i = 0; i < cv.w * cv.h; i++) {
    if (!cv.has(i)) continue
    const c = cv.read(i) as RGBA
    if (!isLit(c)) cv.write(i, mix(c, '#ff9f6b', 0.24))
  }
}

/** 낮밤 단계에 맞는 색 입히기 (낮은 그대로) */
export const tintFor = (cv: Cv, phase: TimeOfDay) => {
  if (phase === 'night') nightTint(cv)
  else if (phase === 'evening') eveningTint(cv)
}
