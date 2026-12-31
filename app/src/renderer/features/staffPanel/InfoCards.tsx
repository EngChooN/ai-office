import { Fragment, useMemo, useState, type KeyboardEvent } from 'react'
import { BookOpenIcon, CalendarClockIcon, CheckIcon, FileTextIcon, FolderIcon, InfoIcon, PencilIcon, SparklesIcon, XIcon } from 'lucide-react'
import { NativeSelect } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ifUnchanged, useDraft } from '@/lib/drafts'
import { useHeld } from '@/lib/motion'
import { useShallow } from 'zustand/react/shallow'
import { useOffice, useWorkMode } from '@/store'
import { type AiProvider, type DailyRecord, type ModelChoice, type Staff } from '@shared/types'
import { ENGINE_NAME } from '@shared/engineModel'
import { EquipCard } from '../EquipmentTab'
import { RefDocsEditor } from '../RefDocsEditor'
import { Avatar } from '../StaffCard'
import { SkillRows } from '../SkillCard'
import { useProviders } from '../ProviderCards'
import { CLAUDE_MODEL_ROWS, codexDefaultWarning, codexLine, hasCodexDots, modelLine, recommendedModelFor, type ModelRow } from '../modelOptions'
import { CodexModelOptions, KeepModelNames } from '../ModelCards'
import { claudeModelLabel } from '@shared/modelNames'
import { Chip } from '@/components/ui/chip'
import { addGuideLine, GUIDE_CHIPS } from '@shared/hireGuide'
import { folderName, formatCost, formatTokens, shortPath } from '../status'
import { usageLevel } from '../QuickChat'
import { mergeRefDocs, REF_DOCS_TOTAL } from '@shared/refDocs'
import { fmtDate, t } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { IS_REMOTE_SCREEN } from '@/shell'
import { PcOnlyState } from '@/components/pc-only-state'
import { ApprovalStatusChips } from '../AutoApprove'
import { MoreDetails, PANE, SETTING_DESC, SettingRow } from './parts'
import { LookDialog } from './PanelMenu'
import { Dialog } from '@/components/ui/dialog'
import { ConfirmActions, ConfirmDesc, ConfirmDialogContent, ConfirmPoints, ConfirmTitle } from '@/components/ui/confirm-dialog'

/**
 * 프로필의 모델 고르기 — Codex 직원은 Codex가 알려 준 모델 목록 (고른 모델이 목록에 없어도 남겨 둔다).
 * 네이티브 select는 긴 줄을 자르기만 해서(끝의 사용량 점이 덜 보이면 사용량을 잘못 안다), 고른 줄은 위에 겹쳐 그려 좁으면 두 줄로 내린다
 */
export function ModelSelect({ staff }: { staff: Staff }) {
  const isCodex = staff.provider === 'codex'
  const { status } = useProviders(isCodex)
  const recommended = recommendedModelFor(staff.role)
  const claudeLine = (r: ModelRow) =>
    r.value === 'default' ? t('staffPanel.model.default') : modelLine({ ...r, name: claudeModelLabel(r.value, status?.claude.modelInfos) }, recommended === r.value ? ` (${t('model.recommend', { role: roleLabel(staff.role) })})` : '')
  const claudeRow = CLAUDE_MODEL_ROWS.find((r) => r.value === staff.model)
  const picked = isCodex ? codexLine(status?.codex, staff.model) : claudeRow ? claudeLine(claudeRow) : staff.model
  return (
    <span className="grid min-w-0">
      <NativeSelect
        value={staff.model}
        onChange={(e) => void window.office.updateStaff(staff.id, { model: e.target.value as ModelChoice })}
        className="[&_optgroup]:text-foreground [&_option]:text-foreground phone:h-full phone:min-h-10 col-start-1 row-start-1 h-full min-h-11 w-full min-w-0 text-transparent"
      >
        {isCodex ? (
          <CodexModelOptions codex={status?.codex} saved={staff.model} isDetailed />
        ) : (
          // 기본 → Fable → Opus → Sonnet → Haiku, 오른쪽에 사용량 점(글자), 기본 아래 구분선
          CLAUDE_MODEL_ROWS.map((r) => (
            <Fragment key={r.value}>
              <option value={r.value}>{claudeLine(r)}</option>
              {r.value === 'default' && <hr />}
            </Fragment>
          ))
        )}
      </NativeSelect>
      <span aria-hidden className="forced-colors:hidden phone:text-base pointer-events-none relative col-start-1 row-start-1 min-w-0 self-center py-2 pr-10 pl-4 text-sm [overflow-wrap:anywhere]">
        <KeepModelNames text={picked} />
      </span>
    </span>
  )
}

