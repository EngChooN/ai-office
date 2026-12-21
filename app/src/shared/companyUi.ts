// 설정 '우리 회사' 칸의 판단 (시안 12번) — 칸마다 남은 글자, 저장 버튼 잠금, 아래 안내 줄

import { COMPANY_TEXT_MAX, sanitizeCompany, type CompanyInfo } from './companyInfo.ts'

const KEYS = ['name', 'work', 'customers', 'tone'] as const

/** 이 칸에 적을 수 있는 최대 글자 수 = 다른 세 칸을 뺀 나머지 (합계 상한을 넘지 않게) */
export function companyFieldMax(c: CompanyInfo, key: keyof CompanyInfo): number {
  const others = KEYS.filter((k) => k !== key).reduce((n, k) => n + c[k].trim().length, 0)
  return Math.max(0, COMPANY_TEXT_MAX - others) + (c[key].length - c[key].trim().length)
}

/** 저장된 값과 다른가 (앞뒤 빈칸·줄바꿈 차이는 같은 것으로) */
export function isCompanyDirty(draft: CompanyInfo, saved: CompanyInfo): boolean {
  const a = sanitizeCompany(draft)
  const b = sanitizeCompany(saved)
  return KEYS.some((k) => a[k] !== b[k])
}

export interface CompanyState {
  canSave: boolean
  /** 아래 안내 줄: 저장함 / 저장 실패 / 고쳤는데 아직 저장 안 함 / 없음 */
  note: 'saved' | 'fail' | 'dirty' | null
}

/** result = 마지막 저장 시도 결과 (칸을 다시 고치면 화면이 null로 지운다) */
export function companyStateOf(draft: CompanyInfo, saved: CompanyInfo, result: 'saved' | 'fail' | null): CompanyState {
  const isDirty = isCompanyDirty(draft, saved)
  if (result === 'fail') return { canSave: true, note: 'fail' }
  if (result === 'saved' && !isDirty) return { canSave: false, note: 'saved' }
  return { canSave: isDirty, note: isDirty ? 'dirty' : null }
}
