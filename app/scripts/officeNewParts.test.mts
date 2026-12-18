// 새 사무실 1단계: 직원 파츠 해금 판정 표 + 옛 생김새 번호 → 새 파츠 변환 (tech-design 4-7, 4-6)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AVATAR_LIMIT, CHOICE_BASE, CLOTH_COLORS, encodeChoice, encodeLook, HAIR_COLORS, LEGACY_AVATARS, PANTS, SKINS, TOP_COLORS, type Choice } from '../src/shared/look.ts'
import { CATALOG } from '../src/shared/officeNew/catalog.ts'
import { canBuyPart, checkLook, isPartAvailable, lookFromAvatar, lookOfStaff, sheetsNeeded } from '../src/shared/officeNew/parts.ts'
import type { LookV2, PartDef } from '../src/shared/officeNew/types.ts'

const part = (acquire: PartDef['acquire'], id = 'p'): PartDef => ({ id, slot: 'head', nameKey: 'k', art: { sheet: 'ribbon', part: 'hat' }, acquire })

test('해금 판정 표: 기본 지급 · 상점 구매 전/후 · 레벨 경계', () => {
  const rows: [string, PartDef['acquire'], string[], number, boolean][] = [
    ['기본 지급', { type: 'default' }, [], 1, true],
    ['상점: 사기 전', { type: 'shop', price: 100 }, [], 20, false],
    ['상점: 산 뒤', { type: 'shop', price: 100 }, ['p'], 1, true],
    ['상점: 다른 것을 삼', { type: 'shop', price: 100 }, ['q'], 20, false],
    ['레벨 8: 레벨 7', { type: 'level', level: 8 }, [], 7, false],
    ['레벨 8: 레벨 8', { type: 'level', level: 8 }, [], 8, true],
    ['레벨 8: 레벨 20', { type: 'level', level: 8 }, [], 20, true],
    ['레벨 해금은 목록에 있어도 레벨로만', { type: 'level', level: 8 }, ['p'], 7, false],
  ]
  for (const [name, acquire, unlockedParts, levelMax, want] of rows) assert.equal(isPartAvailable(part(acquire), { unlockedParts, levelMax }), want, name)
})

test('상점 구매 가능: 안 샀고 최소 레벨 도달한 상점 파츠만', () => {
  const shop = part({ type: 'shop', price: 100, minLevel: 3 })
  assert.equal(canBuyPart(shop, { unlockedParts: [], levelMax: 2 }), false)
  assert.equal(canBuyPart(shop, { unlockedParts: [], levelMax: 3 }), true)
  assert.equal(canBuyPart(shop, { unlockedParts: ['p'], levelMax: 3 }), false)
  assert.equal(canBuyPart(part({ type: 'default' }), { unlockedParts: [], levelMax: 20 }), false)
  assert.equal(canBuyPart(part({ type: 'level', level: 2 }), { unlockedParts: [], levelMax: 20 }), false)
})

const BASE: LookV2 = { parts: { ...CATALOG.lookMap.fallback }, colors: {} }

test('외형 검사: 잠긴 파츠는 거절, 이미 입고 있던 파츠는 유지, 빠진 필수 부위·다른 부위·없는 파츠 거절', () => {
  const ctx = { unlockedParts: [], levelMax: 20 }
  const beret: LookV2 = { ...BASE, parts: { ...BASE.parts, head: 'head_beret' } }
  assert.deepEqual(checkLook(BASE, undefined, ctx), [])
  assert.deepEqual(checkLook(beret, BASE, ctx), [{ slot: 'head', partId: 'head_beret', reason: 'locked' }])
  assert.deepEqual(checkLook(beret, BASE, { unlockedParts: ['head_beret'], levelMax: 1 }), [])
  // 예전에 입은 베레모는 나중에 잠겨도 그대로 둔다(머리색만 바꾸는 경우)
  assert.deepEqual(checkLook({ ...beret, colors: { hair: '#000000' } }, beret, ctx), [])
  const noShoes: LookV2 = { parts: { ...BASE.parts, shoes: undefined }, colors: {} }
  assert.deepEqual(checkLook(noShoes, BASE, ctx), [{ slot: 'shoes', partId: '', reason: 'missing' }])
  assert.deepEqual(checkLook({ parts: { ...BASE.parts, top: 'hair_ribbon' }, colors: {} }, BASE, ctx), [{ slot: 'top', partId: 'hair_ribbon', reason: 'wrongSlot' }])
  assert.deepEqual(checkLook({ parts: { ...BASE.parts, top: 'ghost' }, colors: {} }, BASE, ctx), [{ slot: 'top', partId: 'ghost', reason: 'unknown' }])
})

const ZERO: Choice = { gender: 0, hair: 0, hairColor: 0, skin: 0, top: 0, bottoms: 0, shoes: 0, head: 0, topColor: 0, bottomsColor: 0, shoesColor: 0, headColor: 0 }