const ENGINES: AiProvider[] = ['claude', 'codex']

/** 프로필의 엔진 고르기 — 쉬는 중이고 연결된 엔진만, 바꾸기 전에 대화가 새로 시작된다고 앱 안 확인 창으로 묻는다 (휴대폰도 원격으로 같은 길) */
function EngineSelect({ staff }: { staff: Staff }) {
  const { status } = useProviders()
  const [note, setNote] = useState('')
  const [isChanging, setIsChanging] = useState(false)
  /** 확인을 기다리는 새 엔진 (null = 확인 창 닫힘) */
  const [pending, setPending] = useState<AiProvider | null>(null)
  // 확인 창 글은 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: shownPending, isOpen: isPendingOpen } = useHeld(pending)
  const isBusy = staff.status === 'working' || staff.status === 'waiting'
  // 상태를 아직 모르면 막지 않는다 (바꿀 때 PC가 다시 확인한다)
  const isReady = (p: AiProvider) => !status || status[p].state === 'ready'
  const handleChange = async (provider: AiProvider) => {
    setPending(null)
    setIsChanging(true)
    try {
      const r = await window.office.changeEngine(staff.id, provider)
      setNote(r.error || (r.unsupported?.length ? t('staffPanel.engine.unsupported', { engine: ENGINE_NAME[provider], tools: r.unsupported.join(', ') }) : ''))
    } catch {
      // 예전 PC(changeEngine을 모름)·연결 끊김 — 처리 안 된 reject로 남기지 않는다
      setNote(t('shell.pcUpdateFeature'))
    } finally {
      setIsChanging(false)
    }
  }
  return (
    <>
      <NativeSelect value={staff.provider} disabled={isBusy || isChanging} onChange={(e) => setPending(e.target.value as AiProvider)} aria-label={t('staffPanel.profile.engine')}>
        {ENGINES.map((p) => (
          <option key={p} value={p} disabled={p !== staff.provider && !isReady(p)}>
            {isReady(p) ? ENGINE_NAME[p] : t('staffPanel.engine.notReady', { engine: ENGINE_NAME[p] })}
          </option>
        ))}
      </NativeSelect>
      {isBusy && <span className={SETTING_DESC}>{t('staffPanel.engine.busyHint')}</span>}
      {note && <span className={SETTING_DESC}>{note}</span>}
      <Dialog open={isPendingOpen} onOpenChange={(v) => !v && setPending(null)}>
        <ConfirmDialogContent>
          <ConfirmTitle>{t('v3tools.engine.title')}</ConfirmTitle>
          <ConfirmDesc>{shownPending && t('v3tools.engine.desc', { name: staff.name, from: ENGINE_NAME[staff.provider], to: ENGINE_NAME[shownPending] })}</ConfirmDesc>
          <ConfirmPoints
            items={[
              { Mark: XIcon, color: 'text-err', text: t('v3tools.engine.lost') },
              { Mark: CheckIcon, color: 'text-ok', text: shownPending ? t('v3tools.engine.keep', { to: ENGINE_NAME[shownPending] }) : '' },
            ]}
          />
          <ConfirmActions confirmLabel={t('v3tools.engine.confirm')} onConfirm={() => pending && void handleChange(pending)} onCancel={() => setPending(null)} />
        </ConfirmDialogContent>
      </Dialog>
    </>
  )
}

const PROFILE_DATE: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
}

