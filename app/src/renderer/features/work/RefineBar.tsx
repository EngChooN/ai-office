// '지시문으로 다듬기' 줄 (시안 4번 pc/04-refine-instruction) — 새 업무 창·메모 '일 시키기'·오늘 빠른 입력칸이 같이 쓴다.
// 입력칸 아래 줄을 따로: [✦ 지시문으로 다듬기] + "누를 때만 AI를 써요" (+ 같은 도구 줄에 다른 도구, 좁으면 다음 줄로 꺾인다).
// 누르면 원문은 그대로 두고 원문 아래 '초안' 상자 → [그대로 두기] [이걸로 바꾸기]. 바꿔도 보내지 않는다(그 자리 시작 버튼을 눌러야 시작).
// 결과가 나온 뒤 원문을 고치면 옛 원문 기준이라 초안·실패 줄을 닫는다. 판단은 shared/refineFilePlanUi (시험 scripts/refineFilePlanUi.test.mts)
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Loader2Icon, SparkleIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getLang, t } from '@shared/i18n'
import { REFINE_INPUT_MAX, type RefinePurpose, type RefineResult } from '@shared/refineInstruction'
import { isRefineFresh, refineLockOf, withRefineTimeout } from '@shared/refineFilePlanUi'
import { josa } from './boardModel'

const NOTE = 'text-muted-foreground text-sm leading-5 phone:text-base phone:leading-6'

/** 안내 문구의 {start} — "[맡기고 시작]을"처럼 괄호와 한국어 '을/를'까지 (다른 언어는 괄호만) */
export const startVars = (start: string) => ({ start: `[${start}]${getLang() === 'ko' ? josa(start, '을를') : ''}` })

type Outcome = { basis: string } & ({ kind: 'ok'; result: RefineResult } | { kind: 'fail' } | { kind: 'timeout' })

