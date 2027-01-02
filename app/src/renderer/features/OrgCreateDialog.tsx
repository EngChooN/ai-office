// 새 팀·프로젝트 만들기 창 (시안 report/a/dlg-team.js#team-new·team-fail): 'n/3단계 · 이름' — ① 이름 ② 사람 ③ 확인.
// 같은 이름 팀은 화면에서 미리 막고 이유와 다른 이름 예를 보여 준다(메인도 같은 규칙으로 거절 → 실패 상자·알림, 고른 값은 그대로).
// 팀은 만들었지만 사람 넣기가 일부 실패하면 창을 닫고 팀 구성 화면이 사람별 넣음/못 넣음과 [다시 시도]를 보여 준다(onPartial).
import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CheckIcon, FolderIcon, RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import { t, type TKey } from '@shared/i18n'
import { PACK_LIMITS } from '@shared/staffPack'
import { roleLabel } from '@shared/roleLabel'
import { TEAM_COLORS, type Staff, type Team } from '@shared/types'
import { shortPath } from './status'
import { Face, FailBox, ImpactTable, StatusBadge } from './today/parts'
import { addToTeam, blockedReason, errorText, freeNameExamples, nextColor, sameNameTeam, TEAM_DESC_MAX, type OrgGroup } from './orgGroup'
import { ErrorDetail } from './ErrorDetail'
import { AiProjectDialog } from './AiProjectDialog'
import { AiTeamCard, AiTeamDialog } from './AiTeamDialog'
import { friendlyToastText } from '@shared/ipcError'

type Kind = OrgGroup['kind']
const STEPS: TKey[] = ['v3org.create.step.name', 'v3org.create.step.people', 'v3org.create.step.check']
const NAME_EXAMPLES: Record<Kind, TKey[]> = {
  team: ['orgCard.create.exTeam1', 'orgCard.create.exTeam2', 'orgCard.create.exTeam3'],
  project: ['orgCard.create.exProject1', 'orgCard.create.exProject2', 'orgCard.create.exProject3'],
}

/** 팀은 만들었지만 일부를 저장하지 못했을 때 화면에 넘기는 것 */
export interface PartialSave {
  teamId: string
  added: string[]
  failed: string[]
  leadId: string | null
  /** 리더·하는 일 저장까지 끝났는지 (사람을 다 넣은 뒤에 저장한다) */
  isLeadSaved: boolean
  description: string
  reason: string
}

type Fail = { kind: 'name'; name: string } | { kind: 'other'; reason: string }