/** 소개 탭 '업무 지침' — 보이기·고치기. 저장하면 다음 지시 때 같은 대화를 새 지침으로 다시 연다(restart). 일하는 중에는 고칠 수 없다 */
function InstructionsCard({ staff }: { staff: Staff }) {
  // 고치는 중인 글 (null = 고치는 중 아님) — 다른 탭·페이지에 갔다 와도 편집창과 글이 남는다
  const [editing, setEditing] = useDraft<string | null>(`staff:${staff.id}:guide`, null)
  const isEditing = editing !== null
  const text = editing ?? staff.systemPrompt
  const setText = (v: string) => setEditing(v)
  const isBusy = staff.status === 'working' || staff.status === 'waiting'
  const save = async () => {
    const sent = editing
    await window.office.updateStaff(staff.id, { systemPrompt: text.trim() })
    // 저장을 기다리는 사이 더 고쳤으면 편집창을 닫지 않는다
    setEditing(ifUnchanged(sent, null))
  }
  return (
    <EquipCard icon={<BookOpenIcon />} title={t('staffPanel.profile.card.instructions')}>
      {isEditing ? (
        <div className="flex flex-col gap-2 text-sm leading-[22px] phone:text-base phone:leading-6">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="text-sm phone:text-base" aria-label={t('staffPanel.profile.card.instructions')} />
          <div className="flex flex-wrap gap-2">
            {GUIDE_CHIPS.map((k) => (
              <Chip key={k} onClick={() => setText(addGuideLine(text, t(k)))}>
                {t(k)}
              </Chip>
            ))}
          </div>
          <span className="text-muted-foreground text-xs phone:text-base">{t('staffPanel.instructions.restartNote')}</span>
          <div className="flex justify-end gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
              {t('staffPanel.instructions.cancel')}
            </Button>
            <Button size="sm" disabled={isBusy || text.trim() === staff.systemPrompt.trim()} onClick={() => void save()}>
              {t('staffPanel.instructions.save')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 text-sm leading-[22px] phone:text-base phone:leading-6">
          <p className={cn('selectable line-clamp-6 whitespace-pre-wrap', !staff.systemPrompt.trim() && 'text-muted-foreground')}>{staff.systemPrompt.trim() || t('staffPanel.instructions.empty')}</p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => setEditing(staff.systemPrompt)}>
              {t('staffPanel.instructions.edit')}
            </Button>
            {isBusy && <span className="text-muted-foreground text-xs phone:text-base">{t('staffPanel.instructions.busy')}</span>}
          </div>
        </div>
      )}
    </EquipCard>
  )
}

/** 카드 제목 한 줄 (이름·직무·생김새 판) */
export const PaneTitle = ({ children }: { children: string }) => <b className="text-[15px] leading-[22px] phone:text-base phone:leading-6">{children}</b>

/** 승인 방식 한 줄 요약 — 고용 때 정한 방식과 회사 전체 자동결재 상태를 늘 보이게 (여기서 바꾸는 칸은 아님) */
export function ApprovalSummaryCard({ staff }: { staff: Staff }) {
  return (
    <section className={PANE}>
      {/* 이름 아래 작은 글씨: 고른 방식이 뜻하는 것 + 어디서 바꾸는지. 오른쪽: 고른 방식·자동결재 상태 */}
      <SettingRow
        className="min-h-0 border-t-0 py-0"
        label={t('hire.approval')}
        desc={
          <>
            {t(staff.approvalMode === 'acceptEdits' ? 'hire.approval.acceptEdits.hint' : 'hire.approval.ask.hint')}
            <span className="block">{t('staffPanel.profile.approvalNote')}</span>
          </>
        }
      >
        <div className="flex min-w-0 flex-[1_1_180px] flex-col items-start gap-1.5">
          <span className="text-sm leading-5 font-medium phone:text-base phone:leading-6">{t(staff.approvalMode === 'acceptEdits' ? 'hire.approval.acceptEdits' : 'hire.approval.ask')}</span>
          <ApprovalStatusChips />
        </div>
      </SettingRow>
    </section>
  )
}

export function NameRoleCard({ staff }: { staff: Staff }) {
  return (
    <section className={PANE}>
      <PaneTitle>{t('v3tools.intro.nameRole')}</PaneTitle>
      <NameRole key={`${staff.name}\n${staff.role}`} staff={staff} />
    </section>
  )
}

