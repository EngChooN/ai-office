// 새 사무실 파티션 시험용 도트 그림 (코드로 그린 임시 그림 — 이디자 실제 그림이 오면 같은 조각 이름으로 바꿔 끼운다). 0단계 시험 전용 (정리드 2026-12-18)
// 원본 1배(바닥 칸 64×32 기준)로 그린다. 확대는 화면에서 정수 배율로만.
// 조각 좌표: 칸 가운데 바닥점 = (AX, AY). 화면에 놓을 때 drawImage(조각, 칸가운데x - AX, 칸가운데y - AY).
// 이음매 규칙: 같은 줄의 2:1 계단선은 칸 가운데가 (32,16) 간격이라 칸이 바뀌어도 그대로 이어진다.
//   +x 쪽 팔(북·동)은 가운데 열 포함 [AX, AX+16], -x 쪽 팔(남·서)은 [AX-15, AX-1] → 이웃 칸 팔과 겹치는 열도 빈 열도 없다(유리처럼 반투명이어도 줄무늬 없음).
import { piecesOf, type Dir, type PartHeight, type Piece, type SoloRot } from '../../../shared/iso/partitionJoin.ts'

export const PART_W = 44
export const PART_H = 64
export const AX = 22
export const AY = 52
/** 판 높이(원본 픽셀) — 직원 키 50 기준: 낮은 칸막이는 윗몸이 보이고, 높은 가벽은 가린다 */
export const PANEL_H: Record<PartHeight, number> = { low: 20, tall: 40 }
/** 기둥이 판보다 높은 양 */
const POST_EXTRA = 2

export type Rgba = readonly [number, number, number, number]
export interface Material {
  id: string
  label: string
  /** 남북 줄 면(왼쪽 아래를 봄 — 밝은 쪽) */
  faceNS: Rgba
  /** 동서 줄 면(오른쪽 아래를 봄 — 어두운 쪽) */
  faceEW: Rgba
  cap: Rgba
  line: Rgba
  /** 무늬: 천 = 점, 나무 = 가로 결, 유리 = 빛줄기, 없음 */
  pattern: 'dots' | 'grain' | 'glass' | 'none'
}

export const MATERIALS: Record<string, Material> = {
  fabric: { id: 'fabric', label: '천', faceNS: [146, 170, 204, 255], faceEW: [118, 142, 180, 255], cap: [214, 226, 242, 255], line: [62, 76, 110, 255], pattern: 'dots' },
  glass: { id: 'glass', label: '유리', faceNS: [196, 228, 250, 120], faceEW: [170, 208, 238, 120], cap: [240, 248, 255, 255], line: [92, 128, 168, 255], pattern: 'glass' },
  wood: { id: 'wood', label: '나무', faceNS: [196, 150, 104, 255], faceEW: [168, 124, 84, 255], cap: [228, 194, 150, 255], line: [92, 62, 40, 255], pattern: 'grain' },
  white: { id: 'white', label: '흰 벽', faceNS: [244, 246, 250, 255], faceEW: [220, 226, 236, 255], cap: [255, 255, 255, 255], line: [120, 132, 152, 255], pattern: 'none' },
}
export const NEUTRAL_POST: Material = { id: 'neutral', label: '중립', faceNS: [178, 186, 198, 255], faceEW: [150, 158, 172, 255], cap: [224, 230, 238, 255], line: [76, 84, 100, 255], pattern: 'none' }

/** 화면 요소 없이 쓰는 RGBA 버퍼(자동 시험에서도 그대로 쓴다) */
export class Buf {
  readonly w: number
  readonly h: number
  readonly px: Uint8ClampedArray
  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.px = new Uint8ClampedArray(w * h * 4)
  }
  /** 원본 위에 덮어 그리기(source-over) */
  put(x: number, y: number, c: Rgba) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || c[3] === 0) return
    const j = (y * this.w + x) * 4
    const a = c[3] / 255
    const b = this.px[j + 3] / 255
    const o = a + b * (1 - a)
    for (let k = 0; k < 3; k++) this.px[j + k] = (c[k] * a + this.px[j + k] * b * (1 - a)) / (o || 1)
    this.px[j + 3] = o * 255
  }
  alpha(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.px[(y * this.w + x) * 4 + 3]
  }
  /** 다른 버퍼를 (dx,dy)에 겹치기 */
  blit(src: Buf, dx: number, dy: number) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const j = (y * src.w + x) * 4
        if (src.px[j + 3]) this.put(x + dx, y + dy, [src.px[j], src.px[j + 1], src.px[j + 2], src.px[j + 3]])
      }
  }
}

