// 안드로이드 런처 아이콘: 새 앱 아이콘 원본(도트 빌딩 + 아래 남색 띠 'AI OFFICE')으로 mipmap-* 를 만든다.
// 유리막 앞면 반사(A3, 12-11): 대표가 고른 liquid-glass/A3-front-strong.png와 같은 식으로 옅은 유리 덧칠 + 왼쪽 위 빛·대각선 줄을 씌운다.
//   맥 시안의 여백·그림자·테두리 빛(rim·윗줄)은 런처가 잘라내므로 빼고, 여백 없는 정사각 원본에 앞면 반사만 씌운다 (glass 함수).
// 원본은 정사각 그림 전체가 장면이라 그대로 원으로 자르면 글자 양 끝이 잘린다. 그래서
//   배경 = 장면 + 빈 남색 띠 (가운데 72dp가 원본 한 장, 바깥 여백은 같은 그림을 크게 깔고 띠는 남색으로 이음)
//   전경 = 띠에서 떼어 낸 글자만, 가운데 66dp 원(안전 영역) 안으로 줄여서
//   단색(테마 아이콘) = 빌딩 윤곽 + 글자
// 맥·윈도우 아이콘은 handoff 그림을 그대로 쓴다 (icon-final.mjs는 옛 도트 사무실용 — 안드로이드는 이 파일로).
// 사용: node scripts/icon-android.mjs   (app 폴더에서)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodePng, encodePng, resizeBox } from './icon-png.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const SRC_FILE = path.join(ROOT, 'docs/design-refresh/app-icon-renewal/handoff/icon-source-square-1024.png')
const RES = path.join(ROOT, 'android/app/src/main/res')
const DENSITIES = [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]

// ── 원본에서 잰 값 (1024px 기준) ──
const S = 1024
const BAND_TOP = 773 // 이 줄부터 남색 띠 (766~772는 밝은 테두리 줄)
const NAVY = [28, 36, 64]
const TEXT_BOX = { x0: 169, x1: 854, y0: 820, y1: 931 }
// 빌딩 윤곽 (지붕 꼭짓점 → 오른쪽 위 → 오른쪽 아래 → 앞 모서리 아래 → 왼쪽 아래 → 왼쪽 위)
const BUILDING = [[510, 35], [655, 98], [655, 598], [502, 690], [358, 612], [358, 100]]
const BUILDING_EDGES = [[[362, 102], [506, 166], [652, 100]], [[506, 166], [502, 686]]] // 지붕 테두리·앞 모서리 (단색에서 틈으로)

// ── 안드로이드 규격 (xxxhdpi 4px/dp에서 그린 뒤 줄인다) ──
const DP = 4
const N = 108 * DP // 432
const VIEW = 72 * DP // 런처가 보여 주는 가운데 72dp
const SAFE_DP = 33 // 가운데 66dp 원
const ART = VIEW / S // 원본 1px → 0.28125px
// 글자: 큰 캔버스(TXT_N)에 옮겨 놓고 N으로 한 번에 줄인다 (면적 평균이라 도트가 고르게 줄어든다)
const TXT_N = 1944 // 432/1944 → 원본 글자 686px가 152px(38dp)
const TXT_TOP_DP = 74 // 띠 윗줄(72.3dp) 바로 아래

const at = (img, x, y) => (y * img.w + x) * 4

function loadSource() {
  const img = decodePng(fs.readFileSync(SRC_FILE))
  if (img.w !== S || img.h !== S) throw new Error(`원본 크기 ${img.w}×${img.h} ≠ ${S}`)
  return img
}

/** 띠 안의 글자(흰 글자·그림자)를 떼어 낸다 → [글자 지운 원본, 글자만 (투명 바탕)] */
function splitText(src) {
  const plain = Buffer.from(src.rgba)
  const text = Buffer.alloc(S * S * 4)
  let count = 0
  for (let y = BAND_TOP; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = at(src, x, y)
      if (plain[i] === NAVY[0] && plain[i + 1] === NAVY[1] && plain[i + 2] === NAVY[2]) continue
      if (x < TEXT_BOX.x0 - 2 || x > TEXT_BOX.x1 + 2 || y < TEXT_BOX.y0 - 2 || y > TEXT_BOX.y1 + 2) throw new Error(`띠에 글자 밖 무늬가 있습니다 (${x},${y}) — 원본이 바뀌었으면 TEXT_BOX를 다시 재세요`)
      src.rgba.copy(text, i, i, i + 4)
      plain.set([...NAVY, 255], i)
      count++
    }
  if (count < 5000) throw new Error(`글자 픽셀이 너무 적습니다 (${count})`)
  return [plain, text]
}