/** 생김새·레벨([생김새 바꾸기]) — 업무 모드에선 레벨·경험치·생김새를 숨기고 끝낸 일 수만 */
export function LookCard({ staff }: { staff: Staff }) {
  const isWorkMode = useWorkMode()
  const [isLookOpen, setIsLookOpen] = useState(false)
  const st = staff.stats
  return (
    <section className={PANE}>
      <PaneTitle>{t(isWorkMode ? 'v3tools.intro.record' : 'v3tools.intro.look')}</PaneTitle>
      {isWorkMode ? (
        <p className="m-0 text-sm phone:text-base">{t('v3tools.intro.done', { n: st.tasksDone })}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-16 shrink-0 rounded-2xl" />
          <div className="min-w-[160px] flex-1 text-[13px] leading-5 phone:text-base phone:leading-6">
            <b className="block text-[15px] leading-[22px] phone:text-base phone:leading-6">{t('v3tools.intro.level', { level: st.level, n: st.tasksDone })}</b>
            {/* 경험치 규칙은 늘 보일 필요가 없어 ⓘ(마우스를 올리면) 안으로 */}
            <span className="text-muted-foreground inline-flex items-center gap-1" title={t('staffPanel.profile.xpRule')}>
              {t('staffPanel.profile.xp', { n: st.xp })}
              <InfoIcon className="size-3" aria-label={t('staffPanel.profile.xpRule')} />
            </span>
            <div className="bg-(--fill) mt-1 h-2 overflow-hidden rounded-full">
              <div className="bg-primary h-full rounded-full" style={{ width: `${Math.round(st.progress * 100)}%` }} />
            </div>
            <span className="text-muted-foreground mt-1 block">{t('v3tools.intro.lookHint')}</span>
          </div>
          <Button variant="ghost" onClick={() => setIsLookOpen(true)}>
            <PencilIcon />
            {t('v2staff.menu.look')}
          </Button>
        </div>
      )}
      {staff.kind === 'hired' && (
        <div className="mt-3 border-t border-(--line) pt-3">
          <b className="mb-2 block text-[13px] leading-5 font-semibold phone:text-base phone:leading-6">{t('skill.title')}</b>
          <SkillRows staffId={staff.id} />
        </div>
      )}
      {!isWorkMode && <LookDialog staff={staff} isOpen={isLookOpen} onClose={() => setIsLookOpen(false)} />}
    </section>
  )
}

/** 업무 지침 (저장된 지침이 바뀌면 key로 새로 연다) */
export const StaffInstructionsCard = ({ staff }: { staff: Staff }) => <InstructionsCard key={staff.systemPrompt} staff={staff} />

/** 팀·일하는 곳 */
export function PlaceCard({ staff }: { staff: Staff }) {
  const isWorkMode = useWorkMode()
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const team = teams.find((tm) => tm.id === staff.teamId)
  return (
    <EquipCard icon={<FolderIcon />} title={t('v3tools.intro.place')}>
      <SettingRow
        label={
          <>
            {t('staffPanel.profile.team')}
            {team?.leadId === staff.id && <span className="text-muted-foreground font-normal"> {isWorkMode ? t('staffPanel.profile.lead') : t('staffPanel.profile.leader')}</span>}
          </>
        }
      >
        <div className="flex min-w-0 flex-[1_1_180px] flex-col">
          <NativeSelect value={staff.teamId ?? ''} onChange={(e) => void window.office.updateStaff(staff.id, { teamId: e.target.value || null })} aria-label={t('staffPanel.profile.team')}>
            <option value="">{t('staffPanel.noTeam')}</option>
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </SettingRow>
      <WorkDir staff={staff} />
    </EquipCard>
  )
}

/** 참고 문서 (고용 직원만 — 예전엔 팀·일하는 곳 카드 안) */
export function RefDocsCard({ staff }: { staff: Staff }) {
  return (
    <EquipCard icon={<FileTextIcon />} title={t('refDocs.title')}>
      <StaffRefDocs staff={staff} />
    </EquipCard>
  )
}

export function SchedulesCard({ staff }: { staff: Staff }) {
  const schedules = useOffice(useShallow((s) => s.schedules.filter((x) => x.staffId === staff.id)))
  const setView = useOffice((s) => s.setView)
  return (
    <EquipCard icon={<CalendarClockIcon />} title={t('staffPanel.profile.schedules')}>
      <div className="flex flex-col gap-1 text-xs phone:text-base">
        {schedules.length === 0 && <span className="text-muted-foreground">{t('staffPanel.profile.none')}</span>}
        {schedules.map((sc) => (
          <span key={sc.id}>
            {sc.time} · {sc.label}
            {!sc.enabled && t('staffPanel.profile.scheduleOff')}
          </span>
        ))}
        <Button size="sm" variant="secondary" className="mt-1 w-fit" onClick={() => setView('schedule')}>
          {t('staffPanel.profile.manageSchedules')}
        </Button>
      </div>
    </EquipCard>
  )
}