/** 새로 만들기 3단계. 만들면 onCreated(새 id), 팀만 만들고 일부 실패하면 onPartial */
export function OrgCreateDialog({ open = true, initialKind, onClose, onCreated, onPartial }: { /** false는 닫힘 움직임 중 */ open?: boolean; initialKind?: Kind; onClose: () => void; onCreated: (id: string) => void; onPartial: (p: PartialSave) => void }) {
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const labs = useOffice((s) => s.labs)
  const hired = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const [step, setStep] = useState(0)
  const [kind, setKind] = useState<Kind>(initialKind ?? 'team')
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [cwd, setCwd] = useState<string | null>(null)
  const [color, setColor] = useState(() => nextColor([...teams.map((tm) => tm.color), ...labs.map((l) => l.color)]))
  const [isPickingColor, setIsPickingColor] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [leadId, setLeadId] = useState<string | null>(null)
  const [fail, setFail] = useState<Fail | null>(null)
  // 같은 이름으로 거절된 뒤에는 확인 단계에 이름 칸을 계속 보여 준다 (고치는 동안 사라지지 않게)
  const [isNameOpen, setIsNameOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isAiOpen, setIsAiOpen] = useState(false)

  // 같은 이름 팀은 화면에서 미리 막는다 (프로젝트는 이름이 겹쳐도 된다 — 메인 규칙과 같다)
  const taken = kind === 'team' ? sameNameTeam(name, teams) : null
  const examples = taken ? freeNameExamples(name, teams, NAME_EXAMPLES.team.map((k) => t(k))) : []
  const nameError = taken ? t('v3org.create.nameTaken', { examples: examples.join(', ') }) : ''

  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
    setPicked(next)
    // 처음 고른 사람을 리더 후보로 — 리더를 빼면 남은 첫 사람으로
    if (leadId && !next.includes(leadId)) setLeadId(next[0] ?? null)
    else if (!leadId && next.length > 0) setLeadId(next[0])
  }
  const lead = leadId && picked.includes(leadId) ? leadId : null
  const canNext = step === 0 ? name.trim() !== '' && !taken : step === 1 ? kind === 'team' || picked.length > 0 : true
  const canCreate = name.trim() !== '' && !taken && (kind === 'team' || picked.length > 0) && !isSaving

  const showFail = (f: Fail) => {
    setFail(f)
    if (f.kind === 'name') setIsNameOpen(true)
    const kindTitle = t(kind === 'team' ? 'v3org.create.failTeam' : 'v3org.create.failProject')
    showToast({ kind: 'err', title: kindTitle, desc: f.kind === 'name' ? t('v3org.create.failToastName') : friendlyToastText(f.reason, '', 'OrgCreateDialog') || undefined })
  }

  const handleCreate = async () => {
    if (!canCreate) return
    setIsSaving(true)
    setFail(null)
    const desc = text.trim()
    try {
      if (kind === 'project') {
        const lab = await window.office.createLab({ name: name.trim(), goal: desc, cwd, leadId: lead, memberIds: picked, color })
        onCreated(lab.id)
        onClose()
        return
      }
      let teamId: string
      try {
        teamId = (await window.office.createTeam(name.trim(), color)).id
      } catch (e) {
        // createTeam이 막는 이유는 같은 이름뿐 (BlockedError 'team_name_taken')
        if (blockedReason(e)) return showFail({ kind: 'name', name: name.trim() })
        throw e
      }
      const r = await addToTeam(teamId, picked)
      const leadOk = lead && r.added.includes(lead) ? lead : null
      let isLeadSaved = false
      let reason = r.reason
      try {
        await window.office.updateTeam(teamId, { leadId: leadOk, ...(desc ? { description: desc } : {}) })
        isLeadSaved = leadOk === lead
      } catch (e) {
        reason ||= errorText(e)
      }
      if (r.failed.length || !isLeadSaved) {
        onPartial({ teamId, added: r.added, failed: r.failed, leadId: lead, isLeadSaved, description: desc, reason })
        onClose()
        return
      }
      onCreated(teamId)
      onClose()
    } catch (e) {
      showFail({ kind: 'other', reason: errorText(e) })
    } finally {
      setIsSaving(false)
    }
  }

  const titleKey: TKey = kind === 'team' ? 'v3org.create.titleTeam' : 'v3org.create.titleProject'
  const desc = step === 2 ? t('v3org.create.descCheck') : t(kind === 'team' ? 'v3org.create.descTeam' : 'v3org.create.descProject')
  const pickedStaff = picked.map((id) => hired.find((s) => s.id === id)).filter((s): s is Staff => Boolean(s))

  const nameField = (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="org-new-name" className="phone:text-base text-sm font-semibold">
        {t(kind === 'team' ? 'v3org.create.nameTeam' : 'v3org.create.nameProject')} <span className="text-(--err)">*</span>
      </label>
      <Input
        id="org-new-name"
        value={name}
        maxLength={PACK_LIMITS.nameMax}
        onChange={(e) => setName(e.target.value)}
        aria-invalid={Boolean(nameError)}
        aria-describedby={nameError ? 'org-new-name-err' : undefined}
        autoFocus
      />
      {nameError && (
        <p id="org-new-name-err" role="alert" className="phone:text-base m-0 text-[13px] leading-5 font-semibold text-(--err)">
          {nameError}
        </p>
      )}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} win={{ w: 560 }}>
      <DialogContent className="max-w-xl">
        <AiTeamDialog
          open={open && isAiOpen && kind === 'team'}
          onClose={() => setIsAiOpen(false)}
          onDone={({ teamId, staffIds }) => {
            setIsAiOpen(false)
            if (teamId) onCreated(teamId)
            else useOffice.getState().select(staffIds[0])
            onClose()
          }}
        />
        <AiProjectDialog
          open={open && isAiOpen && kind === 'project'}
          onClose={() => setIsAiOpen(false)}
          onDone={(labId) => {
            setIsAiOpen(false)
            onCreated(labId)
            onClose()
          }}
        />
        {/* 시안 R.win steps: 막대 + 'n/3 이름'을 제목 위에 */}
        <DialogHeader className="pr-8">
          <div className="text-muted-foreground phone:text-base phone:leading-6 mb-1 flex flex-wrap items-center gap-1.5 text-xs leading-[18px]">
            {STEPS.map((k, i) => (
              <i key={k} aria-hidden className={cn('inline-block h-1.5 w-6 rounded-[3px]', i <= step ? 'bg-primary' : 'bg-(--fill)')} />
            ))}
            <span aria-live="polite">{t('v3org.create.stepN', { n: step + 1, total: STEPS.length, name: t(STEPS[step]) })}</span>
          </div>
          <DialogTitle>{t(titleKey)}</DialogTitle>
          <DialogDescription>{desc}</DialogDescription>
        </DialogHeader>

        {step === 0 && (
          <div className="flex flex-col gap-4">
            {!initialKind && (
              <div className="flex flex-col gap-1.5">
                <Segmented
                  value={kind}
                  onValueChange={(k) => {
                    setKind(k)
                    setFail(null)
                  }}
                  options={[
                    { value: 'team', label: t('orgCard.kind.team') },
                    { value: 'project', label: t('orgCard.kind.project') },
                  ]}
                />
                <span className="text-muted-foreground phone:text-base text-xs">{t(kind === 'team' ? 'orgCard.create.teamDesc' : 'orgCard.create.projectDesc')}</span>
              </div>
            )}
            {kind === 'team' ? <AiTeamCard onOpen={() => setIsAiOpen(true)} /> : <AiTeamCard title="aiProject.card.title" desc="aiProject.card.desc" onOpen={() => setIsAiOpen(true)} />}
            {nameField}
            {!name.trim() && (
              <span className="-mt-2 flex flex-wrap gap-1.5">
                {NAME_EXAMPLES[kind].map((k) => (
                  <button key={k} type="button" onClick={() => setName(t(k))} className="phone:min-h-10 phone:text-base min-h-9 rounded-full bg-(--fill) px-3 text-xs hover:bg-(--fill-hover)">
                    {t(k)}
                  </button>
                ))}
              </span>
            )}
            <label className="phone:text-base flex flex-col gap-1.5 text-sm font-semibold">
              <span>
                {t(kind === 'team' ? 'orgCard.create.what' : 'orgCard.goal')} <span className="text-muted-foreground font-normal">{t('orgCard.create.later')}</span>
              </span>
              <Input value={text} maxLength={kind === 'team' ? TEAM_DESC_MAX : PACK_LIMITS.descMax} onChange={(e) => setText(e.target.value)} placeholder={t(kind === 'team' ? 'orgCard.create.whatPlaceholder' : 'orgCard.create.goalPlaceholder')} />
            </label>
            {kind === 'project' && (
              <div className="phone:text-base flex flex-col gap-1.5 text-sm font-semibold">
                <span>
                  {t('orgCard.create.workplace')} <span className="text-muted-foreground font-normal">{t('orgCard.create.optional')}</span>
                </span>
                <WorkplaceChoice cwd={cwd} onChange={setCwd} />
              </div>
            )}
            <div className="phone:text-base flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">{t('orgCard.create.color')}</span>
              {isPickingColor ? (
                <ColorChoice color={color} onChange={(c) => (setColor(c), setIsPickingColor(false))} />
              ) : (
                <button type="button" onClick={() => setIsPickingColor(true)} className="phone:min-h-10 flex min-h-9 items-center gap-2">
                  <span className="size-5 rounded-full" style={{ background: color }} />
                  <span className="text-muted-foreground">{t('orgCard.create.colorAuto')}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-3">
            <div className="phone:text-base rounded-(--r-in) bg-(--surface-2) px-3 py-2 text-[13px] leading-5">
              <CheckIcon aria-hidden className="mr-1 inline size-3.5 text-(--ok)" />
              {t('v3org.create.step1Done')} <b>{name.trim()}</b> · <span className="mr-1 inline-block size-3 rounded-full align-[-1px]" style={{ background: color }} />
              {t('orgCard.create.color')}
            </div>
            <PeopleHead picked={picked.length} hasLead={Boolean(lead)} />
            <PeoplePicker staff={hired} teams={teams} kind={kind} picked={picked} leadId={lead} onToggle={toggle} onLead={setLeadId} />
            {kind === 'team' && <MoveNote staff={hired} teams={teams} picked={picked} />}
            {kind === 'project' && picked.length === 0 && hired.length > 0 && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('orgCard.create.projectNeedsPeople')}</p>}
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-3">
            {fail && (
              <FailBox title={t(kind === 'team' ? 'v3org.create.failTeam' : 'v3org.create.failProject')}>
                {fail.kind === 'name' ? t('v3org.create.failNameDesc', { name: fail.name }) : t('v3org.create.failOtherDesc')}
                {fail.kind !== 'name' && <ErrorDetail raw={fail.reason || t('v3org.create.failUnknown')} />}
              </FailBox>
            )}
            {(taken || isNameOpen) && nameField}
            <ImpactTable
              rows={[
                ...(!taken && !isNameOpen ? ([[t('orgCard.create.name'), name.trim()]] as [string, string][]) : []),
                ...(text.trim() ? ([[t(kind === 'team' ? 'orgCard.create.what' : 'orgCard.goal'), text.trim()]] as [string, string][]) : []),
                [t('v3org.create.kvStaff'), pickedStaff.length ? pickedStaff.map((s) => (s.id === lead ? t('v3org.create.leadMark', { name: s.name }) : s.name)).join(', ') : t('v3org.create.kvNobody')],
                [
                  t('orgCard.create.color'),
                  <span key="c" className="inline-flex items-center gap-1.5">
                    <span className="size-3 rounded-full" style={{ background: color }} />
                    {t('v3org.create.colorPicked')}
                  </span>,
                ],
                ...(kind === 'project' ? ([[t('orgCard.create.workplace'), cwd ? shortPath(cwd) : t('orgCard.create.workplaceEach')]] as [string, string][]) : []),
              ]}
            />
            {kind === 'team' && !lead && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('v3org.create.noLeadNote')}</p>}
          </div>
        )}

        {/* PC: 취소·이전은 왼쪽 끝, 주 행동은 오른쪽 끝 (시안 left + sp). 폰은 한 줄에 나눠 채움 */}
        <DialogFooter>
          {step === 0 ? (
            <Button variant="outline" className="phone:mr-0 mr-auto" onClick={onClose}>
              {t('common.cancel')}
            </Button>
          ) : (
            <Button variant="outline" className="phone:mr-0 mr-auto" onClick={() => setStep(step - 1)} disabled={isSaving}>
              {t('orgCard.create.prev')}
            </Button>
          )}
          {step < 2 ? (
            <Button onClick={() => setStep(step + 1)} disabled={!canNext}>
              {t('orgCard.create.next')}
            </Button>
          ) : (
            <Button onClick={() => void handleCreate()} disabled={!canCreate}>
              {fail ? <RotateCwIcon /> : null}
              {isSaving ? t('v3org.create.saving') : fail ? t('v3org.retry') : t('orgCard.create.submit')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 색 고르기 (팀 색 8개) */
export function ColorChoice({ color, onChange }: { color: string; onChange: (c: string) => void }) {
  return (
    <span className="flex flex-wrap gap-2">
      {TEAM_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          aria-label={c}
          aria-pressed={color === c}
          className={cn('phone:size-10 flex size-8 items-center justify-center rounded-full text-white', color === c && 'ring-foreground ring-2 ring-offset-2 ring-offset-(--surface)')}
          style={{ background: c }}
        >
          {color === c && <CheckIcon className="size-4" />}
        </button>
      ))}
    </span>
  )
}

/** 프로젝트 일하는 곳: 각자 일하던 곳(폴더 없음) 또는 한 폴더 (폴더 고르기는 PC에서만) */
export function WorkplaceChoice({ cwd, onChange }: { cwd: string | null; onChange: (cwd: string | null) => void }) {
  const handlePick = async () => {
    const dir = await window.office.pickFolder()
    if (dir) onChange(dir)
  }
  const chip = (isOn: boolean) => cn('phone:min-h-10 phone:text-base inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-[13px] font-normal', isOn ? 'bg-(--sel) font-semibold' : 'bg-(--fill) hover:bg-(--fill-hover)')
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={chip(!cwd)} aria-pressed={!cwd} onClick={() => onChange(null)}>
          {t('orgCard.create.workplaceEach')}
        </button>
        {cwd && (
          <span className={chip(true)}>
            <FolderIcon className="size-3.5" /> {shortPath(cwd)}
          </span>
        )}
        {!IS_REMOTE_SCREEN && (
          <button type="button" className={chip(false)} onClick={() => void handlePick()}>
            {t('orgCard.create.workplacePick')}
          </button>
        )}
      </div>
      <span className="text-muted-foreground phone:text-base text-xs font-normal">{t('orgCard.create.workplaceHint')}</span>
    </div>
  )
}