/** 유리막 앞면 반사(A3) — liquid-glass/make_previews.py(A 덧칠)·make_front_previews.py(반사, 세기 0.38)와 같은 식.
 *  좌표는 맥 1024 캔버스(몸통 100~923, 824px)로 바꿔 계산한다. 픽셀별 screen이라 글자·배경에 따로 씌워 합쳐도 같다. 알파는 그대로 */
function glass(rgba) {
  const out = Buffer.from(rgba)
  const TINT = [224, 245, 255]
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = at({ w: S }, x, y)
      if (!out[i + 3]) continue
      const X = 100 + ((x + 0.5) * 824) / S, Y = 100 + ((y + 0.5) * 824) / S
      const clip = (v) => Math.max(0, Math.min(1, v))
      const glow = clip(1 - (X + Y - 150) / 900) ** 1.8
      const streak = Math.exp(-(((X + Y - 640) / 70) ** 2)) * clip(1 - (X - Y) ** 2 / 700 ** 2)
      const fade = clip(1 - (Y - 500) / 450)
      const s = clip(0.38 * (0.55 * glow + streak) * fade)
      for (let c = 0; c < 3; c++) {
        const v = out[i + c] * (1 - 0.035) + TINT[c] * 0.035
        out[i + c] = Math.round(255 - (255 - v) * (1 - s))
      }
    }
  return out
}

/** dst(N×N)에 src(n×n)를 (ox, oy)에 덮어 그린다 (알파 합성) */
function over(dst, dn, src, sn, ox = 0, oy = 0) {
  for (let y = 0; y < sn; y++)
    for (let x = 0; x < sn; x++) {
      const dx = x + ox, dy = y + oy
      if (dx < 0 || dy < 0 || dx >= dn || dy >= dn) continue
      const s = (y * sn + x) * 4, d = (dy * dn + dx) * 4
      const a = src[s + 3] / 255
      if (!a) continue
      const da = dst[d + 3] / 255
      const oa = a + da * (1 - a)
      for (let c = 0; c < 3; c++) dst[d + c] = Math.round((src[s + c] * a + dst[d + c] * da * (1 - a)) / oa)
      dst[d + 3] = Math.round(oa * 255)
    }
  return dst
}

function background(plain) {
  // 바깥 여백(런처가 흔들 때만 살짝 보임): 같은 그림을 108dp로 크게 깔고, 띠 높이부터는 남색으로
  const bg = resizeBox(plain, S, N)
  const off = (N - VIEW) / 2
  const bandY = Math.floor(off + BAND_TOP * ART)
  // 띠 이음 색 = 유리 씌운 원본 띠 맨 아래 줄 색 (반사는 아래로 갈수록 0, 옅은 덧칠만 남음)
  const edge = at({ w: S }, S >> 1, S - 1)
  const navy = [plain[edge], plain[edge + 1], plain[edge + 2]]
  for (let y = bandY; y < N; y++) for (let x = 0; x < N; x++) bg.set([...navy, 255], (y * N + x) * 4)
  // 가운데 72dp = 원본 한 장
  return over(bg, N, resizeBox(plain, S, VIEW), VIEW, off, off)
}

function foreground(text) {
  const big = Buffer.alloc(TXT_N * TXT_N * 4)
  const k = N / TXT_N
  const ox = Math.round(TXT_N / 2 - (TEXT_BOX.x0 + TEXT_BOX.x1 + 1) / 2)
  const oy = Math.round((TXT_TOP_DP * DP) / k - TEXT_BOX.y0)
  for (let y = TEXT_BOX.y0; y <= TEXT_BOX.y1; y++) text.copy(big, ((y + oy) * TXT_N + TEXT_BOX.x0 + ox) * 4, (y * S + TEXT_BOX.x0) * 4, (y * S + TEXT_BOX.x1 + 1) * 4)
  return resizeBox(big, TXT_N, N)
}

/** 점이 다각형 안인지 (짝홀 규칙) */
function inside(poly, x, y) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

function segDist(px, py, [ax, ay], [bx, by]) {
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))
}

