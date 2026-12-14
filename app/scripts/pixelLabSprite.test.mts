// PixelLab 직원 스프라이트 — 상태 → 프레임 · 빈 대각선 반전 · 레이어 순서 · 생김새 배정 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { Cv } from '../src/renderer/map/iso/isoArt.ts'
import { composeFrame, cutFrame, hasUpper, isSittingMotion, layerIdsOf, mainColor, MOTION_BASE, MOTION_FRAMES, motionSourceDir, PL_MOTIONS, PL_SIZE, plCellFrom, plFrameOf, plKey, plLookFromChoice, recolor, refLum, SIT_LOOP, sourceDir, UPPER_SEAM, upperCell, upperFileOf, upperPantsFileOf, upperSkinFileOf, type PlDir, type PlFrame, type PlLook } from '../src/renderer/map/iso/pixelLabSprite.ts'
import { deskMotionOf, isGreetClose, MOTION_PLAY, motionFrameAt, motionLength, SPOT_MOTION } from '../src/renderer/map/iso/officeMotion.ts'
import manifest from '../src/renderer/map/iso/pixellab/manifest.json' with { type: 'json' }
import ARMS from '../src/renderer/map/iso/pixellab/upper/arms.json' with { type: 'json' }
import { encodeLook as encodeLookForTest } from '../src/shared/look.ts'
import { choiceOf, fitChoice, migrateAvatars, PL_SLOTS, plSignature, randomChoice } from '../src/shared/pixelLabLook.ts'
import { AVATAR_LIMIT, canonicalAvatar, CHOICE_BASE, CLOTH_COLORS, decodeChoice, decodeLook, encodeChoice, HAIR_COLORS, HAIR_STYLES, isChoiceAvatar, LEGACY_AVATARS, SKINS, type Look } from '../src/shared/look.ts'
import { readPng } from './readPng.mts'

const RED = [255, 0, 0, 255] as const
const BLUE = [0, 0, 255, 255] as const

test('상태 → 동작: 대기는 idle, 걷기류는 walk 8장, 앉기·타자는 sitting 완전히 앉은 구간만', () => {
  assert.deepEqual(plFrameOf('stand', 0, 9), { anim: 'idle', frame: 1 })
  assert.deepEqual(plFrameOf('walk2', 11, 0), { anim: 'walk', frame: 3 })
  assert.deepEqual(plFrameOf('carryWalk1', 5, 0), { anim: 'walk', frame: 5 })
  assert.equal(plFrameOf('sit', 0, 3).anim, 'sit')
  for (let n = 0; n < 12; n++) {
    const f = plFrameOf('type', 0, n).frame
    assert.ok(f >= 3 && f <= 6, `타자 프레임 ${f}는 앉는 중·일어나는 중 프레임이 아니다`)
  }
  assert.ok(SIT_LOOP.every((f) => f >= 3 && f <= 6))
  assert.equal(plFrameOf('clap1', 0, 2).anim, 'idle')
})

test('빈 대각선: 레이어 하나라도 SW가 없으면 SE를 반전, 다 있으면 그대로', () => {
  const body = { file: '', rows: { 'idle-SE': 0, 'idle-SW': 1 }, frames: {} }
  const top = { file: '', rows: { 'idle-SE': 0 }, frames: {} }
  assert.deepEqual(sourceDir([body], 'idle', 'SW'), { dir: 'SW', flip: false })
  assert.deepEqual(sourceDir([body, top], 'idle', 'SW'), { dir: 'SE', flip: true })
  assert.deepEqual(sourceDir([body, top], 'idle', 'SE'), { dir: 'SE', flip: false })
  assert.equal(sourceDir([body], 'walk', 'NE'), null)
})

test('반전은 캔버스 가운데 기준 — 발 가운데(x 35↔36)가 그대로', () => {
  const sheet = new Cv(PL_SIZE * 2, PL_SIZE)
  sheet.write(10 * sheet.w + PL_SIZE + 30, [...RED])
  const out = cutFrame(sheet, 0, 1, true)
  assert.ok(out.has(10 * PL_SIZE + 41))
})

test('겹치는 순서: 몸 → 신발 → 하의 → 상의 → 머리 → 모자(쓸 때만)', () => {
  const look = plLookFromChoice({ ...choiceOf(0), gender: 1, head: 1 })
  const ids = layerIdsOf(look)
  assert.equal(ids[0], 'base')
  assert.deepEqual(ids.slice(1).map((id) => id.split('-')[0]), ['shoes', 'bottoms', 'top', 'hair', 'head'])
  assert.equal(layerIdsOf({ ...look, parts: { ...look.parts, head: null } }).length, 5)
  // 위 레이어가 아래를 덮는다
  const meta = { file: '', rows: { 'idle-SE': 0 }, frames: { 'idle-SE': 1 } }
  const a = new Cv(PL_SIZE, PL_SIZE)
  const b = new Cv(PL_SIZE, PL_SIZE)
  a.write(0, [...RED])
  b.write(0, [...BLUE])
  const out = composeFrame([meta, meta], [a, b], ['base', 'x'], look, { anim: 'idle', frame: 0 }, 'SE')!
  assert.deepEqual(out.read(0), [...BLUE])
})

