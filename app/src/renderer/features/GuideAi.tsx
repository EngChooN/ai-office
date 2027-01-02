// 업무 지침 칸 아래 'AI가 써 주기': 바라는 것을 적으면 새 지침을 보여 준다. 칸의 글은 [이걸로 바꾸기]를 눌러야 바뀌고, 저장은 원래 저장 버튼이 한다
import { useEffect, useRef, useState } from 'react'
import { Loader2Icon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Textarea } from '@/components/ui/textarea'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { lineDiff } from '@shared/lineDiff'
import { withRefineTimeout } from '@shared/refineFilePlanUi'
import { TEAM_REQUEST_MAX } from '@shared/teamDraft'
import { isTutorialRunning } from '@shared/tutorial'

const TIMEOUT_MS = 120_000
const WISHES: TKey[] = ['aiGuide.wish.kind', 'aiGuide.wish.short', 'aiGuide.wish.ask']
const NOTE = 'text-muted-foreground phone:text-base m-0 text-xs'

export function GuideAi({ role, guide, onApply, startsOpen = false }: { role: string; guide: string; onApply: (guide: string) => void; startsOpen?: boolean }) {
  const isTutorial = useOffice((s) => isTutorialRunning(s.tutorial))
  const [isOpen, setIsOpen] = useState(startsOpen)
  const [wish, setWish] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [isFailed, setIsFailed] = useState(false)
  /** basis: 물어볼 때의 지침 — 그 뒤에 손으로 고쳤으면 옛 글 기준이라 보이지 않는다 */
  const [draft, setDraft] = useState<{ basis: string; text: string } | null>(null)
  // 닫거나 그만두면 늦게 온 답을 버린다
  const turn = useRef(0)
  useEffect(() => () => void turn.current++, [])

  if (isTutorial) return null
  const close = () => {
    turn.current++
    setIsOpen(false)
    setIsBusy(false)
    setIsFailed(false)
    setDraft(null)
    setWish('')
  }
  if (!isOpen)
    return (
      <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => setIsOpen(true)}>
        <SparklesIcon /> {t('aiGuide.open')}
      </Button>
    )

  const ask = async () => {
    if (isBusy || !wish.trim()) return
    const mine = ++turn.current
    setIsBusy(true)
    setIsFailed(false)
    setDraft(null)
    try {
      const text = await withRefineTimeout(window.office.draftGuide({ role, guide, request: wish.trim() }), TIMEOUT_MS)
      if (mine === turn.current) setDraft({ basis: guide, text })
    } catch {
      if (mine === turn.current) setIsFailed(true)
    }
    if (mine === turn.current) setIsBusy(false)
  }
  const shown = draft?.basis === guide ? draft.text : null
  const isSame = shown !== null && shown.trim() === guide.trim()

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-(--r-in) bg-(--sel) p-3">
      <b className="phone:text-base flex items-center gap-1.5 text-sm">
        <SparklesIcon aria-hidden className="text-primary size-4" /> {t(guide.trim() ? 'aiGuide.ask.change' : 'aiGuide.ask.new')}
      </b>
      <Textarea value={wish} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setWish(e.target.value)} placeholder={t(guide.trim() ? 'aiGuide.ph.change' : 'aiGuide.ph.new')} aria-label={t('aiGuide.open')} className="min-h-12" readOnly={isBusy} autoFocus />
      {!wish.trim() && (
        <div className="flex flex-wrap gap-2">
          {WISHES.map((k) => (
            <Chip key={k} onClick={() => setWish(t(k))}>
              {t(k)}
            </Chip>
          ))}
        </div>
      )}
      {isFailed && (
        <p role="alert" className="phone:text-base m-0 text-xs font-semibold text-(--err)">
          {t('aiGuide.fail')}
        </p>
      )}
      {shown !== null && !isSame && (
        <div className="flex min-w-0 flex-col gap-2">
          <BeforeAfter before={guide} after={shown} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => setDraft(null)}>
              {t('refine.keep')}
            </Button>
            <Button type="button" size="sm" onClick={() => (onApply(shown), close())}>
              {t(guide.trim() ? 'refine.apply' : 'aiGuide.use')}
            </Button>
          </div>
        </div>
      )}
      {isSame && <p className={NOTE}>{t('aiGuide.same')}</p>}
      {(shown === null || isSame) && (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" disabled={isBusy || !wish.trim()} onClick={() => void ask()}>
            {isBusy ? <Loader2Icon className="animate-spin motion-reduce:animate-none" /> : <SparklesIcon />}
            {t(isBusy ? 'aiGuide.busy' : 'aiGuide.go')}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <span className={NOTE}>{t('aiTeam.usage')}</span>
        </div>
      )}
    </div>
  )
}

/** 바뀐 뒤의 글 — 새로 넣은 줄과 지운 줄을 표시한다 */
export function BeforeAfter({ before, after }: { before: string; after: string }) {
  const rows = before.trim() ? lineDiff(before.trim(), after.trim()) : after.trim().split('\n').map((text) => ({ kind: 'same' as const, text }))
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {before.trim() && (
        <span className={NOTE}>
          {t('aiGuide.after')} · <ins className="rounded-[4px] bg-(--ok)/20 px-1 no-underline">{t('aiGuide.added')}</ins> <del className="opacity-70">{t('aiGuide.removed')}</del>
        </span>
      )}
      <div className="selectable phone:text-base max-h-64 overflow-y-auto rounded-(--r-in) bg-(--surface-2) p-3 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]" tabIndex={0}>
        {rows.map((r, i) =>
          r.kind === 'add' ? (
            <ins key={i} className="block rounded-[4px] bg-(--ok)/20 px-1 font-medium no-underline">
              {r.text}
            </ins>
          ) : r.kind === 'del' ? (
            <del key={i} className="text-muted-foreground block px-1">
              {r.text}
            </del>
          ) : (
            <span key={i} className="block min-h-6 px-1">
              {r.text}
            </span>
          ),
        )}
      </div>
    </div>
  )
}
