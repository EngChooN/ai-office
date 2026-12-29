import { useRef, useState } from 'react'
import { MessageCircleQuestionIcon, SendIcon, XIcon } from 'lucide-react'
import { Markdown } from '@/components/markdown'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isWindows } from '@/lib/platform'
import { cn } from '@/lib/utils'
import { isInstantQuestion } from '@shared/questionAnswer'
import type { Approval, StaffQuestion } from '@shared/types'
import { t } from '@shared/i18n'
import { RoomCard } from './ChatExtras'
import { QuestionBox, StopWorkButton } from './QuestionBox'
import { sendResult, type SendFailKind } from './today/pendingOutcome'
import { useAnswerShortcut } from './questionShortcut'

/**
 * 대화 안 질문 카드 (단체방·빠른 대화·직원 패널): 설명 글 + 질문 + 선택지.
 * 질문 1개·하나만 고르기면 누르는 즉시 답하고(isInstantQuestion), 그 밖에는 고른 뒤 [답하기](QuestionBox).
 * 보내는 동안 잠그고, 성공하면 카드가 사라질 때까지 잠근 채 둔다
 */
export function QuestionCard({ approval: a, lead, hideStop = false }: { approval: Approval; /** 질문과 떨어져 있는 설명 글 */ lead?: string; hideStop?: boolean }) {
  const [isBusy, setIsBusy] = useState(false)
  const [failKind, setFailKind] = useState<SendFailKind | null>(null)
  // 화면이 다시 그려지기 전에 두 번 눌러도 한 번만 보낸다
  const isSending = useRef(false)
  const send = async (run: () => Promise<unknown>) => {
    if (isSending.current) return
    isSending.current = true
    setIsBusy(true)
    setFailKind(null)
    const r = await sendResult(run)
    if (r.phase === 'done') return
    isSending.current = false
    setIsBusy(false)
    setFailKind(r.failKind ?? 'error')
  }
  const answer = (answers: Record<string, string>) => void send(() => window.office.answerQuestion(a.id, answers))
  const skip = () => void send(() => window.office.decide(a.id, false))
  const questions = a.questions ?? []
  const isInstant = isInstantQuestion(questions)
  // 외부 직원 질문은 넘기면 원래 창에 다시 뜬다 — ✕ 대신 글자 버튼으로
  const isExternal = a.staffId.startsWith('ext:')
  return (
    <RoomCard
      icon={<MessageCircleQuestionIcon />}
      title={t('talk.card.question')}
      badge={
        <>
          <Badge variant="wait">{t('talk.card.waitAnswer')}</Badge>
          {isInstant && !isExternal && (
            <Button variant="ghost" size="icon" className="-my-1 -mr-1.5 size-8 shrink-0 rounded-full max-md:size-11" onClick={skip} disabled={isBusy} aria-label={t('question.skip')} title={t('question.skip')}>
              <XIcon />
            </Button>
          )}
        </>
      }
    >
      {lead && (
        <div className="selectable text-muted-foreground max-h-40 overflow-y-auto [overflow-wrap:anywhere]">
          <Markdown className="[&_p]:whitespace-pre-line">{lead}</Markdown>
        </div>
      )}
      {isInstant ? (
        <InstantAnswer approval={a} question={questions[0]} isBusy={isBusy} onAnswer={(text) => answer({ [questions[0].question]: text })} />
      ) : (
        <QuestionBox approval={a} onAnswer={answer} onSkip={skip} isBusy={isBusy} hideStop={hideStop} />
      )}
      {failKind && (
        <p role="alert" className="text-err m-0 text-xs max-md:text-sm">
          {t(failKind === 'stale' ? 'question.gone' : 'island.failed')}
        </p>
      )}
      {isInstant && (isExternal || !hideStop) && (
        <div className="flex">
          {isExternal ? (
            <Button size="sm" variant="ghost" onClick={skip} disabled={isBusy}>
              {t('question.answerExternal')}
            </Button>
          ) : (
            <StopWorkButton staffId={a.staffId} className="ml-auto" />
          )}
        </div>
      )}
    </RoomCard>
  )
}

const KEYCAP = 'inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-current/40 px-1 font-sans text-[11px] leading-none font-medium'

/** 선택지 버튼(누르면 바로 답) + 직접 적어 답하기. 첫 번째가 추천안 */
function InstantAnswer({ approval, question: q, isBusy, onAnswer }: { approval: Approval; question: StaffQuestion; isBusy: boolean; onAnswer: (text: string) => void }) {
  const [custom, setCustom] = useState('')
  const [sent, setSent] = useState('')
  const firstRef = useRef<HTMLButtonElement>(null)
  const send = (text: string) => {
    if (isBusy || !text) return
    setSent(text)
    onAnswer(text)
  }
  const text = custom.trim()
  // 직접 적던 글이 있으면 추천 답이 대신 나가지 않게 단축키를 쉰다
  const isShortcut = useAnswerShortcut(approval, firstRef, !isBusy && !text, () => send(q.options[0].label))
  const isDetailed = q.options.some((o) => o.description)
  return (
    <div role="group" aria-label={q.question} aria-busy={isBusy} className="flex min-w-0 flex-col gap-2.5">
      <div className="selectable text-sm leading-[22px] font-medium [overflow-wrap:anywhere] max-md:text-base max-md:leading-6">
        {q.header && <span className="bg-primary/15 text-primary mr-1.5 rounded px-1.5 text-[11px] font-semibold max-md:text-xs">{q.header}</span>}
        {q.question}
      </div>
      {/* 설명이 붙은 선택지는 한 줄에 하나씩, 이름뿐이면 나란히 */}
      <div className={cn('flex min-w-0 gap-2', isDetailed ? 'flex-col' : 'flex-wrap')}>
        {q.options.map((o, i) => (
          <Button
            key={o.label}
            ref={i === 0 ? firstRef : undefined}
            variant={i === 0 ? 'default' : 'secondary'}
            disabled={isBusy}
            onClick={() => send(o.label)}
            className={cn(
              'h-auto min-h-9 max-w-full min-w-0 shrink gap-2 rounded-xl px-3 py-1.5 text-left leading-5 whitespace-normal [overflow-wrap:anywhere] max-md:min-h-11 max-md:text-base max-md:leading-6',
              isDetailed && 'w-full justify-start',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {i === 0 && <span className="sr-only">{t('question.recommended')}: </span>}
                {isBusy && sent === o.label ? t('approval.processing') : o.label}
              </span>
              {o.description && <span className={cn('block text-xs leading-[18px] max-md:text-sm', i === 0 ? 'opacity-90' : 'text-muted-foreground')}>{o.description}</span>}
            </span>
            {i === 0 && isShortcut && (
              <span aria-hidden className="flex shrink-0 gap-1">
                <kbd className={KEYCAP}>{isWindows() ? 'Ctrl' : '⌘'}</kbd>
                <kbd className={KEYCAP}>↵</kbd>
              </span>
            )}
          </Button>
        ))}
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Input
          data-unsaved
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            send(text)
          }}
          disabled={isBusy}
          placeholder={t('question.customShort')}
          aria-label={t('question.customShort')}
          className="h-9 min-w-0 flex-1 text-sm max-md:h-11 max-md:text-base"
        />
        <Button size="icon" variant="secondary" className="size-9 shrink-0 max-md:size-11" onClick={() => send(text)} disabled={isBusy || !text} aria-label={t('question.answer')} title={t('question.answer')}>
          <SendIcon />
        </Button>
      </div>
    </div>
  )
}
