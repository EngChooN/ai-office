// 팀·프로젝트 상세의 버튼이 여는 창: 이름·색·하는 일 / 사람 바꾸기 / 먼저 읽을 문서 / 일하는 곳 / 일 시키기.
// 일 시키기는 시안 report/a/dlg-team.js#assign·assign-noleader: 리더 얼굴·상태 줄, 할 일, '매뉴얼 (선택)', '최근 맡긴 일'.
// 리더가 없으면 [맡기기]를 그냥 끄지 않고 창 안 띠 + '리더 정하기'를 보여 주고, 정하면 바로 맡길 수 있다.
import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CheckIcon, CircleMinusIcon, SendIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { AttachButton, DraftAttachments, TooBigNote, useDraftAttachments } from '@/components/attachments'
import { useManualLabelOf } from '@/components/slash-menu'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { PACK_LIMITS } from '@shared/staffPack'
import { roleLabel } from '@shared/roleLabel'
import { planProgress } from '@shared/todayQueue'
import { isQuitTask } from '@shared/taskQuit'
import type { Staff, Task } from '@shared/types'
import { ColorChoice, MoveNote, PeopleHead, PeoplePicker, WorkplaceChoice } from './OrgCreateDialog'
import { RefDocsEditor } from './RefDocsEditor'
import { shownHold, staffStatusText } from './staffPanel/staffTone'
import { heldOfStaff } from '@shared/planHold'
import { holdText } from '@/components/hold-badge'
import { useNow } from './status'
import { Banner, Face, FailBox, fmtWhen, StatusBadge, type Tone } from './today/parts'
import {
  blockedReason,
  errorText,
  groupColor,
  groupId,
  groupLeadId,
  groupManuals,
  groupMembers,
  groupName,
  groupRefDocs,
  groupTasks,
  groupText,
  sameNameTeam,
  saveGroupPeople,
  setGroupLead,
  TEAM_DESC_MAX,
  type OrgGroup,
} from './orgGroup'
import { ErrorDetail } from './ErrorDetail'
import { friendlyError } from '@shared/ipcError'

/** 상세 버튼이 여는 창 종류 */
export type OrgDialogKind = 'info' | 'people' | 'refDocs' | 'workplace' | 'work'

/** open=false는 닫힘 움직임 중 */
export function OrgGroupDialog({ open = true, kind, group, onClose }: { open?: boolean; kind: OrgDialogKind; group: OrgGroup; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} win={{ w: 560 }}>
      <DialogContent className="max-w-xl">
        {kind === 'info' && <InfoForm group={group} onClose={onClose} />}
        {kind === 'people' && <PeopleForm group={group} onClose={onClose} />}
        {kind === 'refDocs' && <RefDocsForm group={group} />}
        {kind === 'workplace' && group.kind === 'project' && <WorkplaceForm group={group} onClose={onClose} />}
        {kind === 'work' && <WorkForm group={group} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

/** 이름·색·하는 일(팀)/목표(프로젝트). 팀 이름이 다른 팀과 겹치면 미리 막는다 */
function InfoForm({ group, onClose }: { group: OrgGroup; onClose: () => void }) {
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const [name, setName] = useState(groupName(group))
  const [color, setColor] = useState(groupColor(group))
  const [text, setText] = useState(groupText(group))
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const taken = group.kind === 'team' ? sameNameTeam(name, teams, group.team.id) : null
  const nameError = taken ? t('v3org.info.nameTaken') : ''
  const handleSave = async () => {
    if (!name.trim() || taken) return
    setIsSaving(true)
    setError('')
    try {
      if (group.kind === 'team') await window.office.updateTeam(group.team.id, { name: name.trim(), color, description: text.trim() })
      else await window.office.updateLab(group.lab.id, { name: name.trim(), color, goal: text.trim() })
      onClose()
    } catch (e) {
      setError(blockedReason(e) ? t('v3org.info.nameTaken') : errorText(e))
      setIsSaving(false)
    }
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('orgCard.info.title')}</DialogTitle>
        <DialogDescription className="sr-only">{groupName(group)}</DialogDescription>
      </DialogHeader>
      {error && <FailBox title={t('v3org.saveFailed')}><ErrorDetail raw={error} /></FailBox>}
      <label className="phone:text-base flex flex-col gap-1.5 text-sm font-semibold">
        {t('orgCard.create.name')}
        <Input value={name} maxLength={PACK_LIMITS.nameMax} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(nameError)} autoFocus />
        {nameError && (
          <span role="alert" className="phone:text-base text-[13px] text-(--err)">
            {nameError}
          </span>
        )}
      </label>
      <label className="phone:text-base flex flex-col gap-1.5 text-sm font-semibold">
        {t(group.kind === 'team' ? 'orgCard.create.what' : 'orgCard.goal')}
        <Input value={text} maxLength={group.kind === 'team' ? TEAM_DESC_MAX : PACK_LIMITS.descMax} onChange={(e) => setText(e.target.value)} placeholder={t(group.kind === 'team' ? 'orgCard.create.whatPlaceholder' : 'orgCard.create.goalPlaceholder')} />
      </label>
      <div className="phone:text-base flex flex-wrap items-center gap-2 text-sm font-semibold">
        {t('orgCard.create.color')}
        <ColorChoice color={color} onChange={setColor} />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => void handleSave()} disabled={!name.trim() || Boolean(taken) || isSaving}>
          {t('orgCard.save')}
        </Button>
      </DialogFooter>
    </>
  )
}

