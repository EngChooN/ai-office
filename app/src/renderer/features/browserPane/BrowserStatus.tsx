import type { BrowserViewState } from '@shared/browserView'
import { browserAsk, browserAskOf } from '@shared/browserTools'
import { t } from '@shared/i18n'
import type { Staff } from '@shared/types'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { BrowserOwner } from './BrowserOwner'
import { isGuardedWait, isMyTurn, waitingNames } from './browserStore'

// 지금 누가 쓰나. 대표가 만지면 직원은 저절로 기다렸다가 잇는다 — 알아야 할 때만 작게 보이고, 누를 것은 로그인·결제 칸의 [다 했어요]뿐이다

/** 지금 이 브라우저를 쓰는 직원 */
const useActor = (owner: BrowserOwner, state: BrowserViewState | undefined): Staff | undefined => useOffice((s) => (owner.kind === 'staff' ? owner.staff : s.staff.find((x) => x.id === state?.turn)))

/** 칸 맨 위 줄 오른쪽의 작은 글. 알릴 것이 없으면 비운다 */
export function StatusLine({ owner, state }: { owner: BrowserOwner; state: BrowserViewState | undefined }) {
  const staff = useOffice((s) => s.staff)
  const actor = useActor(owner, state)
  if (!state) return null
  const names = waitingNames(state, staff)
  const ask = browserAskOf(actor?.approvals ?? [])
  const isWorking = state.owner === 'staff' && actor && (owner.kind === 'room' || actor.status !== 'idle')
  const texts = [
    state.owner === 'user' && !isMyTurn(state) ? t('browserView.otherTurn') : ask === 'secret' ? '' : ask ? t('browserView.asking', { name: actor?.name ?? '' }) : isWorking ? t('browserView.staffTurn', { name: actor.name }) : '',
    names && t('browserView.room.waiting', { names }),
  ]
  const text = texts.filter(Boolean).join(' · ')
  return (
    <p role="status" data-browser-status={state.owner} title={text} className="text-muted-foreground ml-auto flex min-w-0 items-center gap-1.5 text-xs">
      {text && <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', ask || names ? 'bg-(--status-waiting)' : 'bg-(--status-working)')} />}
      <span className="truncate">{text}</span>
    </p>
  )
}

/** 직원이 로그인·결제 칸 앞에서 멈췄거나, 대표가 그런 칸을 쓰는 동안 기다린다. 쓰다가 잠깐 멈춘 것과 다 쓴 것을 가릴 수 없어 이때만 버튼으로 알린다 */
export function SecretNotice({ id, owner, state }: { id: string; owner: BrowserOwner; state: BrowserViewState | undefined }) {
  const actor = useActor(owner, state)
  const staff = useOffice((s) => s.staff)
  if (!state) return null
  const name = actor && browserAskOf(actor.approvals) === 'secret' ? actor.name : isGuardedWait(state) ? waitingNames(state, staff) : ''
  if (!name) return null
  return (
    <div role="status" data-browser-secret className="bg-wait-bg flex shrink-0 items-center gap-2 py-2 pr-2.5 pl-4 text-[13px]">
      <div className="min-w-0 flex-1 leading-[1.35] break-keep">
        <p className="font-semibold">{t('browserView.secret', { name })}</p>
        <p className="text-muted-foreground text-xs">{t('browserView.secret.hint')}</p>
      </div>
      {(state.owner === 'staff' || isMyTurn(state)) && <DoneButton id={id} owner={owner} state={state} />}
    </div>
  )
}

/** 누른 때 화면에 보이던 결재를 함께 보낸다 — 늦게 닿아도 그 뒤에 온 결재는 건드리지 않는다 */
export function DoneButton({ id, owner, state }: { id: string; owner: BrowserOwner; state: BrowserViewState | undefined }) {
  const ask = browserAsk(useActor(owner, state)?.approvals ?? [])
  return (
    <Button size="sm" className="shrink-0" onClick={() => void window.officeBrowser?.give(id, ask?.id)}>
      {t('browserView.give')}
    </Button>
  )
}
