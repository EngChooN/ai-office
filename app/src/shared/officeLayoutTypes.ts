// 사무실 배치 불러오기의 화면용 결과 (main/officeLayout.ts가 계산, 화면이 미리 보기·알림으로 보인다)

export interface LayoutCell {
  itemId: string
  floor: number
  gx: number
  gy: number
  rot: 0 | 1 | 2 | 3
}

export interface LayoutMissing {
  itemId: string
  count: number
}

/** 바꾸기 전 미리 보기 — current(지금) ↔ next(불러온 뒤) */
export interface LayoutPreview {
  /** layoutApply에 넘길 번호 (이 미리 보기 한 번만 쓴다) */
  id: string
  fileName: string
  savedAt: number
  /** 파일을 저장한 사무실 레벨 / 내 레벨 */
  fileLevel: number
  level: number
  /** 파일에 있는 가구 수 / 실제로 놓이는 수 */
  total: number
  placed: number
  /** 내가 안 가져서 빼고 놓는 가구 ("가구 3개는 아직 없어서 빼고 놓았어요") */
  missing: LayoutMissing[]
  /** 층이 없거나 자리를 쓸 수 없어 못 놓는 가구 수 */
  blocked: number
  /** 못 쓰는(안 가진) 벽지·바닥 수 */
  surfacesSkipped: number
  /** 파일의 사무실이 내 사무실보다 넓다 */
  isBigger: boolean
  current: LayoutCell[]
  next: LayoutCell[]
}

export interface LayoutApplyResult {
  placed: number
  total: number
  missing: LayoutMissing[]
  blocked: number
  surfacesSkipped: number
  /** 방금 전 배치로 되돌릴 수 있다 */
  canUndo: boolean
}

export interface LayoutSaveResult {
  /** 저장했으면 true, 저장 창을 닫았으면 false */
  ok: boolean
  path: string | null
  itemCount: number
}
