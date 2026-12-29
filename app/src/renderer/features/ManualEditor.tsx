// 매뉴얼 편집 창 — 시안 dlg-knowhow.js#manual-edit·#manual-warn·#manual-solo.
// 기본은 이름·언제 쓰나요·단계(또는 절차), 저장 위치·파일 이름·공통 안내는 '자세히' 안에.
// 이미 있는 매뉴얼을 고칠 때는 고친 내용을 잠깐씩 임시 저장(lib/drafts)해 창을 닫았다 열어도 이어서 고칠 수 있다.
// 빈칸이 있으면 저장 대신 맨 위 띠 + [첫 빈칸으로 가기], 안 저장 닫기는 OS 확인창 대신 앱 안 작은 창
import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { clearDraft, readDraft, writeDraft } from '@/lib/drafts'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import { isDirty, loopChoices, manualProblems, type ManualField } from '@shared/manualForm'
import { hasNonLatin } from '@shared/manualName'
import { exampleBody, exampleSteps } from '@shared/manualTemplates'
import { askConfirm } from './settingsKit'
import type { Manual, ManualInput, ManualKind, ProcessStep } from '@shared/types'
import { t, type TKey } from '@shared/i18n'
import { shortPath } from './status'
import { WorkDialog } from './work/WorkDialog'
import { Adv, Banner, FailBox, hhmm, StatusBadge } from './today/parts'
import { CheckRow, errorText, SavedState } from './knowhow/parts'
import { ErrorDetail } from './ErrorDetail'

export const KIND_LABEL: Record<ManualKind, TKey> = { personal: 'manuals.kind.personal', process: 'manuals.kind.process' }
const DEFAULT_MAX_LOOPS = 2
/** 임시 저장 간격 — 입력을 멈추고 이만큼 지나면 적는다 */
const DRAFT_DELAY_MS = 800

export const newStep = (i: number): ProcessStep => ({ id: `s${Date.now().toString(36)}${i}`, title: '', role: '', instruction: '', needsMyCheck: false, onRevise: null, maxLoops: DEFAULT_MAX_LOOPS })
/** 빈 새 매뉴얼 양식 — 파일 이름은 저장할 때 자동으로 정한다 */
export const emptyInput = (kind: ManualKind, projectDir: string | null): ManualInput => ({
  name: '',
  autoName: true,
  title: '',
  description: '',
  kind,
  scope: projectDir ? 'project' : 'user',
  projectDir,
  body: '',
  steps: kind === 'process' ? [newStep(0)] : [],
})

// ── 한 명 업무 절차: 번호 줄만으로 된 글이면 줄마다 칸으로 고친다 (위로·아래로·빼기). 다른 글이 섞였으면 큰 글칸 그대로 ──
const NUMBERED = /^\s*\d+[.)]\s?(.*)$/
const isListBody = (body: string) => body.trim() === '' || body.split('\n').filter((l) => l.trim()).every((l) => NUMBERED.test(l))
const toLines = (body: string) => (body.trim() === '' ? [''] : body.split('\n').filter((l) => l.trim()).map((l) => l.replace(NUMBERED, '$1')))
const fromLines = (lines: string[]) => lines.map((l, i) => `${i + 1}. ${l}`).join('\n')
/** 저장·검사용: 빈 절차 줄은 빼고 번호를 다시 매긴다 */
const cleanLines = (body: string) => fromLines(toLines(body).filter((l) => l.trim()))

const draftKeyOf = (path: string) => `manual:${path}:`
type Saved = { form: ManualInput; at: number }

/** 칸 id (첫 빈칸으로 가기) */
const fieldId = (f: ManualField) => (f === 'title' ? 'manual-title' : f === 'description' ? 'manual-desc' : f === 'body' ? 'manual-body' : f === 'name' ? 'manual-name' : f === 'steps' ? 'manual-add-step' : `manual-${f.replace(/\./g, '-')}`)

