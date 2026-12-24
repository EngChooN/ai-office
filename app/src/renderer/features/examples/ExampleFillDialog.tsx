// 업무 예시 빈칸 채우기 창 (대표 결정 A안: 칸마다 질문, 시안 f1a_scene2). PC 가운데 창, 폰 아래 시트.
// 칸(필수 *) → 누구에게(추천: 직무 맞고 쉬는 직원) → 결과 파일 → 직원에게 갈 지시문(펼쳐서 고침) → [맡기기].
// 필수 칸이 비면 맡기기는 흐리게 두고, 누르면 빈 칸 아래 '여기를 채워 주세요' + 그 칸으로. 못 맡기면 입력은 그대로 두고 [다시 시도].
// 직원이 없거나 맞는 직무가 없으면 [직원 뽑고 맡기기]·[뽑기] → 고용 창에 다녀오면 새 직원을 담당으로 돌아온다
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDownIcon, FileIcon, FileTextIcon, FolderOpenIcon, PaperclipIcon, PlayIcon, UserPlusIcon, XIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { AttachButton, TooBigNote, uploadFiles, useDraftAttachments } from '@/components/attachments'
import { useHeld } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { isShownWorking } from '@shared/delegation'
import { countsAsStaff } from '@shared/quickChat'
import { roleLabel } from '@shared/roleLabel'
import type { Staff } from '@shared/types'
import { Avatar } from '../StaffCard'
import { openWorkCard } from '../work/workUi'
import { WorkDialog } from '../work/WorkDialog'
import { ExIconBox } from './ExampleCards'
import { closeExampleFill, setFillHiring, useExampleUi } from './exampleStore'
import {
  buildInstruction,
  buildTitle,
  DOC_FORMATS,
  exampleById,
  exDesc,
  exTitle,
  fieldName,
  fieldPh,
  isFieldFilled,
  isRoleMatch,
  missingFields,
  nextFillInit,
  pickAssignee,
  roleName,
  type DocFormat,
  type ExField,
} from './taskExamples'

const isBusyStaff = (s: Staff) => isShownWorking(s) || s.status === 'waiting'
const isPhoneLayout = () => document.documentElement.getAttribute('data-layout') === 'phone'

