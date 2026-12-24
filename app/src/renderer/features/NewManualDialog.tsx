// 새 매뉴얼 창 — 시안 dlg-knowhow.js#manual-new, manuals.js#error.
// 시작 방법 4갈래(말로 설명 · 예시에서 고르기 · 직접 쓰기 · 가져오기)를 위에서 고르고, 아래 칸이 갈래에 맞게 바뀐다.
// 앞 세 갈래는 채운 양식을 onDone으로 넘겨 편집 창에서 이어 간다. 가져오기는 옛 '능력 추가' 창의 가져오기 탭(SkillImportTab)을 이 창 안에서 그대로 쓴다 (시안 knowhow-2026)
// 초안은 draftManual이 한 번에 돌려줘 진행 단계를 알 수 없다 → '약 20초' 안내와 시간에 맞춘 예상 단계만 보여 준다
import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CheckIcon, Loader2Icon, PencilIcon, PlayIcon, RotateCwIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { isValidManualName } from '@shared/manualName'
import { MANUAL_TEMPLATES, fromTemplate } from '@shared/manualTemplates'
import type { ManualInput, ManualKind } from '@shared/types'
import { t, tx } from '@shared/i18n'
import { KIND_LABEL, emptyInput, newStep } from './ManualEditor'
import { WorkDialog } from './work/WorkDialog'
import { Adv, FailBox, LoadingNote } from './today/parts'
import { errorText } from './knowhow/parts'
import { ErrorDetail } from './ErrorDetail'
import { SkillImportTab } from './capability/SkillImportTab'
import type { ManualAddWay } from './knowhow/knowhowStore'

type Way = ManualAddWay

/** 초안 예상 시간(안내용) — 실제 진행은 알 수 없다 */
const DRAFT_EST_MS = 20_000
/** 고르기 칸 제목 앞 그림 문자(✍️ 등 20종 밖 포함)를 뗀다 — 시안 칸 제목은 글자만 (3차 검수) */
const stripLeadingEmoji = (text: string) => text.replace(/^\s*\p{Extended_Pictographic}\uFE0F?\s*/u, '')
/** 예상 단계가 바뀌는 때 (경과 ms) */
const PHASE_AT = [0, 6_000, 13_000]