test('색 입히기: 고른 색을 원본 명암대로, 외곽선은 그대로 · 피부는 살구빛만(속옷·눈은 그대로)', () => {
  const cv = new Cv(3, 1)
  cv.write(0, [10, 10, 10, 255])
  cv.write(1, [100, 60, 40, 255])
  cv.write(2, [50, 30, 20, 255])
  const out = recolor(cv, 'hair', 0.299 * 100 + 0.587 * 60 + 0.114 * 40, '#e0b050')
  assert.deepEqual(out.read(0), [10, 10, 10, 255])
  assert.deepEqual(out.read(1), [0xe0, 0xb0, 0x50, 255])
  assert.ok(out.read(2)[0] < 0xe0 && out.read(2)[0] > 80, '어두운 픽셀은 고른 색의 그늘로')
  const body = new Cv(2, 1)
  body.write(0, [249, 190, 149, 255])
  body.write(1, [158, 169, 179, 255])
  const skin = recolor(body, 'skin', 0.299 * 249 + 0.587 * 190 + 0.114 * 149, '#8a5a3a')
  assert.deepEqual(skin.read(0).slice(0, 3), [0x8a, 0x5a, 0x3a])
  assert.deepEqual(skin.read(1), [158, 169, 179, 255])
})

test('꾸미기 번호: 넣은 그대로 읽힌다 · 예전 번호와 겹치지 않는다 · 원격으로 보내도 그대로', () => {
  let seed = 3
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 200; i++) {
    const c = randomChoice('', rand)
    const n = encodeChoice(c)
    assert.ok(isChoiceAvatar(n) && n < AVATAR_LIMIT)
    assert.deepEqual(decodeChoice(n), c)
    assert.deepEqual(choiceOf(n), c)
    assert.equal(canonicalAvatar(n), n)
    // 예전 그림용으로 읽어도 머리색·피부는 같다
    assert.equal(decodeLook(n).hairColor, c.hairColor)
    assert.equal(decodeLook(n).skin, c.skin)
  }
})

test('머리색·피부만 바꾸면 옷은 그대로, 고른 색이 그대로 들어간다 (피부를 바꿔 신발이 바뀌지 않는다)', () => {
  const c = choiceOf(encodeChoice({ gender: 0, hair: 2, hairColor: 0, skin: 0, top: 1, bottoms: 3, shoes: 2, head: 0, topColor: 0, bottomsColor: 0, shoesColor: 0, headColor: 0 }))
  const a = plLookFromChoice(c)
  for (let skin = 0; skin < SKINS.length; skin++)
    for (let hairColor = 0; hairColor < HAIR_COLORS.length; hairColor++) {
      const b = plLookFromChoice({ ...c, skin, hairColor })
      assert.deepEqual(b.parts, a.parts)
      assert.equal(b.colors.skin, SKINS[skin])
      assert.equal(b.colors.hair, HAIR_COLORS[hairColor][0])
    }
  // 남자에게 없는 5번째 윗옷을 고른 채 성별을 바꾸면 첫 번째로
  assert.equal(fitChoice({ ...c, gender: 1, top: 4 }).top, 0)
})

test('머리 모양으로 성별, 고른 파츠는 모두 manifest에 있고 모든 동작에 쓸 수 있다', () => {
  const g = manifest.genders as Record<string, { slots: Record<string, string[]> }>
  for (let style = 0; style < HAIR_STYLES.length; style++)
    for (let n = 0; n < 60; n++) {
      const look: Look = { ...decodeLook(LEGACY_AVATARS + n * 7919), hairStyle: style }
      const pl = plLookFromChoice(choiceOf(encodeLookForTest(look)))
      assert.equal(pl.gender, [1, 2, 3].includes(style) ? 'female' : 'male')
      for (const [slot, id] of Object.entries(pl.parts)) if (id) assert.ok(g[pl.gender].slots[slot].includes(id), `${pl.gender} ${slot} ${id}`)
    }
})

test('예전 번호를 옮겨도 생김새가 다르다 (예전 아바타 24개는 서로 다르다)', () => {
  const seen = new Set<string>()
  for (let n = 0; n < LEGACY_AVATARS; n++) seen.add(JSON.stringify(plLookFromChoice(choiceOf(n))))
  assert.equal(seen.size, LEGACY_AVATARS)
})

test('머리 그림: 앉기·대기 반복 장에 좌우 뒤집힌 장이 없다 (옆 장보다 뒤집은 옆 장과 더 겹치면 불량)', () => {
  const S = PL_SIZE
  // 장 하나의 알파>0 점 목록 + 칸 마스크 (flip이면 좌우 뒤집어서)
  const cut = (cv: Cv, row: number, i: number, flip: boolean) => {
    const mask = new Uint8Array(S * S)
    const pts: number[] = []
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++)
        if (cv.px[((row * S + y) * cv.w + i * S + x) * 4 + 3] > 0) {
          const p = y * S + (flip ? S - 1 - x : x)
          mask[p] = 1
          pts.push(p)
        }
    return { mask, pts }
  }
  // 겹침(IoU) 최대값 — b를 -3..3 픽셀 밀어 보며
  const iou = (a: ReturnType<typeof cut>, b: ReturnType<typeof cut>) => {
    let best = 0
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        let inter = 0
        for (const p of a.pts) inter += b.mask[((Math.floor(p / S) - dy + S) % S) * S + ((p % S) - dx + S) % S]
        best = Math.max(best, inter / (a.pts.length + b.pts.length - inter))
      }
    return best
  }
  const bad: string[] = []
  for (const [g, gd] of Object.entries(manifest.genders))
    for (const [id, l] of Object.entries(gd.layers as Record<string, { file: string; rows: Record<string, number>; frames: Record<string, number> }>)) {
      if (!id.startsWith('hair-')) continue
      const cv = readPng(new URL(`../src/renderer/map/iso/pixellab/${l.file}`, import.meta.url))
      for (const [key, row] of Object.entries(l.rows)) {
        if (!/^(sit|idle)-/.test(key)) continue
        const n = l.frames[key]
        const fr = Array.from({ length: n }, (_, i) => cut(cv, row, i, false))
        const mr = Array.from({ length: n }, (_, i) => cut(cv, row, i, true))
        for (let i = 0; i < n; i++) {
          if (fr[i].pts.length < 5) continue
          const others = [...Array(n).keys()].filter((j) => j !== i && fr[j].pts.length >= 5)
          if (!others.length) continue
          const same = Math.max(...others.map((j) => iou(fr[i], fr[j])))
          const mir = Math.max(...others.map((j) => iou(fr[i], mr[j])))
          if (mir > same + 0.05) bad.push(`${g} ${id} ${key} ${i}번 장 (옆 장 ${same.toFixed(2)} < 뒤집은 옆 장 ${mir.toFixed(2)})`)
        }
      }
    }
  assert.deepEqual(bad, [])
})

