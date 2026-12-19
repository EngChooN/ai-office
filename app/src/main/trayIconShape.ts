// 작은 아이콘(맥 메뉴바·안드로이드 알림)의 공통 모양 — 새 앱 아이콘(모니터 앞 직원 + 체크 말풍선)을 단순화한 것.
// 왼쪽 위 = 체크가 뚫린 말풍선(꼬리는 오른쪽 아래 직원 쪽), 오른쪽 = 직원 상반신(머리 원 + 둥근 어깨). 오른쪽 위는 맥 새 버전 점 자리라 비워 둔다.
// 좌표는 24 격자 (안드로이드 벡터 viewport와 같음). 맥은 ×1.5(36px).
// 윈도우 알림 영역은 이 모양을 쓰지 않는다 — 크기별 컬러 점 그림(직원과 모니터, scripts/icon-tray.mjs WIN16~WIN32 → build/trayWin.ico)
// tray.ts(맥 아이콘)와 scripts/icon-tray.mjs(PNG·안드로이드 벡터)가 같이 쓴다 — 바깥 import 없이 유지할 것 (스크립트가 node로 바로 불러온다)

type Pt = [number, number]

/** 선(꺾은선)을 두께 2·hw의 다각형으로 (꺾이는 곳은 뾰족하게 이음) */
function strokePolygon(pts: Pt[], hw: number): Pt[] {
  const normal = (a: Pt, b: Pt): Pt => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]
  }
  const side = (s: number): Pt[] =>
    pts.map((p, i) => {
      const n0 = i > 0 ? normal(pts[i - 1], p) : null
      const n1 = i < pts.length - 1 ? normal(p, pts[i + 1]) : null
      if (!n0 || !n1) {
        const n = (n0 ?? n1) as Pt
        return [p[0] + s * hw * n[0], p[1] + s * hw * n[1]]
      }
      const mx = n0[0] + n1[0]
      const my = n0[1] + n1[1]
      const k = hw / ((mx * n0[0] + my * n0[1]) || 1)
      return [p[0] + s * k * mx, p[1] + s * k * my]
    })
  const round = (p: Pt): Pt => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]
  return [...side(1), ...side(-1).reverse()].map(round)
}

export const TRAY_SHAPE = {
  /** 말풍선 몸통 (둥근 사각) */
  bubble: { x0: 1.5, y0: 1.5, x1: 11, y1: 9, r: 2 },
  /** 말풍선 꼬리 (아래 변에서 오른쪽 아래 직원 쪽으로) */
  tail: [[5.6, 9], [9, 9], [10.4, 11.7]] as Pt[],
  /** 말풍선 안 체크 (구멍) */
  check: strokePolygon([[3.9, 5.2], [5.7, 7], [8.7, 3.6]], 0.85),
  /** 직원 머리 */
  head: { cx: 15, cy: 11, r: 3.5 },
  /** 직원 몸 (위 두 모서리만 둥근 어깨, 아래는 반듯하게 끊음) */
  body: { x0: 8.5, y0: 16, x1: 21.5, y1: 23, r: 5 },
}

export function inRoundRect(x: number, y: number, b: { x0: number; y0: number; x1: number; y1: number; r: number }, topOnly = false) {
  if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false
  const cx = Math.min(Math.max(x, b.x0 + b.r), b.x1 - b.r)
  const cy = topOnly ? Math.max(y, b.y0 + b.r) : Math.min(Math.max(y, b.y0 + b.r), b.y1 - b.r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= b.r * b.r
}

export function inPolygon(x: number, y: number, poly: Pt[]) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

/** 24 격자 점 (x,y)가 어느 부분인지: 'check'는 말풍선 안 구멍, null은 빈 곳 */
export function trayPart(x: number, y: number): 'bubble' | 'check' | 'head' | 'body' | null {
  const s = TRAY_SHAPE
  if (inRoundRect(x, y, s.bubble) || inPolygon(x, y, s.tail)) return inPolygon(x, y, s.check) ? 'check' : 'bubble'
  if ((x - s.head.cx) ** 2 + (y - s.head.cy) ** 2 <= s.head.r ** 2) return 'head'
  if (inRoundRect(x, y, s.body, true)) return 'body'
  return null
}

/** 맥 메뉴바 아이콘 (단색 말풍선 + 직원 실루엣 + 새 버전 점). 36×36(2배)로 그려 18pt 템플릿 이미지로 쓴다.
 *  점은 템플릿이라 색 대신 오른쪽 위를 비우고 찍는다 — 다크·라이트 메뉴바 모두 시스템이 색을 맞춘다.
 *  scripts/icon-tray.mjs가 이 함수로 app/build/trayTemplate(@2x).png도 만든다 */
export function trayMacBitmap(hasDot: boolean): Buffer {
  const N = 36
  const SS = 4 // 한 칸을 4×4로 나눠 가장자리를 부드럽게
  const K = N / 24
  const dot = { x: 31, y: 6.5, r: 4.5, gap: 7.5 }
  const inside = (x: number, y: number) => {
    if (hasDot) {
      const d = Math.hypot(x - dot.x, y - dot.y)
      if (d <= dot.r) return true
      if (d <= dot.gap) return false
    }
    const part = trayPart(x / K, y / K)
    return part !== null && part !== 'check'
  }
  const buf = Buffer.alloc(N * N * 4)
  for (let py = 0; py < N; py++)
    for (let px = 0; px < N; px++) {
      let hit = 0
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) if (inside(px + (sx + 0.5) / SS, py + (sy + 0.5) / SS)) hit++
      // BGRA, 검정 + 덮인 만큼 불투명
      buf[(py * N + px) * 4 + 3] = Math.round((hit / (SS * SS)) * 255)
    }
  return buf
}
