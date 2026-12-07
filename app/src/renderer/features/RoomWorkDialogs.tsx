import type { ReactNode } from 'react'
import { ArrowUpRightIcon, SquareIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOffice } from '@/store'
import type { RoomWork } from '@shared/roomWork'
import type { TaskRequest } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { goToMessage } from './ChatExtras'
import { WorkDialog } from './work/WorkDialog'
import { RequestList } from './roomWork/parts'

// '이 방의 업무'의 [업무 개요] 창과 [그만두기] 확인 창 (시안 room-work-proposal.html, 대표 결정 12-05)

/** 개요 한 칸: 소제목 + 내용 (내용이 없으면 화면이 아예 안 그린다) */
function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-muted-foreground text-xs leading-[18px] font-bold phone:text-sm">{label}</dt>
      <dd className="m-0 text-sm leading-[22px] whitespace-pre-line [overflow-wrap:anywhere] phone:text-base phone:leading-6">{children}</dd>
    </div>
  )
}

/**
 * [업무 개요]: 한 줄 요약 / 왜 하나요·달라지는 점 / 누가 언제 요청 / 대표가 정한 것 / 어디까지 왔나요 + [원래 요청 메시지로 가기].
 * 개요 없이 올린 옛 기획은 있는 정보(제목·요청 시각·진행 수)만 — 빈 칸은 숨긴다. onLeave: 메시지로 갈 때 (폰 펼친 목록 접기)
 */
export function OverviewDialog({ work, open, onClose, onLeave }: { work: RoomWork; open: boolean; onClose: () => void; onLeave?: () => void }) {
  const ov = work.overview
  const req = ov.requestChat
  // 요청자: 대화 지시로 생긴 카드면 그 메시지를 보낸 사람 (불러온 메시지에 없으면 대표 — 대화 지시 카드는 대표 지시로 생긴다)
  const who = useOffice((s) => {
    if (!req) return undefined
    const from = s.chat.find((m) => m.id === req.chatId)?.from
    return from && from !== 'me' ? (s.staff.find((x) => x.id === from)?.name ?? t('talk.work.ovBoss')) : t('talk.work.ovBoss')
  })
  // 그 업무(맨 위 카드)의 요청 목록 (49절) — 처음 요청 + 일하는 중 붙은 추가·수정 요청
  const requests = useOffice((s) => s.tasks.find((x) => x.id === work.taskId)?.requests)
  const when = ov.requestedAt ? fmtDate(ov.requestedAt, { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : undefined
  const goRequest = () => {
    if (!req) return
    onClose()
    onLeave?.()
    void goToMessage(req.chatId, req.room)
  }
  const goMessage = (r: TaskRequest) => {
    if (r.chatId === undefined) return
    onClose()
    onLeave?.()
    void goToMessage(r.chatId, r.room === undefined ? undefined : r.room || null)
  }
  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="confirm"
      isVertical
      title={t('talk.work.overview')}
      head={<b className="text-base leading-6 [overflow-wrap:anywhere]">{work.title}</b>}
      actions={
        <>
          {req && (
            <Button variant="outline" onClick={goRequest}>
              {t('talk.work.toRequest')}
              <ArrowUpRightIcon />
            </Button>
          )}
          <Button onClick={onClose}>{t('common.close')}</Button>
        </>
      }
    >
      <dl className="m-0 flex flex-col gap-4">
        {ov.summary && <Item label={t('talk.work.ovSummary')}>{ov.summary}</Item>}
        {ov.why && <Item label={t('talk.work.ovWhy')}>{ov.why}</Item>}
        {when && <Item label={t(who ? 'talk.work.ovWho' : 'talk.work.ovWhen')}>{who ? `${who} · ${when}` : when}</Item>}
        {ov.decided.length > 0 && <Item label={t('talk.work.ovDecided')}>{ov.decided.join('\n')}</Item>}
        {ov.total > 0 && <Item label={t('talk.work.ovProgress')}>{[t('talk.work.ovProgressVal', { total: ov.total, done: ov.done }), ov.quit > 0 ? t('common.quitCount', { n: ov.quit }) : ''].filter(Boolean).join(' · ')}</Item>}
      </dl>
      {requests && requests.length > 0 && <RequestList requests={requests} onOpen={goMessage} className="[&>div:first-child]:mt-0" />}
    </WorkDialog>
  )
}

/** [그만두기] 확인: 기획을 닫는다 (office.quitPlan) — onConfirm이 통로를 부른다 */
export function QuitDialog({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="confirm"
      isVertical
      title={t('talk.work.quitTitle')}
      actions={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" onClick={() => (onClose(), onConfirm())}>
            <SquareIcon />
            {t('talk.work.quit')}
          </Button>
        </>
      }
    >
      <p className="m-0 text-sm leading-[22px] phone:text-base phone:leading-6">{t('talk.work.quitDesc')}</p>
    </WorkDialog>
  )
}
