// 같은 검사 반복 줄이기 — 검사 기록 규칙. 기획서 5절

import { t, type Lang } from './i18n/index.ts'

export type CheckKind = 'typecheck' | 'test' | 'lint' | 'build'
export const CHECK_KINDS: CheckKind[] = ['typecheck', 'test', 'lint', 'build']

export interface CheckRecord {
  root: string
  commit: string
  kind: CheckKind
  command: string
  passed: boolean
  summary: string
  staffId: string
  staffName: string
  at: number
}

export const CHECK_VALID_MS = 24 * 3600_000
export const CHECK_KEEP_MS = 7 * 24 * 3600_000
export const CHECK_MAX = 200

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** 깨진 값·모르는 칸은 버린다 */
export function parseChecks(raw: unknown): CheckRecord[] {
  if (!Array.isArray(raw)) return []
  const out: CheckRecord[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const root = str(o.root)
    const commit = str(o.commit)
    if (!root || !commit || !CHECK_KINDS.includes(o.kind as CheckKind)) continue
    if (typeof o.passed !== 'boolean' || typeof o.at !== 'number' || !Number.isFinite(o.at)) continue
    out.push({
      root,
      commit,
      kind: o.kind as CheckKind,
      command: str(o.command),
      passed: o.passed,
      summary: str(o.summary),
      staffId: str(o.staffId),
      staffName: str(o.staffName),
      at: o.at,
    })
  }
  return out
}

/** 짧은 번호·전체 번호가 섞여도 접두가 맞으면 같은 저장 번호 */
export function sameCommit(a: string, b: string): boolean {
  const x = a.trim().toLowerCase()
  const y = b.trim().toLowerCase()
  return !!x && !!y && (x.startsWith(y) || y.startsWith(x))
}

/** 같은 root+commit+kind는 최신 한 줄만 */
export function upsertCheck(list: CheckRecord[], rec: CheckRecord): CheckRecord[] {
  return [...list.filter((r) => !(r.root === rec.root && r.kind === rec.kind && sameCommit(r.commit, rec.commit))), rec]
}

/** 7일 지난 줄 삭제, 200줄 넘으면 오래된 것부터 */
export function pruneChecks(list: CheckRecord[], now: number): CheckRecord[] {
  const kept = list.filter((r) => now - r.at <= CHECK_KEEP_MS)
  if (kept.length <= CHECK_MAX) return kept
  return [...kept].sort((a, b) => a.at - b.at).slice(kept.length - CHECK_MAX)
}

export function validChecks(
  list: CheckRecord[],
  o: { root: string; head: string; isClean: boolean; now: number },
): CheckRecord[] {
  if (!o.isClean || !o.head) return []
  return list.filter((r) => r.root === o.root && r.passed && sameCommit(r.commit, o.head) && o.now - r.at <= CHECK_VALID_MS && o.now >= r.at - 60_000)
}

function agoText(ms: number, lang: Lang | undefined): string {
  const min = Math.max(1, Math.round(ms / 60_000))
  return min < 60 ? t('ago.min', { n: min }, lang) : t('ago.hour', { n: Math.round(min / 60) }, lang)
}

export function checksLine(valid: CheckRecord[], lang: Lang | undefined, now: number): string {
  if (!valid.length) return ''
  const list = valid
    .map((r) =>
      t('staff.checks.item', { kind: t(`staff.checks.kind.${r.kind}`, undefined, lang), name: r.staffName, ago: agoText(now - r.at, lang) }, lang),
    )
    .join(', ')
  return t('staff.checks.found', { commit: valid[0].commit.slice(0, 8), list }, lang)
}