/** 매뉴얼 추가 4갈래. open=false는 닫힘 움직임 중. initialWay = 처음 고른 갈래 (직원 도구 탭 등에서 '가져오기'로 연다) */
export function NewManualDialog({ open = true, initialWay = 'describe', projectDir, onClose, onDone }: { open?: boolean; initialWay?: Way; projectDir: string | null; onClose: () => void; onDone: (input: ManualInput) => void }) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const [way, setWay] = useState<Way>(initialWay)
  const [kind, setKind] = useState<ManualKind>('personal')
  const [request, setRequest] = useState('')
  // '' = 앱이 알아서(기본 AI) — 직원이 없어도 초안을 만들 수 있다
  const [drafter, setDrafter] = useState('')
  const [draftStart, setDraftStart] = useState<number | null>(null)
  const [error, setError] = useState('')
  // 초안을 만드는 중에 창을 닫으면, 결과가 와도 편집 창을 열지 않는다
  const isClosed = useRef(false)
  // StrictMode는 마운트→정리→재마운트를 돌므로 본문에서 다시 false로 되돌린다.
  useEffect(() => {
    isClosed.current = false
    return () => void (isClosed.current = true)
  }, [])
  const close = () => {
    isClosed.current = true
    onClose()
  }
  const isDrafting = draftStart !== null
  const drafterName = staff.find((s) => s.id === drafter)?.name ?? ''

  const handleDraft = async () => {
    if (!request.trim() || isDrafting) return
    setDraftStart(Date.now())
    setError('')
    try {
      const d = await window.office.draftManual(drafter, request.trim(), kind)
      if (isClosed.current) return
      // AI가 준 영문 이름은 참고만 — 규칙에 맞으면 쓰고, 겹치면 저장할 때 -2를 붙인다
      onDone({ ...emptyInput(kind, projectDir), ...d, name: isValidManualName(d.name) ? d.name : '', autoName: true, title: d.title ?? '', steps: kind === 'process' ? d.steps.map((s, i) => ({ ...newStep(i), ...s })) : [] })
    } catch (e) {
      // 적은 문장은 지우지 않고 다시 시도할 수 있게 둔다
      if (!isClosed.current) {
        const reason = errorText(e)
        setError(reason)
        showToast({ kind: 'err', title: t('v3know.new.failTitle'), desc: t('v3know.new.failToast') })
      }
    }
    if (!isClosed.current) setDraftStart(null)
  }

  const ways: { id: Way; title: string; desc: string }[] = [
    { id: 'describe', title: t('v3know.new.way.describe'), desc: t('v3know.new.way.describeDesc') },
    { id: 'templates', title: stripLeadingEmoji(t('manualStart.template.title')), desc: t('v3know.new.way.templatesDesc', { n: MANUAL_TEMPLATES.length }) },
    { id: 'direct', title: stripLeadingEmoji(t('manualStart.direct.title')), desc: t('v3know.new.way.directDesc') },
    { id: 'import', title: t('knowhow.import.title'), desc: t('knowhow.import.desc') },
  ]

  const kindChips = (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label>{t('v3know.new.kind')}</Label>
      <div role="group" aria-label={t('v3know.new.kind')} className="flex flex-wrap gap-2">
        {(['process', 'personal'] as const).map((k) => (
          <Chip key={k} selected={kind === k} onClick={() => setKind(k)} disabled={isDrafting}>
            {kind === k && <CheckIcon />}
            {t(KIND_LABEL[k])}
          </Chip>
        ))}
      </div>
      <p className="text-muted-foreground phone:text-base m-0 text-xs">{kind === 'personal' ? t('manualStart.kind.oneDesc') : t('manualStart.kind.manyDesc')}</p>
    </div>
  )

  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && close()}
      isDirty={Boolean(request.trim())}
      title={t('manualStart.button')}
      desc={t('v3know.new.desc')}
      above={
        // 단계 표시 (시안 manual-new steps:[1, 2, '시작 방법']): 1단계 시작 방법 → 2단계 편집 창
        <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs leading-[18px] phone:text-base phone:leading-6">
          {[0, 1].map((i) => (
            <i key={i} aria-hidden className={cn('inline-block h-1.5 w-6 rounded-[3px]', i === 0 ? 'bg-primary' : 'bg-(--fill)')} />
          ))}
          <span>{t('v3know.new.steps', { name: t('v3know.new.wayLabel') })}</span>
        </div>
      }
      // 폰은 시안처럼 닫기 위·주 버튼 아래로 세로 (PC는 닫기 왼쪽·주 버튼 오른쪽 그대로)
      isVertical
      isPhoneCloseHidden
      left={
        <Button variant="ghost" onClick={close}>
          {t('common.close')}
        </Button>
      }
      actions={
        way === 'describe' ? (
          error ? (
            <>
              <Button variant="secondary" onClick={() => onDone(emptyInput(kind, projectDir))}>
                <PencilIcon /> {t('v3know.new.writeMyself')}
              </Button>
              <Button onClick={() => void handleDraft()} disabled={!request.trim()}>
                <RotateCwIcon /> {t('v3know.retry')}
              </Button>
            </>
          ) : (
            <Button onClick={() => void handleDraft()} disabled={isDrafting || !request.trim()}>
              {/* 쓰는 중은 돌아가는 원 (시안 btn busy) */}
              {isDrafting ? <Loader2Icon className="animate-spin motion-reduce:animate-none" /> : <SparklesIcon />} {isDrafting ? t('manualStart.describe.making') : t('manualStart.describe.make')}
            </Button>
          )
        ) : way === 'direct' ? (
          <Button onClick={() => onDone(emptyInput(kind, projectDir))}>{t('manualStart.direct.start')}</Button>
        ) : undefined
      }
    >
      <div role="radiogroup" aria-label={t('v3know.new.wayLabel')} className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
        {ways.map((w) => {
          const isOn = way === w.id
          return (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={isOn}
              disabled={isDrafting}
              onClick={() => (setWay(w.id), setError(''))}
              className={cn(
                'phone:min-h-12 flex min-w-0 items-start gap-2.5 rounded-(--r-in) p-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--focus) focus-visible:outline-solid disabled:cursor-not-allowed',
                isOn ? 'bg-(--sel) shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-(--surface-2) hover:bg-(--fill)',
              )}
            >
              <span aria-hidden className={cn('mt-0.5 size-[18px] shrink-0 rounded-full border-2', isOn ? 'border-primary border-[5px]' : 'border-(--input)')} />
              <span className="min-w-0">
                <b className="phone:text-base block text-sm leading-5">
                  {w.title}
                  {w.id === 'describe' && <span className="text-primary"> · {t('manualStart.describe.badge')}</span>}
                </b>
                <span className="text-muted-foreground phone:text-base block text-xs leading-[18px]">{w.desc}</span>
              </span>
            </button>
          )
        })}
      </div>

      {way === 'describe' && (
        <>
          {error && (
            <FailBox title={t('v3know.new.failTitle')}>
              {t('v3know.new.failDesc')}
              <ErrorDetail raw={error} />
            </FailBox>
          )}
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="manual-request">
              {t('v3know.new.requestLabel')} <span className="text-muted-foreground font-normal">{t('v3know.required')}</span>
            </Label>
            <Textarea
              id="manual-request"
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder={kind === 'process' ? t('manualStart.describe.placeholderMany') : t('manualStart.describe.placeholderOne')}
              className="min-h-24"
              readOnly={isDrafting}
              autoFocus
            />
            {error && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('v3know.new.keptHint')}</p>}
          </div>
          {kindChips}
          {staff.length > 0 && !isDrafting && (
            <Adv tag={t('v3know.more')} note={t('manualStart.describe.moreDesc')}>
              <Label htmlFor="manual-drafter">{t('manualStart.describe.drafter')}</Label>
              <NativeSelect id="manual-drafter" value={drafter} onChange={(e) => setDrafter(e.target.value)} className="w-full max-w-64">
                <option value="">{t('manualStart.describe.drafterAuto')}</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </Adv>
          )}
          {draftStart !== null && <DraftProgress start={draftStart} kind={kind} drafterName={drafterName} />}
        </>
      )}

      {way === 'direct' && kindChips}

      {way === 'import' && <SkillImportTab />}

      {way === 'templates' && (
        <div className="flex min-w-0 flex-col gap-4">
          {(['personal', 'process'] as const).map((k) => (
            <section key={k} className="flex min-w-0 flex-col gap-2">
              <h3 className="text-muted-foreground phone:text-base m-0 text-[13px] font-bold">{t(KIND_LABEL[k])}</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
                {MANUAL_TEMPLATES.filter((d) => d.kind === k).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onDone(fromTemplate(d, projectDir))}
                    className="flex min-w-0 flex-col items-start gap-1 rounded-(--r-in) bg-(--surface-2) p-3 text-left hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--focus) focus-visible:outline-solid"
                  >
                    <span className="phone:text-base text-sm font-semibold">{tx(`manualTpl.${d.id}.title`, d.id)}</span>
                    <span className="text-muted-foreground phone:text-base line-clamp-2 text-xs">{tx(`manualTpl.${d.id}.desc`, '')}</span>
                    {d.steps && <span className="text-muted-foreground phone:text-base text-xs">{t('manualStart.template.stepsCount', { n: d.steps.length })}</span>}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </WorkDialog>
  )
}

/** 초안 진행 상자 (시안 .dlg-knowhow-draft): '…초안을 쓰는 중… 약 20초' + 막대 + 예상 단계 3줄. 막대는 시간 기준이라 90%에서 멈춘다 */
function DraftProgress({ start, kind, drafterName }: { start: number; kind: ManualKind; drafterName: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const elapsed = now - start
  const pct = Math.min(90, Math.round((elapsed / DRAFT_EST_MS) * 100))
  const phase = PHASE_AT.filter((at) => elapsed >= at).length - 1
  const phases = kind === 'process' ? [t('v3know.new.phase.split'), t('v3know.new.phase.assign'), t('v3know.new.phase.check')] : [t('v3know.new.phase.split'), t('v3know.new.phase.order'), t('v3know.new.phase.notes')]
  const isLate = elapsed > DRAFT_EST_MS
  return (
    <div role="status" className="flex min-w-0 flex-col gap-2 rounded-(--r-in) bg-(--surface-2) p-3">
      <LoadingNote text={drafterName ? t('v3know.new.draftingBy', { name: drafterName }) : t('v3know.new.drafting')} />
      <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-(--fill)">
        <i className="bg-primary block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
      <ol className="phone:text-base m-0 flex list-none flex-col gap-0.5 p-0 text-[13px] leading-5">
        {phases.map((p, i) => (
          <li key={p} className={cn('flex items-center gap-1.5', i > phase && 'text-muted-foreground pl-5', i === phase && 'font-semibold')}>
            {i < phase && <CheckIcon aria-hidden className="size-3.5 text-(--ok)" />}
            {i === phase && <PlayIcon aria-hidden className="text-primary size-3.5" />}
            {p}
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground phone:text-base m-0 text-xs">{isLate ? t('v3know.new.late') : t('v3know.new.estNote')}</p>
    </div>
  )
}
