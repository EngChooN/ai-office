// 시킨 일 한 건의 자세한 내용 (memo.md 3-6): 시킬 때 글 · 상태 · 담당 · 바로 가기. 완료된 줄은 [표시 떼기], 고친 글은 [지금 보내기]
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useHeld } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { fmtWhen } from '@/features/today/parts'
import { t } from '@shared/i18n'
import { isMemoOpen, type MemoLinkView } from '@shared/memo'
import { memoRoomTitle } from './memoRooms'
import { useIsMemoOffline } from './phoneMemo'
import { editedIn, type MemoSession } from './session'
import { mainAction, stateLabel, toneOf, viewAction } from './TaskBits'

export function TaskInfoDialog({ session, view: live, onClose }: { session: MemoSession; view: MemoLinkView | null; onClose(): void }) {
  const { held: view, isOpen } = useHeld(live)
  const [isBusy, setIsBusy] = useState(false)
  const isOffline = useIsMemoOffline()
  if (!view) return null
  const { state } = view.status
  const main = mainAction(view)
  const open = viewAction(view)
  const canSend = isMemoOpen(view.status) && !view.status.taskGone && editedIn(view, session.state.lines).length > 0
  const isBlocked = isOffline && (state === 'done' || canSend || Boolean(main?.isWrite))
  const room = memoRoomTitle(view.room, view.roomName)
  const facts = [view.staffName && { label: t('memo.info.who'), value: view.staffName }, room && { label: t('memo.info.room'), value: room }].filter((x) => !!x)
  const unmark = async () => {
    setIsBusy(true)
    const r = await window.office.memoUnmark(session.id, view.link.id).catch(() => null)
    setIsBusy(false)
    if (!r?.ok) return showToast({ kind: 'err', title: t('memo.unmark.fail') })
    await session.refresh()
    onClose()
  }
  const send = async () => {
    setIsBusy(true)
    const ok = await session.sendEdits([view.link.id])
    setIsBusy(false)
    if (!ok) return showToast({ kind: 'err', title: t('memo.send.failNow') })
    onClose()
  }
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()} win={{ w: 460 }}>
      <DialogContent className="max-w-[min(460px,calc(100vw-32px))]">
        <DialogHeader className="pr-10">
          <DialogTitle>{view.taskTitle ?? t('memo.info.title')}</DialogTitle>
          <DialogDescription asChild>
            <div className="flex flex-wrap items-center gap-1.5">
              {state && <Badge variant={toneOf(view)}>{stateLabel(state)}</Badge>}
              <span>{t('memo.info.sentAt', { when: fmtWhen(view.link.sentAt, Date.now()) })}</span>
              {canSend && <Badge variant="wait">{t('memo.edited')}</Badge>}
            </div>
          </DialogDescription>
        </DialogHeader>
        {facts.length > 0 && (
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm leading-5" data-memo-facts>
            {facts.map((f) => (
              <div key={f.label} className="contents">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="m-0 min-w-0 [overflow-wrap:anywhere]">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <section>
          <h3 className="text-muted-foreground m-0 mb-1.5 text-xs font-bold">{t('memo.info.sentText')}</h3>
          <p className="m-0 max-h-[40vh] overflow-y-auto rounded-(--r-in) bg-(--surface-2) px-4 py-3 text-[13.5px] leading-[1.55] whitespace-pre-wrap" data-memo-senttext>
            {view.link.sentText}
          </p>
          {view.isTextGone && <p className="text-muted-foreground mt-2 mb-0 text-[13px]">{t('memo.textGone')}</p>}
        </section>
        {isBlocked && (
          <p role="status" className="text-muted-foreground m-0 text-[13px] phone:text-sm">
            {t('memo.offline.act')}
          </p>
        )}
        <DialogFooter>
          {state === 'done' && (
            <Button variant="secondary" disabled={isBusy || isOffline} onClick={() => void unmark()} title={t('memo.unmark.hint')}>
              {t('memo.unmark')}
            </Button>
          )}
          {canSend && (
            <Button variant="secondary" disabled={isBusy || isOffline} onClick={() => void send()}>
              {t('memo.send.nowBtn')}
            </Button>
          )}
          {state === 'failed' && open && (
            <Button variant="secondary" onClick={() => (onClose(), open.run())}>
              {open.label}
            </Button>
          )}
          {main && <Button disabled={isOffline && main.isWrite} onClick={() => (onClose(), main.run())}>{main.label}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
