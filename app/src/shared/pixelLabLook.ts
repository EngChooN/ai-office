// 직원 생김새(Choice) → PixelLab 파츠 조합. 사무실 그림(renderer)·꾸미기 창·예전 번호 옮기기(main)가 같이 쓴다 (2026-12-08)
// 파츠 목록은 renderer/map/iso/pixellab/manifest.json의 slots와 같아야 한다 (pixelLabSprite.test.mts가 확인)
import { CLOTH_COLORS, decodeChoice, decodeLook, encodeChoice, HAIR_COLORS, isChoiceAvatar, SKINS, type Choice, type Look } from './look.ts'

export type Gender = 'female' | 'male'
export const GENDER_OF: readonly Gender[] = ['female', 'male']
/** 겹치는 순서 (몸 다음) */
export const SLOT_ORDER = ['shoes', 'bottoms', 'top', 'hair', 'head'] as const
export type Slot = (typeof SLOT_ORDER)[number]

/**
 * 성별·부위마다 고를 수 있는 그림 (Choice의 번호 = 이 목록의 순서).
 * 윗옷은 두 성별이 같은 순서(정장 · 후드티 · 카디건/니트 · 하와이안 · 블라우스)라 직무 기본 옷을 번호 하나로 준다.
 * 모든 동작(대기·걷기·앉기)에 SE·NE 그림이 다 있는 파츠만 — 남자 셔츠(top-15)·청바지(bottoms-16)는 걷기가 없어 뺐다
 */
export const PL_SLOTS: Record<Gender, Record<Slot, string[]>> = {
  female: {
    shoes: ['shoes-15', 'shoes-16', 'shoes-17'],
    bottoms: ['bottoms-6', 'bottoms-8', 'bottoms-10', 'bottoms-12', 'bottoms-14'],
    top: ['top-5', 'top-7', 'top-9', 'top-11', 'top-13'],
    hair: ['hair-1', 'hair-2', 'hair-3', 'hair-4', 'hair-20'],
    head: ['head-18', 'head-19'],
  },
  male: {
    shoes: ['shoes-6', 'shoes-17', 'shoes-18'],
    bottoms: ['bottoms-8', 'bottoms-10', 'bottoms-12', 'bottoms-14'],
    top: ['top-7', 'top-9', 'top-11', 'top-13'],
    hair: ['hair-1', 'hair-2', 'hair-3', 'hair-4', 'hair-5'],
    head: ['head-19', 'head-20'],
  },
}

/** 색을 바꿀 수 있는 옷 부위 → Choice의 색 칸 */
export const CLOTH_COLOR_OF = { top: 'topColor', bottoms: 'bottomsColor', shoes: 'shoesColor', head: 'headColor' } as const satisfies Partial<Record<Slot, keyof Choice>>
export type ClothSlot = keyof typeof CLOTH_COLOR_OF
const clothHex = (n: number) => (n > 0 ? (CLOTH_COLORS[n - 1] ?? null) : null)

export interface PlLook {
  gender: Gender
  /** 슬롯별 레이어 id (manifest layers 키). 모자는 없으면 null */
  parts: Record<Slot, string | null>
  /** 꾸미기 창에서 고른 머리색·피부색·옷 색 — 그림의 명암은 두고 색만 바꿔 입힌다. 옷 색이 null이면 그림 원래 색 */
  colors: { hair: string; skin: string } & Record<ClothSlot, string | null>
}

const at = (list: readonly string[], n: number) => list[((n % list.length) + list.length) % list.length]

/** 성별 기준으로 번호를 그 성별 목록 안으로 (남자 윗옷·하의는 4가지라 5번째를 고른 채 성별을 바꾸면 첫 번째로) */
export function fitChoice(c: Choice): Choice {
  const s = PL_SLOTS[GENDER_OF[c.gender] ?? 'female']
  const fit = (n: number, len: number) => (n >= 0 && n < len ? n : 0)
  return { ...c, hair: fit(c.hair, s.hair.length), top: fit(c.top, s.top.length), bottoms: fit(c.bottoms, s.bottoms.length), shoes: fit(c.shoes, s.shoes.length), head: fit(c.head, s.head.length + 1) }
}

export function plLookFromChoice(choice: Choice): PlLook {
  const c = fitChoice(choice)
  const gender = GENDER_OF[c.gender] ?? 'female'
  const s = PL_SLOTS[gender]
  return {
    gender,
    parts: { shoes: s.shoes[c.shoes], bottoms: s.bottoms[c.bottoms], top: s.top[c.top], hair: s.hair[c.hair], head: c.head ? s.head[c.head - 1] : null },
    colors: {
      hair: HAIR_COLORS[c.hairColor % HAIR_COLORS.length][0],
      skin: SKINS[c.skin % SKINS.length],
      top: clothHex(c.topColor),
      bottoms: clothHex(c.bottomsColor),
      shoes: clothHex(c.shoesColor),
      head: clothHex(c.headColor),
    },
  }
}

