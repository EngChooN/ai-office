import { useId, useState } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtNumber, t, tr, trOr } from '@shared/i18n'
import { toolDisplayName } from '@shared/computerTools'
import { approvalSummaryView } from '@shared/approvalAiGuess'
import { foldSendText, headlineWithSendText } from '@shared/approvalEffectUi'
import type { Approval } from '@shared/types'
import { WaitReasonLine } from './WaitReasonLine'

const RAW_BOX = 'text-muted-foreground selectable max-h-32 overflow-auto rounded p-2 font-mono text-[11px] break-all whitespace-pre-wrap'

/** 브라우저로 보낼 글 전문 — 2,000자를 넘으면 앞부분만 보이고 '…외 n자'로 펼친다. 길어도 상자 안에서 스크롤해 승인·반려 버튼이 밀려나지 않는다 */
export function SendText({ text, isTitled = true, className }: { text: string; isTitled?: boolean; className?: string }) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const { head, rest } = foldSendText(text)
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {isTitled && <div className="text-muted-foreground text-xs phone:text-base">{t('approval.sendText.title', { n: fmtNumber(text.length) })}</div>}
      {/* 키보드로도 스크롤할 수 있게 초점을 받는다 */}
      <div id={id} tabIndex={0} role="group" aria-label={t('approval.sendText.title', { n: fmtNumber(text.length) })} className={cn('selectable focus-ring max-h-64 overflow-auto rounded p-2 text-sm leading-[22px] break-words whitespace-pre-wrap [overflow-wrap:anywhere] phone:text-base phone:leading-6', className)}>
        {isOpen ? text : head}
      </div>
      {rest > 0 && (
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((v) => !v)} className="flex items-center gap-0.5 self-start text-left text-xs font-medium opacity-70 hover:opacity-100 phone:min-h-10 phone:text-base">
          {isOpen ? t('approval.sendText.less') : t('approval.sendText.more', { n: fmtNumber(rest) })}
          <ChevronDownIcon className={cn('size-3.5 shrink-0 transition-transform duration-150 ease-out motion-reduce:transition-none', isOpen && 'rotate-180')} />
        </button>
      )}
    </div>
  )
}

/**
 * 결재 카드 본문(질문·다른 PC 변경 묶음 제외): 제목 → AI 추정 → 기다리는 이유 → 복원됨 → 보낼 글 전문(브라우저 입력) → 원문.
 * 효과 문장(effectI18n)이 있으면 그게 제목이다. 확실한 효과 문장이면 원문을 접고, 결과를 모른다는 문장·AI 추정이면 원문을 펼쳐 둔다(approvalSummaryView).
 * boxClassName: 원문 박스 바탕 (카드 바탕이 bg-muted인 곳은 bg-card로 뒤집는다)
 */
export function ApprovalSummary({ approval: a, boxClassName = 'bg-muted' }: { approval: Approval; boxClassName?: string }) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const raw = trOr(a.summaryI18n, a.summary)
  const isCommand = a.toolName === 'Bash'
  const view = approvalSummaryView(a)
  return (
    <div className="flex flex-col gap-1">
      <div className="text-sm font-medium break-keep [overflow-wrap:anywhere]">{view.headline ? tr(a.sendText ? headlineWithSendText(view.headline) : view.headline) : toolDisplayName(a.toolName)}</div>
      {view.guess && <div className="text-muted-foreground text-xs break-keep [overflow-wrap:anywhere]">{tr(view.guess)}</div>}
      <WaitReasonLine reason={a.waitReason} />
      {a.isRestored && <div className="text-muted-foreground text-xs">↻ {t('approval.restored')}</div>}
      {a.sendText && <SendText text={a.sendText} className={boxClassName} />}
      {/* 전문이 있으면 원문(80자에서 잘리고 비밀번호 칸을 가리지 않은 입력)은 보이지 않는다 */}
      {a.sendText ? null : !view.rawOpen ? (
        <>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={id}
            onClick={() => setIsOpen((v) => !v)}
            className="flex items-center gap-0.5 self-start text-xs font-medium whitespace-nowrap opacity-70 hover:opacity-100"
          >
            {t(isOpen ? (isCommand ? 'approval.effect.hideCommand' : 'approval.effect.hideContent') : isCommand ? 'approval.effect.showCommand' : 'approval.effect.showContent')}
            <ChevronDownIcon className={cn('size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none', isOpen && 'rotate-180')} />
          </button>
          {isOpen && <pre id={id} className={cn(RAW_BOX, boxClassName)}>{raw}</pre>}
        </>
      ) : (
        <pre className={cn(RAW_BOX, boxClassName)}>{raw}</pre>
      )}
    </div>
  )
}