/** 사람 바꾸기 — 만들기 2단계와 같은 고르기 칸 */
function PeopleForm({ group, onClose }: { group: OrgGroup; onClose: () => void }) {
  const hired = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const [picked, setPicked] = useState(() => groupMembers(group, hired).map((s) => s.id))
  const [leadId, setLeadId] = useState(groupLeadId(group))
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
    setPicked(next)
    if (!next.includes(leadId ?? '')) setLeadId(next[0] ?? null)
  }
  const handleSave = async () => {
    setIsSaving(true)
    setError('')
    try {
      await saveGroupPeople(group, hired, picked, leadId)
      onClose()
    } catch (e) {
      setError(errorText(e))
      setIsSaving(false)
    }
  }
  const currentTeamId = group.kind === 'team' ? group.team.id : undefined
  // 제목이 이미 '저장하지 못했어요' — 프로그램 원문이면 쉬운 문장을 더하지 않고 [자세히]에만 접는다
  const { text: failText, raw: failRaw } = friendlyError(error, '')
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {groupName(group)} · {t('orgCard.menu.members')}
        </DialogTitle>
        <DialogDescription>{t(group.kind === 'team' ? 'v3org.create.descTeam' : 'v3org.create.descProject')}</DialogDescription>
      </DialogHeader>
      {error && (
        <FailBox title={t('v3org.saveFailed')}>
          {failText && `${failText} `}
          {t('v3org.people.retryNote')}
          <ErrorDetail raw={failRaw} />
        </FailBox>
      )}
      <PeopleHead picked={picked.length} hasLead={Boolean(leadId && picked.includes(leadId))} />
      <PeoplePicker staff={hired} teams={teams} kind={group.kind} picked={picked} leadId={leadId} onToggle={toggle} onLead={setLeadId} currentTeamId={currentTeamId} />
      {group.kind === 'team' && <MoveNote staff={hired} teams={teams} picked={picked} currentTeamId={currentTeamId} />}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => void handleSave()} disabled={(group.kind === 'project' && picked.length === 0) || isSaving}>
          {t('orgCard.save')}
        </Button>
      </DialogFooter>
    </>
  )
}

function RefDocsForm({ group }: { group: OrgGroup }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {groupName(group)} · {t('orgCard.menu.refDocs')}
        </DialogTitle>
        <DialogDescription>{t('v3org.refDocs.desc')}</DialogDescription>
      </DialogHeader>
      <RefDocsEditor
        target={{ kind: group.kind === 'team' ? 'team' : 'lab', id: groupId(group) }}
        docs={groupRefDocs(group)}
        audience={t(group.kind === 'team' ? 'org.refDocsAudience' : 'lab.refDocsAudience')}
        suggestFrom={group.kind === 'project' ? group.lab.cwd : null}
      />
    </>
  )
}

function WorkplaceForm({ group, onClose }: { group: Extract<OrgGroup, { kind: 'project' }>; onClose: () => void }) {
  const [cwd, setCwd] = useState(group.lab.cwd)
  const handleSave = async () => {
    await window.office.updateLab(group.lab.id, { cwd })
    onClose()
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {group.lab.name} · {t('orgCard.workplace.title')}
        </DialogTitle>
        <DialogDescription className="sr-only">{t('orgCard.create.workplaceHint')}</DialogDescription>
      </DialogHeader>
      <WorkplaceChoice cwd={cwd} onChange={setCwd} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => void handleSave()}>{t('orgCard.save')}</Button>
      </DialogFooter>
    </>
  )
}