test('공용 파츠 목록 = manifest slots (그림 다시 묶으면 같이 고친다)', () => {
  for (const [g, meta] of Object.entries(manifest.genders)) assert.deepEqual(PL_SLOTS[g as 'female' | 'male'], meta.slots)
})

test('시작 때 옮기기: 모두 새 번호로(보이는 모습 그대로), 겹치면 뒤에 온 직원만 다른 옷차림 → 두 번째엔 바뀌는 것 없음', () => {
  const staff = [0, 0, 0, 1, 1, 0, 0, 0, 3, 3, 5, 5].map((avatar, i) => ({ id: `s${i}`, role: '', avatar }))
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const changes = new Map(migrateAvatars(staff, rand))
  assert.ok([...changes.values()].every(isChoiceAvatar))
  assert.equal(plSignature(changes.get('s0')!), plSignature(0))
  assert.equal(plSignature(changes.get('s3')!), plSignature(1))
  const sigs = staff.map((s) => plSignature(changes.get(s.id) ?? s.avatar))
  assert.equal(new Set(sigs).size, staff.length)
  assert.deepEqual(migrateAvatars(staff.map((s) => ({ ...s, avatar: changes.get(s.id) ?? s.avatar }))), [])
})

test('옷 색: 주된 색만 바뀌고 외곽선·흰 셔츠·빨간 넥타이는 그대로, 그늘은 고른 색의 그늘로', () => {
  const cv = new Cv(6, 1)
  const navy = [0x1b, 0x29, 0x48, 255]
  ;[navy, navy, [0x10, 0x17, 0x31, 255], [0x02, 0x06, 0x0f, 255], [0xee, 0xf6, 0xf9, 255], [0xc0, 0x20, 0x20, 255]].forEach((px, i) => cv.write(i, px))
  const main = mainColor(cv, 'cloth')
  assert.deepEqual([...main], navy.slice(0, 3))
  const out = recolor(cv, 'cloth', refLum(cv, 'cloth'), '#c4443a', main)
  assert.deepEqual(out.read(0).slice(0, 3), [0xc4, 0x44, 0x3a])
  assert.ok(out.read(2)[0] > out.read(2)[2] && out.read(2)[0] < 0xc4, '짙은 그늘은 빨강의 그늘로')
  for (const i of [3, 4, 5]) assert.deepEqual(out.read(i), cv.read(i))
})

test('옷 색 번호: 전에 만든 번호는 "원래 색"으로 그대로 · 색을 넣어도 원격 규격(INT32) 안 · 고른 색이 그림 색으로', () => {
  assert.ok(AVATAR_LIMIT - 1 <= 2 ** 31 - 1)
  const old = CHOICE_BASE + 12345
  const c = decodeChoice(old)
  assert.deepEqual([c.topColor, c.bottomsColor, c.shoesColor, c.headColor], [0, 0, 0, 0])
  assert.equal(encodeChoice(c), old)
  const pl = plLookFromChoice(c)
  assert.deepEqual([pl.colors.top, pl.colors.bottoms, pl.colors.shoes, pl.colors.head], [null, null, null, null])
  const colored = { ...c, topColor: CLOTH_COLORS.length, bottomsColor: 1, shoesColor: 2, headColor: 3 }
  const n = encodeChoice(colored)
  assert.ok(isChoiceAvatar(n) && n < AVATAR_LIMIT)
  assert.deepEqual(decodeChoice(n), colored)
  const b = plLookFromChoice(colored)
  assert.deepEqual([b.colors.top, b.colors.bottoms, b.colors.shoes, b.colors.head], [CLOTH_COLORS.at(-1), CLOTH_COLORS[0], CLOTH_COLORS[1], CLOTH_COLORS[2]])
  assert.deepEqual(b.parts, pl.parts)
})