/** 단색: 원본 좌표의 빌딩 윤곽을 1024 캔버스에 그리고(테두리는 틈), 72dp 자리로 줄인 뒤 글자를 얹는다 */
function monochrome(fg) {
  const big = Buffer.alloc(S * S * 4)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (!inside(BUILDING, x + 0.5, y + 0.5)) continue
      const gap = BUILDING_EDGES.some((line) => line.slice(1).some((b, i) => segDist(x + 0.5, y + 0.5, line[i], b) < 7))
      if (!gap) big.set([255, 255, 255, 255], (y * S + x) * 4)
    }
  // 장면 그대로의 크기면 지붕 끝이 안전 원에 걸려서, 단색은 빌딩을 0.88배로 줄이고 발 높이(원본 690줄)는 그대로 둔다
  const mono = Buffer.alloc(N * N * 4)
  const size = Math.round(VIEW * 0.88)
  const off = (N - VIEW) / 2
  over(mono, N, resizeBox(big, S, size), size, Math.round((N - size) / 2), Math.round(off + 690 * (ART - size / S)))
  // 글자는 전경과 같은 자리, 색은 무시하고 모양만 (그림자는 빼고 흰 글자만)
  for (let i = 0; i < fg.length; i += 4) {
    const white = fg[i] > 128 ? fg[i + 3] : 0
    if (white > mono[i + 3]) mono.set([255, 255, 255, white], i)
  }
  return mono
}

function crop(src, n, off, size) {
  const out = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) src.copy(out, y * size * 4, ((y + off) * n + off) * 4, ((y + off) * n + off + size) * 4)
  return out
}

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

/** 안전 영역 검사: 알파가 있는 픽셀이 가운데에서 몇 dp까지 퍼졌는지 */
function farthestDp(img, n, k) {
  let far = 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (img[(y * n + x) * 4 + 3] > 8) far = Math.max(far, Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / k)
  return far
}

const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- 새 앱 아이콘(도트 빌딩 + 'AI OFFICE' 띠)에 유리막 앞면 반사(A3, 12-11)를 씌운 판. 배경 = 장면과 남색 띠, 전경 = 글자(가운데 66dp 원 안), 단색 = 빌딩 윤곽 + 글자. app/scripts/icon-android.mjs로 생성 -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`

export function run() {
  const src = loadSource()
  // 글자 떼어 내기는 원본 남색과 정확히 비교해야 해서 유리 씌우기 전에
  const [plain, text] = splitText(src)
  const bg = background(glass(plain))
  const fg = foreground(glass(text))
  const mono = monochrome(foreground(text)) // 단색은 모양만 — 유리 전 글자로 (흰 글자 판정이 덧칠에 흔들리지 않게)
  const errs = []
  for (const [name, img] of [['전경', fg], ['단색', mono]]) {
    const far = farthestDp(img, N, DP)
    if (far > SAFE_DP + 0.5) errs.push(`${name}이 안전 영역을 벗어납니다 (${far.toFixed(1)}dp > ${SAFE_DP}dp)`)
  }
  if (errs.length) throw new Error('검사 실패 — 아무 파일도 쓰지 않았습니다\n' + errs.join('\n'))

  const visible = crop(over(Buffer.from(bg), N, fg, N), N, (N - VIEW) / 2, VIEW)
  const legacySq = mask(visible, VIEW, 0.22)
  const legacyRound = mask(visible, VIEW, 'circle')
  const files = {}
  for (const [dpi, k] of DENSITIES) {
    const dir = `mipmap-${dpi}`
    const n = 108 * k
    const size = (img, from, to) => (from === to ? img : resizeBox(img, from, to))
    files[`${dir}/ic_launcher_background.png`] = encodePng(n, n, size(bg, N, n))
    files[`${dir}/ic_launcher_foreground.png`] = encodePng(n, n, size(fg, N, n))
    files[`${dir}/ic_launcher_monochrome.png`] = encodePng(n, n, size(mono, N, n))
    files[`${dir}/ic_launcher.png`] = encodePng(48 * k, 48 * k, resizeBox(legacySq, VIEW, 48 * k))
    files[`${dir}/ic_launcher_round.png`] = encodePng(48 * k, 48 * k, resizeBox(legacyRound, VIEW, 48 * k))
  }
  // 연결 첫 화면 그림 (Onboarding.kt StartScreen, 72dp × 4px)
  files['drawable-nodpi/app_icon.png'] = encodePng(288, 288, resizeBox(legacySq, VIEW, 288))
  for (const name of ['ic_launcher', 'ic_launcher_round']) files[`mipmap-anydpi-v26/${name}.xml`] = Buffer.from(ADAPTIVE_XML)
  for (const [rel, buf] of Object.entries(files)) fs.writeFileSync(path.join(RES, rel), buf)
  // 옛 라벤더 배경·옛 사무실 단색 (이제 mipmap PNG를 씀)
  for (const old of ['drawable/ic_launcher_background.xml', 'drawable/ic_launcher_monochrome.xml']) fs.rmSync(path.join(RES, old), { force: true })
  console.log(`안드로이드 아이콘 ${Object.keys(files).length}개 파일 생성 (전경 ${farthestDp(fg, N, DP).toFixed(1)}dp · 단색 ${farthestDp(mono, N, DP).toFixed(1)}dp / 안전 ${SAFE_DP}dp)`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run()
