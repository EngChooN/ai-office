// 휴대폰 뒤로 가기에 화면 안 '한 단계 뒤'를 끼운다 (예: 결과 상세 → 목록). install.ts handleBack이 대화상자·직원 패널 다음, 지난 화면으로 가기 전에 부른다
type BackHandler = () => boolean
const handlers: BackHandler[] = []

/** 화면이 떠 있는 동안 등록한다. 실제로 뒤로 갔으면 true, 할 일이 없으면 false. 돌려준 함수로 뺀다 */
export function onPhoneBack(handler: BackHandler): () => void {
  handlers.push(handler)
  return () => {
    const i = handlers.indexOf(handler)
    if (i >= 0) handlers.splice(i, 1)
  }
}

/** 나중에 등록한 것부터 묻는다 */
export const runPhoneBack = (): boolean => [...handlers].reverse().some((h) => h())