// ── 몸동작 6종 (2026-12-14) ──
const motionSheets = new Map<string, Cv | null>()
const motionSheetOf = (file: string) => {
  const url = new URL(`../src/renderer/map/iso/pixellab/${file}`, import.meta.url)
  if (!motionSheets.has(file)) motionSheets.set(file, fs.existsSync(url) ? readPng(url) : null)
  return motionSheets.get(file)!
}
const sameCell = (a: Cv, b: Cv) => a.px.every((v, i) => v === b.px[i])
const sameRows = (a: Cv, b: Cv, from: number, to: number) => a.px.slice(from * PL_SIZE * 4, to * PL_SIZE * 4).every((v, i) => v === b.px[from * PL_SIZE * 4 + i])
const cellOf = (look: PlLook, f: PlFrame, dir: PlDir) => plCellFrom(look, f, dir, motionSheetOf)!
const MALE = plLookFromChoice({ ...choiceOf(0), gender: 1 })
/** 시험 조합: 남자 몸 + 윗옷 + 머리 (topHex = 윗옷 색, null이면 그림 원래 색) */
const lookWith = (top: string, hair = 'hair-1', topHex: string | null = null): PlLook => ({ ...MALE, parts: { ...MALE.parts, top, hair }, colors: { ...MALE.colors, top: topHex } })
const RED_HEX = CLOTH_COLORS[5]
/** 합본 시험 조합 3개 — 후드티(긴 소매)·하와이안(짧은 소매)·하와이안 빨강+다른 머리 (구조-확정.md 5절) */
const COMBOS = [lookWith('top-9'), lookWith('top-13'), lookWith('top-13', 'hair-3', RED_HEX)]
const ALL_DIRS = ['SE', 'SW', 'NW', 'NE'] as const
const seamOf = (dir: PlDir) => UPPER_SEAM.male![motionSourceDir(dir).dir as 'SE' | 'NW']
const stillOf = (look: PlLook, dir: PlDir) => cellOf(look, MOTION_BASE.raise, dir)
/** 머리·모자를 뺀 바탕 자세 — 머리카락은 원래 어깨를 덮기도 해서(hair-3) 어깨·가림 검사는 몸만 본다 */
const bareStillOf = (look: PlLook, dir: PlDir) => stillOf({ ...look, parts: { ...look.parts, hair: null, head: null } }, dir)
/** 합본 한 칸 (색 입힌 것, 끼우기 전) */
const rawUpper = (look: PlLook, frame: number, dir: PlDir) => {
  const src = motionSourceDir(dir)
  const file = upperFileOf(look.gender, look.parts.top!)
  const layer = (id: string) => motionSheetOf((manifest.genders as Record<string, { layers: Record<string, { file: string }> }>)[look.gender].layers[id].file)
  return upperCell(motionSheetOf(file)!, motionSheetOf(upperSkinFileOf(look.gender, look.parts.top!))!, motionSheetOf(upperPantsFileOf(look.gender, look.parts.top!)), src.dir === 'SE' ? 0 : 1, frame, src.flip, look, layer(look.parts.top!), layer('base')!, layer(look.parts.bottoms!))
}
/** 손 = 바탕 자세에 없던 점(다리 고정 줄 위) 중 가장 높은 줄, 그 줄 점들의 x 평균 — pixellab-upper-pack.py hand_of와 같은 정의 */
const handOf = (cell: Cv, still: Cv, leg: number) => {
  for (let y = 0; y < leg; y++) {
    const xs: number[] = []
    for (let x = 0; x < PL_SIZE; x++) if (cell.has(y * PL_SIZE + x) && !still.has(y * PL_SIZE + x)) xs.push(x)
    if (xs.length) return [Math.round(xs.reduce((a, b) => a + b) / xs.length), y]
  }
  return null
}
const xRange = (c: Cv, y: number) => {
  const xs = [...Array(PL_SIZE).keys()].filter((x) => c.has(y * PL_SIZE + x))
  return xs.length ? [xs[0], xs.at(-1)!] : null
}

test('합본 시트: 윗옷마다 옷·피부·바지 세 장, 행 = 동작 × 앞·뒤, 열 = 1~4번 장 · 시험 조합은 손 들기 앞·뒤가 있다', () => {
  for (const look of COMBOS) {
    assert.ok(hasUpper('male', look.parts.top, 'raise-SE') && hasUpper('male', look.parts.top, 'raise-NW'), look.parts.top!)
    for (const file of [upperFileOf('male', look.parts.top!), upperSkinFileOf('male', look.parts.top!), upperPantsFileOf('male', look.parts.top!)]) {
      const sheet = motionSheetOf(file)!
      assert.deepEqual([sheet.w, sheet.h], [PL_SIZE * (MOTION_FRAMES - 1), PL_SIZE * PL_MOTIONS.length * 2], file)
    }
  }
})

test('검사 1 · 0번 장 = 바탕 자세(가만히 앉은 장), 점 단위로 같다 · 1~4번은 움직인다', () => {
  for (const look of COMBOS)
    for (const dir of ALL_DIRS) {
      assert.ok(sameCell(cellOf(look, { anim: 'raise', frame: 0 }, dir), stillOf(look, dir)), `${look.parts.top} ${dir}`)
      assert.ok(!sameCell(cellOf(look, { anim: 'raise', frame: 2 }, dir), stillOf(look, dir)), `${look.parts.top} ${dir} 2번 장`)
    }
})

test('검사 2 · 다리 고정 줄(↘ 49 · ↖ 47)부터 아래는 1~4번 장도 바탕 자세와 같다', () => {
  for (const look of COMBOS)
    for (const dir of ALL_DIRS)
      for (let f = 1; f < MOTION_FRAMES; f++) assert.ok(sameRows(cellOf(look, { anim: 'raise', frame: f }, dir), stillOf(look, dir), seamOf(dir).leg, PL_SIZE), `${look.parts.top} ${dir} ${f}`)
})

