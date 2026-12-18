// 새 사무실 목록 검사 (tech-design 4-3 "목록 오류 방지"): id 중복·없는 그림·없는 번역 키·잘못된 해금 값·변환 표 빈칸.
// 자동 시험(scripts/officeNewCatalog.test.mts)이 앱에 들어 있는 목록 전체를 이것으로 검사한다

import { HAIR_STYLES, HEAD_ITEMS, TOPS } from '../look.ts'
import type { Catalog } from './catalog.ts'
import { ITEM_KINDS, PART_SLOTS, type PartSlot } from './types.ts'

export interface ValidateEnv {
  /** 사전에 있는 번역 키 전체 */
  nameKeys: ReadonlySet<string>
  /** 그림 묶음 이름 → 그 안의 프레임(아이템) 또는 부위(파츠) 이름 */
  art: Record<string, ReadonlySet<string>>
  /** 레벨 최대값 (LEVEL_TABLE 길이) */
  maxLevel: number
}

const ID_RE = /^[a-z0-9][a-z0-9_-]*$/
const isPosInt = (v: unknown) => Number.isInteger(v) && (v as number) > 0
const inLevel = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max

/** 문제 목록(빈 배열이면 통과). 한 줄에 어디서 무엇이 틀렸는지 */
export function validateCatalog(c: Catalog, env: ValidateEnv): string[] {
  const errs: string[] = []
  const dup = (kind: string, ids: string[]) => {
    const seen = new Set<string>()
    for (const id of ids) {
      if (seen.has(id)) errs.push(`${kind} ${id}: id 중복`)
      seen.add(id)
    }
  }

  // 아이템
  dup('item', c.items.map((i) => i.id))
  for (const it of c.items) {
    const at = `item ${it.id}`
    if (!ID_RE.test(it.id)) errs.push(`${at}: id 형식`)
    if (!ITEM_KINDS.includes(it.kind)) errs.push(`${at}: kind ${it.kind}`)
    if (!env.nameKeys.has(it.nameKey)) errs.push(`${at}: 번역 키 없음 ${it.nameKey}`)
    if (!Array.isArray(it.size) || it.size.length !== 2 || !it.size.every(isPosInt)) errs.push(`${at}: size`)
    if ('legacy' in it.art) errs.push(`${at}: 목록 아이템은 legacy 그림을 가리킬 수 없음`)
    else if (!env.art[it.art.sheet]?.has(it.art.frame)) errs.push(`${at}: 그림 없음 ${it.art.sheet}/${it.art.frame}`)
    if (!(Number.isInteger(it.price) && it.price >= 0)) errs.push(`${at}: price`)
    if (!inLevel(it.unlockLevel, env.maxLevel)) errs.push(`${at}: unlockLevel`)
    if (it.acquire?.shop !== true) errs.push(`${at}: 목록 아이템은 상점 아이템 — legacy는 옛 품목에서만 만든다`)
    if (it.kind === 'partition') {
      if (!it.partition || !['low', 'tall'].includes(it.partition.height) || typeof it.partition.material !== 'string') errs.push(`${at}: partition 값`)
      if (it.size?.[0] !== 1 || it.size?.[1] !== 1) errs.push(`${at}: 파티션은 한 칸(1×1) — 이음 규칙이 칸 단위`)
    } else if (it.partition) errs.push(`${at}: partition 값은 kind=partition만`)
  }

  // 레벨 확장
  const itemIds = new Set(c.items.map((i) => i.id))
  dup('level', c.levels.map((l) => String(l.level)))
  for (const l of c.levels) {
    if (!inLevel(l.level, env.maxLevel)) errs.push(`level ${l.level}: 범위 밖(1~${env.maxLevel})`)
    for (const id of l.unlockItems) {
      if (!itemIds.has(id)) errs.push(`level ${l.level}: 없는 아이템 ${id}`)
      const it = c.items.find((i) => i.id === id)
      if (it && it.unlockLevel !== l.level) errs.push(`level ${l.level}: ${id}의 unlockLevel(${it.unlockLevel})과 다름`)
    }
  }

  // 파츠
  dup('part', c.parts.map((p) => p.id))
  for (const p of c.parts) {
    const at = `part ${p.id}`
    if (!ID_RE.test(p.id)) errs.push(`${at}: id 형식`)
    if (!PART_SLOTS.includes(p.slot)) errs.push(`${at}: slot ${p.slot}`)
    if (!env.nameKeys.has(p.nameKey)) errs.push(`${at}: 번역 키 없음 ${p.nameKey}`)
    if (!env.art[p.art?.sheet]?.has(p.art?.part)) errs.push(`${at}: 그림 없음 ${p.art?.sheet}/${p.art?.part}`)
    const a = p.acquire
    if (a?.type === 'shop') {
      if (!isPosInt(a.price)) errs.push(`${at}: shop price`)
      if (a.minLevel !== undefined && !inLevel(a.minLevel, env.maxLevel)) errs.push(`${at}: shop minLevel`)
    } else if (a?.type === 'level') {
      if (!inLevel(a.level, env.maxLevel)) errs.push(`${at}: level 값`)
    } else if (a?.type !== 'default') errs.push(`${at}: acquire.type`)
  }
  for (const slot of c.requiredSlots) if (!c.parts.some((p) => p.slot === slot && p.acquire.type === 'default')) errs.push(`slot ${slot}: 기본 지급 파츠가 하나도 없음`)

  // 옛 생김새 → 새 파츠 변환 표: 빈칸 없음, 있는 파츠, 같은 부위, 기본 지급만
  const m = c.lookMap
  const target = (where: string, slot: PartSlot, id: string | null | undefined, isNullable: boolean) => {
    if (id === undefined) return errs.push(`lookMap ${where}: 빈칸`)
    if (id === null) return isNullable || errs.push(`lookMap ${where}: 필수 부위를 비울 수 없음`)
    const p = c.parts.find((x) => x.id === id)
    if (!p) errs.push(`lookMap ${where}: 없는 파츠 ${id}`)
    else if (p.slot !== slot) errs.push(`lookMap ${where}: ${id}는 ${p.slot} 부위`)
    else if (p.acquire.type !== 'default') errs.push(`lookMap ${where}: ${id}는 기본 지급이 아님 — 기존 직원이 잠긴 파츠를 입게 됨`)
  }
  const isReq = (slot: PartSlot) => c.requiredSlots.includes(slot)
  for (const slot of c.requiredSlots) if (slot !== 'head') target(`fallback.${slot}`, slot, (m.fallback as Record<string, string | undefined>)[slot], false)
  const range = (n: number) => Array.from({ length: n }, (_, i) => String(i))
  const cover = (where: string, slot: PartSlot, table: Record<string, string | null>, keys: string[]) => {
    for (const k of keys) target(`${where}.${k}`, slot, table[k], !isReq(slot))
  }
  cover('look.hairStyle', 'hair', m.look.hairStyle, range(HAIR_STYLES.length))
  cover('look.top', 'top', m.look.top, range(TOPS.length))
  cover('look.head', 'head', m.look.head, range(HEAD_ITEMS.length))
  // Choice 선택지 수: shared/look.ts CHOICE_RADIX (gender 2 · hair 5 · top 5 · bottoms 5 · shoes 3 · head 3)
  cover('choice.hair', 'hair', m.choice.hair, ['0', '1'].flatMap((g) => range(5).map((h) => `${g}-${h}`)))
  cover('choice.top', 'top', m.choice.top, range(5))
  cover('choice.bottoms', 'bottoms', m.choice.bottoms, range(5))
  cover('choice.shoes', 'shoes', m.choice.shoes, range(3))
  cover('choice.head', 'head', m.choice.head, range(3))

  // 크기 값·발 기준점 표
  const s = c.style
  const [fx, fy] = s.staffFoot ?? []
  if (!(fx >= 0 && fx < s.staffCell && fy >= 0 && fy < s.staffCell)) errs.push('style: staffFoot가 칸 밖')
  for (const [row, cols] of Object.entries(s.footMeasured ?? {})) {
    if (!(Number(row) >= 0 && Number(row) < s.staffSheetRows)) errs.push(`style.footMeasured: 행 ${row} 범위 밖`)
    for (const [col, y] of Object.entries(cols)) {
      if (!(Number(col) >= 0 && Number(col) < s.staffSheetCols)) errs.push(`style.footMeasured ${row}: 열 ${col} 범위 밖`)
      if (!(Number.isInteger(y) && Math.abs(y - fy) <= 3)) errs.push(`style.footMeasured ${row}/${col}: 값 ${y}이 기준에서 3점 넘게 벗어남`)
    }
  }
  return errs
}