export function ExampleFillDialog() {
  const fill = useExampleUi((s) => s.fill)
  const hireOpen = useOffice((s) => s.hireOpen)
  // 고용 창에 다녀오는 동안은 숨긴다 (입력은 그대로 남음)
  const { held, isOpen } = useHeld(fill && !fill.isHiring ? fill : null)
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && countsAsStaff(x))))
  const ex = held ? exampleById(held.exampleId) : undefined

  const [values, setValues] = useState<Record<string, string>>({})
  const files = useDraftAttachments()
  const [format, setFormat] = useState<DocFormat>('text')
  const [who, setWho] = useState('')
  const [edited, setEdited] = useState<string | null>(null)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [isTried, setIsTried] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [isFailed, setIsFailed] = useState(false)
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({})

  // 새로 열 때마다 처음 상태로 (같은 창에서 고용 창에 다녀온 경우는 nonce가 같아 그대로).
  // 숨긴 동안 held가 비었다 돌아오면 effect는 다시 돌지만, 마지막으로 초기화한 nonce와 비교해 건너뛴다
  const initRef = useRef<number | null>(null)
  useEffect(() => {
    const r = nextFillInit(held, initRef.current)
    initRef.current = r.doneNonce
    if (!r.isReset || !held || !ex) return
    setValues({})
    files.clear()
    setFormat(ex.format)
    setWho(held.staffId ?? pickAssignee(staff, ex, isBusyStaff)?.id ?? '')
    setEdited(null)
    setIsPreviewOpen(!isPhoneLayout())
    setTouched({})
    setIsTried(false)
    setIsFailed(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held?.nonce])

  // 고용 창: 열리는 걸 본 뒤 닫히면 돌아온다. 그 사이 새로 생긴 직원을 담당으로
  const hireRef = useRef<{ ids: Set<string>; isSeen: boolean } | null>(null)
  useEffect(() => {
    const h = hireRef.current
    if (!h || !fill?.isHiring) return
    if (hireOpen) h.isSeen = true
    else if (h.isSeen) setFillHiring(false)
  }, [hireOpen, fill?.isHiring])
  useEffect(() => {
    const h = hireRef.current
    if (!h) return
    const added = staff.find((s) => !h.ids.has(s.id))
    if (added) {
      setWho(added.id)
      hireRef.current = null
    }
  }, [staff])
  const goHire = () => {
    hireRef.current = { ids: new Set(staff.map((s) => s.id)), isSeen: false }
    setFillHiring(true)
    useOffice.getState().setHireOpen(true)
  }

  const built = useMemo(() => (ex ? buildInstruction(ex, values, format, files.files.length) : ''), [ex, values, format, files.files.length])
  if (!held || !ex) return null

  const target = staff.find((s) => s.id === who)
  const recommended = pickAssignee(staff, ex, isBusyStaff)
  const missing = missingFields(ex, values, files.files.length)
  const hasRoleStaff = staff.some((s) => isRoleMatch(s.role, ex.role))
  const isAllBusy = staff.length > 0 && staff.every(isBusyStaff)
  const instruction = (edited ?? built).trim()

  const setValue = (key: string, v: string) => setValues((prev) => ({ ...prev, [key]: v }))
  const showErr = (f: ExField) => f.isRequired && (isTried || touched[f.key]) && !isFieldFilled(f, values[f.key], files.files.length)

  const send = async () => {
    if (!target) return goHire()
    if (missing.length) {
      setIsTried(true)
      fieldRefs.current[missing[0].key]?.focus()
      return
    }
    setIsBusy(true)
    setIsFailed(false)
    try {
      const attachments = await uploadFiles(files.files)
      const task = await window.office.createTask({ title: buildTitle(ex, values), detail: instruction, teamId: target.teamId ?? null, assigneeId: target.id, attachments, start: true })
      closeExampleFill()
      showToast({ kind: 'ok', title: t('taskEx.done', { name: target.name }), desc: task.title, taskId: task.id })
      openWorkCard(task.id)
    } catch {
      setIsFailed(true)
    } finally {
      setIsBusy(false)
    }
  }

  const label = 'text-sm leading-5 font-semibold phone:text-base phone:leading-6'
  const note = 'text-muted-foreground text-[13px] leading-5 phone:text-base phone:leading-6'
  const footNote = isFailed ? (
    <span role="alert" className="text-[13px] leading-5 font-semibold text-(--err) phone:text-base phone:leading-6">
      {t('taskEx.fail')}
    </span>
  ) : (
    target && <span className={note}>{isAllBusy ? t('taskEx.queueNote') : t('taskEx.startNote', { name: target.name })}</span>
  )

  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && closeExampleFill()}
      isDirty={Object.values(values).some((v) => v.trim()) || files.files.length > 0 || edited !== null}
      isVertical
      above={
        <span className="text-muted-foreground text-[13px] leading-5 font-semibold phone:text-sm">
          {t('taskEx.title')} · {roleName(ex.role)}
        </span>
      }
      title={
        <span className="flex items-center gap-3">
          <ExIconBox ex={ex} size={44} />
          {exTitle(ex)}
        </span>
      }
      desc={exDesc(ex)}
      left={footNote}
      actions={
        <>
          <Button variant="secondary" onClick={closeExampleFill}>
            {t('taskEx.cancel')}
          </Button>
          <Button aria-disabled={Boolean(target) && missing.length > 0} disabled={isBusy} onClick={() => void send()} className={cn(target && missing.length > 0 && 'opacity-50')}>
            {target ? <PlayIcon /> : <UserPlusIcon />}
            {!target ? t('taskEx.hireAssign') : isFailed ? t('taskEx.retry') : t('taskEx.assign')}
          </Button>
        </>
      }
    >
      {ex.fields.map((f) => {
        const id = `task-ex-${ex.id}-${f.key}`
        const isErr = showErr(f)
        const common = {
          id,
          value: values[f.key] ?? '',
          placeholder: fieldPh(ex, f),
          'aria-invalid': isErr || undefined,
          'aria-describedby': isErr ? `${id}-err` : undefined,
          // 한 번이라도 적었다 지운 칸만 떠날 때 알린다 (창이 열리며 첫 칸에 간 초점이 빠질 때는 아님)
          onBlur: () => values[f.key] !== undefined && setTouched((p) => ({ ...p, [f.key]: true })),
          className: cn(isErr && 'shadow-[inset_0_0_0_1.5px_var(--err)]'),
        }
        return (
          <div key={f.key} className="flex flex-col gap-1.5">
            <label htmlFor={id} className={label}>
              {fieldName(ex, f)}
              {f.isRequired ? (
                <span className="ml-1 text-(--err)" aria-hidden>
                  *
                </span>
              ) : (
                <span className="text-muted-foreground ml-1 font-medium">{t('taskEx.optional')}</span>
              )}
            </label>
            {f.kind === 'long' ? (
              <Textarea {...common} ref={(el) => void (fieldRefs.current[f.key] = el)} onChange={(e) => setValue(f.key, e.target.value)} className={cn('max-h-48 min-h-20', common.className)} />
            ) : (
              <div className="flex min-w-0 gap-2">
                <Input
                  {...common}
                  ref={(el) => void (fieldRefs.current[f.key] = el)}
                  onChange={(e) => setValue(f.key, e.target.value)}
                  {...(f.kind === 'file' ? files.bind : {})}
                  className={cn('min-w-0 flex-1', common.className)}
                />
                {f.kind === 'file' && (
                  <AttachButton onPick={files.add} className="focus-ring inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-(--fill) px-4 text-sm font-semibold text-primary hover:bg-(--fill-hover) phone:h-12 phone:px-3 phone:text-base">
                    <PaperclipIcon className="size-4" />
                    <span className="phone:sr-only">{t('taskEx.attach')}</span>
                  </AttachButton>
                )}
                {f.kind === 'folder' && !IS_REMOTE_SCREEN && (
                  <Button
                    variant="secondary"
                    className="shrink-0 text-primary phone:px-3"
                    onClick={async () => {
                      const dir = await window.office.pickFolder()
                      if (dir) setValue(f.key, dir)
                    }}
                  >
                    <FolderOpenIcon />
                    <span className="phone:sr-only">{t('taskEx.folder')}</span>
                  </Button>
                )}
              </div>
            )}
            {f.kind === 'file' && files.files.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {files.files.map((file, i) => (
                  <span key={`${file.name}-${i}`} className="inline-flex min-h-9 max-w-full min-w-0 items-center gap-1.5 rounded-full bg-(--fill) pl-3 text-[13px] phone:min-h-12 phone:text-base">
                    <FileIcon className="size-4 shrink-0" />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{file.name}</span>
                    <button type="button" onClick={() => files.remove(i)} aria-label={t('taskEx.removeFile', { name: file.name })} className="text-muted-foreground focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-(--fill-hover) phone:size-12">
                      <XIcon className="size-4" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {f.kind === 'file' && <TooBigNote draft={files} />}
            {f.kind === 'file' && !IS_REMOTE_SCREEN && files.files.length === 0 && <span className={cn(note, 'phone:hidden')}>{t('taskEx.dropHint')}</span>}
            {isErr && (
              <span id={`${id}-err`} className="text-[13px] leading-5 font-semibold text-(--err) phone:text-base">
                {t('taskEx.required')}
              </span>
            )}
          </div>
        )
      })}

      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4 max-[700px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="task-ex-who" className={label}>
            {t('taskEx.who')}
          </label>
          {staff.length === 0 ? (
            <p className={cn(note, 'm-0')}>{t('taskEx.noStaff')}</p>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              {target && <Avatar avatar={target.avatar} name={target.name} teamId={target.teamId} className="size-9 shrink-0" />}
              <NativeSelect id="task-ex-who" value={who} onChange={(e) => setWho(e.target.value)} className="min-w-0 flex-1">
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {roleLabel(s.role)} · {t(isBusyStaff(s) ? 'taskEx.busy' : 'taskEx.idle')}
                  </option>
                ))}
              </NativeSelect>
              {target && target.id === recommended?.id && (
                <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-(--ok-bg) px-2 text-xs font-semibold text-(--ok) phone:text-[13px]">{t('taskEx.recommend')}</span>
              )}
            </div>
          )}
          {staff.length > 0 && !hasRoleStaff && (
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn(note, 'min-w-0 flex-1')}>{t('taskEx.noRole', { role: roleName(ex.role) })}</span>
              <Button variant="secondary" size="sm" className="text-primary" onClick={goHire}>
                <UserPlusIcon />
                {t('taskEx.hireRole')}
              </Button>
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span id="task-ex-fmt" className={label}>
            {t('taskEx.format')}
          </span>
          <div role="radiogroup" aria-labelledby="task-ex-fmt" className="flex flex-wrap gap-2">
            {DOC_FORMATS.map((fm) => (
              <Chip key={fm} role="radio" aria-checked={format === fm} selected={format === fm} onClick={() => setFormat(fm)}>
                {t(`taskEx.fmt.${fm}`)}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <div className={cn('flex flex-col gap-2 rounded-(--r-card) phone:rounded-(--r-in)', isPreviewOpen && 'bg-(--fill) p-4')}>
        <button
          type="button"
          aria-expanded={isPreviewOpen}
          onClick={() => setIsPreviewOpen(!isPreviewOpen)}
          className={cn('focus-ring flex min-h-10 items-center gap-2 rounded-(--r-in) text-left text-sm font-semibold phone:min-h-12 phone:text-base', !isPreviewOpen && 'self-start text-primary')}
        >
          <FileTextIcon className="size-[18px] shrink-0" />
          {isPreviewOpen ? t('taskEx.previewTitle') : t('taskEx.preview')}
          {isPreviewOpen ? <span className="ml-auto text-primary">{t('taskEx.fold')}</span> : <ChevronDownIcon className="size-4" />}
        </button>
        {isPreviewOpen && (
          <>
            <Textarea
              aria-label={t('taskEx.previewTitle')}
              value={edited ?? built}
              onChange={(e) => setEdited(e.target.value)}
              className="min-h-36 bg-(--surface) leading-6"
            />
            <div className="flex items-center gap-2">
              <span className={note}>{t('taskEx.previewNote')}</span>
              {edited !== null && (
                <button type="button" onClick={() => setEdited(null)} className="focus-ring hit-44 relative ml-auto rounded-full text-[13px] font-semibold text-primary phone:text-base">
                  {t('taskEx.previewReset')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </WorkDialog>
  )
}
