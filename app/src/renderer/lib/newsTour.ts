// 2.2 새 기능 안내 — 창 대신 비서가 하나씩 보여 준다 (01-03 대표: 시안 docs/design-refresh/feedback-0102/whats-new 1안)
// 문구는 i18n wn22.<key>.*, 사진은 features/NewsTour.tsx의 SHOTS

/** say 말로 적으면 비서가 준비 · care 비서가 먼저 챙김 · mood 직원 성격 · stage 3D 데모데이 */
export type TourItem = 'say' | 'care' | 'mood' | 'stage'

/** 업무 모드에는 직원이 사는 사무실과 데모데이가 없어 일 이야기만 한다 */
export const tourItems = (isWorkMode: boolean): readonly TourItem[] => (isWorkMode ? ['say', 'care'] : ['say', 'mood', 'stage'])

/** 쓰는 자리 (data-tour). 화면에 보일 때만 반짝인다 */
export const TOUR_SPOT: Record<TourItem, string | null> = { say: 'nav-staff', care: 'nav-secretary', mood: null, stage: 'nav-results' }

/** 2.2를 처음 보는 사람인지 (2.1에서 올라온 사람). 더 앞선 버전은 새 사무실 안내를 먼저 보고, 그다음에 켤 때 이 안내를 본다 */
export const isBefore22 = (seen: string | null, version: string) => /^2\.([2-9]|\d{2,})\./.test(version) && seen !== null && /^2\.1\./.test(seen)

/** 새 사무실 안내를 닫으면 본 버전을 이 값으로 적어, 다음에 켤 때 2.2 안내가 이어진다 */
export const SEEN_AFTER_21 = '2.1.0'

/** [나중에]: 처음이면 다음에 켤 때 한 번만 더 묻고, 두 번째면 그만 묻는다 */
export const afterLater = (wasPutOff: boolean): 'askAgain' | 'stop' => (wasPutOff ? 'stop' : 'askAgain')