/**
 * AI 엔진과 모델 (12-16 C안 — 예전엔 엔진은 소개 › 고급, 모델은 도구 › 일하는 방식): 엔진 → 모델 순서.
 * 모델 선택지는 엔진을 따른다 — 엔진을 바꾸면 staff.provider가 바뀌어 ModelSelect가 그 엔진의 목록으로 다시 그려진다
 */
export function EngineModelCard({ staff }: { staff: Staff }) {
  const { status } = useProviders()
  const warning = staff.provider === 'codex' && staff.model === 'default' ? codexDefaultWarning(status?.codex) : null
  return (
    <EquipCard icon={<SparklesIcon />} title={t('staffPanel.engineModel.title')} desc={t('staffPanel.engineModel.desc')}>
      <SettingRow label={t('staffPanel.profile.engine')}>
        <div className="flex min-w-0 flex-[1_1_180px] flex-col gap-1">
          <EngineSelect staff={staff} />
        </div>
      </SettingRow>
      {/* 사용량 점(●) 설명은 '자세히'로 접지 않고 모델 이름 아래 작은 글씨로. GPT '기본'이 사용량이 큰 모델이면 주의 한 줄을 덧붙인다 */}
      <SettingRow
        label={t('staffPanel.engineModel.model')}
        desc={
          <>
            {(staff.provider !== 'codex' || hasCodexDots(status?.codex)) && t('staffPanel.profile.dots')}
            {warning && <span className="block text-(--wait)"><KeepModelNames text={warning} /></span>}
          </>
        }
      >
        <label className="flex min-w-0 flex-[1_1_180px] flex-col">
          <span className="sr-only">{t('staffPanel.engineModel.model')}</span>
          <ModelSelect key={staff.provider} staff={staff} />
        </label>
      </SettingRow>
    </EquipCard>
  )
}

/** 오늘 AI 사용량 — 토큰 수는 자세히 안에 (토큰은 처음 쓰는 사람이 모르는 말) */
export function UsageCard({ staff, usage }: { staff: Staff; usage: DailyRecord | null }) {
  const st = staff.stats
  const todayTokens = usage ? usage.tokensIn + usage.tokensOut : 0
  return (
    <section className={cn(PANE, 'gap-1')}>
      <b className="text-sm leading-[22px] phone:text-base phone:leading-6">
        {usage ? t('v3tools.usage.today', { level: usageLevel(todayTokens), cost: formatCost(usage.costUsd) }) : t('v3tools.usage.loading')}
      </b>
      <MoreDetails>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs leading-[18px] phone:text-base phone:leading-6">
          {usage && (
            <>
              <dt className="text-muted-foreground">{t('v3tools.usage.todayTokens')}</dt>
              <dd className="m-0 tabular-nums">{t('v3tools.usage.tokens', { in: formatTokens(usage.tokensIn), out: formatTokens(usage.tokensOut) })}</dd>
            </>
          )}
          <dt className="text-muted-foreground">{t('v3tools.usage.total')}</dt>
          <dd className="m-0 tabular-nums">{formatCost(staff.costUsd)}</dd>
          <dt className="text-muted-foreground">{t('staffPanel.profile.toolCalls')}</dt>
          <dd className="m-0 tabular-nums">{st.toolCalls}</dd>
          <dt className="text-muted-foreground">{t('staffPanel.profile.approvals')}</dt>
          <dd className="m-0 tabular-nums">{st.approvals}</dd>
        </dl>
      </MoreDetails>
      <p className="text-muted-foreground m-0 text-xs phone:text-base">{t('staffPanel.profile.hiredAt', { date: fmtDate(staff.hiredAt, PROFILE_DATE) })}</p>
    </section>
  )
}

