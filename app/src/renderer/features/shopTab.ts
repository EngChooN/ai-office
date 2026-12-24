// 다른 화면에서 상점의 한 탭을 열 때 (비서 답의 "상점의 미션 열기") — 설정의 requestSettingsSection과 같은 방식.
// ShopPage를 싣지 않고 부를 수 있게 따로 둔다
let pending: string | null = null
const listeners = new Set<() => void>()

export function requestShopTab(tab: string) {
  pending = tab
  for (const fn of listeners) fn()
}

/** 부탁받은 탭을 한 번만 꺼낸다 */
export function takeShopTab(): string | null {
  const tab = pending
  pending = null
  return tab
}

export function onShopTab(fn: () => void) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