export function RefineBar({
  text,
  purpose,
  onApply,
  startLabel,
  lockReason,
  tools,
  toolNote,
  below,
  isMemo,
  className,
}: {
  /** 지금 입력칸 글 (원문) */
  text: string
  purpose: RefinePurpose
  /** [이걸로 바꾸기] — 입력칸 글을 초안으로 바꾼다 (보내지 않는다) */
  onApply(revised: string): void
  /** 그 자리 시작 버튼 이름 — 안내 "[…]을 눌러야 시작돼요" */
  startLabel: string
  /** 따로 잠글 까닭 (예: 메모를 여러 업무로 나눠 보낼 때) — 있으면 버튼을 잠그고 이 글을 보인다 */
  lockReason?: string
  /** 같은 도구 줄에 함께 설 버튼 (10번 '이 파일로 계획 만들기'). 있으면 버튼끼리 한 줄(좁으면 꺾임)에 서고 안내는 아래 줄로 내린다 (시안 10번 after-1400) */
  tools?: ReactNode
  /** tools 버튼의 안내 한 줄 ("계획 만들기: …") */
  toolNote?: ReactNode
  /** 도구 줄 바로 아래에 붙일 것 (계획 요청 [뒤에 추가] 묻기 등) */
  below?: ReactNode
  /** 메모 창 — 초안 머리 "메모 원문은 그대로 있어요" */
  isMemo?: boolean
  className?: string
}) {
  const [busyBasis, setBusyBasis] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const reqRef = useRef(0)
  const isAlive = useRef(true)
  useEffect(
    () => () => {
      isAlive.current = false
    },
    [],
  )

  const isBusy = busyBasis !== null && isRefineFresh(busyBasis, text)
  const lock = refineLockOf(text, isBusy)
  const isLocked = Boolean(lock) || Boolean(lockReason)
  // 받아 둔 결과는 그때 원문과 지금 글이 같을 때만 보인다 (원문을 고치면 닫힘)
  const shown = outcome && isRefineFresh(outcome.basis, text) ? outcome : null

  const run = async () => {
    if (isLocked) return
    const basis = text
    const id = ++reqRef.current
    setBusyBasis(basis)
    setOutcome(null)
    try {
      // AI가 답하지 않아도 '다듬는 중'에 갇히지 않게 시간 제한 (넘으면 결과는 버린다)
      const result = await withRefineTimeout(window.office.refineInstruction(basis, purpose))
      if (isAlive.current && id === reqRef.current) setOutcome({ basis, kind: 'ok', result })
    } catch (e) {
      const kind = e instanceof Error && e.message === 'timeout' ? 'timeout' : 'fail'
      if (isAlive.current && id === reqRef.current) setOutcome({ basis, kind })
    } finally {
      if (isAlive.current && id === reqRef.current) setBusyBasis(null)
    }
  }
  const close = () => setOutcome(null)
  /** 기다리다 [그만두기] — 늦게 온 결과는 버린다. 원문은 그대로 */
  const cancel = () => {
    reqRef.current++
    setBusyBasis(null)
    setOutcome(null)
  }
  const apply = (revised: string) => {
    setOutcome(null)
    onApply(revised)
  }

  const reason = lockReason || (lock === 'tooLong' ? t('refine.tooLong', { n: REFINE_INPUT_MAX.toLocaleString() }) : '')
  const draft = shown?.kind === 'ok' && !shown.result.isSame ? shown.result.revised : null

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)} data-refine-bar>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        {/* 폰: 보낼 글 아래 전폭 버튼, 'AI를 써요'는 그 아래 줄 (시안 4번 폰) */}
        <span className="phone:w-full inline-flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="secondary" disabled={isLocked} aria-busy={isBusy || undefined} onClick={() => void run()} className="phone:min-h-12 phone:w-full">
            {isBusy ? <Loader2Icon className="animate-spin" aria-hidden /> : <SparkleIcon aria-hidden />}
            {isBusy ? t('refine.busy') : t('refine.btn')}
          </Button>
          {isBusy && (
            <Button type="button" variant="ghost" onClick={cancel}>
              {t('refine.cancel')}
            </Button>
          )}
          {!tools && <span className={NOTE}>{t('refine.costNote')}</span>}
        </span>
        {tools}
      </div>
      {tools && (
        <div className="flex flex-col gap-0.5">
          <span className={NOTE}>{t('refine.costNoteTagged')}</span>
          {toolNote && <span className={NOTE}>{toolNote}</span>}
        </div>
      )}
      {reason && <p className={cn(NOTE, 'm-0')}>{reason}</p>}
      {below}
      {isBusy && (
        <p role="status" className="sr-only">
          {t('refine.busy')}
        </p>
      )}
      {(shown?.kind === 'fail' || shown?.kind === 'timeout') && (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-sm leading-5 font-semibold text-(--err) phone:text-base phone:leading-6">{t(shown.kind === 'timeout' ? 'refine.timeout' : 'refine.fail')}</span>
          <Button type="button" variant="secondary" onClick={() => void run()} disabled={isLocked}>
            {t('refine.retry')}
          </Button>
        </div>
      )}
      {shown?.kind === 'ok' && shown.result.isSame && (
        <p role="status" className={cn(NOTE, 'm-0')}>
          {t('refine.same')}
        </p>
      )}
      {draft !== null && (
        <div className="flex min-w-0 flex-col gap-2 rounded-(--r-in) bg-(--surface-2) p-4" data-refine-draft>
          <span className="text-muted-foreground text-sm leading-5 font-semibold phone:text-base phone:leading-6">{t(isMemo ? 'refine.draftMemo' : 'refine.draft')}</span>
          <p className="selectable m-0 text-sm leading-6 font-semibold whitespace-pre-wrap [overflow-wrap:anywhere] phone:text-base">{draft}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" className="phone:min-h-12 min-h-10" onClick={close}>
              {t('refine.keep')}
            </Button>
            <Button type="button" className="phone:min-h-12 min-h-10" onClick={() => apply(draft)}>
              {t('refine.apply')}
            </Button>
          </div>
          <span className={NOTE}>{t('refine.applyNote', startVars(startLabel))}</span>
        </div>
      )}
    </div>
  )
}
