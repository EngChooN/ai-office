import { memo, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BookOpenIcon, ChevronRightIcon } from 'lucide-react'
import { AttachmentView } from '@/components/attachments'
import { cn } from '@/lib/utils'
import { ErrorDetail } from '../ErrorDetail'
import { CopyMenuBubble, ReplyQuoteLine } from '../talkKit'
import { type LogEntry, type LogType } from '@shared/types'
import { useOffice } from '@/store'
import { Avatar } from '../StaffCard'
import { Markdown } from '@/components/markdown'
import { internalLabel, internalText, splitInstruction, teammateOf, type InstructionParts, type InternalLabel } from '@shared/instructionHead'
import { bubbleTextOf } from '@shared/replyQuote'
import { fmtDate, t, trOr, type TKey } from '@shared/i18n'
import { dayLabel } from '../ApprovalTab'
import { type OlderState } from '../useStaffRecord'
import { continuesRun } from '@shared/chatRun'
import { IconText } from '@/components/duo-icon'
import { Clamp, LoadingNote } from './parts'
import { StepsCard } from '../StepsCard'
import { LogCancel } from '../StopControls'

// 직원 패널 (시안 report/a/staff-panel.js, ux10 10번 통일안): 머리(얼굴 48·이름·직무·상태·[＋][⋯][✕]) → 상태 띠(결재·진행) → 알약 탭 3개(대화·결재·정보) → 내용 → 입력줄.
// 직원 종류(고용·외부·빠른 대화)·패널 폭·기기와 상관없이 같은 순서·모양. 자리는 본문 오른쪽에 붙는 칸(끌어서 폭 조절), 자리가 모자라면 본문 위에 겹친다

export const LOG_LABEL: Record<LogType, TKey> = {
  instruction: 'staffPanel.log.instruction',
  reply: 'staffPanel.log.reply',
  tool: 'staffPanel.log.tool',
  approval: 'staffPanel.log.approval',
  status: 'staffPanel.log.status',
  result: 'staffPanel.log.result',
  error: 'staffPanel.log.error',
  delegate: 'staffPanel.log.delegate',
  commit: 'staffPanel.log.commit',
}

export const HM: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }

export const LOG_COLOR: Partial<Record<LogType, string>> = {
  approval: 'text-status-waiting',
  error: 'text-status-error',
  delegate: 'text-accent-a',
  commit: 'text-accent-b',
}

export const logKey = (l: LogEntry) => `${l.id}-${l.ts}`

/** 묶기용 보낸 쪽: 앱 안내문(작은 회색 줄)과 일 기록 줄은 null — 묶음을 끊는다 */
function runSenderOf(l: LogEntry): string | null {
  if (l.type === 'reply' || l.type === 'result') return 'staff'
  if (l.type !== 'instruction' || internalLabel(l.text)) return null
  const teammate = teammateOf(l.text)
  return teammate ? `teammate:${teammate}` : 'me'
}

/** 연속 메시지 묶기: 내 지시끼리·같은 팀원 글끼리·직원 답끼리 5분 안에 이어지면 묶는다. 일 기록 줄·날짜선은 끊는다 (logKey 모음) */
export function continuedKeys(logs: readonly LogEntry[], dayStartIds: Set<number>) {
  const keys = new Set<string>()
  let prev: { from: string; ts: number } | null = null
  for (const l of logs) {
    const from = runSenderOf(l)
    if (!from) {
      prev = null
      continue
    }
    const cur = { from, ts: l.ts }
    if (!dayStartIds.has(l.id) && continuesRun(prev, cur)) keys.add(logKey(l))
    prev = cur
  }
  return keys
}

/** 말풍선 메뉴가 떠 있는 줄은 줄 밖까지 그린다 */
const LIVE_ROW = 'hover:[content-visibility:visible] focus-within:[content-visibility:visible]'

/** 묶음 안 말풍선의 시간: PC에서 마우스를 올리거나 안에 초점이 있을 때만 (폰엔 없음) */
function RunTime({ time }: { time: string }) {
  return <span className="text-muted-foreground shrink-0 text-[11px] leading-[22px] tabular-nums opacity-0 transition-opacity group-focus-within/run:opacity-100 group-hover/run:opacity-100 phone:hidden">{time}</span>
}