test('검사 3 · 목선·목선+1줄에서 합본 어깨 가로 범위와 바탕 자세 차이 ≤ 2점 (목선 위는 앱이 바탕 자세를 그림(stitchUpper) · 든 팔이 어깨 밖으로 지나가는 쪽 끝은 팔이라 빼고, 팔은 검사 7이 본다)', () => {
  const arms = ARMS as Record<string, number[][]>
  for (const look of COMBOS)
    for (const dir of ['SE', 'NW'] as const)
      for (let f = 1; f < MOTION_FRAMES; f++) {
        const up = rawUpper(look, f, dir)
        const still = bareStillOf(look, dir)
        const handX = arms[`raise-${dir}`][f - 1][0]
        for (const y of [seamOf(dir).neck, seamOf(dir).neck + 1]) {
          const [a, b] = [xRange(up, y), xRange(still, y)]
          assert.ok(a && b, `${look.parts.top} ${dir} ${f} 줄 ${y}: 빈 줄`)
          const left = handX < b[0] || Math.abs(a[0] - b[0]) <= 2
          const right = handX > b[1] || Math.abs(a[1] - b[1]) <= 2
          assert.ok(left && right, `${look.parts.top} ${dir} ${f} 줄 ${y}: 합본 ${a} 바탕 ${b}`)
        }
      }
})

test('검사 3-1 · 이음매: 합성 결과의 목선-1줄 점은 바탕 자세와 같다 (바탕이 빈 자리에 들어온 든 팔·손만 합본 점)', () => {
  for (const look of COMBOS)
    for (const dir of ALL_DIRS)
      for (let f = 1; f < MOTION_FRAMES; f++) {
        const out = cellOf(look, { anim: 'raise', frame: f }, dir)
        const still = stillOf(look, dir)
        const up = rawUpper(look, f, dir)
        const y = seamOf(dir).neck - 1
        for (let x = 0; x < PL_SIZE; x++) {
          const i = y * PL_SIZE + x
          const where = `${look.parts.top} ${dir} ${f} (${x}, ${y})`
          if (still.has(i)) assert.ok(out.has(i) && out.read(i).every((v, c) => v === still.read(i)[c]), `${where}: 바탕 자세와 다름`)
          else if (out.has(i)) assert.ok(up.has(i) && out.read(i).every((v, c) => v === up.read(i)[c]), `${where}: 바탕도 합본도 아닌 점`)
        }
      }
})

test('검사 4 · 합본 점(목선~다리 고정 줄) 95% 이상이 합성 결과에 그대로 보인다 — 다른 층에 가려지지 않음 (바탕 자세에서도 머리카락이 덮는 점은 뺌)', () => {
  for (const look of COMBOS)
    for (const dir of ['SE', 'NW'] as const)
      for (let f = 1; f < MOTION_FRAMES; f++) {
        const up = rawUpper(look, f, dir)
        const out = cellOf(look, { anim: 'raise', frame: f }, dir)
        const [still, bare] = [stillOf(look, dir), bareStillOf(look, dir)]
        const hairAt = (i: number) => still.has(i) && still.read(i).some((v, c) => v !== bare.read(i)[c])
        let all = 0
        let seen = 0
        for (let i = seamOf(dir).neck * PL_SIZE; i < seamOf(dir).leg * PL_SIZE; i++)
          if (up.has(i) && !hairAt(i)) {
            all++
            if (up.read(i).every((v, c) => v === out.read(i)[c])) seen++
          }
        assert.ok(all > 0 && seen / all >= 0.95, `${look.parts.top} ${dir} ${f}: ${seen}/${all}`)
      }
})

test('검사 5 · 합본이 없는 조합(남자 다른 윗옷, 여자 전원)은 손 들기 장도 바탕 자세 그대로', () => {
  const female = plLookFromChoice({ ...choiceOf(0), gender: 0 })
  const looks = [lookWith('top-7'), lookWith('top-11'), female]
  for (const look of looks) {
    assert.ok(!hasUpper(look.gender, look.parts.top, 'raise-SE'), `${look.gender} ${look.parts.top}`)
    for (const dir of ALL_DIRS) for (let f = 0; f < MOTION_FRAMES; f++) assert.ok(sameCell(cellOf(look, { anim: 'raise', frame: f }, dir), stillOf(look, dir)), `${look.gender} ${look.parts.top} ${dir} ${f}`)
  }
})

test('검사 6 · 하와이안을 빨강으로: 옷 점은 빨강, 손·팔뚝(피부 점)은 피부색 그대로', () => {
  const plain = lookWith('top-13')
  const red = lookWith('top-13', 'hair-1', RED_HEX)
  const skin = motionSheetOf(upperSkinFileOf('male', 'top-13'))!
  for (const dir of ['SE', 'NW'] as const)
    for (let f = 1; f < MOTION_FRAMES; f++) {
      const [a, b] = [rawUpper(plain, f, dir), rawUpper(red, f, dir)]
      const skinAt = cutFrame(skin, dir === 'SE' ? 0 : 1, f - 1, false)
      let skinPx = 0
      let reddened = 0
      for (let i = 0; i < PL_SIZE * PL_SIZE; i++) {
        if (skinAt.has(i)) {
          skinPx++
          assert.deepEqual(b.read(i), a.read(i), `${dir} ${f} 피부 점 ${i}`)
        } else if (b.has(i) && b.read(i).some((v, c) => v !== a.read(i)[c])) {
          const [r, g, bl] = b.read(i)
          assert.ok(r > g && r > bl, `${dir} ${f} 옷 점 ${i}는 빨강 계열 ${b.read(i)}`)
          reddened++
        }
      }
      assert.ok(skinPx > 0 && reddened > 20, `${dir} ${f}: 피부 ${skinPx} · 빨강으로 바뀐 옷 ${reddened}`)
    }
})