const shade = (c: Rgba, k: number): Rgba => [c[0] * k, c[1] * k, c[2] * k, c[3]]
const floorDiv = (a: number, b: number) => Math.floor(a / b)

/** 팔이 차지하는 열 범위(조각 좌표) */
export const armColumns = (dir: Dir): [number, number] => (dir === 'n' || dir === 'e' ? [AX, AX + 16] : [AX - 15, AX - 1])
/** 그 열에서 판 바닥선 y — 남북 줄은 오른쪽으로 갈수록 올라가고, 동서 줄은 내려간다 */
export const baseY = (dir: Dir, x: number) => (dir === 'n' || dir === 's' ? AY - floorDiv(x - AX, 2) : AY + floorDiv(x - AX, 2))

function drawArm(b: Buf, dir: Dir, h: number, m: Material) {
  const ns = dir === 'n' || dir === 's'
  const face = ns ? m.faceNS : m.faceEW
  const [x0, x1] = armColumns(dir)
  for (let x = x0; x <= x1; x++) {
    const base = baseY(dir, x)
    const top = base - h + 1
    for (let y = top; y <= base; y++) {
      const r = y - top
      let c: Rgba
      if (r === 0) c = m.line
      else if (r <= 2) c = m.cap
      else if (y === base) c = shade(m.line, 1.4)
      else {
        c = face
        // 무늬 반복 간격은 칸 간격(가로 32)의 약수여야 칸이 바뀌어도 무늬가 이어진다 (4·16). 세로는 판 윗변 기준 줄 번호 r
        const u = x - AX + 64
        if (m.pattern === 'dots' && (u + r) % 4 === 0 && r % 2 === 0) c = shade(face, 0.9)
        if (m.pattern === 'grain' && r % 6 === 4) c = shade(face, 0.88)
        if (m.pattern === 'glass' && (u + (ns ? r : -r) + 256) % 16 < 2 && r > 4) c = [255, 255, 255, 150]
      }
      b.put(x, y, c)
    }
  }
}

const POST_AT: Record<'c' | Dir, [number, number]> = { c: [0, 0], n: [16, -8], e: [16, 8], s: [-16, 8], w: [-16, -8] }

function drawPost(b: Buf, at: 'c' | Dir, h: number, m: Material) {
  const [ox, oy] = POST_AT[at]
  const cx = AX + ox
  const base = AY + oy + 1
  const top = base - h - POST_EXTRA
  for (let x = cx - 2; x <= cx + 1; x++)
    for (let y = top; y <= base; y++) {
      const edge = x === cx - 2 || x === cx + 1
      const r = y - top
      // 왼쪽부터 어두운 테두리 · 밝은 줄(덮개 색) · 면 · 어두운 오른쪽 — 판 면과 같은 색만 쓰면 판에 묻혀 기둥이 안 보인다
      const c = r === 0 || y === base ? m.line : r <= 2 ? m.cap : edge ? shade(x < cx ? m.faceNS : m.faceEW, 0.85) : x < cx ? m.cap : m.faceNS
      b.put(x, y, [c[0], c[1], c[2], 255])
    }
}

/** 조각 목록 → 한 칸 그림. full 조각은 layered로 구운 16장(아래 fullSprite)을 쓴다 */
export function drawPieces(pieces: readonly Piece[], height: PartHeight, m: Material): Buf {
  const b = new Buf(PART_W, PART_H)
  const h = PANEL_H[height]
  for (const p of pieces) {
    if (p.kind === 'arm') drawArm(b, p.dir, h, m)
    else if (p.kind === 'post') drawPost(b, p.at, h, p.neutral ? NEUTRAL_POST : m)
    else b.blit(fullSprite(p.mask, p.rot, height, m), 0, 0)
  }
  return b
}

/**
 * full16 방식의 한 장 — 실제로는 이디자가 숫자마다 한 장씩 그린 그림을 읽는다.
 * 시험에서는 layered 조각을 미리 합쳐 구운 16장(+혼자 서 있는 방향 1장)으로 대신해, 방식 전환(스위치)만 확인한다.
 */
const fullMemo = new Map<string, Buf>()
export function fullSprite(mask: number, rot: SoloRot, height: PartHeight, m: Material): Buf {
  const key = `${mask}/${rot}/${height}/${m.id}`
  let b = fullMemo.get(key)
  if (!b) {
    b = drawPieces(piecesOf(mask, 'layered', rot), height, m)
    fullMemo.set(key, b)
  }
  return b
}
