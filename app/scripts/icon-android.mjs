// 안드로이드 런처 아이콘: 앱 아이콘(한 칸 사무실에서 손 든 직원 + 이름표 '✓ AI Office', 3D)으로 mipmap-* 를 만든다.
// 원본 = scripts/art3d/out (scripts/art3d/icon-render.mjs가 만든다. 모두 1024 캔버스, 맥 아이콘 몸통은 x·y 100~924, 824px)
//   room.png  파란 바탕만 — 몸통 바깥까지 이어진다
//   art.png   사무실 한 칸·직원·이름표 층 (투명 바탕)
//   mono.png  직원·체크 알약 흰 윤곽 (체크·눈은 빈칸)
//   all.png   전체 그림 — 100~924를 자르면 맥 아이콘 몸통과 같다
// 적응형(adaptive) 아이콘
//   배경 = room, 전경 = art 를 같은 배율·같은 자리에 놓는다. 몸통 824px를 BODY_DP(68dp)로, 보이는 창 가운데를 원본 (517,502)로 옮겨
//   원형 런처에서 사무실 모서리가 잘리지 않게 한다. 캔버스 바깥은 가장자리 점을 늘여 채운다
// 옛 아이콘(안드로이드 7 이하): ic_launcher.png = 몸통을 둥근 사각으로, ic_launcher_round.png = 가운데 72dp를 원으로
// 외부 패키지 없이 node만 쓴다. 사용: node scripts/icon-android.mjs   (app 폴더에서)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodePng, encodePng, resizeBox } from './icon-png.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const SRC_DIR = path.join(HERE, 'art3d', 'out')
const RES = path.join(ROOT, 'android/app/src/main/res')
const DENSITIES = [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]

// ── 원본에서 잰 값 (1024px 기준) ──
const S = 1024
const BODY = 824 // 몸통 한 변 (100~924)

// ── 안드로이드 규격 ──
const BODY_DP = 68 // 몸통 824px → 68dp (72dp면 사무실 모서리가 원형 가장자리에 붙음)
const SHIFT = [5, -10] // 보이는 창 가운데 = 원본 (512+5, 512-10)
const CX = S / 2 + SHIFT[0], CY = S / 2 + SHIFT[1]
const MONO_FIT_DP = 32 // 단색은 이 반지름 안에 들도록 맞춘다
const CORNER = 0.22 // 옛 정사각 아이콘 둥근 모서리 (한 변 대비)

const load = (name) => {
  const img = decodePng(fs.readFileSync(path.join(SRC_DIR, name)))
  return img
}

/** 한 축의 출력 칸 → 원본 칸 [번호, 겹친 길이] 목록. 원본 좌표 a = c + (o - n/2)/k */
function spans(n, k, c, len, edge) {
  return Array.from({ length: n }, (_, o) => {
    const a = c + (o - n / 2) / k, b = c + (o + 1 - n / 2) / k
    const list = []
    for (let s = Math.floor(a); s < Math.ceil(b); s++) {
      const w = Math.min(b, s + 1) - Math.max(a, s)
      if (w <= 0) continue
      if (s >= 0 && s < len) list.push([s, w])
      else if (edge) list.push([Math.max(0, Math.min(len - 1, s)), w]) // 가장자리 점 늘이기
      else list.push([-1, w]) // 투명
    }
    return list
  })
}

/** 원본(S×S)을 k배(출력px/원본px)로 줄여 (cx,cy)가 출력 가운데에 오게 n×n으로 (면적 평균, 알파 가중) */
function place(src, k, cx, cy, n, edge) {
  const sx = spans(n, k, cx, S, edge), sy = spans(n, k, cy, S, edge)
  const out = Buffer.alloc(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0, al = 0, area = 0
      for (const [py, wy] of sy[y])
        for (const [px, wx] of sx[x]) {
          const w = wx * wy
          area += w
          if (py < 0 || px < 0) continue
          const i = (py * S + px) * 4
          const a = src[i + 3] * w
          r += src[i] * a
          g += src[i + 1] * a
          b += src[i + 2] * a
          al += a
        }
      const o = (y * n + x) * 4
      if (al > 0) out.set([Math.round(r / al), Math.round(g / al), Math.round(b / al)], o)
      out[o + 3] = Math.round(al / area)
    }
  return out
}

/** dst 위에 src를 덮어 그린다 (같은 크기, 알파 합성) */
function over(dst, src) {
  const out = Buffer.from(dst)
  for (let i = 0; i < out.length; i += 4) {
    const a = src[i + 3] / 255
    if (!a) continue
    const da = out[i + 3] / 255
    const oa = a + da * (1 - a)
    for (let c = 0; c < 3; c++) out[i + c] = Math.round((src[i + c] * a + out[i + c] * da * (1 - a)) / oa)
    out[i + 3] = Math.round(oa * 255)
  }
  return out
}