/** 손을 머리 위로 든 장 — 1·4번 장은 손이 목선 아래(몸 앞)라 arms.json 좌표가 손이 아니라 합본의 덧머리 테두리를 가리킨다(검사 12가 그 자리를 본다) */
const RAISED_FRAMES = [2, 3]

test('검사 7 · 두 윗옷의 손 좌표가 arms.json(안내 그림)과 2점 안 — 손을 머리 위로 든 2·3번 장', () => {
  const arms = ARMS as Record<string, number[][]>
  for (const look of COMBOS.slice(0, 2))
    for (const dir of ['SE', 'NW'] as const)
      for (const f of RAISED_FRAMES) {
        const hand = handOf(cellOf(look, { anim: 'raise', frame: f }, dir), stillOf(look, dir), seamOf(dir).leg)
        const want = arms[`raise-${dir}`][f - 1]
        assert.ok(hand && Math.abs(hand[0] - want[0]) <= 2 && Math.abs(hand[1] - want[1]) <= 2, `${look.parts.top} ${dir} ${f}: 손 ${hand} 기준 ${want}`)
      }
})

/** 바지 판 한 칸 (색 입히기 전, 시트 남색) — 몸동작 방향대로 잘라 뒤집음 */
const pantsAt = (look: PlLook, frame: number, dir: PlDir) => {
  const src = motionSourceDir(dir)
  return cutFrame(motionSheetOf(upperPantsFileOf(look.gender, look.parts.top!))!, src.dir === 'SE' ? 0 : 1, frame - 1, src.flip)
}
const lumOf = (p: readonly number[]) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]
const chromaOf = (p: readonly number[]) => {
  const s = p[0] + p[1] + p[2] || 1
  return [p[0] / s, p[1] / s]
}
const nearChroma = (p: readonly number[], q: readonly number[]) => {
  const [a, b] = [chromaOf(p), chromaOf(q)]
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.09
}
const bottomsMain = (id: string) => mainColor(motionSheetOf((manifest.genders.male.layers as Record<string, { file: string }>)[id].file)!, 'cloth')
/** 시트 바지의 남색 (외곽선처럼 아주 짙은 색은 뺌 — 색을 바꾸지 않는 점) */
const NAVY = (() => {
  const set = new Set<string>()
  for (const top of ['top-9', 'top-13']) {
    const sheet = motionSheetOf(upperPantsFileOf('male', top))!
    for (let i = 0; i < sheet.w * sheet.h; i++) if (sheet.has(i) && lumOf(sheet.read(i)) >= 18) set.add(sheet.read(i).slice(0, 3).join(','))
  }
  return set
})()
const lookPants = (top: string, bottoms: string, bottomsHex: string | null = null): PlLook => ({ ...lookWith(top), parts: { ...lookWith(top).parts, bottoms }, colors: { ...lookWith(top).colors, bottoms: bottomsHex } })

test('검사 8 · 바지 4종(남색 아닌 회색 10번·베이지 14번 포함): 1~4번 장 바지 점이 모두 그 직원 바지 색 계열, 구멍 없음, 회색·베이지는 시트 남색 0개', () => {
  assert.ok(NAVY.size >= 4, `시트 남색 ${NAVY.size}가지`)
  for (const bottoms of ['bottoms-8', 'bottoms-10', 'bottoms-12', 'bottoms-14']) {
    const own = bottomsMain(bottoms)
    const navyBottoms = nearChroma(own, [53, 70, 102])
    for (const top of ['top-9', 'top-13'])
      for (const dir of ALL_DIRS)
        for (let f = 1; f < MOTION_FRAMES; f++) {
          const look = lookPants(top, bottoms)
          const out = cellOf(look, { anim: 'raise', frame: f }, dir)
          const plate = pantsAt(look, f, dir)
          const { neck, leg } = seamOf(dir)
          let n = 0
          for (let i = neck * PL_SIZE; i < leg * PL_SIZE; i++) {
            if (!plate.has(i) || lumOf(plate.read(i)) < 18) continue
            n++
            assert.ok(out.has(i), `${bottoms} ${top} ${dir} ${f}: 바지 점 ${i} 구멍`)
            assert.ok(nearChroma(out.read(i), own), `${bottoms} ${top} ${dir} ${f}: 바지 점 ${i} ${out.read(i)} ≠ 자기 바지 ${own}`)
          }
          assert.ok(n > 20, `${bottoms} ${top} ${dir} ${f}: 바지 점 ${n}`)
          if (navyBottoms) continue
          let navy = 0
          for (let i = neck * PL_SIZE; i < leg * PL_SIZE; i++) if (out.has(i) && NAVY.has(out.read(i).slice(0, 3).join(','))) navy++
          assert.equal(navy, 0, `${bottoms} ${top} ${dir} ${f}: 남색 점 ${navy}`)
        }
  }
})

