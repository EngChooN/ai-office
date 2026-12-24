// 지시 구조화 — 완료 기준(doneWhen)·확인 방법(checkHow). 기획서 7절

import { t, type Lang } from './i18n/index.ts'

export const BRIEF_MAX = 500

/** 문자열만 받아 앞뒤 공백을 빼고 500자로 자른다. 비면 undefined */
export function cleanBrief(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.trim().slice(0, BRIEF_MAX).trim()
  return s || undefined
}

/** 직원 지시문에 붙일 블록. 있는 것만, 둘 다 없으면 '' */
export function briefBlock(b: { doneWhen?: string; checkHow?: string }, lang?: Lang): string {
  const parts: string[] = []
  const d = cleanBrief(b.doneWhen)
  const c = cleanBrief(b.checkHow)
  if (d) parts.push(`${t('staff.msg.doneWhen', undefined, lang)}\n${d}`)
  if (c) parts.push(`${t('staff.msg.checkHow', undefined, lang)}\n${c}`)
  return parts.join('\n\n')
}
