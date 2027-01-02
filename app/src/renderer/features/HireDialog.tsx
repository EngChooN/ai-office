import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { CheckIcon, DicesIcon, FileUpIcon, FolderOpenIcon, PencilIcon, RotateCwIcon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { encodeChoice, type Choice } from '@shared/look'
import { fitChoice, randomChoice, roleChoice } from '@shared/pixelLabLook'
import { AvatarEditor } from './AvatarEditor'
import { useShallow } from 'zustand/react/shallow'
import { useOffice, useWorkMode } from '@/store'
import { NativeSelect } from '@/components/ui/select'
import { hireDefaults } from '@shared/tokenSaving'
import { newStaffApprovalMode, ROLE_PRESETS, type AgentTemplate, type AiProvider, type ApprovalMode, type HireInput, type ModelChoice, type ProvidersStatus } from '@shared/types'
import { PROVIDER_NAME, PROVIDER_SECTION_ID, PROVIDERS, useProviders } from './ProviderCards'
import { FirstHint } from './FirstHint'
import { engineReason, isBothReady } from './ProviderPicker'
import { defaultProvider } from '@shared/engineModel'
import { shortPath } from './status'
import { StaffMarketDialog } from './StaffMarketDialog'
import { AiTeamCard, AiTeamDialog } from './AiTeamDialog'
import { CompanyCard, useHasNoStaff } from './life/CompanyCard'
import { GuideAi } from './GuideAi'
import { CodexModelCards, ModelCards } from './ModelCards'
import { addGuideLine, GUIDE_CHIPS, guideAfterRoleChange } from '@shared/hireGuide'
import { showToast } from '@/lib/toast'
import { t, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { recommendedEngine } from '@shared/roleEngine'
import { countsAsStaff } from '@shared/quickChat'
import { HIRE_LAST_STEP, hireStepValid, roleInfo, type HireStep } from '@shared/staffCard'
import { PcOnlyState } from '@/components/pc-only-state'
import { IS_REMOTE_SCREEN } from '@/shell'
import { DuoIcon } from '@/components/duo-icon'
import { StatusMark } from '@/components/status-mark'
import { StaffImg } from './StaffCard'
import { Adv, FailBox, StatusBadge, type Tone } from './today/parts'
import { requestSettingsSection } from './SettingsPage'
import { openExampleGallery, useExampleUi } from './examples/exampleStore'

// 직원 추가 3단계 (시안 dlg-hire step1~3·checking·notlinked): 직무 → 이름·얼굴 + 쓸 AI → 첫 일.
// 처음 쓰는 사람 기준: 폴더·결재 방식은 기본값 요약 + '자세히', 팀·성능 등급·업무 지침은 '고급', 파일 가져오기도 '고급'.
// 연결 안 된 AI를 고르면 복구(연결 방법 보기·다른 AI로 바꾸기)를 그 AI 바로 아래에 붙이고, 아래 주 버튼도 '다시 확인'이 된다.
// 마지막 '일 시작하기': 직원을 추가하고, 첫 일을 썼으면 그 직원에게 바로 맡긴다(createTask start).

const STEP_DESC: Record<HireStep, TKey> = { 0: 'hire.step.role', 1: 'v3hire.desc.who', 2: 'v3hire.desc.first' }
const STEP_NAME: Record<HireStep, TKey> = { 0: 'v3hire.step.role', 1: 'v3hire.step.ai', 2: 'v3hire.step.first' }
/** 얼굴 후보 수 (시안 dlg-hire-faces) */
const FACE_CHOICES = 4
/** 첫 일 제목 길이 — 넘으면 앞부분을 제목, 전체를 설명으로 */
const TITLE_MAX = 60

const emptyForm = (): HireInput => ({
  name: '',
  role: ROLE_PRESETS[0],
  avatar: 0,
  provider: 'claude',
  model: 'default',
  cwd: '',
  systemPrompt: '',
  approvalMode: newStaffApprovalMode(IS_REMOTE_SCREEN),
  teamId: null,
  labIds: [],
})

const newLooks = () => Array.from({ length: FACE_CHOICES }, () => randomChoice())

/** 고르기 한 칸 (시안 .dlg-hire-opt): 동그라미 ✓ · 제목 · 설명 · 오른쪽 배지/버튼. 누르면 고름 */
function Option({ title, desc, isOn, isError, onPick, right, extra }: { title: string; desc?: string; isOn: boolean; isError?: boolean; onPick: () => void; right?: ReactNode; extra?: ReactNode }) {
  return (
    <div
      role="radio"
      aria-checked={isOn}
      tabIndex={0}
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return
        e.preventDefault()
        onPick()
      }}
      className={cn(
        'focus-ring flex min-w-0 cursor-pointer flex-wrap items-start gap-2.5 rounded-(--r-in) p-3 text-left',
        isOn ? 'bg-(--surface) shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-(--fill)',
        isError && 'bg-(--err-bg) shadow-[inset_0_0_0_2px_var(--err)]',
      )}
    >
      <span aria-hidden className={cn('mt-px flex size-5 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold', isOn ? 'border-primary bg-primary text-white' : 'border-(--input)')}>
        {isOn && <CheckIcon strokeWidth={3.5} className="size-3" />}
      </span>
      <span className="min-w-0 flex-[1_1_160px]">
        <b className="block text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{title}</b>
        {desc && <span className="text-muted-foreground block text-xs leading-[18px] [overflow-wrap:anywhere] phone:text-sm phone:leading-[22px]">{desc}</span>}
        {extra}
      </span>
      {right && (
        <span className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {right}
        </span>
      )}
    </div>
  )
}

