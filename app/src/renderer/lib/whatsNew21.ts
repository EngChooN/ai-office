// 2.1 새 사무실 안내의 항목 — 큰 변화 다섯과 소소한 재미 열둘 (문구는 i18n wn21.*, 사진은 features/whatsNew21Shots의 <key>.webp 또는 글자가 든 것은 <key>.<언어>.webp)
export const ITEMS_21 = [
  { key: 'office', points: ['do1', 'do2', 'do3'] },
  { key: 'goal', points: ['do1', 'do2', 'do3', 'do4'] },
  { key: 'paper', points: ['do1', 'do2', 'do3'] },
  { key: 'taste', points: ['do1', 'do2', 'do3'] },
  { key: 'copy', points: ['do1', 'do2', 'do3'] },
] as const
export type Item21 = (typeof ITEMS_21)[number]['key']

export const FUN_21 = ['play', 'talk', 'pals', 'tour', 'guest', 'parcel', 'party', 'season', 'town', 'star', 'dex', 'quest'] as const
/** 첫 목록에 보이는 넷 */
export const FUN_PICKS_21 = ['tour', 'play', 'guest', 'season'] as const satisfies readonly (typeof FUN_21)[number][]
/** 화면 글자가 든 사진은 언어마다 따로 있다 */
export const WORDY_21: readonly string[] = ['goal', 'paper', 'copy', 'dex', 'quest']
export const shotName = (key: string, lang: string) => (WORDY_21.includes(key) ? `${key}.${lang}` : key)
