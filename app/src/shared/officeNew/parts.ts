// 새 사무실 직원 파츠: 해금 판정 + 옛 생김새 번호 → 새 파츠 변환 (tech-design 4-6 마지막 줄, 4-7)

import { CLOTH_COLORS, decodeChoice, decodeLook, HAIR_COLORS, isChoiceAvatar, PANTS, SKINS, TOP_COLORS } from '../look.ts'
import { CATALOG, type Catalog } from './catalog.ts'
import type { LookV2, PartDef, PartSlot } from './types.ts'

/** 해금 판정에 필요한 회사 상태 — 해금은 회사 단위(모든 직원 공용, 추천안·대표 미확인) */
export interface UnlockCtx {
  unlockedParts: readonly string[]
  /** 지금까지 오른 최고 레벨 (setting 'companyLevelMax') — 레벨은 내려가지 않으므로 level 해금도 사라지지 않는다 */
  levelMax: number
}

/** 판정 한 함수: 상점·꾸미기 메뉴·setLook 검사(PC·휴대폰)가 이것만 본다 */
export function isPartAvailable(part: PartDef, ctx: UnlockCtx): boolean {
  const a = part.acquire
  if (a.type === 'default') return true
  if (a.type === 'shop') return ctx.unlockedParts.includes(part.id)
  return ctx.levelMax >= a.level
}

/** 상점에서 살 수 있나 (아직 안 샀고, 최소 레벨 도달) */
export function canBuyPart(part: PartDef, ctx: UnlockCtx): boolean {
  const a = part.acquire
  return a.type === 'shop' && !ctx.unlockedParts.includes(part.id) && ctx.levelMax >= (a.minLevel ?? 1)
}

export type LookReject = { slot: PartSlot; partId: string; reason: 'unknown' | 'wrongSlot' | 'locked' } | { slot: PartSlot; partId: ''; reason: 'missing' }

/**
 * setLook 검사: 새 외형의 파츠마다 판정. 이미 입고 있던 파츠(prev와 같은 자리·같은 id)는 나중에 잠겨도 그대로 둔다
 * — 허용 목록 검사는 새로 고를 때만(4-7 기존 직원 보호). 빈 배열이면 통과
 */
export function checkLook(next: LookV2, prev: LookV2 | undefined, ctx: UnlockCtx, catalog: Catalog = CATALOG): LookReject[] {
  const out: LookReject[] = []
  for (const slot of catalog.requiredSlots) if (!next.parts[slot]) out.push({ slot, partId: '', reason: 'missing' })
  for (const [slot, id] of Object.entries(next.parts) as [PartSlot, string | undefined][]) {
    if (!id) continue
    const part = catalog.parts.find((p) => p.id === id)
    if (!part) out.push({ slot, partId: id, reason: 'unknown' })
    else if (part.slot !== slot) out.push({ slot, partId: id, reason: 'wrongSlot' })
    else if (prev?.parts[slot] !== id && !isPartAvailable(part, ctx)) out.push({ slot, partId: id, reason: 'locked' })
  }
  return out
}

const pick = (table: Record<string, string | null>, key: number | string): string | null | undefined => table[String(key)]

/**
 * 옛 avatar 번호(직원 표 staff.avatar) → 새 외형. 세 구간(예전 0~23 · Look · PixelLab Choice) 모두 shared/look.ts의 해석을 그대로 쓴다.
 * 표에 없는 값은 fallback 파츠. 색은 옛 팔레트 색 값 그대로(Choice 옷 색 0 = 그림 원래 색 → 비움)
 */
