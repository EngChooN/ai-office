import { useState } from 'react'
import { SquareIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { isSameSent, type CancelSentResult, type SentRef } from '@shared/workSteps'
import type { Staff } from '@shared/types'

// 취소 = 보낸 그 말만 빼거나 멈춘다(원래 업무는 이어 간다) · 중지 = 지금 하는 일 자체를 멈춘다

export const isStoppable = (s: Pick<Staff, 'status'>) => s.status === 'working' || s.status === 'waiting'

/** 누르는 동안 잠그고, 못 했으면 알린다 (예전 버전 PC에 붙은 화면이면 그 동작이 없을 수 있다) */
function useAction(run: () => Promise<unknown>) {
  const [isBusy, setIsBusy] = useState(false)
  const press = () => {
    if (isBusy) return
    setIsBusy(true)
    void run()
      .catch(() => showToast({ kind: 'err', title: t('stop.failed') }))
      .finally(() => setIsBusy(false))
  }
  return { isBusy, press }
}

/** [■ 중지] — 비서·단체방·직원 패널 공통 모양 */
export function StopButton({ onStop, label = t('stop.button'), title = t('stop.title'), className }: { onStop: () => Promise<unknown>; label?: string; title?: string; className?: string }) {
  const { isBusy, press } = useAction(onStop)
  return (
    <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={press} title={title} aria-label={label === t('stop.button') ? title : label} className={cn('text-(--err) hover:text-(--err) shrink-0 gap-1.5 rounded-full', className)}>
      <SquareIcon aria-hidden className="size-3 fill-current" />
      <span className="truncate">{label}</span>
    </Button>
  )
}

/** 내 말풍선 아래 [↶ 취소](시작 전) · [■ 취소](처리 중) */
export function CancelButton({ isStarted, onCancel, label = t('sent.cancel'), className }: { isStarted: boolean; onCancel: () => Promise<CancelSentResult>; label?: string; className?: string }) {
  const { isBusy, press } = useAction(async () => {
    const r = await onCancel()
    if (r === 'gone' || r === 'unknown') showToast(t(r === 'gone' ? 'sent.gone' : 'sent.unknown'))
  })
  const Icon = isStarted ? SquareIcon : Undo2Icon
  return (
    <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={press} title={t(isStarted ? 'sent.cancelStartedTitle' : 'sent.cancelTitle')} className={cn('h-6 shrink-0 gap-1 rounded-full px-2 text-[11px] leading-4 font-semibold phone:h-auto phone:min-h-11 phone:px-4 phone:text-sm', className)}>
      <Icon aria-hidden className={cn('size-3', isStarted && 'size-2.5 fill-current')} />
      {label}
    </Button>
  )
}

/** 직원 패널의 내 지시 아래: 취소 버튼 또는 '취소됨' */
export function LogCancel({ staffId, logId, isCanceled }: { staffId: string; logId: number; isCanceled: boolean }) {
  const ref: SentRef = { logId }
  const isStarted = useOffice((s) => s.staff.find((x) => x.id === staffId)?.sent?.find((x) => isSameSent(x, ref))?.isStarted)
  if (isCanceled) return <span className="text-muted-foreground mt-1 text-xs phone:text-sm">{t('sent.canceled')}</span>
  if (isStarted === undefined) return null
  return <CancelButton isStarted={isStarted} onCancel={() => window.office.cancelSent(staffId, ref)} className="mt-1" />
}
