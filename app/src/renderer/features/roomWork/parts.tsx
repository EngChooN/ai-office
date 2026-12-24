import { CheckIcon, CircleAlertIcon, CircleMinusIcon, EyeIcon, HourglassIcon, PlayIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { TaskRequest } from '@shared/types'
import type { RoomTaskState } from '@shared/roomWork'
import { t, type TKey } from '@shared/i18n'
import { shortTime } from '../results/parts'

// '이 방의 업무' 기록(49절 A안, 시안 room-history/a.html)의 공용 조각 — 옆 칸 상세·폰 시트·업무 보드 카드 상세·[업무 개요] 창이 같이 쓴다

/** 상태 동그라미 (시안 st/rmark): 진행 파랑 ▶ · 순서 기다림 회색 모래시계 · 확인 대기 노랑 눈 · 답 기다림 노랑 모래시계 · 멈춤 빨강 ! · 완료 초록 ✓ · 그만둠 회색 − · 시작 전 회색 점 · 아직(todo) 빈 고리 */
export function StateMark({ state, size = 20, className }: { state: RoomTaskState | 'todo'; size?: number; className?: string }) {
  const base = cn('inline-flex shrink-0 items-center justify-center rounded-full', className)
  const box = { width: size, height: size }
  const icon = { width: Math.round(size * 0.62), height: Math.round(size * 0.62) }
  if (state === 'todo') return <span aria-hidden style={box} className={cn(base, 'border-muted-foreground border-[1.5px]')} />
  if (state === 'done') return <span aria-hidden style={box} className={cn(base, 'bg-ok text-surface')}><CheckIcon style={icon} strokeWidth={3.2} /></span>
  if (state === 'working') return <span aria-hidden style={box} className={cn(base, 'bg-sel text-primary')}><PlayIcon style={{ width: icon.width * 0.8, height: icon.height * 0.8 }} className="fill-current" strokeWidth={0} /></span>
  if (state === 'review') return <span aria-hidden style={box} className={cn(base, 'bg-wait-bg text-wait')}><EyeIcon style={icon} strokeWidth={2.4} /></span>
  if (state === 'waitTurn') return <span aria-hidden style={box} className={cn(base, 'bg-fill text-muted-foreground')}><HourglassIcon style={icon} strokeWidth={2.4} /></span>
  if (state === 'waiting') return <span aria-hidden style={box} className={cn(base, 'bg-wait-bg text-wait')}><HourglassIcon style={icon} strokeWidth={2.4} /></span>
  if (state === 'failed') return <span aria-hidden style={box} className={cn(base, 'bg-err-bg text-err font-extrabold')} ><span style={{ fontSize: size * 0.6, lineHeight: 1 }}>!</span></span>
  if (state === 'quit') return <span aria-hidden style={box} className={cn(base, 'bg-fill text-muted-foreground')}><CircleMinusIcon style={icon} strokeWidth={2.4} /></span>
  return <span aria-hidden style={box} className={cn(base, 'bg-fill text-muted-foreground')}><span className="size-1 rounded-full bg-current" /></span>
}

/** 요청 한 줄의 반영 상태 → 동그라미 (반영됨 ✓ · 하는 중 ▶ · 아직 ○ · 반영 안 함 −) */
const REQ_MARK: Record<TaskRequest['state'], RoomTaskState | 'todo'> = { done: 'done', doing: 'working', todo: 'todo', skipped: 'quit' }
const REQ_STATE: Record<TaskRequest['state'], TKey> = { done: 'rh.req.state.done', doing: 'rh.req.state.doing', todo: 'rh.req.state.todo', skipped: 'rh.req.state.skipped' }
const REQ_STATE_COLOR: Record<TaskRequest['state'], string> = { done: 'text-ok', doing: 'text-primary', todo: 'text-muted-foreground', skipped: 'text-muted-foreground' }
const REQ_KIND: Record<TaskRequest['kind'], TKey> = { initial: 'rh.req.kind.initial', add: 'rh.req.kind.add', change: 'rh.req.kind.change' }
const REQ_KIND_COLOR: Record<TaskRequest['kind'], string> = { initial: 'text-foreground', add: 'text-primary', change: 'text-wait' }

/** 요청 목록 머리 오른쪽 'n개 중 m개 반영' */
export function requestDoneText(requests: readonly TaskRequest[]): string {
  return t('rh.req.doneOf', { total: requests.length, done: requests.filter((r) => r.state === 'done').length })
}

/** 상세의 작은 머리 줄 (시안 .dh): 왼쪽 이름 · 오른쪽 보조 글 */
export function DetailHead({ title, right, className }: { title: string; right?: string; className?: string }) {
  return (
    <div className={cn('text-muted-foreground mt-5 mb-2 flex items-baseline gap-2 text-xs leading-[18px] font-bold max-md:text-sm', className)}>
      <span>{title}</span>
      {right && <span className="ml-auto font-normal">{right}</span>}
    </div>
  )
}

/** 회색 묶음 판 (시안 .box): 줄 사이 선은 동그라미 오른쪽부터 */
export function DetailBox({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('bg-background dark:bg-fill overflow-hidden rounded-[20px]', className)}>{children}</div>
}

/**
 * 요청 목록 (처음 요청 · ＋ 추가 요청 · ✎ 수정 요청 — 반영됨/하는 중/아직): 머리 '요청 목록 · n개 중 m개 반영' + 회색 판.
 * onOpen: 요청 줄을 누르면 그 말풍선으로 (대화 메시지가 있는 줄만)
 */
export function RequestList({ requests, now = Date.now(), onOpen, className }: { requests: readonly TaskRequest[]; now?: number; onOpen?: (r: TaskRequest) => void; className?: string }) {
  if (requests.length === 0) return null
  return (
    <section aria-label={t('rh.req.title')} className={className}>
      <DetailHead title={t('rh.req.title')} right={requestDoneText(requests)} />
      <DetailBox>
        {requests.map((r, i) => {
          const body = (
            <>
              <StateMark state={REQ_MARK[r.state]} size={20} className="mt-px max-md:size-[22px]" />
              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs leading-[18px] max-md:text-sm">
                  <b className={cn('shrink-0 font-bold', REQ_KIND_COLOR[r.kind])}>{t(REQ_KIND[r.kind])}</b>
                  <span className="min-w-0 truncate tabular-nums">{shortTime(r.at, now)}</span>
                  <span className={cn('ml-auto shrink-0 font-semibold whitespace-nowrap', REQ_STATE_COLOR[r.state])}>{t(REQ_STATE[r.state])}</span>
                </span>
                <span className="text-sm leading-[1.45] [overflow-wrap:anywhere] [text-wrap:pretty] max-md:text-base">“{r.text}”</span>
                {r.note && <span className="text-muted-foreground text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm">{r.note}</span>}
              </span>
            </>
          )
          const cls = cn('relative flex w-full min-w-0 gap-2.5 px-3.5 py-3 text-left', i > 0 && "before:border-line before:absolute before:top-0 before:right-0 before:left-11 before:border-t before:content-['']")
          return r.chatId !== undefined && onOpen ? (
            <button key={r.id} type="button" onClick={() => onOpen(r)} className={cn(cls, 'hover:bg-fill-hover')}>
              {body}
            </button>
          ) : (
            <div key={r.id} className={cls}>
              {body}
            </div>
          )
        })}
      </DetailBox>
    </section>
  )
}

/** 완료 보고에 반영 안 된 요청이 남았을 때 노란 알약 '반영 안 된 요청 n' */
export function UnresolvedChip({ count, className }: { count: number | undefined; className?: string }) {
  if (!count) return null
  return (
    <span className={cn('bg-wait-bg text-wait inline-flex h-5 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-[11px] leading-none font-bold whitespace-nowrap max-md:h-6 max-md:text-[13px]', className)}>
      <CircleAlertIcon className="size-3.5" />
      {t('rh.req.unresolved', { count })}
    </span>
  )
}
