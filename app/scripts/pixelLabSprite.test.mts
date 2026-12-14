// PixelLab 직원 스프라이트 — 상태 → 프레임 · 빈 대각선 반전 · 레이어 순서 · 생김새 배정 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { Cv } from '../src/renderer/map/iso/isoArt.ts'
import { composeFrame, cutFrame, isSittingMotion, layerIdsOf, mainColor, MOTION_BASE, MOTION_FRAMES, motionFileOf, motionSourceDir, PL_MOTIONS, PL_SIZE, plCellFrom, plFrameOf, plKey, plLookFromChoice, recolor, refLum, SIT_LOOP, sourceDir, type PlDir, type PlFrame } from '../src/renderer/map/iso/pixelLabSprite.ts'
import { deskMotionOf, isGreetClose, MOTION_PLAY, motionFrameAt, motionLength, SPOT_MOTION } from '../src/renderer/map/iso/officeMotion.ts'
import manifest from '../src/renderer/map/iso/pixellab/manifest.json' with { type: 'json' }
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
const bottomRow = (c: Cv) => {
  for (let y = PL_SIZE - 1; y >= 0; y--) for (let x = 0; x < PL_SIZE; x++) if (c.has(y * PL_SIZE + x)) return y
  return -1
}
/** 동작 그림이 있는 직원 avatar 전부 (pixellab/motions/{avatar}.png) */
const MOTION_AVATARS = fs.readdirSync(new URL('../src/renderer/map/iso/pixellab/motions/', import.meta.url)).map((f) => Number(f.replace('.png', '')))
const cellOf = (av: number, f: PlFrame, dir: PlDir) => plCellFrom(plLookFromChoice(choiceOf(av)), f, dir, motionSheetOf, av)!

test('몸동작 그림: 직원마다 6동작 × 앞·뒤 × 5장, 첫 장은 그 직원의 바탕 자세(앉기 6 · 대기 0)와 같다', () => {
  assert.ok(MOTION_AVATARS.length >= 2)
  for (const av of MOTION_AVATARS) {
    const sheet = motionSheetOf(motionFileOf(av))!
    assert.deepEqual([sheet.w, sheet.h], [PL_SIZE * MOTION_FRAMES, PL_SIZE * PL_MOTIONS.length * 2], `${av}`)
    for (const m of PL_MOTIONS)
      for (const dir of ['SE', 'NW'] as const) {
        const still = cellOf(av, MOTION_BASE[m], dir)
        assert.ok(sameCell(cellOf(av, { anim: m, frame: 0 }, dir), still), `${av} ${m} ${dir} 0번 장`)
        assert.ok(!sameCell(cellOf(av, { anim: m, frame: 2 }, dir), still), `${av} ${m} ${dir} 2번 장은 움직인다`)
      }
  }
})

test('몸동작 발끝 줄 = 바탕 자세 발끝 줄 (기존 직원과 같은 기준점)', () => {
  for (const av of MOTION_AVATARS)
    for (const m of PL_MOTIONS)
      for (const dir of ['SE', 'NW'] as const) {
        const still = bottomRow(cellOf(av, MOTION_BASE[m], dir))
        for (let f = 1; f < MOTION_FRAMES; f++) assert.equal(bottomRow(cellOf(av, { anim: m, frame: f }, dir)), still, `${av} ${m} ${dir} ${f}`)
      }
})

test('몸동작 그림이 없는 직원(새 직원·모습 바꾼 직원)은 바탕 자세 그대로', () => {
  const av = 3
  assert.ok(!MOTION_AVATARS.includes(av))
  for (const m of PL_MOTIONS) assert.ok(sameCell(cellOf(av, { anim: m, frame: 2 }, 'SE'), cellOf(av, MOTION_BASE[m], 'SE')), m)
})

test('몸동작 방향: 앞(↘·↙)은 앞 그림, 뒤(↖·↗)는 뒤 그림 — 앞을 뒤집어 뒤로 쓰지 않는다', () => {
  assert.deepEqual(motionSourceDir('SE'), { dir: 'SE', flip: false })
  assert.deepEqual(motionSourceDir('SW'), { dir: 'SE', flip: true })
  assert.deepEqual(motionSourceDir('NW'), { dir: 'NW', flip: false })
  assert.deepEqual(motionSourceDir('NE'), { dir: 'NW', flip: true })
  assert.ok(isSittingMotion('raise') && isSittingMotion('scratch') && !isSittingMotion('cheer'))
  const av = MOTION_AVATARS[0]
  const se = cellOf(av, { anim: 'wave', frame: 2 }, 'SE')
  assert.ok(sameCell(cellOf(av, { anim: 'wave', frame: 2 }, 'SW'), cutFrame(se, 0, 0, true)))
  assert.ok(!sameCell(cellOf(av, { anim: 'wave', frame: 2 }, 'NE'), cutFrame(se, 0, 0, true)))
  // 몸동작 텍스처 키는 직원별 (같은 생김새라도 그림이 따로)
  assert.notEqual(plKey({ anim: 'wave', frame: 2 }, 'SE', av), plKey({ anim: 'wave', frame: 2 }, 'SE', av + 1))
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