/** 둥근 사각(shape = 모서리 비율) 또는 원('circle')으로 자른다 (경계 1px 부드럽게) */
function mask(src, n, shape) {
  const out = Buffer.from(src)
  const r = n / 2
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const px = x + 0.5, py = y + 0.5
      let d
      if (shape === 'circle') d = Math.hypot(px - r, py - r) - r
      else {
        const rr = n * shape
        const cx = Math.min(Math.max(px, rr), n - rr), cy = Math.min(Math.max(py, rr), n - rr)
        d = Math.hypot(px - cx, py - cy) - rr
      }
      const a = d > 0.5 ? 0 : d > -0.5 ? 0.5 - d : 1
      out[(y * n + x) * 4 + 3] = Math.round(out[(y * n + x) * 4 + 3] * a)
    }
  return out
}

/** 단색 원본: 밝기를 투명도로 (흰 윤곽만 남고 검은 체크는 빈칸) */
function monoSource(src) {
  const out = Buffer.alloc(S * S * 4, 255)
  for (let i = 0; i < out.length; i += 4) out[i + 3] = Math.round((src[i] * src[i + 3]) / 255)
  return out
}

/** 알파가 있는 점의 원본 좌표 범위 */
function bbox(img) {
  let x0 = S, y0 = S, x1 = -1, y1 = -1
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (img[(y * S + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 }
}

/** (cx,cy)에서 가장 먼 점까지 원본 px */
function farthest(img, cx, cy) {
  let far = 0
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (img[(y * S + x) * 4 + 3]) far = Math.max(far, Math.hypot(x + 0.5 - cx, y + 0.5 - cy))
  return far
}

const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- 앱 아이콘(한 칸 사무실에서 손 든 직원 + 이름표). 배경 = 파란 바탕, 전경 = 사무실·직원·이름표 (같은 배율, 몸통 824px → 68dp), 단색 = 직원·체크 알약 윤곽. app/scripts/icon-android.mjs로 생성 -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`

export function run() {
  const room = load('room.png'), art = load('art.png'), all = load('all.png'), line = load('mono.png')
  for (const img of [room, art, all, line]) if (img.w !== S || img.h !== S) throw new Error(`크기 ${img.w}×${img.h} ≠ ${S}`)
  const body = Buffer.alloc(BODY * BODY * 4)
  for (let y = 0; y < BODY; y++) all.rgba.copy(body, y * BODY * 4, ((y + 100) * S + 100) * 4, ((y + 100) * S + 100 + BODY) * 4)

  const kDp = BODY_DP / BODY // 원본 1px → dp
  const mono = monoSource(line.rgba)
  const mb = bbox(mono)
  const mcx = (mb.x0 + mb.x1) / 2, mcy = (mb.y0 + mb.y1) / 2
  const kMono = MONO_FIT_DP / farthest(mono, mcx, mcy) // 단색 원본 1px → dp

  // 보이는 72dp 창이 원본 캔버스 안이어야 가장자리 늘인 점이 보이지 않는다
  const half = 36 / kDp
  if (CX - half < 0 || CY - half < 0 || CX + half > S || CY + half > S) throw new Error('보이는 72dp 창이 원본 캔버스를 벗어납니다')

  const files = {}
  for (const [dpi, p] of DENSITIES) {
    const dir = `mipmap-${dpi}`
    const n = 108 * p, m = 48 * p
    files[`${dir}/ic_launcher_background.png`] = encodePng(n, n, place(room.rgba, kDp * p, CX, CY, n, true))
    files[`${dir}/ic_launcher_foreground.png`] = encodePng(n, n, place(art.rgba, kDp * p, CX, CY, n, false))
    files[`${dir}/ic_launcher_monochrome.png`] = encodePng(n, n, place(mono, kMono * p, mcx, mcy, n, false))
    files[`${dir}/ic_launcher.png`] = encodePng(m, m, resizeBox(mask(body, BODY, CORNER), BODY, m))
    // 원형: 72dp 창을 m px로 (몸통 비율 그대로)
    const kv = (kDp * m) / 72
    files[`${dir}/ic_launcher_round.png`] = encodePng(m, m, mask(over(place(room.rgba, kv, CX, CY, m, true), place(art.rgba, kv, CX, CY, m, false)), m, 'circle'))
  }
  for (const name of ['ic_launcher', 'ic_launcher_round']) files[`mipmap-anydpi-v26/${name}.xml`] = Buffer.from(ADAPTIVE_XML)
  for (const [rel, buf] of Object.entries(files)) fs.writeFileSync(path.join(RES, rel), buf)
  console.log(`안드로이드 아이콘 ${Object.keys(files).length}개 파일 생성`)
  console.log(`  단색 범위 원본 (${mb.x0},${mb.y0})-(${mb.x1},${mb.y1}) → 반지름 ${MONO_FIT_DP}dp 안, 몸통 환산 ${(kMono * BODY).toFixed(1)}dp`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run()
