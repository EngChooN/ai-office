import type { Staff, StaffProgress } from '@shared/types'
import { ChevronDownIcon } from 'lucide-react'
import { PROGRESS_LABEL, PROGRESS_STATUS } from '@shared/progressView'
import { t } from '@shared/i18n'
import { internalName } from '@shared/instructionHead'
import { cn } from '@/lib/utils'
import { Markdown } from '@/components/markdown'
import { Avatar } from './StaffCard'
import { STATUS_META } from './status'
import { HelperPanel, HelpersToggle, useHelpersOpen } from '@/components/helper-badge'
import { StopButton } from './StopControls'
import { TypingDots } from '@/components/typing-dots'

/** 지시를 받은 직원이 답하기 전까지의 상태 한 줄 (#9) — 대화방(chat)과 직원 패널 업무 탭(panel)이 같이 쓴다. writing: 1:1 대화에서 쓰고 있는 답 글 (다 쓰면 진짜 말풍선으로 올라온다 — 단체방은 이름만 'OO 쓰는 중…') */
export function ProgressLine({ staff, progress, variant, writing, onStop }: { staff: Pick<Staff, 'name' | 'avatar' | 'activity' | 'teamId' | 'provider' | 'equipment' | 'helpers'>; progress: StaffProgress; variant: 'chat' | 'panel'; writing?: string; /** 대화방: 상태 글 오른쪽 [중지] */ onStop?: () => Promise<unknown> }) {
  // 도우미 N명과 함께 ▾ — 펼친 목록은 상태 줄 아래에 (폭이 320 미만이면 ×N, 줄을 감싼 @container 기준)
  const helpers = useHelpersOpen()
  const helperToggle = <HelpersToggle staff={staff} isOpen={helpers.isOpen} onToggle={helpers.toggle} />
  const meta = STATUS_META[PROGRESS_STATUS[progress.state]]
  const detail = progress.state === 'working' && staff.activity ? staff.activity : ''
  const more = progress.queued > 0 ? t('progress.more', { count: progress.queued }) : ''
  const dot = <span className={cn('size-2 shrink-0 rounded-full', meta.dot, progress.state === 'working' && 'animate-pulse')} />

  if (variant === 'chat') {
    return (
      <div className="@container min-w-0">
      <div role="status" className="text-muted-foreground flex min-w-0 items-center gap-2 text-xs">
        <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-5" />
        <span className="text-foreground max-w-[40%] min-w-0 truncate font-medium">{staff.name}</span>
        {dot}
        <span className={cn('min-w-0 truncate font-medium', meta.text)}>{t(PROGRESS_LABEL[progress.state])}</span>
        {onStop && <StopButton onStop={onStop} title={t('stop.staffTitle', { name: staff.name })} className="h-6 gap-1 px-2 text-[11px] leading-4 phone:h-auto phone:min-h-9 phone:px-3 phone:text-sm" />}
        {/* 자리가 모자라면 이름·상태보다 이 글이 먼저 줄어든다 */}
        {detail && <span className="min-w-0 shrink-[999] truncate">· {detail}</span>}
        {more && <span className="shrink-0">· {more}</span>}
        {helperToggle}
      </div>
      <HelperPanel staff={staff} isOpen={helpers.isOpen} className="mt-1 rounded-lg border" />
      {writing && (
        <div aria-live="off" title={t('tuning.writing')} className="bg-muted/50 mt-1.5 ml-7 rounded-lg border px-3 py-2 text-sm">
          <span className="text-status-working mb-1 block text-[11px] font-medium">
            {t('tuning.writing')} <TypingDots className="ml-0.5 align-middle" />
          </span>
          <Markdown>{writing}</Markdown>
        </div>
      )}
      </div>
    )
  }

  return (
    <section role="status" className="@container border-b px-4 py-3 text-xs">
      <div className="flex min-w-0 items-center gap-2">
        {dot}
        <span className={cn('font-medium', meta.text)}>{t(PROGRESS_LABEL[progress.state])}</span>
        {progress.requestedBy && <span className="bg-muted text-muted-foreground truncate rounded px-1.5 py-0.5">{t('progress.helpFrom', { name: progress.requestedBy })}</span>}
        {helperToggle}
        {more && <span className="text-muted-foreground ml-auto shrink-0">{more}</span>}
      </div>
      {progress.text && <p className="mt-1 truncate">{internalName(progress.text) ?? progress.text}</p>}
      {detail && <p className="text-muted-foreground mt-0.5 truncate">{detail}</p>}
      <HelperPanel staff={staff} isOpen={helpers.isOpen} className="-mx-4 mt-2 -mb-3" />
    </section>
  )
}

