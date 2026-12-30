// 간단히 보기 — 처음 온 회사는 직원과 일만 보인다. 대표가 고르지 않았으면 일을 세 번 끝내거나 회사가 자란 뒤에 '회사 키우기'가 열린다
import type { Task } from './types'

export type SimpleChoice = 'on' | 'off' | null
export const OPEN_AFTER_DONE = 3

export function isNewCompany(tasks: readonly Pick<Task, 'status' | 'isPractice'>[], level: number): boolean {
  return level <= 1 && tasks.filter((x) => x.status === 'done' && !x.isPractice).length < OPEN_AFTER_DONE
}
export const isSimpleBy = (choice: SimpleChoice, isNew: boolean) => (choice ? choice === 'on' : isNew)