/** 왼쪽 말풍선 위 보낸 사람 줄: 얼굴·이름·시간 */
function SenderLine({ name, avatar, teamId, time }: { name: string; avatar: number; teamId: string | null; time: string }) {
  return (
    <div className="text-muted-foreground mb-1 flex items-center gap-2 text-xs leading-[18px] phone:text-sm">
      <Avatar avatar={avatar} name={name} teamId={teamId} className="size-6" />
      <b className="text-foreground font-semibold">{name}</b>
      <span className="tabular-nums">{time}</span>
    </div>
  )
}

/** 팀원이 보낸 지시·도움 요청의 보낸 사람 줄. 기록에는 이름만 있어 이름으로 얼굴을 찾는다 (퇴사·이름 바꿈이면 단체방처럼 기본 얼굴) */
function TeammateLine({ name, time }: { name: string; time: string }) {
  const sender = useOffice((s) => s.staff.find((x) => x.name === name))
  return <SenderLine name={name} avatar={sender?.avatar ?? 0} teamId={sender?.teamId ?? null} time={time} />
}

/**
 * 기록 한 줄 (시안 대화방 말풍선): 내 지시 = 오른쪽 연파랑 말풍선, 직원 답·보고 = 얼굴 + 연회색 말풍선(보고는 3줄 넘으면 접음),
 * 다른 팀원이 보낸 지시·도움 요청 = 직원 답과 같은 왼쪽 말풍선에 보낸 팀원 얼굴·이름,
 * 도구·상태 같은 일 기록 = 얼굴 칸만큼 들인 작은 한 줄. 지시 입력 중에 다시 그려지지 않도록 한 줄씩 메모한다.
 * 긴 기록: 화면 밖 줄은 그리기·배치를 건너뛴다(content-visibility)
 * 마우스를 올리거나 초점이 오면 건너뛰기를 푼다(LIVE_ROW) — 켜져 있으면 줄 밖을 그리지 않아 말풍선 위 [답장][복사]·아래 ⋯가 잘린다.
 * onReply·onJump는 다시 그리지 않게 고정된 함수로 넘긴다. onReply가 없으면(외부 직원) 복사만
 * 말풍선 줄 바깥 틀은 w-full로 폭을 정해 둔다 — 내용에 맞춰 줄면 건너뛴 동안의 임시 폭(4em·기억해 둔 옛 폭)이 남아 말풍선 한쪽이 잘린다
 */