/** 단계 표시 (시안 R.win steps): 막대 3개 + "1/3 직무" */
function Steps({ step }: { step: HireStep }) {
  return (
    <div className="text-muted-foreground mb-1 flex flex-wrap items-center gap-1.5 text-xs leading-[18px] phone:text-base phone:leading-6">
      {[0, 1, 2].map((i) => (
        <i key={i} aria-hidden className={cn('inline-block h-1.5 w-6 rounded-[3px]', i <= step ? 'bg-primary' : 'bg-(--fill)')} />
      ))}
      <span>{t('v3hire.steps', { n: step + 1, name: t(STEP_NAME[step]) })}</span>
    </div>
  )
}

/** 공급자 하나의 상태 배지 */
function providerBadge(status: ProvidersStatus | null, p: AiProvider, isChecking: boolean): { tone: Tone; key: TKey } {
  if (!status) return isChecking ? { tone: 'info', key: 'v3hire.ai.badge.checking' } : { tone: 'neutral', key: 'v3hire.ai.badge.unknown' }
  if (status[p].state === 'ready') return { tone: 'ok', key: 'v3hire.ai.badge.ok' }
  if (isChecking) return { tone: 'info', key: 'v3hire.ai.badge.checking' }
  return { tone: 'err', key: 'v3hire.ai.badge.off' }
}

const FIX_REASON: Record<string, TKey> = {
  missing: 'v3hire.fix.missing',
  broken: 'v3hire.fix.broken',
  loggedOut: 'v3hire.fix.loggedOut',
  unknown: 'v3hire.fix.unknown',
}