/** 매뉴얼 편집 창. open=false는 닫힘 움직임 중 */
export function ManualEditor({ open = true, initial, previousPath, projectDirs, onClose, onSaved }: { open?: boolean; initial: ManualInput; previousPath?: string; projectDirs: string[]; onClose: () => void; onSaved: (saved: Manual) => void }) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const draftKey = previousPath ? draftKeyOf(previousPath) : null
  // 고치던 임시 저장본이 있으면 그것부터 (처음 값과 같으면 무시)
  const [restored] = useState<Saved | null>(() => {
    if (!draftKey) return null
    try {
      const raw = readDraft<string>(`${draftKey}form`, '')
      const saved = raw ? (JSON.parse(raw) as Saved) : null
      return saved && isDirty(saved.form, initial) ? saved : null
    } catch {
      return null
    }
  })
  const [form, setForm] = useState<ManualInput>(restored?.form ?? initial)
  const [draftAt, setDraftAt] = useState<number | null>(restored?.at ?? null)
  const [isRestored, setIsRestored] = useState(!!restored)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isCloseAsk, setIsCloseAsk] = useState(false)
  // 저장을 한 번 누른 뒤부터 빈칸을 보여 주고, 입력할 때마다 다시 계산한다
  const [showProblems, setShowProblems] = useState(false)
  const [isListMode] = useState(() => initial.kind === 'personal' && isListBody(restored?.form.body ?? initial.body))
  const clean = useMemo(() => (isListMode ? { ...form, body: cleanLines(form.body) } : form), [form, isListMode])
  const problems = useMemo(() => manualProblems(clean), [clean])
  const isNameLocked = !!previousPath
  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const roles = useMemo(() => [...new Set(staff.map((s) => s.role))], [staff])
  const update = (patch: Partial<ManualInput>) => setForm((f) => ({ ...f, ...patch }))
  const updateStep = (i: number, patch: Partial<ProcessStep>) => setForm((f) => ({ ...f, steps: f.steps.map((s, idx) => (idx === i ? { ...s, ...patch } : s)) }))
  const moveStep = (i: number, d: -1 | 1) => {
    const steps = [...form.steps]
    const j = i + d
    if (j < 0 || j >= steps.length) return
    ;[steps[i], steps[j]] = [steps[j], steps[i]]
    update({ steps })
  }
  const bad = (field: ManualField) => showProblems && problems.some((p) => p.field === field)
  // 번호 줄 정리(빈 줄 빼기)만으로는 고친 것으로 치지 않는다
  const dirty = isDirty(clean, isListMode ? { ...initial, body: cleanLines(initial.body) } : initial)

  // 임시 저장: 이미 있는 매뉴얼만 (새 매뉴얼은 초안·예시에서 시작해 매번 다르다)
  const isFirst = useRef(true)
  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    if (!draftKey) return
    const timer = setTimeout(() => {
      if (isDirty(form, initial)) {
        const at = Date.now()
        writeDraft(`${draftKey}form`, JSON.stringify({ form, at } satisfies Saved), '')
        setDraftAt(at)
      } else {
        clearDraft(draftKey)
        setDraftAt(null)
      }
    }, DRAFT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [form, draftKey, initial])

  const handleClose = () => {
    if (dirty) setIsCloseAsk(true)
    else onClose()
  }
  const goFirstBlank = () => {
    const first = problems[0]
    if (!first) return
    if (first.field === 'name') setIsMoreOpen(true)
    // 펼친 칸이 그려진 다음에 옮긴다
    requestAnimationFrame(() => {
      const el = document.getElementById(fieldId(first.field))
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      el?.focus()
    })
  }
  const handleSave = async () => {
    setError('')
    if (problems.length) {
      setShowProblems(true)
      // 파일 이름 문제는 접힌 칸 안에 있으니 펼친다
      if (problems.some((p) => p.field === 'name')) setIsMoreOpen(true)
      return
    }
    setIsSaving(true)
    try {
      const saved = await window.office.saveManual(clean, previousPath)
      if (draftKey) clearDraft(draftKey)
      onSaved(saved)
    } catch (e) {
      setError(errorText(e))
    }
    setIsSaving(false)
  }
  const handlePickFolder = async () => {
    const dir = await window.office.pickFolder()
    if (dir) update({ projectDir: dir, scope: 'project' })
  }
  const resetToSaved = () => {
    if (draftKey) clearDraft(draftKey)
    setForm(initial)
    setDraftAt(null)
    setIsRestored(false)
  }

  const shown = problems.slice(0, 3).map((p) => t(p.key, p.vars)).join(' · ') + (problems.length > 3 ? ` ${t('manuals.problem.more', { n: problems.length - 3 })}` : '')
  const lines = toLines(form.body)
  const setLines = (next: string[]) => update({ body: fromLines(next) })
  const moveLine = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= lines.length) return
    const next = [...lines]
    ;[next[i], next[j]] = [next[j], next[i]]
    setLines(next)
  }
  const title = form.title?.trim() || t(KIND_LABEL[form.kind])
  // 예시로 채우기: 절차·단계가 비어 있으면 바로, 이미 적은 게 있으면 한 번 묻고 덮어쓴다
  const isLinesEmpty = lines.every((l) => !l.trim())
  const isStepsEmpty = form.steps.every((s) => !s.title.trim() && !s.role.trim() && !s.instruction.trim())
  const fillExample = async () => {
    const isEmpty = form.kind === 'process' ? isStepsEmpty : isListMode ? isLinesEmpty : !form.body.trim()
    if (!isEmpty && !(await askConfirm({ title: t('uxd.manual.example.askTitle'), desc: t('uxd.manual.example.askDesc'), confirmLabel: t('uxd.manual.example.askOk') }))) return
    if (form.kind === 'process') update({ steps: exampleSteps() })
    else update({ body: exampleBody() })
  }
  const exampleBtn = (
    <Button variant="ghost" className="w-fit" onClick={() => void fillExample()}>
      {t('uxd.manual.example.fill')}
    </Button>
  )

  return (
    <>
      <WorkDialog
        open={open}
        onOpenChange={(o) => !o && handleClose()}
        leave={{ isDirty: dirty, close: onClose }}
        title={previousPath ? t('v3know.editor.editTitle', { name: title }) : t('v3know.editor.newTitle', { kind: t(KIND_LABEL[form.kind]) })}
        desc={form.kind === 'process' ? t('v3know.editor.descProcess') : t('v3know.editor.descPersonal')}
        left={<SavedState at={draftAt} isFailed={!!error} />}
        actions={
          <>
            <Button variant="outline" onClick={handleClose}>
              {t('common.close')}
            </Button>
            <Button onClick={() => void handleSave()} disabled={isSaving}>
              {isSaving ? t('v3know.saving') : t('common.save')}
            </Button>
          </>
        }
      >
        {isRestored && (
          <Banner
            tone="info"
            title={t('v3know.editor.restoredTitle')}
            desc={draftAt ? t('v3know.editor.restoredDesc', { time: hhmm(draftAt) }) : undefined}
            actions={
              <Button size="sm" variant="secondary" onClick={resetToSaved}>
                {t('v3know.editor.restoredReset')}
              </Button>
            }
          />
        )}
        {showProblems && problems.length > 0 && (
          <Banner
            tone="err"
            title={t('v3know.editor.blankTitle', { n: problems.length })}
            desc={t('v3know.editor.blankDesc', { list: shown })}
            actions={
              <Button size="sm" variant="secondary" onClick={goFirstBlank}>
                {t('v3know.editor.goBlank')}
              </Button>
            }
          />
        )}
        {error && <FailBox title={t('v3know.editor.saveFail')}>{t('v3know.editor.saveFailDesc')}<ErrorDetail raw={error} /></FailBox>}

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="manual-title" label={t('manuals.editor.titleLabel')} req error={bad('title') ? t('v3know.editor.errTitle') : ''}>
            <Input id="manual-title" value={form.title ?? ''} onChange={(e) => update({ title: e.target.value })} placeholder={t('manuals.editor.titlePlaceholder')} aria-invalid={bad('title')} />
          </Field>
          <Field id="manual-desc" label={t('manuals.editor.descriptionLabel')} req error={bad('description') ? t('v3know.editor.errDesc') : ''}>
            <Input id="manual-desc" value={form.description} onChange={(e) => update({ description: e.target.value })} placeholder={t('v3know.editor.descPlaceholder')} aria-invalid={bad('description')} />
          </Field>
        </div>

        {form.kind === 'personal' &&
          (isListMode ? (
            <section className="flex min-w-0 flex-col gap-2">
              <h3 className="text-muted-foreground phone:text-base m-0 text-[13px] font-bold">
                {t('v3know.editor.procN', { n: lines.filter((l) => l.trim()).length })} <span className="font-normal">{t('v3know.editor.inOrder')}</span>
              </h3>
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {lines.map((l, i) => (
                  <li key={i} className="flex min-w-0 flex-wrap items-center gap-2">
                    <Num n={i + 1} />
                    <Input
                      id={i === 0 ? 'manual-body' : undefined}
                      value={l}
                      onChange={(e) => setLines(lines.map((x, j) => (j === i ? e.target.value : x)))}
                      placeholder={t('v3know.editor.procPlaceholder')}
                      aria-label={t('v3know.editor.procLabel', { n: i + 1 })}
                      aria-invalid={i === 0 && bad('body')}
                      className="min-w-0 flex-[1_1_220px]"
                    />
                    <span className="flex shrink-0 gap-1 phone:gap-2">
                      <IconBtn label={t('v3know.editor.lineUp', { n: i + 1 })} disabled={i === 0} onClick={() => moveLine(i, -1)}>
                        <ArrowUpIcon />
                      </IconBtn>
                      <IconBtn label={t('v3know.editor.lineDown', { n: i + 1 })} disabled={i === lines.length - 1} onClick={() => moveLine(i, 1)}>
                        <ArrowDownIcon />
                      </IconBtn>
                      <IconBtn label={t('v3know.editor.lineRemove', { n: i + 1 })} disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                        <Trash2Icon />
                      </IconBtn>
                    </span>
                  </li>
                ))}
              </ol>
              {bad('body') && <p className="phone:text-base m-0 text-xs text-(--err)">{t('v3know.editor.errBody')}</p>}
              {isLinesEmpty && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('uxd.manual.example.note')}</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" className="w-fit" onClick={() => setLines([...lines, ''])}>
                  <PlusIcon /> {t('v3know.editor.addLine')}
                </Button>
                {exampleBtn}
              </div>
            </section>
          ) : (
            <Field id="manual-body" label={t('manuals.editor.bodyPersonal')} req error={bad('body') ? t('v3know.editor.errBody') : ''}>
              <Textarea id="manual-body" value={form.body} onChange={(e) => update({ body: e.target.value })} className="min-h-28" placeholder={'1. …\n2. …'} aria-invalid={bad('body')} />
              {exampleBtn}
            </Field>
          ))}

        {form.kind === 'process' && (
          <section className="flex min-w-0 flex-col gap-3">
            <h3 className="text-muted-foreground phone:text-base m-0 text-[13px] font-bold">
              {t('v3know.manuals.stepsN', { n: form.steps.length })} <span className="font-normal">{t('v3know.editor.inOrder')}</span>
            </h3>
            <datalist id="manual-roles">
              {roles.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            {form.steps.map((step, i) => (
              <StepCard key={step.id} step={step} index={i} steps={form.steps} bad={bad} onChange={(patch) => updateStep(i, patch)} onMove={(d) => moveStep(i, d)} onRemove={() => update({ steps: form.steps.filter((_, idx) => idx !== i) })} />
            ))}
            {isStepsEmpty && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('uxd.manual.example.note')}</p>}
            <div className="flex flex-wrap gap-2">
              <Button id="manual-add-step" variant="secondary" className={cn('w-fit', bad('steps') && 'shadow-[0_0_0_2px_var(--err)]')} onClick={() => update({ steps: [...form.steps, newStep(form.steps.length)] })}>
                <PlusIcon /> {t('manuals.editor.addStep')}
              </Button>
              {exampleBtn}
            </div>
          </section>
        )}

        <Adv tag={t('uxd.manual.moreTag')} note={form.kind === 'process' ? t('manuals.editor.moreDesc') : t('manuals.editor.moreDescPersonal')} isOpen={isMoreOpen}>
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label>{t('manuals.editor.location')}</Label>
              <div className="flex min-w-0 gap-2">
                <NativeSelect
                  value={form.scope === 'user' ? '__user__' : (form.projectDir ?? '')}
                  onChange={(e) => (e.target.value === '__user__' ? update({ scope: 'user', projectDir: null }) : update({ scope: 'project', projectDir: e.target.value }))}
                  className="min-w-0 flex-1"
                >
                  <option value="__user__" disabled={IS_REMOTE_SCREEN}>
                    {t('manuals.editor.locationUser')}
                  </option>
                  {[...new Set([...projectDirs, ...(form.projectDir ? [form.projectDir] : [])])].map((d) => (
                    <option key={d} value={d}>
                      {t('manuals.editor.locationProject', { path: shortPath(d) })}
                    </option>
                  ))}
                </NativeSelect>
                {!IS_REMOTE_SCREEN && (
                  <Button type="button" variant="secondary" onClick={() => void handlePickFolder()}>
                    {t('manuals.editor.pickFolder')}
                  </Button>
                )}
              </div>
              {/* 휴대폰에서는 랩 폴더 매뉴얼만 (전역은 PC에서만) */}
              {IS_REMOTE_SCREEN && form.scope === 'user' && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('manuals.userPcOnly')}</p>}
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="manual-name">{t('manuals.editor.nameLabel')}</Label>
              <Input
                id="manual-name"
                value={form.name}
                readOnly={isNameLocked}
                // 직접 고친 영문 이름은 그대로 쓰고(겹치면 오류), 비우면 저장할 때 자동으로 정한다.
                // 한글 등이 섞이면 입력은 망가뜨리지 않고 두고, 저장할 때 main이 영문 자동 이름으로 바꾼다(autoName)
                onChange={(e) => {
                  const raw = e.target.value
                  if (hasNonLatin(raw)) return update({ name: raw, autoName: true })
                  const name = raw.toLowerCase().replace(/[^a-z0-9-]/g, '-')
                  update({ name, autoName: !name })
                }}
                placeholder="weekly-report"
                aria-invalid={bad('name')}
                className={cn('font-mono', isNameLocked && 'text-muted-foreground')}
              />
              <p className="text-muted-foreground phone:text-base m-0 text-xs">{isNameLocked ? t('manuals.editor.fileNameLocked') : hasNonLatin(form.name) ? t('uxd.manual.nameKoreanNote') : t('manuals.editor.fileNameAuto')}</p>
            </div>
          </div>
          {form.kind === 'process' && (
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="manual-common">{t('manuals.editor.bodyProcess')}</Label>
              <Textarea id="manual-common" value={form.body} onChange={(e) => update({ body: e.target.value })} className="min-h-20" />
            </div>
          )}
        </Adv>
      </WorkDialog>

      {/* 안 저장 닫기 확인 (시안 #manual-warn) — 첫 초점은 [계속 고치기] */}
      <WorkDialog
        open={isCloseAsk}
        onOpenChange={setIsCloseAsk}
        size="confirm"
        isVertical
        title={t('v3know.editor.closeTitle')}
        desc={showProblems && problems.length > 0 ? t('v3know.editor.closeDescBlank', { n: problems.length }) : t('v3know.editor.closeDesc')}
        actions={
          <>
            <Button variant="destructive" onClick={() => (setIsCloseAsk(false), onClose())}>
              {t('v3know.editor.closeDiscard')}
            </Button>
            <Button autoFocus onClick={() => setIsCloseAsk(false)}>
              {t('v3know.editor.closeKeep')}
            </Button>
          </>
        }
      >
        <p className="phone:text-base m-0 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-sm leading-[22px]">{draftKey ? t('v3know.editor.closeHintDraft') : t('v3know.editor.closeHintNew')}</p>
      </WorkDialog>
    </>
  )
}