export const LogItem = memo(function LogItem({ entry: l, name, avatar, teamId, isContinued = false, onReply, onJump }: { entry: LogEntry; name: string; avatar: number; teamId: string | null; isContinued?: boolean; onReply?: (entry: LogEntry) => void; onJump?: (logId: number) => void }) {
  const time = fmtDate(l.ts, HM)
  if (l.steps)
    return (
      <div data-log-id={l.id} className="w-full min-w-0 pl-8 phone:pl-0">
        <StepsCard steps={l.steps} />
      </div>
    )
  const internal = l.type === 'instruction' ? internalLabel(l.text) : undefined
  if (internal)
    return (
      <div className="flex min-w-0 gap-2 pl-8 text-xs leading-[18px] [contain-intrinsic-size:auto_1.5em] [content-visibility:auto] phone:text-sm phone:leading-5">
        <span className="text-muted-foreground w-[3.2em] shrink-0 tabular-nums">{time}</span>
        <InternalNote text={l.text} label={internal} />
      </div>
    )
  const reply = onReply && (() => onReply(l))
  const teammate = l.type === 'instruction' ? teammateOf(l.text) : undefined
  if (l.type === 'instruction' && !teammate) {
    // 앱이 뒤에 붙인 안내는 빼고 보인다 — 복사·길게 누르기 미리보기도 보이는 글과 같게
    const shown = bubbleTextOf(l.text)
    return (
      // 묶음 안 글은 위 글과 4px만 띄운다 (목록 간격 16px - 12px)
      <div data-log-id={l.id} className={cn('group/run ml-auto flex w-full max-w-[min(560px,88%)] min-w-0 flex-col items-end [contain-intrinsic-size:auto_4em] [content-visibility:auto]', LIVE_ROW, isContinued && '-mt-3 [contain-intrinsic-size:auto_3em]')}>
        {!isContinued && (
          <div className="text-muted-foreground mb-1 flex items-center gap-2 text-xs leading-[18px] phone:text-sm">
            <span className="tabular-nums">{time}</span>
            <b className="text-foreground font-semibold">{t('v2staff.me')}</b>
          </div>
        )}
        <div className="flex max-w-full min-w-0 items-end justify-end gap-1.5">
          {isContinued && <RunTime time={time} />}
          <CopyMenuBubble text={shown} onReply={reply} className={cn('bg-(--sel) text-foreground selectable min-w-0 rounded-[18px] px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] phone:text-base phone:leading-6', !isContinued && 'rounded-tr-[4px]', l.isCanceled && 'opacity-55')}>
            {l.replyTo && <ReplyQuoteLine name={l.replyTo.from === 'me' ? t('chat.reply.me') : (l.replyTo.name ?? name)} text={l.replyTo.text} onJump={onJump && (() => onJump(l.replyTo!.id))} />}
            <InstructionBody text={shown} />
            <AttachmentView attachments={l.attachments} size="sm" />
          </CopyMenuBubble>
        </div>
        <LogCancel staffId={l.staffId} logId={l.id} isCanceled={Boolean(l.isCanceled)} />
      </div>
    )
  }
  if (l.type === 'reply' || l.type === 'result' || teammate)
    return (
      <div data-log-id={l.id} className={cn('group/run flex w-full max-w-[min(560px,92%)] min-w-0 flex-col [contain-intrinsic-size:auto_5em] [content-visibility:auto]', LIVE_ROW, isContinued && '-mt-3 [contain-intrinsic-size:auto_4em]')}>
        {!isContinued && (teammate ? <TeammateLine name={teammate} time={time} /> : <SenderLine name={name} avatar={avatar} teamId={teamId} time={time} />)}
        <div className="flex min-w-0 items-end gap-1.5">
          <CopyMenuBubble text={l.text} onReply={reply} menuSide="left" className={cn('bg-(--fill) selectable min-w-0 rounded-[18px] px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] phone:text-base phone:leading-6', !isContinued && 'rounded-tl-[4px]')}>
            {teammate ? (
              <InstructionBody text={l.text} />
            ) : (
              <Clamp lines={l.type === 'result' ? 3 : 8}>
                <Markdown>{l.text}</Markdown>
              </Clamp>
            )}
          </CopyMenuBubble>
          {isContinued && <RunTime time={time} />}
        </div>
        {l.attachments && l.attachments.length > 0 && (
          <div className="mt-2">
            <AttachmentView attachments={l.attachments} size="sm" />
          </div>
        )}
      </div>
    )
  return (
    <div className="text-muted-foreground flex min-w-0 gap-2 pl-8 text-xs leading-[18px] [contain-intrinsic-size:auto_1.5em] [content-visibility:auto] phone:text-sm phone:leading-5">
      <span className="w-[3.2em] shrink-0 tabular-nums">{time}</span>
      <span className={cn('shrink-0 font-semibold', LOG_COLOR[l.type])}>{t(LOG_LABEL[l.type])}</span>
      <span className={cn('selectable min-w-0 flex-1 break-words whitespace-pre-wrap', l.type === 'error' && 'text-status-error')}>
        {l.type === 'error' ? (
          <>
            {t('staffPanel.log.errorEasy')}
            <ErrorDetail raw={trOr(l.textI18n, l.text)} />
          </>
        ) : (
          <IconText text={trOr(l.textI18n, l.text)} size={13} isLeadingOnly />
        )}
      </span>
    </div>
  )
})

/** 지시 앞머리 '[○○의 도움 요청]' 등 → 보낸 곳 칩. 매뉴얼은 '매뉴얼 · 매뉴얼 이름' */
function SourceChip({ source }: { source: NonNullable<InstructionParts['source']> }) {
  const isManual = source.kind === 'manual'
  const name = isManual ? t('staffPanel.instr.manual') : source.name
  const tail = isManual ? source.name : t(source.kind === 'help' ? 'staffPanel.instr.help' : 'staffPanel.instr.order')
  return (
    <span className="bg-card text-muted-foreground inline-flex max-w-full items-center gap-1 rounded-full py-0 pr-[7px] pl-[3px] text-[11px] leading-[18px] whitespace-nowrap">
      <span className={cn('grid size-[13px] shrink-0 place-items-center rounded-full text-[8.5px] leading-[13px] font-bold text-white dark:text-background', isManual ? 'bg-status-waiting' : 'bg-accent-a')}>
        {isManual ? <BookOpenIcon className="size-2" /> : Array.from(name)[0]}
      </span>
      <b className="text-foreground font-semibold">{name}</b>
      <span className="truncate">· {tail}</span>
    </span>
  )
}

/**
 * 지시 본문: 앞머리는 칩·굵은 제목으로, 끝의 '(끝나면 … 보고하세요)'는 작은 안내로 바꿔 보인다 (저장된 글은 그대로).
 * 4줄이 넘으면 접고 '더 보기 (N줄)'. 접힘은 화면에서만 기억한다 (새로 열면 접힘)
 */
