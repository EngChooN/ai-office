// 직원 생김새 번호(avatar) → 3D 사람 모형 옵션. 지금 앱의 머리·옷·신발·모자·색을 하나씩 이어 준다.
// 테스트: scripts/office3d.test.mts (고를 수 있는 그림이 모두 이어져 있는지)
import { choiceOf, plLookFromChoice, type Gender } from '../../../shared/pixelLabLook.ts'

export interface PersonLook {
  style: string
  hair: string
  skin: string
  fit: string
  bot: string
  shoes: string
  hat?: string
  topC?: string
  botC?: string
  shoeC?: string
  hatC?: string
}

type Named = Record<Gender, Record<string, string>>

export const HAIR_3D: Named = {
  female: { 'hair-1': 'wavy', 'hair-2': 'highpony', 'hair-3': 'layered', 'hair-4': 'lowbun', 'hair-20': 'bob' },
  male: { 'hair-1': 'twoblock', 'hair-2': 'wolf', 'hair-3': 'sweep', 'hair-4': 'crop', 'hair-5': 'curly' },
}
export const TOP_3D: Named = {
  female: { 'top-5': 'blazer', 'top-7': 'hoodie', 'top-9': 'cardigan', 'top-11': 'aloha', 'top-13': 'blouse' },
  male: { 'top-7': 'suit', 'top-9': 'hoodie', 'top-11': 'knit', 'top-13': 'aloha' },
}
export const BOTTOMS_3D: Named = {
  female: { 'bottoms-6': 'pencil', 'bottoms-8': 'black', 'bottoms-10': 'wide', 'bottoms-12': 'shorts', 'bottoms-14': 'pleats' },
  male: { 'bottoms-8': 'slacks', 'bottoms-10': 'jogger', 'bottoms-12': 'chino', 'bottoms-14': 'shorts' },
}
export const SHOES_3D: Named = {
  female: { 'shoes-15': 'dress', 'shoes-16': 'loafer', 'shoes-17': 'sneaker' },
  male: { 'shoes-6': 'high', 'shoes-17': 'dress', 'shoes-18': 'sneaker' },
}
export const HEAD_3D: Named = {
  female: { 'head-18': 'cap', 'head-19': 'beanie' },
  male: { 'head-19': 'cap', 'head-20': 'beanie' },
}

export function personLook(avatar: number): PersonLook {
  const { gender, parts, colors } = plLookFromChoice(choiceOf(avatar))
  const pick = (map: Named, id: string | null) => (id ? map[gender][id] : undefined)
  return {
    style: pick(HAIR_3D, parts.hair) ?? 'sweep',
    hair: colors.hair,
    skin: colors.skin,
    fit: pick(TOP_3D, parts.top) ?? 'tee',
    bot: pick(BOTTOMS_3D, parts.bottoms) ?? 'black',
    shoes: pick(SHOES_3D, parts.shoes) ?? 'sneaker',
    hat: pick(HEAD_3D, parts.head),
    topC: colors.top ?? undefined,
    botC: colors.bottoms ?? undefined,
    shoeC: colors.shoes ?? undefined,
    hatC: colors.head ?? undefined,
  }
}