test('검사 9 · 바지를 빨강으로: 바지 점은 빨강, 윗옷·피부 점은 그대로', () => {
  for (const top of ['top-9', 'top-13'])
    for (const dir of ['SE', 'NW'] as const)
      for (let f = 1; f < MOTION_FRAMES; f++) {
        const [a, b] = [rawUpper(lookPants(top, 'bottoms-10'), f, dir), rawUpper(lookPants(top, 'bottoms-10', RED_HEX), f, dir)]
        const plate = pantsAt(lookPants(top, 'bottoms-10'), f, dir)
        let red = 0
        for (let i = 0; i < PL_SIZE * PL_SIZE; i++) {
          if (!plate.has(i)) assert.deepEqual(b.read(i), a.read(i), `${top} ${dir} ${f} 바지 아닌 점 ${i}`)
          else if (lumOf(plate.read(i)) >= 18) {
            const [r, g, bl] = b.read(i)
            assert.ok(r > g && r > bl, `${top} ${dir} ${f} 바지 점 ${i} ${b.read(i)}`)
            red++
          }
        }
        assert.ok(red > 20, `${top} ${dir} ${f}: 빨강 ${red}`)
      }
})

test('검사 10 · 판 나누기: 옷·피부·바지 세 장은 서로 겹치지 않고, 합치면 out-pal 원본 그림과 점 단위로 같다', () => {
  const pal = new URL('../../docs/design-refresh/renewal/office-life/pixellab-motions/test-raise/out-pal/', import.meta.url)
  for (const top of ['top-9', 'top-13']) {
    const plates = [upperFileOf, upperSkinFileOf, upperPantsFileOf].map((fn) => motionSheetOf(fn('male', top))!)
    for (const [di, dir] of (['SE', 'NW'] as const).entries())
      for (let f = 1; f < MOTION_FRAMES; f++) {
        const src = readPng(new URL(`male-${top}/raise-${dir}-0${f}.png`, pal))
        const cells = plates.map((p) => cutFrame(p, di, f - 1, false))
        for (let i = 0; i < PL_SIZE * PL_SIZE; i++) {
          const on = cells.filter((c) => c.has(i))
          assert.ok(on.length === (src.has(i) ? 1 : 0), `${top} ${dir} ${f} 점 ${i}: ${on.length}장`)
          if (on.length) assert.deepEqual(on[0].read(i), src.read(i), `${top} ${dir} ${f} 점 ${i}`)
        }
      }
  }
})

/** 손 들기 칸의 든 팔·손 덩어리 (검사 12) — 2·3번 장은 arms.json 손 좌표에서 시작해(1·4번 장은 목선 위에 팔이 없어 빈 덩어리), 바탕 자세가 빈 목선 위 점 중 외곽선(색 입히기 전 옷 판에서 아주 짙은 점)이 아닌 점끼리 8방향(가로 외곽선 한 줄은 위아래로 건너)으로 잇고, 그 둘레 외곽선을 붙인다 */
const armBlobOf = (look: PlLook, frame: number, dir: PlDir, cell: Cv, still: Cv) => {
  const src = motionSourceDir(dir)
  const line = cutFrame(motionSheetOf(upperFileOf(look.gender, look.parts.top!))!, src.dir === 'SE' ? 0 : 1, frame - 1, src.flip)
  const { neck } = seamOf(dir)
  const isNew = (x: number, y: number) => x >= 0 && x < PL_SIZE && y >= 0 && y < neck && cell.has(y * PL_SIZE + x) && !still.has(y * PL_SIZE + x)
  const isLine = (i: number) => line.has(i) && lumOf(line.read(i)) < 25
  const [hx0, hy] = (ARMS as Record<string, number[][]>)[`raise-${src.dir}`][frame - 1]
  const hx = src.flip ? PL_SIZE - 1 - hx0 : hx0
  const blob = new Set<number>()
  let seed = -1
  if (RAISED_FRAMES.includes(frame)) for (let d = 0; d <= 3 && seed < 0; d++)
    for (let y = hy - d; y <= hy + d && seed < 0; y++)
      for (let x = hx - d; x <= hx + d && seed < 0; x++) if (isNew(x, y) && !isLine(y * PL_SIZE + x)) seed = y * PL_SIZE + x
  const todo = seed < 0 ? [] : [seed]
  if (seed >= 0) blob.add(seed)
  while (todo.length) {
    const i = todo.pop()!
    const [x0, y0] = [i % PL_SIZE, Math.floor(i / PL_SIZE)]
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const [x, y] = [x0 + dx, y0 + dy]
        const j = y * PL_SIZE + x
        // 바로 옆 점, 또는 가로 외곽선 한 줄(소맷부리) 건너 위아래 점
        const near = Math.abs(dy) <= 1 || isLine((y0 + dy / 2) * PL_SIZE + x0)
        if (near && isNew(x, y) && !isLine(j) && !blob.has(j)) blob.add(j), todo.push(j)
      }
  }
  const edge = new Set(blob)
  for (const i of blob)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const [x, y] = [(i % PL_SIZE) + dx, Math.floor(i / PL_SIZE) + dy]
        if (isNew(x, y) && isLine(y * PL_SIZE + x)) edge.add(y * PL_SIZE + x)
      }
  return edge
}

