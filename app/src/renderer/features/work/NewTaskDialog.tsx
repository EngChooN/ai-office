// 새 업무 창 (대표 확정, 시안 report/a/dlg-work.js new·new-detail). store.newTask가 있으면 열린다 — 보드 머리·오늘의 업무 '＋ 새 업무', 폰 아래 ＋.
// 칸: 무엇을(필수) → 누구에게(기본 '알아서' — 적은 일에 맞는 직원을 앱이 고른다) → 첨부 → 고급(자세한 설명·꼼꼼함·프로젝트·완료 기준·매뉴얼·중간 확인 없이). 01-02 대표: 시안 feedback-0102/choices 4번.
// 버튼: [취소] [▶ 맡기고 시작] — '나중에 정하기'를 골랐거나 직원이 없으면 [할 일에 넣기]. 무엇을이 비면 끄고 이유를 적는다. 쓰던 내용은 닫아도 남는다(lib/drafts)
import { useEffect, useMemo, useRef, useState } from 'react'
import { FileIcon, FileTextIcon, ImageIcon, PaperclipIcon, PlayIcon, XIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { SwitchTrack } from '@/components/ui/switch'
import { AttachButton, TooBigNote, useDraftAttachments } from '@/components/attachments'
import { useManualLabelOf } from '@/components/slash-menu'
import { keepNewer, useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { BRIEF_MAX } from '@shared/taskBrief'
import { appendRequest, filePlanButtonKind, filePlanFill, isBigFile, middleEllipsis, toOneLine } from '@shared/refineFilePlanUi'
import { pickResponder } from '@shared/mention'
import { RefineBar, startVars } from './RefineBar'
import { skillOf } from '@shared/checks'
import type { Attachment, Task, TaskPace } from '@shared/types'
import { createThenStartManual, type CreatedCard } from './newTaskSend'
import { Adv } from '../talkKit'
import { clockLabel } from './parts'
import { WorkDialog } from './WorkDialog'
import { ExampleChips } from '../examples/ExampleCards'
import { useHeld } from '@/lib/motion'
import { timeText } from '../skillText'

const K = 'work:new:'
/** '누구에게'의 나중에 정하기 (빈 값 = 알아서) */
const LATER = 'later'
const PACES = ['auto', 'fast', 'careful'] as const

export function NewTaskDialog() {
  // 닫힌 뒤에도 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: preset, isOpen } = useHeld(useOffice((s) => s.newTask))
  const close = useOffice((s) => s.closeNewTask)
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const labs = useOffice((s) => s.labs)
  const parent = useOffice((s) => (preset?.parentId ? s.tasks.find((tk) => tk.id === preset.parentId) : undefined))
  const labelOf = useManualLabelOf()
  const [title, setTitle] = useDraft(`${K}title`, '')
  const [who, setWho] = useDraft(`${K}who`, '')
  const [labId, setLabId] = useDraft(`${K}lab`, '')
  const [detail, setDetail] = useDraft(`${K}detail`, '')
  const [doneWhen, setDoneWhen] = useDraft(`${K}doneWhen`, '')
  const [manual, setManual] = useDraft(`${K}manual`, '')
  const [isAutonomous, setIsAutonomous] = useDraft(`${K}auto`, false)
  const [pace, setPace] = useDraft<TaskPace | 'auto'>(`${K}pace`, 'auto')
  const files = useDraftAttachments(`${K}files`)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  // 10번: 위 칸에 글이 이미 있을 때 계획 요청을 뒤에 붙일지 묻는 중
  const [isPlanAsk, setIsPlanAsk] = useState(false)
  // 만들었지만 매뉴얼 시작이 실패한 카드 — 같은 입력으로 다시 보내면 이 카드로 시작만 다시 한다. 사용자가 창을 닫으면(취소) 잊는다
  const createdRef = useRef<CreatedCard<Task, Attachment> | null>(null)
  const dismiss = () => {
    createdRef.current = null
    close()
  }

  // 미리 채울 값 (카드 '새 하위 업무', 직원 '업무 맡기기' 등) — 창을 열 때마다 한 번
  useEffect(() => {
    if (!preset) return
    if (preset.title) setTitle(preset.title)
    if (preset.assigneeId) setWho(`staff:${preset.assigneeId}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset?.nonce])
  // 쓰는 대로 저장된다(drafts) — 마지막으로 바뀐 시각만 보여 준다
  const hasContent = Boolean(title || detail || doneWhen || files.files.length)
  useEffect(() => {
    if (hasContent) setSavedAt(Date.now())
  }, [title, detail, doneWhen, who, labId, files.files.length, hasContent])

  // 담당: 직원 id 또는 팀(→ 리더)
  const picked = useMemo(() => {
    const [kind, id] = who.split(':')
    if (kind === 'staff') {
      const s = staff.find((x) => x.id === id)
      return s ? { assigneeId: s.id, teamId: s.teamId ?? null, name: s.name } : null
    }
    if (kind === 'team') {
      const tm = teams.find((x) => x.id === id)
      const lead = tm?.leadId ? staff.find((x) => x.id === tm.leadId) : undefined
      return tm && lead ? { assigneeId: lead.id, teamId: tm.id, name: lead.name } : null
    }
    return null
  }, [who, staff, teams])
  // 알아서: 적은 일에 맞는 직무 → 팀장 → 한가한 직원 (멘션 없이 대화방에 쓴 글을 받을 직원과 같은 규칙). 프로젝트를 골랐으면 그 사람들 안에서
  const auto = useMemo(() => {
    const text = `${title} ${detail}`.trim()
    if (who === LATER || !text) return null
    const members = labs.find((l) => l.id === labId)?.memberIds ?? []
    const inLab = staff.filter((s) => members.includes(s.id))
    const leads = new Set([...teams, ...labs].map((x) => x.leadId))
    const id = pickResponder(text, (inLab.length ? inLab : staff).map((s) => ({ id: s.id, role: s.role, status: s.status, isOverBudget: false, isLead: leads.has(s.id) })))
    return staff.find((s) => s.id === id) ?? null
  }, [who, title, detail, labId, labs, teams, staff])

  // 매뉴얼: 프로젝트·팀에 교육된 매뉴얼 (프로젝트를 골랐으면 그 프로젝트 것 먼저)
  const manualOptions = useMemo(() => {
    const out: { value: string; label: string }[] = []
    for (const l of labs) if (l.manuals?.length && (!labId || l.id === labId)) for (const m of l.manuals) out.push({ value: `lab|${l.id}|${m}`, label: `${labelOf(m)} · ${l.name}` })
    for (const tm of teams) if (tm.manuals?.length) for (const m of tm.manuals) out.push({ value: `team|${tm.id}|${m}`, label: `${labelOf(m)} · ${tm.name}` })
    return out
  }, [labs, teams, labId, labelOf])
  const manualPick = manualOptions.some((o) => o.value === manual) ? manual : ''

  // 매뉴얼대로 할 때는 매뉴얼을 쓰는 팀·프로젝트가 맡는다 — 사람을 직접 고르지 않았으면 앱이 정해 두지 않는다
  const target = picked ?? (auto && !manualPick ? { assigneeId: auto.id, teamId: auto.teamId ?? null, name: auto.name } : null)
  const tasks = useOffice((s) => s.tasks)
  const record = useMemo(() => (target ? skillOf(target.assigneeId, tasks).minutesMs : null), [target?.assigneeId, tasks]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!preset) return null
  /** 시작하지 않고 할 일에만 두는가: 나중에 정하기, 또는 맡을 직원이 없을 때 */
  const isLater = !manualPick && (who === LATER || staff.length === 0)
  const canStart = Boolean(title.trim()) && !isLater && (Boolean(target) || Boolean(manualPick))
  const why = staff.length === 0 && !manualPick ? t('wk.new.whyNoStaff') : title.trim() ? '' : t(isLater ? 'wk.new.whyTodo' : 'wk.new.whyTitle')
  // 10번 '이 파일로 계획 만들기': 첨부가 있을 때만. 누르면 위 칸에 요청을 채운다(보내지 않음). 글이 있으면 덮어쓰지 않고 [뒤에 추가]/[취소]
  const planKind = filePlanButtonKind(files.files.length)
  const planRequest = t(planKind === 'many' ? 'filePlan.fill.many' : 'filePlan.fill.one')
  const askPlan = () => {
    const r = filePlanFill(title, planRequest)
    if (r.kind === 'fill') setTitle(r.text)
    setIsPlanAsk(r.kind === 'ask')
  }
  const hasBigFile = files.files.some((f) => isBigFile(f.size))

  const send = async (isStart: boolean) => {
    if (!title.trim()) return
    // 보낼 값을 떼어 두고 먼저 비운 뒤 창을 닫는다 — 못 보내면 되돌리고 띠 알림의 '다시 시도'로 다시 연다
    const kept = { title, who, labId, detail, doneWhen, manual: manualPick, isAutonomous, pace, files: files.files }
    const parentId = preset.parentId ?? null
    setTitle('')
    setDetail('')
    setDoneWhen('')
    setManual('')
    setIsAutonomous(false)
    setPace('auto')
    files.clear()
    close()
    const [kind, scopeId, manualName] = kept.manual.split('|')
    const useManual = isStart && Boolean(manualName)
    // 같은 입력이면 같은 카드 — 매뉴얼 시작만 실패해 다시 보낼 때 카드를 또 만들지 않게 기억해 둔 카드와 맞춰 본다
    const key = JSON.stringify([kept.title.trim(), kept.detail.trim(), kept.doneWhen.trim(), kept.who, kept.labId, kept.isAutonomous, kept.pace, parentId, kept.files.map((f) => [f.name, f.size, f.type])])
    const res = await createThenStartManual({
      key,
      remembered: createdRef.current,
      upload: () => files.upload(kept.files),
      createTask: (attachments) =>
        window.office.createTask({
          title: kept.title.trim(),
          detail: kept.detail.trim(),
          teamId: target?.teamId ?? null,
          labId: kept.labId || null,
          attachments,
          assigneeId: target?.assigneeId ?? null,
          parentId,
          start: isStart && !useManual && Boolean(target),
          ...(kept.isAutonomous && !IS_REMOTE_SCREEN ? { isAutonomous: true } : {}),
          ...(kept.pace === 'auto' ? {} : { pace: kept.pace }),
          // 완료 기준은 적었을 때만 보낸다 — 비면 예전과 같은 내용
          ...(kept.doneWhen.trim() ? { doneWhen: kept.doneWhen.trim() } : {}),
        }),
      startManual: useManual
        ? (task, attachments) => window.office.startRun({ manualName, scope: { kind: kind as 'lab' | 'team', id: scopeId }, input: `${task.title}${task.detail ? `\n${task.detail}` : ''}`, attachments, taskId: task.id })
        : null,
    })
    createdRef.current = res.ok ? null : res.created
    if (res.ok) {
      setWho('')
      setLabId('')
      showToast({ title: isStart && target ? t('wk.toast.started', { name: target.name }) : t('wk.toast.added'), desc: res.task.title, taskId: res.task.id })
    } else {
      setTitle((v) => keepNewer(v, kept.title))
      setDetail((v) => keepNewer(v, kept.detail))
      setDoneWhen((v) => keepNewer(v, kept.doneWhen))
      setManual((v) => v || kept.manual)
      setIsAutonomous((v) => v || kept.isAutonomous)
      setPace((v) => (v === 'auto' ? kept.pace : v))
      files.restore(kept.files)
      showToast({ kind: 'err', title: t('wk.toast.sendFail'), desc: t('wk.toast.sendFailDesc'), actions: [{ label: t('wk.act.retry'), onClick: () => useOffice.getState().openNewTask({ parentId: parentId ?? undefined }) }] })
    }
  }

  const label = 'text-[13px] leading-5 font-semibold phone:text-base phone:leading-6'
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && dismiss()}
      isDirty={hasContent}
      isFull
      isVertical
      title={t('wk.board.new')}
      desc={savedAt && hasContent ? t('wk.new.saved', { time: clockLabel(savedAt) }) : undefined}
      left={why && <span className="text-muted-foreground text-[13px] leading-5 phone:text-base phone:leading-6">{why}</span>}
      actions={
        <>
          <Button variant="outline" onClick={dismiss}>
            {t('common.cancel')}
          </Button>
          {isLater ? (
            <Button disabled={!title.trim()} onClick={() => void send(false)}>
              {t('wk.new.todo')}
            </Button>
          ) : (
            <Button disabled={!canStart} onClick={() => void send(true)}>
              <PlayIcon />
              {t('wk.new.start')}
            </Button>
          )}
        </>
      }
    >
      {parent && <p className="text-muted-foreground m-0 text-sm phone:text-base">{t('wk.new.parent', { title: parent.title })}</p>}
      <label className="flex flex-col gap-1.5">
        <span className={label}>
          {t('wk.new.what')} <span className="text-(--err)" aria-hidden>*</span>
        </span>
        <Input
          autoFocus
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && title.trim() && void send(canStart)}
          placeholder={t('wk.new.whatPh')}
        />
      </label>
      {/* 4번 다듬기 + 10번 계획 만들기 — 한 도구 줄 (1400 한 줄, 좁으면 꺾인다). 계획 만들기는 폰 제외 */}
      <RefineBar
        text={title}
        purpose="task"
        onApply={(v) => setTitle(toOneLine(v))}
        startLabel={t('wk.new.start')}
        tools={
          planKind !== 'hidden' && (
            <Button type="button" variant="secondary" className="phone:hidden" onClick={askPlan}>
              <FileTextIcon aria-hidden />
              {planKind === 'many' ? t('filePlan.btn.many', { n: files.files.length }) : t('filePlan.btn.one')}
            </Button>
          )
        }
        toolNote={planKind !== 'hidden' && <span className="phone:hidden">{t('filePlan.noteTagged', startVars(t('wk.new.start')))}</span>}
        below={
          planKind !== 'hidden' &&
          isPlanAsk && (
            <div role="alertdialog" aria-label={t('filePlan.ask')} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--r-in) bg-(--surface-2) px-4 py-3 phone:hidden">
              <span className="min-w-0 flex-1 text-sm leading-5">{t('filePlan.ask')}</span>
              <Button type="button" variant="secondary" onClick={() => setIsPlanAsk(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setTitle(appendRequest(title, planRequest))
                  setIsPlanAsk(false)
                }}
              >
                {t('filePlan.append')}
              </Button>
            </div>
          )
        }
      />
      {/* 업무 예시 칩 줄 — 폰은 입력칸 위 (기획서 §1.2 ②). 하위 업무 만들 때는 뺀다 */}
      {!parent && <ExampleChips staffId={target?.assigneeId} className="phone:-order-1" />}
      <label className="flex flex-col gap-1.5">
        <span className={label}>{t('wk.new.who')}</span>
        <NativeSelect value={who} onChange={(e) => setWho(e.target.value)} className="w-full">
          <option value="">{auto ? t('wk.new.whoAutoName', { name: auto.name, role: roleLabel(auto.role) }) : t('wk.new.whoAuto')}</option>
          <option value={LATER}>{t('wk.new.whoNone')}</option>
          {staff.length > 0 && (
            <optgroup label={t('wk.new.staffGroup')}>
              {staff.map((s) => (
                <option key={s.id} value={`staff:${s.id}`}>
                  {s.name} · {roleLabel(s.role)}
                </option>
              ))}
            </optgroup>
          )}
          {teams.length > 0 && (
            <optgroup label={t('wk.new.teamGroup')}>
              {teams.map((tm) => {
                const lead = tm.leadId ? staff.find((x) => x.id === tm.leadId) : undefined
                return (
                  <option key={tm.id} value={`team:${tm.id}`} disabled={!lead}>
                    {lead ? t('wk.new.teamLead', { team: tm.name, name: lead.name }) : t('wk.new.teamNoLead', { team: tm.name })}
                  </option>
                )
              })}
            </optgroup>
          )}
        </NativeSelect>
      </label>
      <div className="flex flex-col gap-1.5">
        <span className={label}>{t('wk.new.attach')}</span>
        <div className="flex flex-wrap items-center gap-2">
          {files.files.map((f, i) => {
            const isImg = f.type.startsWith('image/')
            const name = f.name || t('attach.pastedImage')
            // 긴 이름은 가운데를 줄이고(확장자는 남김) 마우스를 올리면 전체 이름
            return (
              <span key={`${name}-${i}`} title={name} className="inline-flex min-h-10 max-w-full min-w-0 items-center gap-1.5 rounded-full bg-(--fill) pl-3 text-[13px] phone:min-h-10 phone:text-base">
                {isImg ? <ImageIcon className="size-4 shrink-0" /> : <FileIcon className="size-4 shrink-0" />}
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {middleEllipsis(name, 24)} · {t(isImg ? 'wk.new.photo' : 'wk.new.file')}
                </span>
                <button type="button" onClick={() => files.remove(i)} aria-label={t('wk.new.remove', { name })} className="text-muted-foreground focus-ring inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-(--fill-hover) phone:size-10">
                  <XIcon className="size-4" />
                </button>
              </span>
            )
          })}
          <AttachButton onPick={files.add} className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-full bg-(--fill) px-[18px] text-sm font-semibold text-primary hover:bg-(--fill-hover) hover:[--primary:var(--primary-hover)] phone:h-10 phone:text-base">
            <PaperclipIcon className="size-4" />
            {t('wk.new.attachBtn')}
          </AttachButton>
        </div>
        <TooBigNote draft={files} />
        <span className="text-muted-foreground text-[13px] phone:text-base">{t('wk.new.attachHelp')}</span>
        {hasBigFile && <span className="text-sm leading-5 font-semibold text-(--wait) phone:text-base">{t('filePlan.big')}</span>}
      </div>
      <Adv label={t('wk.new.adv')} note={t('wk.new.advNote')} defaultOpen={Boolean(detail || doneWhen || labId || manualPick || isAutonomous || pace !== 'auto')}>
        <div className="flex min-w-0 flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className={label}>{t('wk.new.detail')}</span>
        <Textarea value={detail} onChange={(e) => setDetail(e.target.value)} {...files.bind} placeholder={t('wk.new.detailPh')} className="max-h-72 min-h-24" />
      </label>
      {/* 매뉴얼은 단계마다 정해진 방식이 있어 고르지 않는다 */}
      {!manualPick && (
        <div className="flex flex-col gap-1.5">
          <span className={label}>{t('wk.pace.title')}</span>
          <Segmented aria-label={t('wk.pace.title')} value={pace} onValueChange={(v) => setPace(v as TaskPace | 'auto')} options={PACES.map((value) => ({ value, label: t(`wk.pace.${value}`) }))} />
          <span className="text-muted-foreground text-[13px] leading-5 phone:text-base phone:leading-6">
            {t(`wk.pace.${pace}Desc`)}
            {record !== null && target && ` ${t('wk.pace.record', { name: target.name, time: timeText(record) })}`}
          </span>
        </div>
      )}
      {labs.length > 0 && (
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t('wk.new.project')}</span>
          <NativeSelect value={labId} onChange={(e) => setLabId(e.target.value)} className="w-full">
            <option value="">{t('wk.new.projectNone')}</option>
            {labs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      <label className="flex flex-col gap-1.5">
        <span className={label}>{t('wk.new.doneWhen')}</span>
        <Textarea value={doneWhen} onChange={(e) => setDoneWhen(e.target.value)} maxLength={BRIEF_MAX} rows={2} placeholder={t('wk.new.doneWhenPh')} className="max-h-40 min-h-16" />
        <span className="text-muted-foreground text-[13px] phone:text-base">{t('wk.new.doneWhenHint')}</span>
      </label>
      {manualOptions.length > 0 && (
          <label className="flex flex-col gap-1.5">
            <span className={label}>{t('wk.new.manual')}</span>
            <NativeSelect value={manualPick} onChange={(e) => setManual(e.target.value)} className="w-full">
              <option value="">{t('wk.new.manualNone')}</option>
              {manualOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
            <span className="text-muted-foreground text-[13px] phone:text-base">{t('wk.new.manualHelp')}</span>
          </label>
      )}
      {!IS_REMOTE_SCREEN && (
          <button type="button" role="switch" aria-checked={isAutonomous} onClick={() => setIsAutonomous(!isAutonomous)} className="focus-ring flex min-w-0 items-start gap-3 rounded-(--r-in) text-left phone:min-h-10 phone:items-center">
            <span className="min-w-0 flex-1">
              <b className="block text-sm leading-5 phone:text-base phone:leading-6">{t('wk.new.auto')}</b>
              <span className="text-muted-foreground block text-xs leading-[18px] phone:text-base phone:leading-6">{t('wk.new.autoDesc')}</span>
            </span>
            <SwitchTrack checked={isAutonomous} className="mt-0.5" />
          </button>
      )}
        </div>
      </Adv>
    </WorkDialog>
  )
}