/** 새 일감 첫 줄을 카드 제목으로 쓸 때 최대 길이 */
const TITLE_MAX = 60
/** '최근 맡긴 일' 줄 수 */
const RECENT_N = 3

// 그만둔 카드(status 'done')는 아래 줄에서 회색 '그만둠'으로 따로 보인다 (isQuitTask)
const TASK_BADGE: Record<Task['status'], { tone: Tone; key: 'v3org.task.doing' | 'v3org.task.review' | 'v3org.task.done' | 'v3org.task.todo' }> = {
  doing: { tone: 'info', key: 'v3org.task.doing' },
  review: { tone: 'wait', key: 'v3org.task.review' },
  done: { tone: 'ok', key: 'v3org.task.done' },
  todo: { tone: 'neutral', key: 'v3org.task.todo' },
}

/**
 * 일 시키기: 매뉴얼 없이 리더에게 맡기거나(리더가 기획·분배, 업무 보드에 카드), 교육한 매뉴얼로 시작한다.
 * 리더가 없으면 띠 + '리더 정하기' — 고르면 맡길 때 리더로 정하고 바로 맡긴다. 적은 내용은 그대로 남는다
 */
function WorkForm({ group, onClose }: { group: OrgGroup; onClose: () => void }) {
  const id = groupId(group)
  const scopeKind = group.kind === 'team' ? 'team' : 'lab'
  const hired = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const tasks = useOffice((s) => s.tasks)
  const heldItems = useOffice((s) => s.planHold?.items)
  // 쉬는 중인데 한도로 보류된 일이 있으면 '쉬는 중' 대신 '한도로 보류 · 오후 6:30 시작'
  const statusOf = (x: Staff) => {
    const held = shownHold(x, heldOfStaff(heldItems, x.id))
    return held ? holdText(held) : staffStatusText(x)
  }
  const now = useNow(30_000)
  const members = groupMembers(group, hired)
  const lead = members.find((m) => m.id === groupLeadId(group))
  const [pickedLead, setPickedLead] = useState<string | null>(null)
  const [manual, setManual] = useState('')
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const files = useDraftAttachments()
  const labelOf = useManualLabelOf()
  const manuals = groupManuals(group)
  const recent = groupTasks(group, tasks).slice(0, RECENT_N)
  const newLead = lead ? null : (members.find((m) => m.id === pickedLead) ?? null)
  const owner = lead ?? newLead
  // 매뉴얼로 시작하면 담당은 매뉴얼 단계가 정한다 — 리더가 없어도 된다
  const needsLead = !lead && !manual
  const canSend = input.trim() !== '' && (Boolean(manual) || Boolean(owner)) && !isBusy

  const handleStart = async () => {
    const text = input.trim()
    if (!canSend) return
    setIsBusy(true)
    setError('')
    try {
      const attachments = await files.upload()
      if (manual) {
        await window.office.startRun({ manualName: manual, scope: { kind: scopeKind, id }, input: text, attachments })
      } else if (owner) {
        if (newLead) await setGroupLead(group, newLead.id)
        // 리더 흐름: 보드 카드를 만들어 리더에게 배정하면 리더가 기획 → 하위 업무 분배를 한다
        const task = await window.office.createTask({ title: text.split('\n')[0].slice(0, TITLE_MAX), detail: text, teamId: group.kind === 'team' ? id : null, labId: group.kind === 'project' ? id : null, attachments })
        await window.office.assignTask(task.id, owner.id)
      }
      files.clear()
      showToast({ kind: 'ok', title: t('v3org.work.sent'), desc: manual ? t('v3org.work.sentManual', { manual: labelOf(manual) }) : t('v3org.work.sentDesc', { name: owner?.name ?? '' }) })
      onClose()
    } catch (e) {
      setError(errorText(e))
      setIsBusy(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('orgCard.work.titleManual', { group: groupName(group) })}</DialogTitle>
        <DialogDescription>{lead ? t('v3org.work.desc', { name: lead.name }) : t('v3org.work.descNoLead')}</DialogDescription>
      </DialogHeader>

      {lead && (
        <div className="flex min-w-0 items-center gap-2.5">
          <Face staff={lead} size={32} />
          <div className="phone:text-base min-w-0 text-sm">
            <b>{lead.name}</b> <span className="text-muted-foreground phone:text-sm text-xs">· {t('v3org.work.leadLine', { status: statusOf(lead) })}</span>
          </div>
        </div>
      )}

      {needsLead && (
        <>
          <Banner tone="wait" title={t('v3org.work.noLeadTitle')} desc={members.length ? t('v3org.work.noLeadDesc') : t('v3org.work.noMembersDesc')} />
          {members.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="phone:text-base text-[13px] font-semibold">{t('v3org.work.pickLead')}</span>
              <div role="radiogroup" aria-label={t('v3org.work.pickLead')} className="flex flex-col gap-2">
                {members.map((m) => {
                  const isOn = pickedLead === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={isOn}
                      onClick={() => setPickedLead(m.id)}
                      className={cn('focus-ring flex min-h-14 min-w-0 items-center gap-2.5 rounded-(--r-in) p-3 text-left', isOn ? 'bg-(--surface) shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-(--surface-2)')}
                    >
                      <span aria-hidden className={cn('flex size-5 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-extrabold', isOn ? 'border-primary bg-primary text-white' : 'border-(--input)')}>
                        {isOn && <CheckIcon strokeWidth={3.5} className="size-3" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="phone:text-base block text-sm leading-5 [overflow-wrap:anywhere]">{m.name}</b>
                        <span className="text-muted-foreground phone:text-sm block text-xs">
                          {roleLabel(m.role)} · {statusOf(m)}
                        </span>
                      </span>
                      <Face staff={m} size={32} />
                    </button>
                  )
                })}
              </div>
              <span className="text-muted-foreground phone:text-base text-xs">{newLead ? t('v3org.work.leadPicked', { name: newLead.name }) : t('v3org.work.pickLeadWhy')}</span>
            </div>
          )}
        </>
      )}

      {error && <FailBox title={t('v3org.work.failed')}><ErrorDetail raw={error} /></FailBox>}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="org-work-input" className="phone:text-base text-sm font-semibold">
          {t('v3org.work.what')} <span className="text-(--err)">*</span>
        </label>
        <DraftAttachments files={files.files} onRemove={files.remove} />
        <TooBigNote draft={files} />
        <div className="flex items-start gap-1">
          <Textarea id="org-work-input" value={input} onChange={(e) => setInput(e.target.value)} {...files.bind} placeholder={t('lab.work.inputPlaceholder')} className="min-h-24" autoFocus={!needsLead} />
          <AttachButton onPick={files.add} />
        </div>
      </div>

      {manuals.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="org-work-manual" className="phone:text-base text-sm font-semibold">
            {t('v3org.work.manual')}
          </label>
          <NativeSelect id="org-work-manual" value={manual} onChange={(e) => setManual(e.target.value)}>
            <option value="">{t('v3org.work.noManual')}</option>
            {manuals.map((m) => (
              <option key={m} value={m}>
                {labelOf(m)}
              </option>
            ))}
          </NativeSelect>
          <span className="text-muted-foreground phone:text-base text-xs">{t('v3org.work.manualHelp')}</span>
        </div>
      )}

      {recent.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="phone:text-base text-[13px] font-semibold">{t('v3org.work.recent')}</span>
          {recent.map((task) => {
            const b = TASK_BADGE[task.status]
            const pp = task.status === 'doing' ? planProgress(task, tasks) : null
            return (
              <div key={task.id} className="min-w-0 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <b className="phone:text-base min-w-0 text-[13px] leading-5 [overflow-wrap:anywhere]">{task.title}</b>
                  {isQuitTask(task) ? (
                    <StatusBadge tone="neutral" icon={<CircleMinusIcon className="size-3" />}>
                      {t('common.quit')}
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone={b.tone}>{t(b.key)}</StatusBadge>
                  )}
                </div>
                <span className="text-muted-foreground phone:text-sm text-xs">
                  {pp ? `${t('v3org.work.steps', { done: pp.done, total: pp.total })} · ` : ''}
                  {fmtWhen(task.updatedAt, now)}
                </span>
              </div>
            )
          })}
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={() => void handleStart()} disabled={!canSend}>
          <SendIcon />
          {manual ? t('lab.work.startProcess') : t('orgCard.work.send')}
        </Button>
      </DialogFooter>
    </>
  )
}