/** 사람 고르기 머리: '함께할 직원 (n명 고름)' + 오른쪽 '리더 1명을 정해 주세요' */
export function PeopleHead({ picked, hasLead }: { picked: number; hasLead: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <span className="phone:text-base text-sm font-semibold">{t('v3org.create.membersN', { n: picked })}</span>
      <span className={cn('phone:text-base text-xs', picked > 0 && !hasLead ? 'font-semibold text-(--wait)' : 'text-muted-foreground')}>{t('v3org.create.pickLead')}</span>
    </div>
  )
}

/**
 * 함께할 직원 고르기 (시안 .dlg-team-li): 줄 전체가 체크 칸(이름·직무·소속), 고른 사람 옆에 [리더로] 또는 ★ 리더 배지.
 * 팀을 꾸릴 때 다른 팀 사람을 고르면 '{팀}에서 옮겨요'를 보여 준다 (currentTeamId = 지금 고치는 팀)
 */
export function PeoplePicker({
  staff,
  teams,
  kind,
  picked,
  leadId,
  onToggle,
  onLead,
  currentTeamId,
}: {
  staff: Staff[]
  teams: Team[]
  kind: Kind
  picked: string[]
  leadId: string | null
  onToggle: (id: string) => void
  onLead: (id: string) => void
  currentTeamId?: string
}) {
  if (staff.length === 0) return <p className="text-muted-foreground phone:text-base m-0 rounded-(--r-in) bg-(--surface-2) p-4 text-sm">{t('orgCard.create.noStaff')}</p>
  return (
    <div className="max-h-80 overflow-y-auto rounded-(--r-in) bg-(--surface-2)">
      {staff.map((s) => {
        const isOn = picked.includes(s.id)
        const isLead = isOn && leadId === s.id
        const home = teams.find((tm) => tm.id === s.teamId)
        const movesFrom = kind === 'team' && isOn && home && home.id !== currentTeamId ? home.name : ''
        const sub = [roleLabel(s.role), movesFrom ? t('orgCard.create.moveFrom', { team: movesFrom }) : (home?.name ?? t('v3org.noTeam'))].filter(Boolean).join(' · ')
        return (
          <div key={s.id} className="flex min-h-[52px] min-w-0 flex-wrap items-center gap-2.5 border-t border-(--line) px-3 py-1 first:border-t-0">
            <button type="button" role="checkbox" aria-checked={isOn} onClick={() => onToggle(s.id)} className="focus-ring flex min-h-12 min-w-0 flex-[1_1_200px] items-center gap-2.5 text-left">
              <span aria-hidden className={cn('flex size-[22px] shrink-0 items-center justify-center rounded-[6px] border-2 text-white', isOn ? 'border-primary bg-primary' : 'border-(--input)')}>
                {isOn && <CheckIcon className="size-3.5" />}
              </span>
              <Face staff={s} size={32} />
              <span className="min-w-0 flex-1">
                <b className="phone:text-base block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{s.name}</b>
                <span className="text-muted-foreground phone:text-sm block text-xs leading-[18px] [overflow-wrap:anywhere]">{sub}</span>
              </span>
            </button>
            {isOn &&
              (isLead ? (
                <StatusBadge tone="info">{t('v3org.leadBadge')}</StatusBadge>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => onLead(s.id)} aria-label={t('orgCard.create.setLead', { name: s.name })}>
                  {t('v3org.create.makeLead')}
                </Button>
              ))}
          </div>
        )
      })}
    </div>
  )
}

/** '다른 팀 직원을 고르면 이 팀으로 옮겨요' + 옮겨 오는 사람 */
export function MoveNote({ staff, teams, picked, currentTeamId }: { staff: Staff[]; teams: Team[]; picked: string[]; currentTeamId?: string }) {
  const moves = picked
    .map((id) => staff.find((s) => s.id === id))
    .map((s) => (s ? { s, home: teams.find((tm) => tm.id === s.teamId && tm.id !== currentTeamId) } : null))
    .filter((x): x is { s: Staff; home: Team } => Boolean(x?.home))
  return (
    <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">
      {t('v3org.create.moveHint')}
      {moves.map(({ s, home }) => ` ${t('v3org.create.moveOne', { name: s.name, team: home.name })}`).join('')}
    </p>
  )
}