// ── 예전 생김새 번호 → 새 번호 (지금 보이는 모습 그대로) ──
// 예전 머리 모양으로 성별을 정한다: 레이어드 롱 · 시스루뱅 단발 · 낮은 포니테일 = 여자
const FEMALE_STYLES = [1, 2, 3]
/** 머리 모양 → 레이어 (여자 롱·포니테일은 머리색 짝·홀로 두 가지) */
const FEMALE_HAIR: Record<number, [string, string]> = { 1: ['hair-1', 'hair-3'], 2: ['hair-20', 'hair-20'], 3: ['hair-2', 'hair-4'] }
const MALE_HAIR: Record<number, string> = { 0: 'hair-1', 4: 'hair-2', 5: 'hair-5', 6: 'hair-3', 7: 'hair-4' }
/** TOPS(티셔츠·후드티·셔츠·넥타이·카디건·정장) → 레이어 */
const FEMALE_TOP = ['top-11', 'top-7', 'top-13', 'top-9', 'top-5']
const MALE_TOP = ['top-13', 'top-9', 'top-7', 'top-11', 'top-7']
/** HEAD_ITEMS 2 모자 → 야구모자 · 3 비니 → 비니 (나머지는 그림이 없어 안 씀) */
const HEAD_OF: Record<number, number> = { 2: 1, 3: 2 }

export function choiceFromLook(look: Look): Choice {
  const female = FEMALE_STYLES.includes(look.hairStyle)
  const s = PL_SLOTS[female ? 'female' : 'male']
  const hair = female ? FEMALE_HAIR[look.hairStyle][look.hairColor % 2] : (MALE_HAIR[look.hairStyle] ?? 'hair-1')
  const top = (female ? FEMALE_TOP : MALE_TOP)[look.top] ?? s.top[0]
  const idx = (list: string[], id: string) => Math.max(0, list.indexOf(id))
  return {
    gender: female ? 0 : 1,
    hair: idx(s.hair, hair),
    hairColor: look.hairColor,
    skin: look.skin,
    top: idx(s.top, top),
    bottoms: s.bottoms.indexOf(at(s.bottoms, look.pants + look.face)),
    shoes: s.shoes.indexOf(at(s.shoes, look.skin + look.topColor)),
    head: HEAD_OF[look.head] ?? 0,
    topColor: 0,
    bottomsColor: 0,
    shoesColor: 0,
    headColor: 0,
  }
}

/** 어떤 avatar 번호든 새 생김새로 (새 번호는 그대로, 예전 번호·외부 직원 해시는 옮겨서) */
export const choiceOf = (avatar: number): Choice => {
  const n = Math.abs(Math.trunc(avatar)) || 0
  return fitChoice(isChoiceAvatar(n) ? decodeChoice(n) : choiceFromLook(decodeLook(n)))
}

const pick = (n: number, rand: () => number) => Math.floor(rand() * n)

/** 직무에 어울리는 기본 옷·모자 (윗옷 번호는 두 성별 공통: 0 정장 · 1 후드티 · 2 카디건/니트 · 3 하와이안) */
export function roleChoice(role: string): Partial<Choice> {
  if (role.includes('팀장')) return { top: 0 }
  if (role.includes('프론트')) return { top: 1 }
  if (role.includes('기획') || role.includes('리서')) return { top: 2 }
  if (role.includes('마케')) return { top: 3 }
  if (role.includes('QA')) return { head: 1 }
  if (role.includes('백엔드')) return { head: 2 }
  return {}
}

/** 옷 색: 반은 그림 원래 색, 반은 고른 색 중 하나 */
const pickCloth = (rand: () => number) => (rand() < 0.5 ? 0 : 1 + pick(CLOTH_COLORS.length, rand))

/** 무작위 생김새. 모자는 가끔만, 직무 기본 옷을 얹는다 */
export function randomChoice(role = '', rand: () => number = Math.random): Choice {
  const gender = pick(2, rand)
  const s = PL_SLOTS[GENDER_OF[gender]]
  const c: Choice = {
    gender,
    hair: pick(s.hair.length, rand),
    hairColor: pick(HAIR_COLORS.length, rand),
    skin: pick(SKINS.length, rand),
    top: pick(s.top.length, rand),
    bottoms: pick(s.bottoms.length, rand),
    shoes: pick(s.shoes.length, rand),
    head: rand() < 0.25 ? 1 + pick(s.head.length, rand) : 0,
    topColor: pickCloth(rand),
    bottomsColor: pickCloth(rand),
    shoesColor: pickCloth(rand),
    headColor: pickCloth(rand),
  }
  return fitChoice({ ...c, ...roleChoice(role) })
}

/** 보이는 모습 비교용 — 성별·파츠가 같으면 같은 옷차림으로 본다 (머리색·피부색만 다른 것은 겹침) */
export const plSignature = (avatar: number) => {
  const l = plLookFromChoice(choiceOf(avatar))
  return `${l.gender}:${SLOT_ORDER.map((s) => l.parts[s] ?? '-').join('.')}`
}

/**
 * 앱 시작 때 한 번: 모든 직원을 새 생김새 번호로 옮기고(보이는 모습 그대로), 옷차림이 겹치면 뒤에 온 직원만 다른 옷차림으로.
 * staff는 입사 순으로 받는다. 돌려주는 것은 번호가 바뀌는 [id, 새 avatar]뿐 — 이미 옮겨졌고 겹치지 않으면 빈 목록
 */
export function migrateAvatars(staff: readonly { id: string; role: string; avatar: number }[], rand: () => number = Math.random): [string, number][] {
  const used = new Set<string>()
  const changes: [string, number][] = []
  for (const s of staff) {
    let avatar = encodeChoice(choiceOf(s.avatar))
    let sig = plSignature(avatar)
    // 조합이 수백 가지라 금방 찾는다. 못 찾으면(직원이 아주 많을 때) 그대로 둔다
    for (let i = 0; i < 200 && used.has(sig); i++) {
      const next = encodeChoice(randomChoice(s.role, rand))
      if (!used.has(plSignature(next))) [avatar, sig] = [next, plSignature(next)]
    }
    if (avatar !== s.avatar) changes.push([s.id, avatar])
    used.add(sig)
  }
  return changes
}