export function lookFromAvatar(avatar: number, catalog: Catalog = CATALOG): LookV2 {
  const m = catalog.lookMap
  const parts: LookV2['parts'] = { ...m.fallback }
  const colors: LookV2['colors'] = {}
  const set = (slot: PartSlot, v: string | null | undefined) => {
    if (v === null) delete parts[slot]
    else if (v) parts[slot] = v
  }
  if (isChoiceAvatar(avatar)) {
    const c = decodeChoice(avatar)
    set('hair', pick(m.choice.hair, `${c.gender}-${c.hair}`))
    set('top', pick(m.choice.top, c.top))
    set('bottoms', pick(m.choice.bottoms, c.bottoms))
    set('shoes', pick(m.choice.shoes, c.shoes))
    set('head', pick(m.choice.head, c.head))
    colors.hair = HAIR_COLORS[c.hairColor]?.[0]
    colors.skin = SKINS[c.skin]
    const cloth = (n: number) => (n > 0 ? CLOTH_COLORS[n - 1] : undefined)
    colors.top = cloth(c.topColor)
    colors.bottoms = cloth(c.bottomsColor)
    colors.shoes = cloth(c.shoesColor)
    colors.head = cloth(c.headColor)
  } else {
    const l = decodeLook(avatar)
    set('hair', pick(m.look.hairStyle, l.hairStyle))
    set('top', pick(m.look.top, l.top))
    set('head', pick(m.look.head, l.head))
    colors.hair = HAIR_COLORS[l.hairColor]?.[0]
    colors.skin = SKINS[l.skin]
    colors.top = TOP_COLORS[l.topColor]?.[0]
    colors.bottoms = PANTS[l.pants]
  }
  for (const k of Object.keys(colors) as (keyof LookV2['colors'])[]) if (colors[k] === undefined) delete colors[k]
  return { parts, colors }
}

/** 직원의 지금 외형: 새로 고른 것이 있으면 그것, 없으면 옛 번호 변환 */
export function lookOfStaff(staff: { id: string; avatar: number }, staffLook: Record<string, LookV2>, catalog: Catalog = CATALOG): LookV2 {
  return staffLook[staff.id] ?? lookFromAvatar(staff.avatar, catalog)
}

/** 직원 동작 → 쪽 파일(슬림 시트) 이름. 일어서기는 앉기 쪽 파일을 거꾸로 쓴다 (renderer ribbon-slim/manifest.json actions.sheet와 같아야 함 — ribbonSlim 시험이 본다) */
export const STAFF_ACTION_SHEET = { idle: 'idle', walk: 'walk', sit: 'sit', stand: 'sit', work: 'work' } as const
export type StaffAction = keyof typeof STAFF_ACTION_SHEET

/**
 * 화면에 필요한 그림 파일만 고르기: 보이는 직원들의 외형 → 'sheet/part' 목록.
 * 직원 시트 메모리(26MB)가 휴대폰 기준(20MB)을 넘으므로, 안 쓰는 파츠 시트는 불러오지 않게 하는 입구.
 * 동작 조건: 항목을 { look, actions }로 주면 그 직원이 쓰는 동작의 쪽 파일만 'sheet/part@동작쪽' 으로 고른다
 * (예: 걷기·대기만 하는 직원 → '@walk'·'@idle'만, 앉기·일어서기는 같은 '@sit'). 모자 쪽 파일은 모자를 쓴 직원이 있을 때만 나온다
 */
export function sheetsNeeded(looks: Iterable<LookV2 | { look: LookV2; actions: Iterable<StaffAction> }>, catalog: Catalog = CATALOG): Set<string> {
  const out = new Set<string>()
  for (const item of looks) {
    const withActions = 'look' in item
    const look = withActions ? item.look : item
    const sheets = withActions ? [...new Set([...item.actions].map((a) => STAFF_ACTION_SHEET[a]))] : null
    for (const id of Object.values(look.parts)) {
      const p = id && catalog.parts.find((x) => x.id === id)
      if (!p) continue
      const base = `${p.art.sheet}/${p.art.part}`
      if (!sheets) out.add(base)
      else for (const s of sheets) out.add(`${base}@${s}`)
    }
  }
  return out
}
