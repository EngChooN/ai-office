// 휴대폰 '연결 직후 한 장' (기획 docs/plans/onboarding-guide-2.0.md 11-4·13-5)
// 이 폰 앱이 처음 PC와 이어진 순간 한 번만 '휴대폰에서는 이렇게 써요'를 띄운다. 기록은 폰 기기 단위(webOwner DEVICE_KEYS) — PC를 바꿔도 다시 뜨지 않는다.
// 이미 쓰던 폰(지난 업데이트 소식 버전이나 주인 PC 기록이 남은 폰)은 켤 때 본 것으로 넣어 새로 뜨지 않게 한다.
// 새 폰이면 같은 세션의 '새로워진 점'·레벨 축하는 본 것으로 넘긴다 (창이 연달아 뜨지 않게, 11-4)

export const PHONE_INTRO_KEY = 'office:phoneIntro'
/** WhatsNew의 SEEN_KEY — 한 번이라도 화면을 띄운 폰에는 남아 있다 */
const LAST_SEEN_VERSION_KEY = 'office:lastSeenVersion'

type KeyStore = Pick<Storage, 'getItem' | 'setItem'>

let isNewPhone = false

/**
 * 폰 앱을 켤 때 한 번 (mobile/install.ts). 새 폰이면 'pending'으로 적고 true — 첫 연결 때 한 장을 띄운다.
 * 쓰던 폰이면 'seen'으로 적고 false. 연결 전에 앱을 껐다 켜도 'pending'이 남아 다음 첫 연결에 뜬다
 */
export function bootPhoneIntro(store: KeyStore, hadOwner: boolean): boolean {
  const v = store.getItem(PHONE_INTRO_KEY)
  if (v === 'pending') isNewPhone = true
  else if (v !== 'seen') {
    const isUsed = hadOwner || store.getItem(LAST_SEEN_VERSION_KEY) !== null
    store.setItem(PHONE_INTRO_KEY, isUsed ? 'seen' : 'pending')
    isNewPhone = !isUsed
  }
  return isNewPhone
}

/** 한 장을 띄울 차례인지 (아직 안 본 새 폰) */
export const isPhoneIntroPending = (store: Pick<Storage, 'getItem'>) => store.getItem(PHONE_INTRO_KEY) === 'pending'

export function markPhoneIntroSeen(store: KeyStore): void {
  store.setItem(PHONE_INTRO_KEY, 'seen')
}

/** 이번에 켠 폰이 새 폰인지 — '새로워진 점'·레벨 축하를 띄우지 않고 본 것으로 넘길 때 본다 (데스크톱은 늘 false) */
export const isNewPhoneSession = () => isNewPhone

/** 시험용 */
export function resetPhoneIntroForTest(): void {
  isNewPhone = false
}