/** 이름·직무 바꾸기. 저장된 값이 바뀌면 key로 새로 열려 입력값도 맞춰진다 */
function NameRole({ staff }: { staff: Staff }) {
  const [name, setName] = useState(staff.name)
  const [role, setRole] = useState(staff.role)
  const nextName = name.trim()
  const nextRole = role.trim()
  const isDirty = nextName !== staff.name || nextRole !== staff.role
  const isValid = nextName !== '' && nextRole !== ''
  const handleSave = () => {
    if (isDirty && isValid) void window.office.updateStaff(staff.id, { name: nextName, role: nextRole })
  }
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSave()
  }
  return (
    <div className="flex flex-col gap-2 text-xs phone:text-base">
      <div className="grid grid-cols-2 gap-2 @max-[379px]/panel:grid-cols-1">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t('staffPanel.profile.name')}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={handleKeyDown} className="h-10 text-sm phone:h-10 phone:text-base" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t('staffPanel.profile.role')}</span>
          <Input value={role} maxLength={40} onChange={(e) => setRole(e.target.value)} onKeyDown={handleKeyDown} className="h-10 text-sm phone:h-10 phone:text-base" />
        </label>
      </div>
      {isDirty && (
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={!isValid} onClick={handleSave}>
            {t('common.save')}
          </Button>
          <span className="text-muted-foreground text-xs phone:text-base">{isValid ? t('staffPanel.profile.nameHint') : t('staffPanel.profile.nameRequired')}</span>
        </div>
      )}
    </div>
  )
}

/** 작업 폴더: 직접 지정하거나, 지정 안 하면 홈 폴더에서 어떤 프로젝트 일이든 맡는다 */
const NO_DOCS: string[] = []

/** 직원 참고 문서. 팀·랩 문서까지 합쳐 프롬프트 합계 상한을 넘으면 빠지는 수를 알려 준다 */
function StaffRefDocs({ staff }: { staff: Staff }) {
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const docs = staff.refDocs ?? NO_DOCS
  const omitted = useMemo(() => {
    const team = teams.find((tm) => tm.id === staff.teamId)
    const myLabs = labs.filter((l) => l.memberIds.includes(staff.id) || l.leadId === staff.id)
    // 없는 파일은 main이 세션을 열 때 빼므로 여기선 모두 있다고 보고 센다 (최대치 기준 안내)
    return mergeRefDocs([{ label: '개인', docs }, ...(team ? [{ label: team.name, docs: team.refDocs ?? [] }] : []), ...myLabs.map((l) => ({ label: l.name, docs: l.refDocs ?? [] }))], () => true)
      .omitted
  }, [docs, staff.id, staff.teamId, teams, labs])
  return (
    <div className="flex flex-col gap-1">
      <RefDocsEditor target={{ kind: 'staff', id: staff.id }} docs={docs} audience={t('staffPanel.refDocs.audience')} />
      {omitted > 0 && (
        <span className="text-status-waiting text-xs leading-[18px] phone:text-base phone:leading-6">
          {t('staffPanel.refDocs.omitted', { total: REF_DOCS_TOTAL, n: omitted })}
        </span>
      )}
    </div>
  )
}

function WorkDir({ staff }: { staff: Staff }) {
  const handlePick = async () => {
    const dir = await window.office.pickFolder()
    if (dir) void window.office.updateStaff(staff.id, { cwd: dir })
  }
  // 이름 아래 작은 글씨: 지금 폴더(또는 지정 없음) + 바꾸면 생기는 일. 오른쪽: 지정·바꾸기 버튼
  return (
    <SettingRow
      label={t('staffPanel.workDir.title')}
      desc={
        <>
          {staff.ownCwd ? (
            <span className="block min-w-0" title={staff.ownCwd}>
              <span className="text-foreground block truncate font-medium">{folderName(staff.ownCwd)}</span>
              <span className="selectable block truncate font-mono">{shortPath(staff.ownCwd)}</span>
            </span>
          ) : (
            <span className="block">{t('staffPanel.workDir.none')}</span>
          )}
          <span className="block">{t('staffPanel.workDir.hint')}</span>
        </>
      }
    >
      {/* 작업 폴더는 직원이 읽고 쓰는 범위라 PC에서만 바꾼다 (PC가 휴대폰에서 온 값을 버린다) */}
      {IS_REMOTE_SCREEN ? (
        <PcOnlyState />
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" onClick={() => void handlePick()}>
            {staff.ownCwd ? t('staffPanel.workDir.change') : t('staffPanel.workDir.pick')}
          </Button>
          {staff.ownCwd && (
            <Button size="sm" variant="ghost" onClick={() => void window.office.updateStaff(staff.id, { cwd: '' })}>
              {t('staffPanel.workDir.clear')}
            </Button>
          )}
        </div>
      )}
    </SettingRow>
  )
}