/** 대기 메시지 한 건 — name을 주면 "OO 님에게 ·"를 붙인다 (대화방은 여러 직원 것을 함께 보여 준다) */
export type WaitingItem = { staffId: string; id: string; text: string; name?: string; /** 직원이 이미 들었다 (now = 곧 답한다 · later = 하던 일 끝나고 한다) */ heard?: 'now' | 'later' }

/** 대기 메시지를 펼쳐 두는 최대 수 — 넘으면 "대기 N건"으로 접는다 */
const WAITING_OPEN_MAX = 3

/**
 * 대기 메시지: 일하는 중에 보내 앱이 들고 있는 지시 — 기록을 위로 스크롤해도 보이게 입력칸 바로 위(스크롤 영역 밖)에 둔다.
 * '지금 보내기'(하던 일을 멈추고 바로 전한다)·'취소'. 보내지면 기록에 지시로 들어가고 여기서 빠진다
 */
export function WaitingCards({ items, className }: { items: readonly WaitingItem[]; className?: string }) {
  const cards = items.map((w) => (
    <li key={w.id} className="border border-status-waiting/40 bg-[color-mix(in_srgb,var(--status-waiting)_10%,var(--surface))] flex min-w-0 items-start gap-2 rounded-2xl px-3.5 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-status-waiting flex items-center gap-1.5 text-[11px] font-medium">
          <span className="bg-status-waiting size-1.5 shrink-0 rounded-full" />
          {w.heard ? `${w.name ? `${w.name} · ` : ''}${t(w.heard === 'later' ? 'progress.waiting.later' : 'progress.waiting.heard')}` : w.name ? t('progress.waiting.labelTo', { name: w.name }) : t('progress.waiting.label')}
        </span>
        <p title={w.text} className="line-clamp-2 min-w-0 text-xs break-words whitespace-pre-line">
          {internalName(w.text) ?? w.text}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
        <button type="button" onClick={() => void window.office.waitingAction(w.staffId, w.id, 'now')} className="bg-primary text-primary-foreground hover:bg-primary/90 min-h-7 rounded-full px-3 text-[11px] font-semibold max-md:min-h-11 max-md:px-4 max-md:text-sm">
          {t('progress.waiting.sendNow')}
        </button>
        <button type="button" onClick={() => void window.office.waitingAction(w.staffId, w.id, 'cancel')} className="bg-fill hover:bg-fill-hover text-foreground min-h-7 rounded-full px-3 text-[11px] font-medium max-md:min-h-11 max-md:px-4 max-md:text-sm">
          {t('progress.waiting.cancel')}
        </button>
      </div>
    </li>
  ))
  return (
    // 평면 카드 (46절 A, 12-07 대표: 읽을 내용이라 유리 아님) — 대화방은 떠 있는 입력줄 안이라 뒤 글자가 비치지 않게 불투명 바탕에 상태 색을 섞는다
    <section aria-label={t('progress.waiting.list')} className={cn('max-h-[40%] shrink-0 overflow-y-auto px-4 pt-2 pb-3', className)}>
      {items.length > WAITING_OPEN_MAX ? (
        <details className="group/w">
          <summary className="border border-status-waiting/40 bg-[color-mix(in_srgb,var(--status-waiting)_10%,var(--surface))] text-status-waiting inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold max-md:min-h-11 max-md:text-sm">
            <span className="bg-status-waiting size-1.5 shrink-0 rounded-full" />
            {t('progress.more', { count: items.length })}
            <ChevronDownIcon aria-hidden className="size-3.5 transition-transform group-open/w:rotate-180" />
          </summary>
          <ol className="mt-2 flex flex-col gap-1.5">{cards}</ol>
        </details>
      ) : (
        <ol className="flex flex-col gap-1.5">{cards}</ol>
      )}
    </section>
  )
}