/** 이름표 + 칸 + (빈칸이면) 할 일 문구 */
function Field({ id, label, req, error, children }: { id: string; label: string; req?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {req && <span className="text-muted-foreground font-normal"> {t('v3know.required')}</span>}
      </Label>
      {children}
      {error && <p className="phone:text-base m-0 text-xs text-(--err)">{error}</p>}
    </div>
  )
}

const Num = ({ n }: { n: number }) => (
  <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-(--surface-2) text-xs font-bold">
    {n}
  </span>
)

/** 위로·아래로·빼기 둥근 단추 40, 폰 48 */
function IconBtn({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button size="icon" variant="secondary" className="phone:size-12 text-foreground" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </Button>
  )
}

/** 단계 카드 (시안 .dlg-knowhow-step): n단계 · 빈칸 표시 · 위로/아래로/빼기 / 단계 이름 · 맡을 사람 · 할 일 / 끝나면 내 확인 / 고쳐야 하면 되돌릴 단계 */
function StepCard({ step, index: i, steps, bad, onChange, onMove, onRemove }: { step: ProcessStep; index: number; steps: ProcessStep[]; bad: (f: ManualField) => boolean; onChange: (patch: Partial<ProcessStep>) => void; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const isBad = (['title', 'role', 'instruction'] as const).some((k) => bad(`step.${i}.${k}`))
  const id = (k: string) => `manual-step-${i}-${k}`
  return (
    <div className={cn('flex min-w-0 flex-col gap-3 rounded-(--r-in) bg-(--surface-2) p-3', isBad && 'shadow-[inset_0_0_0_2px_var(--err)]')}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <Num n={i + 1} />
          <b className="phone:text-base text-sm">{t('v3know.editor.stepN', { n: i + 1 })}</b>
          {isBad && <StatusBadge tone="err">{t('v3know.editor.blankBadge')}</StatusBadge>}
        </span>
        <span className="flex gap-1 phone:gap-2">
          <IconBtn label={t('v3know.editor.stepUp', { n: i + 1 })} disabled={i === 0} onClick={() => onMove(-1)}>
            <ArrowUpIcon />
          </IconBtn>
          <IconBtn label={t('v3know.editor.stepDown', { n: i + 1 })} disabled={i === steps.length - 1} onClick={() => onMove(1)}>
            <ArrowDownIcon />
          </IconBtn>
          <IconBtn label={t('v3know.editor.stepRemove', { n: i + 1 })} onClick={onRemove}>
            <Trash2Icon />
          </IconBtn>
        </span>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <Field id={id('title')} label={t('v3know.editor.stepTitle')} error={bad(`step.${i}.title`) ? t('v3know.editor.errStepTitle') : ''}>
          <Input id={id('title')} value={step.title} onChange={(e) => onChange({ title: e.target.value })} placeholder={t('manuals.editor.stepTitlePlaceholder')} aria-invalid={bad(`step.${i}.title`)} className="bg-(--surface)" />
        </Field>
        <Field id={id('role')} label={t('v3know.editor.stepRole')} error={bad(`step.${i}.role`) ? t('v3know.editor.errStepRole') : ''}>
          <Input id={id('role')} value={step.role} onChange={(e) => onChange({ role: e.target.value })} list="manual-roles" placeholder={t('manuals.editor.stepRolePlaceholder')} aria-invalid={bad(`step.${i}.role`)} className="bg-(--surface)" />
        </Field>
      </div>
      <Field id={id('instruction')} label={t('v3know.editor.stepDo')} error={bad(`step.${i}.instruction`) ? t('v3know.editor.errStepDo') : ''}>
        <Textarea id={id('instruction')} value={step.instruction} onChange={(e) => onChange({ instruction: e.target.value })} placeholder={t('manuals.editor.instructionPlaceholder')} aria-invalid={bad(`step.${i}.instruction`)} className="min-h-16 bg-(--surface)" />
      </Field>
      <CheckRow checked={step.needsMyCheck} onChange={(v) => onChange({ needsMyCheck: v })} label={t('v3know.editor.myCheck')} sub={step.needsMyCheck ? t('v3know.editor.myCheckSub') : undefined} />
      {/* 첫 단계는 되돌릴 앞 단계가 없다 */}
      {i > 0 && (
        <div className="phone:text-base flex min-w-0 flex-wrap items-center gap-2 rounded-(--r-in) bg-(--surface) px-2.5 py-2 text-[13px] leading-5">
          <span>{t('manuals.editor.onRevise')} →</span>
          <NativeSelect value={step.onRevise ?? ''} onChange={(e) => onChange({ onRevise: e.target.value || null })} aria-label={t('v3know.editor.backLabel')} className="phone:flex-[1_1_100%] h-10 min-w-0 flex-[0_1_240px]">
            <option value="">{t('manuals.editor.noRevise')}</option>
            {steps.slice(0, i).map((s, j) => (
              <option key={s.id} value={s.id}>
                {t('manuals.editor.reviseTo', { n: j + 1, title: s.title || t('manuals.editor.untitled') })}
              </option>
            ))}
          </NativeSelect>
          {step.onRevise && (
            <label className="flex items-center gap-1.5">
              {t('manuals.editor.maxLoopsBefore')}
              <NativeSelect value={step.maxLoops} onChange={(e) => onChange({ maxLoops: Number(e.target.value) || 1 })} className="h-10 w-24">
                {loopChoices(step.maxLoops).map((n) => (
                  <option key={n} value={n}>
                    {t('uxd.manual.loops.n', { n })}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
        </div>
      )}
    </div>
  )
}