test('옛 생김새 변환: 세 구간 모두 기본 지급 파츠로만, 색은 옛 팔레트 값 그대로', () => {
  // 예전 아바타 0~23
  for (let n = 0; n < LEGACY_AVATARS; n++) {
    const l = lookFromAvatar(n)
    assert.deepEqual(checkLook(l, undefined, { unlockedParts: [], levelMax: 1 }), [], `legacy ${n}`)
  }
  // Look 구간: 머리핀(4) → 리본, 베레모(5)는 잠긴 파츠라 비움
  const look = { hairStyle: 3, hairColor: 2, skin: 4, top: 1, topColor: 5, pants: 2, face: 0, head: 4 }
  const a = lookFromAvatar(encodeLook(look))
  assert.equal(a.parts.head, 'head_ribbon')
  assert.deepEqual(a.colors, { hair: HAIR_COLORS[2][0], skin: SKINS[4], top: TOP_COLORS[5][0], bottoms: PANTS[2] })
  assert.equal(lookFromAvatar(encodeLook({ ...look, head: 5 })).parts.head, undefined)
  // PixelLab Choice 구간: 옷 색 0 = 그림 원래 색이라 비움, n이면 CLOTH_COLORS[n-1]
  const c = lookFromAvatar(encodeChoice({ ...ZERO, gender: 1, hair: 4, hairColor: 9, skin: 8, topColor: 3, shoesColor: 9 }))
  assert.deepEqual(c.parts, CATALOG.lookMap.fallback)
  assert.deepEqual(c.colors, { hair: HAIR_COLORS[9][0], skin: SKINS[8], top: CLOTH_COLORS[2], shoes: CLOTH_COLORS[8] })
  // 범위 밖(외부 직원 세션 해시)도 깨지지 않음
  for (const n of [CHOICE_BASE - 1, AVATAR_LIMIT + 12345, 2_000_000_000]) assert.deepEqual(checkLook(lookFromAvatar(n), undefined, { unlockedParts: [], levelMax: 1 }), [], String(n))
})

test('직원 외형: 새로 고른 것이 우선, 없으면 옛 번호 변환', () => {
  const mine: LookV2 = { parts: { ...BASE.parts, head: 'head_beret' }, colors: { hair: '#123456' } }
  assert.equal(lookOfStaff({ id: 's1', avatar: 3 }, { s1: mine }), mine)
  assert.deepEqual(lookOfStaff({ id: 's2', avatar: 3 }, { s1: mine }), lookFromAvatar(3))
})

test('필요한 그림만: 보이는 직원이 입은 파츠의 시트 부위만 고른다', () => {
  const plain = lookFromAvatar(encodeChoice(ZERO))
  assert.deepEqual([...sheetsNeeded([plain])].sort(), ['ribbon/body', 'ribbon/bottoms', 'ribbon/hair', 'ribbon/shoes', 'ribbon/top'])
  const beret: LookV2 = { ...plain, parts: { ...plain.parts, head: 'head_beret' } }
  assert.ok(sheetsNeeded([plain, beret]).has('ribbon/hat'))
  assert.ok(!sheetsNeeded([plain, beret]).has('ribbon/head'))
})

test('필요한 그림만 + 동작 조건: 그 직원이 쓰는 동작의 쪽 파일만, 일어서기는 앉기 쪽 파일, 모자는 쓴 직원이 있을 때만', () => {
  const plain = lookFromAvatar(encodeChoice(ZERO))
  const walker = [...sheetsNeeded([{ look: plain, actions: ['walk', 'idle'] }])].sort()
  assert.deepEqual(walker, ['body', 'bottoms', 'hair', 'shoes', 'top'].flatMap((p) => [`ribbon/${p}@idle`, `ribbon/${p}@walk`]).sort())
  assert.deepEqual([...sheetsNeeded([{ look: plain, actions: ['stand'] }])].sort(), [...sheetsNeeded([{ look: plain, actions: ['sit'] }])].sort())
  assert.ok(![...sheetsNeeded([{ look: plain, actions: ['sit', 'stand', 'work'] }])].some((k) => k.endsWith('@walk') || k.endsWith('@idle')))
  const beret: LookV2 = { ...plain, parts: { ...plain.parts, head: 'head_beret' } }
  const both = sheetsNeeded([{ look: plain, actions: ['walk'] }, { look: beret, actions: ['work'] }])
  assert.ok(both.has('ribbon/hat@work') && !both.has('ribbon/hat@walk'), '모자는 쓴 직원의 동작만')
  assert.ok(![...sheetsNeeded([{ look: plain, actions: ['walk', 'work', 'sit', 'idle'] }])].some((k) => k.startsWith('ribbon/hat')), '아무도 안 쓰면 모자 없음')
})
