// 서비스 탭 빈 화면 판단 — 목록 서비스가 모두 끊겨 있고 '직접 연결(고급)'도 0개일 때만 빈 화면.
// 목록을 아직 못 읽었으면(null·'failed') 빈 화면이 아니다(ServiceTab이 불러오는 중·실패 안내를 맡는다)
export function isServicesEmpty(list: readonly { state: string }[] | 'failed' | null, customCount: number): boolean {
  return Array.isArray(list) && customCount === 0 && list.every((v) => v.state === 'disconnected')
}
