import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { friendlyError } from '@shared/ipcError'

/** 오류 원문 접기 — 쉬운 안내 문장만 먼저 보이고, 원문은 '자세히'를 눌러야 펼쳐진다 (raw가 비면 아무것도 그리지 않음) */
export function ErrorDetail({ raw, className }: { raw?: string | null; className?: string }) {
  const text = (raw ?? '').trim()
  if (!text) return null
  return (
    <details className={cn('phone:text-base text-xs font-normal', className)}>
      <summary className="text-primary w-fit cursor-pointer font-semibold">{t('v3set.more')}</summary>
      <div className="text-muted-foreground mt-1 [overflow-wrap:anywhere] whitespace-pre-wrap">{text}</div>
    </details>
  )
}

/** 오류 칸에 넣을 글: 앱이 만든 쉬운 문장은 그대로, 프로그램 원문(spawn·ENOENT 등)은 쉬운 문장 + [자세히]에 접은 원문 */
export function FriendlyError({ error, fallback, known, className }: { error?: string | null; fallback?: string; known?: readonly string[]; className?: string }) {
  const { text, raw } = friendlyError(error ?? '', fallback ?? t('common.errorTryAgain'), known)
  return (
    <>
      {text}
      <ErrorDetail raw={raw} className={className} />
    </>
  )
}