function InstructionBody({ text }: { text: string }) {
  const parts = useMemo(() => splitInstruction(text), [text])
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [lines, setLines] = useState(0) // 넘칠 때만 전체 줄 수, 아니면 0
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || isOpen) return
    const measure = () => {
      if (el.scrollHeight <= el.clientHeight + 1) return setLines(0)
      const p = el.querySelector('p') ?? el
      const lh = parseFloat(getComputedStyle(p).lineHeight) || parseFloat(getComputedStyle(p).fontSize) * 1.5
      setLines(Math.max(5, Math.round(el.scrollHeight / lh)))
    }
    measure()
    // 패널 폭이 바뀌면 줄 수도 바뀌니 다시 잰다 (화면 밖이라 처음에 못 잰 줄도 보이면 잰다)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isOpen, parts.body])
  return (
    <div className="min-w-0">
      {(parts.source || parts.title) && (
        <div className="mb-[3px] flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {parts.source && <SourceChip source={parts.source} />}
          {parts.title && <span className="text-[12.5px] font-semibold">{parts.title}</span>}
        </div>
      )}
      {parts.body && (
        // 지시는 대표가 엔터로 나눈 줄을 그대로 살린다 (마크다운은 한 줄 바꿈을 이어 붙인다)
        <div id={id} ref={ref} className={cn(!isOpen && 'line-clamp-4')}>
          <Markdown className="[&_li]:whitespace-pre-line [&_p]:whitespace-pre-line">{parts.body}</Markdown>
        </div>
      )}
      {(lines > 0 || isOpen) && (
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((v) => !v)} className="text-primary mt-0.5 text-[13px] font-semibold hover:underline phone:text-base">
          {isOpen ? t('v2staff.clampLess') : t('v2staff.clampMore', { n: lines })}
        </button>
      )}
      {parts.reportTo && <div className="text-muted-foreground mt-1 flex items-center gap-1 text-[11px]">↩ {t('staffPanel.instr.reportTo', { name: parts.reportTo })}</div>}
    </div>
  )
}

/**
 * 앱이 직원에게 보낸 안내문(자동 점검·팀원 보고 전달 등): 원문 대신 쉬운 이름 한 줄, 누르면 원문을 펼친다.
 * 펼침은 화면에서만 기억한다 (새로 열면 접힘)
 */
export function InternalNote({ text, label, className }: { text: string; label: InternalLabel; className?: string }) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className={cn('text-muted-foreground min-w-0 flex-1', className)}>
      <button type="button" aria-expanded={isOpen} aria-controls={id} title={t('staffPanel.internal.hint')} onClick={() => setIsOpen((v) => !v)} className="hover:text-foreground flex max-w-full min-w-0 items-center gap-1 text-left">
        <ChevronRightIcon className={cn('size-3 shrink-0 transition-transform', isOpen && 'rotate-90')} />
        <span className="truncate">{internalText(label)}</span>
      </button>
      {isOpen && (
        <div id={id} className="selectable mt-1 ml-4 border-l-2 pl-2 break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
          {text}
        </div>
      )}
    </div>
  )
}

/** 날짜가 바뀌는 자리의 구분선 (예: 11월 6일 (금), 올해가 아니면 연도도) */
export const DayDivider = memo(function DayDivider({ ts }: { ts: number }) {
  const label = dayLabel(ts)
  return (
    <div role="separator" className="text-muted-foreground flex items-center gap-2 py-1 text-xs font-medium phone:text-sm">
      <span className="bg-(--line) h-px flex-1" />
      {label}
      <span className="bg-(--line) h-px flex-1" />
    </div>
  )
})

/** 기록 맨 위: 이전 기록을 불러오는 중·더 보기, 더 없으면 '처음 기록이에요' (실패는 탭 위 빨간 띠가 알린다) */
export function OlderLogsTop({ hasMore, state, onLoad }: { hasMore: boolean; state: OlderState; onLoad: () => void }) {
  if (!hasMore) return <p className="text-muted-foreground py-1 text-center text-xs phone:text-sm">{t('v2staff.first')}</p>
  if (state === 'loading') return <LoadingNote className="justify-center py-1">{t('v2staff.loading')}</LoadingNote>
  return (
    <button type="button" onClick={onLoad} className="text-primary self-center py-1 text-[13px] font-semibold hover:underline phone:text-base">
      {t('v2staff.olderMore')}
    </button>
  )
}