test('검사 11 · 뒷모습(↖·↗) 1~4번 장: 등에 내려온 머리카락(바탕 몸 위의 머리 점)이 합성 결과에도 그대로 — 셔츠가 머리를 덮지 않는다', () => {
  let checked = 0
  for (const look of COMBOS)
    for (const dir of ['NW', 'NE'] as const) {
      const [still, bare] = [stillOf(look, dir), bareStillOf(look, dir)]
      for (let f = 1; f < MOTION_FRAMES; f++) {
        const out = cellOf(look, { anim: 'raise', frame: f }, dir)
        // 든 팔이 지나가는 자리(바탕 몸 밖, 머리 위로 그림)는 바탕 몸 점이 아니라 여기서 저절로 빠진다
        let lost = 0
        for (let i = 0; i < PL_SIZE * PL_SIZE; i++) {
          if (!bare.has(i) || !still.has(i) || still.read(i).every((v, c) => v === bare.read(i)[c])) continue
          checked++
          if (!out.read(i).every((v, c) => v === still.read(i)[c])) lost++
        }
        assert.equal(lost, 0, `${look.parts.top} ${look.parts.hair} ${dir} ${f}: 머리 점 ${lost}개가 덮임`)
      }
    }
  assert.ok(checked > 0, '긴 머리 조합에 등 머리카락 점이 있어야 한다')
})

test('검사 12 · 덧머리 없음: 48칸(조합 3 × 네 방향 × 1~4번 장) 모두 바탕 머리 윤곽 밖 2줄 안에 든 팔·손 덩어리가 아닌 새 점 = 0개', () => {
  for (const look of COMBOS)
    for (const dir of ALL_DIRS)
      for (let f = 1; f < MOTION_FRAMES; f++) {
        const out = cellOf(look, { anim: 'raise', frame: f }, dir)
        const still = stillOf(look, dir)
        const blob = armBlobOf(look, f, dir, out, still)
        const { neck } = seamOf(dir)
        const nearHead = (x: number, y: number) => {
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++) {
              const [sx, sy] = [x + dx, y + dy]
              if (sx >= 0 && sx < PL_SIZE && sy >= 0 && sy < neck && still.has(sy * PL_SIZE + sx)) return true
            }
          return false
        }
        if (RAISED_FRAMES.includes(f)) assert.ok(blob.size > 0, `${look.parts.top} ${dir} ${f}: 든 팔이 없음`)
        const extra: string[] = []
        for (let y = 0; y < neck; y++)
          for (let x = 0; x < PL_SIZE; x++) {
            const i = y * PL_SIZE + x
            if (out.has(i) && !still.has(i) && !blob.has(i) && nearHead(x, y)) extra.push(`${x},${y}`)
          }
        assert.equal(extra.length, 0, `${look.parts.top} ${look.parts.hair} ${dir} ${f}: 덧머리 점 ${extra.slice(0, 8).join(' ')}`)
      }
})

test('몸동작 방향: 앞(↘·↙)은 앞 그림, 뒤(↖·↗)는 뒤 그림 — 앞을 뒤집어 뒤로 쓰지 않는다', () => {
  assert.deepEqual(motionSourceDir('SE'), { dir: 'SE', flip: false })
  assert.deepEqual(motionSourceDir('SW'), { dir: 'SE', flip: true })
  assert.deepEqual(motionSourceDir('NW'), { dir: 'NW', flip: false })
  assert.deepEqual(motionSourceDir('NE'), { dir: 'NW', flip: true })
  assert.ok(isSittingMotion('raise') && isSittingMotion('scratch') && !isSittingMotion('cheer'))
  const look = COMBOS[0]
  const se = cellOf(look, { anim: 'raise', frame: 2 }, 'SE')
  assert.ok(sameCell(cellOf(look, { anim: 'raise', frame: 2 }, 'SW'), cutFrame(se, 0, 0, true)))
  assert.ok(!sameCell(cellOf(look, { anim: 'raise', frame: 2 }, 'NE'), cutFrame(se, 0, 0, true)))
})

test('몸동작 재생: 반복 동작은 끝없이, 환호·손 흔들기는 한 번 하고 끝', () => {
  for (const m of PL_MOTIONS) assert.ok(MOTION_PLAY[m].frames.every((f) => f >= 0 && f < MOTION_FRAMES), m)
  assert.equal(motionFrameAt('cheer', 0), MOTION_PLAY.cheer.frames[0])
  assert.equal(motionFrameAt('cheer', motionLength('cheer') + 0.01), null)
  assert.equal(motionFrameAt('wave', 99), null)
  for (const m of ['raise', 'scratch', 'coffee', 'book'] as const) assert.notEqual(motionFrameAt(m, 1234.5), null)
  // 커피·책은 꺼내는 장(1·2)을 되풀이하지 않고 마시는·읽는 구간만
  assert.ok(MOTION_PLAY.book.frames.slice(MOTION_PLAY.book.loopFrom).every((f) => f >= 3))
})

test('몸동작 상태: 오류 = 머리 긁기, 결재·확인 대기 = 손 들기, 일하는 중·쉬는 중 = 없음', () => {
  assert.equal(deskMotionOf('error', false), 'scratch')
  assert.equal(deskMotionOf('waiting', false), 'raise')
  assert.equal(deskMotionOf('working', true), 'raise')
  assert.equal(deskMotionOf('working', false), null)
  assert.equal(deskMotionOf('idle', false), null)
  assert.equal(SPOT_MOTION['coffee-machine'], 'coffee')
  assert.equal(SPOT_MOTION.bookshelf, 'book')
  assert.ok(isGreetClose({ x: 1, y: 1 }, { x: 2, y: 2 }) && !isGreetClose({ x: 1, y: 1 }, { x: 3, y: 1 }))
})