export function HireDialog() {
  const isOpen = useOffice((s) => s.hireOpen)
  const setHireOpen = useOffice((s) => s.setHireOpen)
  const select = useOffice((s) => s.select)
  const setView = useOffice((s) => s.setView)
  const teams = useOffice(useShallow((s) => s.teams.filter((team) => team.kind === 'hired' && !team.isPractice)))
  const labs = useOffice((s) => s.labs)
  const staff = useOffice((s) => s.staff)
  const isWorkMode = useWorkMode()
  const [form, setForm] = useState<HireInput>(emptyForm)
  const [templates, setTemplates] = useState<AgentTemplate[]>([])
  const [isCustomRole, setIsCustomRole] = useState(false)
  const [step, setStep] = useState<HireStep>(0)
  const [firstTask, setFirstTask] = useState('')
  // 얼굴: 무작위 후보 4개 중 하나(고른 직무의 기본 옷·소품을 입힘). '직접 꾸미기'로 고치면 그 모습 그대로
  const [looks, setLooks] = useState<Choice[]>(newLooks)
  const [lookIndex, setLookIndex] = useState(0)
  const [isLookEdited, setIsLookEdited] = useState(false)
  const lookOf = (l: Choice) => encodeChoice(fitChoice({ ...l, ...roleChoice(form.role) }))
  const avatar = isLookEdited ? form.avatar : lookOf(looks[lookIndex])
  // 연결 안 된 AI를 골랐을 때 이름·얼굴을 한 줄로 접는다 (시안 notlinked). '고치기'로 다시 펼친다
  const [isWhoOpen, setIsWhoOpen] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [failText, setFailText] = useState<{ title: string; desc: string } | null>(null)
  // 직원 마켓은 어디서나(원격 v2로도), 파일 가져오기는 파일 대화상자가 있는 PC 앱에서만 (모바일 빌드에는 officePack이 없다)
  const canImportFile = typeof window.officePack !== 'undefined'
  const [isAiOpen, setIsAiOpen] = useState(false)
  const hasNoStaff = useHasNoStaff()
  const isMarketOpen = useOffice((s) => s.isMarketOpen)
  const setMarketOpen = useOffice((s) => s.setMarketOpen)
  const providers = useProviders(isOpen)
  const provider = form.provider ?? 'claude'
  const isCodex = provider === 'codex'
  const codex = providers.status?.codex
  // 고른 공급자가 준비 안 됐으면 고용하지 않는다 (상태를 아직 모르면 지금처럼 Claude로 고용)
  const isProviderReady = providers.status ? providers.status[provider].state === 'ready' : provider === 'claude'
  const isProviderOff = Boolean(providers.status) && !isProviderReady

  useEffect(() => {
    if (isOpen) {
      // 첫 실행 마법사에서 고른 기본 작업 폴더로 시작한다
      const { settings } = useOffice.getState()
      const provider = defaultProvider(providers.status)
      // 토큰 절약 모드면 Haiku + 기억 짧게로 시작한다 (Codex는 기억만)
      setForm({
        ...emptyForm(),
        provider,
        ...hireDefaults(settings.tokenSaverMode, provider),
        cwd: settings.defaultCwd,
      })
      setIsCustomRole(false)
      setStep(0)
      setFirstTask('')
      setTemplates([])
      setLooks(newLooks())
      setLookIndex(0)
      setIsLookEdited(false)
      setIsWhoOpen(false)
      setIsBusy(false)
      setFailText(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 열 때 한 번만 (상태가 나중에 오면 아래에서 맞춘다)
  }, [isOpen])

  // 창을 연 뒤 상태가 도착했는데 고른 공급자가 준비 안 됐으면 준비된 쪽으로
  useEffect(() => {
    const s = providers.status
    if (!isOpen || !s || s[form.provider ?? 'claude'].state === 'ready') return
    const next = defaultProvider(s)
    if (s[next].state === 'ready') pickProvider(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 창을 열 때·상태가 올 때만 (고른 공급자가 바뀔 때마다 돌면 대표가 고른 것을 되돌린다)
  }, [isOpen, providers.status])

  useEffect(() => {
    if (form.cwd) void window.office.listAgentTemplates(form.cwd).then(setTemplates)
  }, [form.cwd])

  const update = (patch: Partial<HireInput>) => setForm((f) => ({ ...f, ...patch }))
  const pickProvider = (p: AiProvider) =>
    setForm((f) => (f.provider === p ? f : { ...f, provider: p, model: 'default', ...hireDefaults(useOffice.getState().settings.tokenSaverMode, p) }))
  // 2단계는 이름 + 쓸 AI 연결까지 (shared hireStepValid는 연결을 마지막 단계에서 보므로 여기서 함께 본다)
  const isStepValid = hireStepValid(step, form, isProviderReady) && (step === 0 || isProviderReady)
  const isLastStep = step === HIRE_LAST_STEP

  const handlePickFolder = async () => {
    const dir = await window.office.pickFolder()
    if (dir) update({ cwd: dir })
  }
  const handleImport = async () => {
    const pack = window.officePack
    if (!pack) return
    setFailText(null)
    try {
      const r = await pack.importFile()
      if (!r) return // 파일 고르기를 취소했다
      if (!r.ok) return setFailText({ title: t('v3hire.import.fail'), desc: r.message })
      showToast({ kind: 'ok', title: r.message })
      setHireOpen(false)
      if (r.staffIds[0]) select(r.staffIds[0])
    } catch {
      setFailText({ title: t('v3hire.import.fail'), desc: t('pack.err.hire') })
    }
  }
  const handleTemplate = (tpl: AgentTemplate) => {
    setIsCustomRole(true)
    // 에이전트 정의의 모델은 Claude 별칭이라 Codex 직원에게는 옮기지 않는다
    update({ role: tpl.name, systemPrompt: tpl.prompt, ...(isCodex ? {} : { model: tpl.model }) })
  }
  // 연결 방법: 설정 › AI 계정 칸으로 (창은 닫는다 — 돌아와 다시 열면 상태를 새로 본다)
  const openProviderSettings = () => {
    setHireOpen(false)
    setView('settings')
    requestSettingsSection(PROVIDER_SECTION_ID)
  }
  /** 첫 일을 이 직원에게 맡긴다 — 못 맡기면 알림으로 (직원은 이미 추가됐다) */
  const startFirstTask = async (staffId: string, name: string) => {
    const text = firstTask.trim()
    if (!text) {
      showToast({ kind: 'ok', title: t('v3hire.toast.hired', { name }) })
      // 첫 일을 안 적었으면 그 직무의 업무 예시 3장 ('{이름}에게 첫 일을 시켜 보세요'). 예시 창에서 '직원 뽑고 맡기기'로 온 고용이면 그 창으로 돌아간다
      if (!useExampleUi.getState().fill) openExampleGallery({ id: staffId, name, role: form.role.trim() })
      return
    }
    const firstLine = text.split('\n')[0].trim()
    const title = firstLine.length > TITLE_MAX ? `${firstLine.slice(0, TITLE_MAX)}…` : firstLine
    const detail = title === text ? '' : text
    try {
      const task = await window.office.createTask({ title, detail, teamId: form.teamId ?? null, assigneeId: staffId, start: true })
      showToast({ kind: 'ok', title: t('v3hire.toast.hired', { name }), desc: t('v3hire.toast.started', { title }), taskId: task.id })
    } catch {
      showToast({ kind: 'err', title: t('v3hire.toast.taskFail'), desc: t('v3hire.toast.taskFailDesc'), actions: [{ label: t('v3hire.toast.board'), onClick: () => setView('board') }] })
    }
  }
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isStepValid || isBusy) return
    // 앞 단계에서 Enter·'다음'은 다음 단계로
    if (!isLastStep) {
      setStep((step + 1) as HireStep)
      return
    }
    setIsBusy(true)
    setFailText(null)
    try {
      const hired = await window.office.hire({ ...form, avatar, name: form.name.trim(), role: form.role.trim() })
      setHireOpen(false)
      select(hired.id)
      await startFirstTask(hired.id, hired.name)
    } catch {
      setFailText({ title: t('v3hire.fail.title'), desc: t('v3hire.fail.desc') })
    } finally {
      setIsBusy(false)
    }
  }

  // ── 2단계: 쓸 AI (연결 확인 중·연결 안 됨 복구는 고른 AI 바로 아래) ──
  const usersOf = (p: AiProvider) => staff.filter((s) => s.kind === 'hired' && countsAsStaff(s) && (s.provider ?? 'claude') === p).length
  const providerDesc = (p: AiProvider) => {
    if (providers.status?.[p].state !== 'ready') return t(p === 'codex' ? 'v3hire.ai.desc.codex' : 'v3hire.ai.desc.claude')
    const n = usersOf(p)
    return n > 0 ? t('v3hire.ai.readyUsers', { n }) : t('v3hire.ai.ready')
  }
  const recommended = isBothReady(providers.status) ? recommendedEngine(form.role)?.provider : undefined
  const fixBox = (p: AiProvider) => {
    const state = providers.status?.[p].state ?? 'unknown'
    const other = PROVIDERS.find((x) => x !== p && providers.status?.[x].state === 'ready')
    return (
      <div role="alert" className="ml-3 flex min-w-0 flex-col gap-2 rounded-(--r-in) bg-(--err-bg) px-3 py-2.5">
        <b className="text-sm leading-5 text-(--err) phone:text-base phone:leading-6">{t('v3hire.fix.title', { name: PROVIDER_NAME[p] })}</b>
        <span className="text-xs leading-[18px] phone:text-base phone:leading-6">
          {t(FIX_REASON[state] ?? 'v3hire.fix.unknown', { name: PROVIDER_NAME[p] })} {t('v3hire.fix.next')}
          {other ? ` ${t('v3hire.fix.orOther', { other: PROVIDER_NAME[other] })}` : ''}
        </span>
        <div className="flex flex-wrap gap-2">
          {!IS_REMOTE_SCREEN && (
            <Button type="button" size="sm" variant="secondary" onClick={openProviderSettings}>
              {t('v3hire.fix.how')}
            </Button>
          )}
          {other && (
            <Button type="button" size="sm" variant="ghost" onClick={() => pickProvider(other)}>
              {t('v3hire.fix.switch', { other: PROVIDER_NAME[other] })}
            </Button>
          )}
        </div>
      </div>
    )
  }
  const aiPicker = (
    <div className="flex flex-col gap-2">
      <span className="text-muted-foreground text-xs leading-[18px] font-bold phone:text-base phone:leading-6">{t('v3hire.ai.label')}</span>
      <div role="radiogroup" aria-label={t('v3hire.ai.label')} className="flex flex-col gap-2">
        {PROVIDERS.map((p) => {
          const isOn = provider === p
          const badge = providerBadge(providers.status, p, providers.isChecking)
          const isOff = Boolean(providers.status) && providers.status?.[p].state !== 'ready'
          return (
            <div key={p} className="flex flex-col gap-2">
              <Option
                title={p === recommended ? `${PROVIDER_NAME[p]} · ${t('engine.recommended')}` : PROVIDER_NAME[p]}
                desc={providerDesc(p)}
                isOn={isOn}
                isError={isOn && isOff && !providers.isChecking}
                onPick={() => pickProvider(p)}
                extra={isOn && providers.isChecking ? <span role="status" className="text-primary mt-1.5 block text-[13px] leading-5 font-semibold phone:text-base">{t('hire.provider.checking')}</span> : undefined}
                right={<StatusBadge tone={badge.tone}>{t(badge.key)}</StatusBadge>}
              />
              {isOn && isOff && !providers.isChecking && fixBox(p)}
            </div>
          )
        })}
      </div>
      {recommended && engineReason(form.role) && <span className="text-muted-foreground text-xs phone:text-base">{engineReason(form.role)}</span>}
      {isProviderOff && !providers.isChecking && <span className="text-muted-foreground text-xs phone:text-base">{t('v3hire.fix.why')}</span>}
    </div>
  )

  // ── 3단계: 기본값 요약 ──
  const folderName = form.cwd ? shortPath(form.cwd).split(/[/\\]/).filter(Boolean).pop() || shortPath(form.cwd) : ''
  const folderLine = form.cwd ? t('v3hire.defaults.folder', { folder: folderName }) : t('v3hire.defaults.anyFolder')
  const approvalLine = t(form.approvalMode === 'acceptEdits' ? 'v3hire.defaults.acceptEdits' : 'v3hire.defaults.ask')
  const defaultsNote = `${form.cwd ? t('v3hire.sum.folder', { folder: folderName }) : t('v3hire.sum.anyFolder')} · ${t(form.approvalMode === 'acceptEdits' ? 'v3hire.sum.acceptEdits' : 'v3hire.sum.ask')}`
  const teamName = teams.find((x) => x.id === form.teamId)?.name ?? t('hire.team.none')

  // 주 버튼: 2단계에서 고른 AI가 연결 안 됐으면 '다시 확인'(연결되면 '다음 ›'), 확인 중엔 '확인 중…'
  const primary =
    step === 1 && providers.isChecking && !providers.status ? (
      <Button type="button" disabled>
        {t('v3hire.checking')}
      </Button>
    ) : step === 1 && isProviderOff ? (
      <Button type="button" disabled={providers.isChecking} onClick={() => void providers.check()}>
        <RotateCwIcon /> {providers.isChecking ? t('v3hire.checking') : t('v3hire.recheck')}
      </Button>
    ) : (
      <Button type="submit" disabled={!isStepValid || isBusy}>
        {isLastStep ? t('hire.submit') : t('hire.next')}
      </Button>
    )

  return (
    <Dialog open={isOpen} onOpenChange={setHireOpen} win={{ w: 560 }}>
      <DialogContent>
        <StaffMarketDialog
          open={isMarketOpen}
          onOpenChange={setMarketOpen}
          onHired={(id) => {
            setHireOpen(false)
            select(id)
          }}
        />
        <AiTeamDialog
          open={isOpen && isAiOpen}
          onClose={() => setIsAiOpen(false)}
          onDone={({ staffIds }) => {
            setIsAiOpen(false)
            setHireOpen(false)
            select(staffIds[0])
          }}
        />
        <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-4">
          <DialogHeader className="pr-8">
            <Steps step={step} />
            <DialogTitle>{t('hire.title')}</DialogTitle>
            <DialogDescription>{t(STEP_DESC[step])}</DialogDescription>
          </DialogHeader>

          {/* ① 직무 — 카드마다 무슨 일을 하는 사람인지 한 줄 */}
          {step === 0 && (
            <>
              {/* 첫 직원이면 첫 업무·반복할 일까지 한 번에, 그 뒤에는 팀만 */}
              {hasNoStaff ? <CompanyCard onOpen={() => useOffice.getState().setHireOpen(false)} /> : <AiTeamCard onOpen={() => setIsAiOpen(true)} />}
              <div role="radiogroup" aria-label={t('hire.role')} className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {ROLE_PRESETS.map((r) => (
                  <Option
                    key={r}
                    title={roleLabel(r)}
                    desc={t(roleInfo(r).descKey)}
                    isOn={!isCustomRole && form.role === r}
                    onPick={() => {
                      setIsCustomRole(false)
                      update({ role: r, systemPrompt: guideAfterRoleChange(form.systemPrompt, form.role, r) })
                    }}
                  />
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-muted-foreground text-xs leading-[18px] font-bold phone:text-base phone:leading-6">{t('v3hire.other')}</span>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={isCustomRole ? 'default' : 'secondary'}
                    aria-pressed={isCustomRole}
                    onClick={() => {
                      setIsCustomRole(true)
                      update({ role: '', systemPrompt: guideAfterRoleChange(form.systemPrompt, form.role, '') })
                    }}
                  >
                    <PencilIcon /> {t('hire.role.custom')}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setMarketOpen(true)}>
                    <UsersIcon /> {t('v3hire.market')}
                  </Button>
                </div>
                {isCustomRole && (
                  <>
                    <Input value={form.role} maxLength={40} onChange={(e) => update({ role: e.target.value })} placeholder={t('hireGuide.roleExample')} aria-label={t('hire.role.placeholder')} autoFocus />
                    <div className="flex flex-wrap gap-2">
                      {([1, 2, 3] as const).map((n) => (
                        <Chip key={n} onClick={() => update({ role: t(`hireGuide.roleChip.${n}`) })}>
                          {t(`hireGuide.roleChip.${n}`)}
                        </Chip>
                      ))}
                    </div>
                    <span className="text-muted-foreground text-xs phone:text-base">{t('hireGuide.roleNote')}</span>
                  </>
                )}
              </div>
              {canImportFile && (
                <Adv tag={t('v3hire.tag.adv')} note={t('v3hire.import.note')}>
                  <span className="text-[13px] leading-5 phone:text-base">{t('v3hire.import.desc')}</span>
                  <div>
                    <Button type="button" variant="secondary" onClick={() => void handleImport()}>
                      <FileUpIcon /> {t('pack.hire.import')}
                    </Button>
                  </div>
                </Adv>
              )}
            </>
          )}

          {/* ② 이름·얼굴 + 쓸 AI */}
          {step === 1 && (
            <>
              {isProviderOff && !isWhoOpen && form.name.trim() ? (
                <div className="flex min-w-0 flex-wrap items-center gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2">
                  {!isWorkMode && <StaffImg avatar={avatar} bust className="size-10 shrink-0 rounded-full bg-(--surface)" />}
                  <span className="min-w-0 flex-[1_1_140px]">
                    <b className="block text-sm leading-5 phone:text-base phone:leading-6">{form.name.trim()}</b>
                    <span className="text-muted-foreground block text-xs phone:text-base">{t('v3hire.who.done')}</span>
                  </span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setIsWhoOpen(true)}>
                    <PencilIcon /> {t('v3hire.who.edit')}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="hire-name">{t('hire.name')}</Label>
                    <Input id="hire-name" value={form.name} onChange={(e) => update({ name: e.target.value })} placeholder={t('hire.name.placeholder')} autoFocus />
                  </div>
                  {/* 업무 모드에선 아바타가 이니셜 원이라 고르지 않는다 (직무 소품을 얹은 무작위 모습으로 추가) */}
                  {!isWorkMode && (
                    <div className="flex flex-col gap-2">
                      <span className="text-muted-foreground text-xs leading-[18px] font-bold phone:text-base phone:leading-6">{t('v3hire.face')}</span>
                      <div role="radiogroup" aria-label={t('v3hire.face')} className="flex flex-wrap gap-2">
                        {looks.map((l, i) => {
                          const isOn = !isLookEdited && lookIndex === i
                          return (
                            <button
                              key={i}
                              type="button"
                              role="radio"
                              aria-checked={isOn}
                              aria-label={t('v3hire.face.option', { n: i + 1 })}
                              onClick={() => {
                                setLookIndex(i)
                                setIsLookEdited(false)
                              }}
                              className={cn('focus-ring flex min-h-12 flex-col items-center gap-0.5 rounded-(--r-in) border-2 p-1 text-[11px] leading-4 phone:text-[13px]', isOn ? 'border-primary text-(--primary-press) font-bold dark:text-primary' : 'text-muted-foreground border-transparent')}
                            >
                              <StaffImg avatar={lookOf(l)} bust className="size-12 rounded-full bg-(--surface-2)" />
                              {isOn ? t('v3hire.face.picked') : t('v3hire.face.pick')}
                            </button>
                          )
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setLooks(newLooks())
                            setLookIndex(0)
                            setIsLookEdited(false)
                          }}
                          className="focus-ring text-primary flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-(--r-in) border-2 border-transparent p-1 text-[11px] leading-4 font-semibold phone:text-[13px]"
                        >
                          <span className="flex size-12 items-center justify-center rounded-full bg-(--fill)">
                            <DicesIcon aria-hidden className="size-5" />
                          </span>
                          {t('v3hire.face.more')}
                        </button>
                      </div>
                      <Adv tag={t('v3hire.tag.more')} note={t('v3hire.face.custom')}>
                        <AvatarEditor
                          isDraft
                          value={avatar}
                          onChange={(next) => {
                            update({ avatar: next })
                            setIsLookEdited(true)
                          }}
                        />
                      </Adv>
                    </div>
                  )}
                </>
              )}
              {aiPicker}
            </>
          )}

          {/* ③ 첫 일 + 기본값 요약('자세히'에서 폴더·결재 방식) + 고급(팀·성능 등급·업무 지침) */}
          {step === 2 && (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="hire-first">{t('v3hire.first.label')}</Label>
                <Textarea id="hire-first" value={firstTask} onChange={(e) => setFirstTask(e.target.value)} placeholder={t('v3hire.first.ph')} className="max-h-40 min-h-20" autoFocus />
                <span className="text-muted-foreground text-xs phone:text-base">{t('v3hire.first.help')}</span>
              </div>
              <div className="rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-[13px] leading-5 phone:text-base phone:leading-6">
                <b className="block">{t('v3hire.defaults.title')}</b>
                <ul className="mt-1 flex flex-col gap-0.5">
                  <li className="[overflow-wrap:anywhere]">
                    <StatusMark kind="done" className="mr-1" />
                    {folderLine}
                  </li>
                  <li className="[overflow-wrap:anywhere]">
                    <StatusMark kind="done" className="mr-1" />
                    {approvalLine}
                  </li>
                </ul>
              </div>
              <Adv tag={t('v3hire.tag.more')} note={defaultsNote}>
                <div className="flex flex-col gap-2">
                  <span className="text-muted-foreground text-xs font-bold phone:text-base">{t('v3hire.where.label')}</span>
                  {/* 휴대폰에서 추가하면 작업 폴더는 기본 폴더로 정해진다 (PC가 다시 채운다) — 고르는 버튼 대신 안내 */}
                  {IS_REMOTE_SCREEN ? (
                    <>
                      <span className="text-muted-foreground truncate text-xs phone:text-base">{form.cwd ? shortPath(form.cwd) : t('v3hire.sum.anyFolder')}</span>
                      <PcOnlyState />
                    </>
                  ) : (
                    <div role="radiogroup" aria-label={t('v3hire.where.label')} className="flex flex-col gap-2">
                      <Option title={t('v3hire.sum.anyFolder')} desc={t('hire.where.anyHint')} isOn={!form.cwd} onPick={() => update({ cwd: '' })} />
                      <Option
                        title={form.cwd ? t('v3hire.sum.folder', { folder: folderName }) : t('hire.where.folder')}
                        desc={form.cwd ? shortPath(form.cwd) : t('hire.where.folderHint')}
                        isOn={Boolean(form.cwd)}
                        onPick={() => (form.cwd ? undefined : void handlePickFolder())}
                        right={
                          <Button type="button" size="sm" variant="ghost" onClick={() => void handlePickFolder()}>
                            <FolderOpenIcon /> {t('v3hire.where.pick')}
                          </Button>
                        }
                      />
                    </div>
                  )}
                  {/* 첫 실행 안내에서 뺀 작업 폴더 고르기를 처음 한 번 여기서 알려 준다 (창 안 한 줄 상자) */}
                  <FirstHint id="hire" inline />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-muted-foreground text-xs font-bold phone:text-base">{t('hire.approval')}</span>
                  {/* 휴대폰에서 채용하면 늘 '모두 결재' (파일 수정 자동 승인은 PC에서만) */}
                  {IS_REMOTE_SCREEN ? (
                    <>
                      <span className="text-xs phone:text-base">{t('hire.approval.ask')}</span>
                      <PcOnlyState />
                    </>
                  ) : (
                    <div role="radiogroup" aria-label={t('hire.approval')} className="flex flex-col gap-2">
                      {(['ask', 'acceptEdits'] as ApprovalMode[]).map((m) => (
                        <Option key={m} title={t(m === 'ask' ? 'hire.approval.ask' : 'hire.approval.acceptEdits')} desc={t(m === 'ask' ? 'hire.approval.ask.hint' : 'hire.approval.acceptEdits.hint')} isOn={form.approvalMode === m} onPick={() => update({ approvalMode: m })} />
                      ))}
                    </div>
                  )}
                </div>
              </Adv>
              <Adv tag={t('v3hire.tag.adv')} note={t('v3hire.adv.note')}>
                <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px] leading-5 phone:text-base phone:leading-6">
                  <dt className="text-muted-foreground">{t('v3hire.adv.ai')}</dt>
                  <dd className="m-0">{t('v3hire.adv.aiValue', { name: PROVIDER_NAME[provider] })}</dd>
                  <dt className="text-muted-foreground">{t('hire.team')}</dt>
                  <dd className="m-0">{teamName}</dd>
                </dl>
                <div className="flex flex-col gap-2">
                  <Label>{t('hire.team')}</Label>
                  <NativeSelect value={form.teamId ?? ''} onChange={(e) => update({ teamId: e.target.value || null })} className="w-56 max-w-full" aria-label={t('hire.team')}>
                    <option value="">{t('hire.team.none')}</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </NativeSelect>
                  <span className="text-muted-foreground text-xs phone:text-base">{t('hire.team.leadHint')}</span>
                </div>
                {labs.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <Label>{t('hire.labs')}</Label>
                    <div className="flex flex-wrap gap-2">
                      {labs.map((l) => {
                        const isOn = form.labIds?.includes(l.id) ?? false
                        return (
                          <button
                            key={l.id}
                            type="button"
                            aria-pressed={isOn}
                            onClick={() => update({ labIds: isOn ? form.labIds?.filter((x) => x !== l.id) : [...(form.labIds ?? []), l.id] })}
                            className={cn('focus-ring inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold phone:min-h-10 phone:text-base', isOn ? 'bg-(--surface) shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-(--fill)')}
                          >
                            <DuoIcon name="lab" size={13} className="mr-1" />
                            {l.name}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
                {templates.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <Label>{t('hire.templates')}</Label>
                    <div className="flex flex-wrap gap-2">
                      {templates.map((tpl) => (
                        <button
                          key={`${tpl.source}-${tpl.name}`}
                          type="button"
                          onClick={() => handleTemplate(tpl)}
                          title={tpl.description}
                          className={cn('focus-ring inline-flex min-h-9 items-center rounded-full px-3 text-xs phone:min-h-10 phone:text-base', form.role === tpl.name ? 'bg-(--surface) shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-(--fill)')}
                        >
                          {tpl.name}
                        </button>
                      ))}
                    </div>
                    {/* 설명은 마우스를 올려야만 보이던 것을 고른 칩 아래 한 줄로 */}
                    {templates.find((tpl) => form.role === tpl.name)?.description && (
                      <span className="text-muted-foreground text-xs phone:text-base">
                        {form.role} — {templates.find((tpl) => form.role === tpl.name)?.description}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  <Label>{t('hire.model')}</Label>
                  {isCodex ? (
                    <CodexModelCards value={form.model} onChange={(model) => update({ model: model as ModelChoice })} codex={codex} />
                  ) : (
                    <ModelCards value={form.model} onChange={(model) => update({ model })} role={form.role} />
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="hire-prompt">{t('hireGuide.promptLabel')}</Label>
                  <Textarea id="hire-prompt" value={form.systemPrompt} onChange={(e) => update({ systemPrompt: e.target.value })} placeholder={t('hire.prompt.placeholder')} className="max-h-48 min-h-20" />
                  <span className="text-muted-foreground text-xs phone:text-base">{t('hireGuide.promptNote')}</span>
                  <GuideAi role={form.role} guide={form.systemPrompt} onApply={(systemPrompt) => update({ systemPrompt })} />
                  <span className="text-muted-foreground text-xs font-bold phone:text-base">{t('hireGuide.chipsLabel')}</span>
                  <div className="flex flex-wrap gap-2">
                    {GUIDE_CHIPS.map((k) => (
                      <Chip key={k} onClick={() => update({ systemPrompt: addGuideLine(form.systemPrompt, t(k)) })}>
                        {t(k)}
                      </Chip>
                    ))}
                  </div>
                </div>
              </Adv>
            </>
          )}

          {failText && <FailBox title={failText.title}>{failText.desc}</FailBox>}

          {/* PC: 취소·이전은 왼쪽 끝, 주 행동은 오른쪽 끝 (시안 R.win left + sp). 폰: 한 줄에 나눠 채움 (시안 D17), 닫기는 제목 옆 × */}
          <DialogFooter>
            {step === 0 ? (
              <Button type="button" variant="secondary" className="mr-auto phone:mr-0" onClick={() => setHireOpen(false)}>
                {t('common.cancel')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                className="mr-auto phone:mr-0"
                onClick={() => {
                  setFailText(null)
                  setStep((step - 1) as HireStep)
                }}
              >
                {t('hire.back')}
              </Button>
            )}
            {primary}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
