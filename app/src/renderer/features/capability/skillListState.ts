// 능력 추가 ① 업무 방법 목록의 화면 상태 (불러오는 중·실패·빈 상태·목록) — 조회가 실패해도 빈 목록으로 보이지 않게
// 순수 함수만 둔다 (scripts/skillListState.test.mts)

export type SkillListStatus = 'loading' | 'failed' | 'empty' | 'list'

/** 가져온 능력·기본 제공 능력 두 조회 결과를 합친다. 하나라도 못 받으면 실패(받은 쪽은 그대로 남긴다) */
export function settleSkillLists<A, B>(imported: PromiseSettledResult<A[]>, builtins: PromiseSettledResult<B[]>): { imported: A[]; builtins: B[]; isFailed: boolean } {
  return {
    imported: imported.status === 'fulfilled' ? imported.value : [],
    builtins: builtins.status === 'fulfilled' ? builtins.value : [],
    isFailed: imported.status === 'rejected' || builtins.status === 'rejected',
  }
}

/** 불러오는 중이 먼저(다시 시도 중 포함), 그다음 실패, 받은 게 없으면 진짜 빈 상태 */
export function skillListStatus({ isLoading, isFailed, count }: { isLoading: boolean; isFailed: boolean; count: number }): SkillListStatus {
  if (isLoading) return 'loading'
  if (isFailed) return 'failed'
  return count === 0 ? 'empty' : 'list'
}
