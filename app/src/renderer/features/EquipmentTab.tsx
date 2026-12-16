import { useEffect, useState, type ReactNode } from 'react'
import { BookOpenIcon, CameraIcon, CheckIcon, FilePenIcon, LockIcon, PlusIcon, SearchIcon, TerminalIcon, TriangleAlertIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LayerProvider } from '@/components/ui/layer'
import { Chip as UiChip } from '@/components/ui/chip'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import type { Equipment, EquipmentCatalog, Staff } from '@shared/types'
import { changedRows, levelOf, policyLevels, policyRow, withLevel, type PolicyLevel, type PolicyRowId, type PolicyState } from '@shared/toolPolicyRows'
import { McpSection } from './McpSection'
import { ToolPresetPicker } from './ToolPresetPicker'
import { fmtDate, t } from '@shared/i18n'
import type { TKey } from '@shared/i18n'
import { PcOnlyState } from '@/components/pc-only-state'
import { IS_REMOTE_SCREEN } from '@/shell'
import { SwitchTrack } from '@/components/ui/switch'
import { HelperIcon } from '@/components/helper-badge'
import { AdvDetails, FailBox, LoadingNote, PANE, StateBadge } from './staffPanel/parts'
import { openManualAdd } from './knowhow/knowhowStore'

// 직원 패널 › 정보 › 도구 (시안 staff-tools done·work-style): 맨 위 '일하는 방식'(top, 패널이 넣어 줌) →
// '이 직원이 쓸 도구' 카드(켜짐·꺼짐 + 지금 방식 한 줄) → 고급 '앞으로의 승인 규칙'(막기·승인 받기·승인 없이) → 개발자용 '허용 명령 목록·연결 서비스 설정'.
// 바꾸면 아래 [저장] — 다음 일부터 새 도구로 일한다. 저장하면 알림에 [되돌리기]

const LEVEL_LABEL: Record<PolicyLevel, TKey> = { block: 'v3tools.level.block', ask: 'v3tools.level.ask', auto: 'v3tools.level.auto' }
/** 카드 아래 '지금 방식' 한 줄 */
const MODE_LINE: Record<PolicyState, TKey> = { block: 'v3tools.mode.block', ask: 'v3tools.mode.ask', auto: 'v3tools.mode.auto', custom: 'v3tools.mode.custom' }

/** 개발자용 자세히: 고른 칸이 실제로 허용·금지하는 도구 이름 (영어 도구 이름은 여기에만) */
const DETAIL: Partial<Record<`${PolicyRowId}.${PolicyLevel}`, TKey>> = {
  'edit.auto': 'equipment.preset.autoEdit.detail',
  'web.block': 'equipment.preset.noWeb.detail',
  'web.auto': 'equipment.preset.autoWeb.detail',
  'shell.block': 'equipment.preset.noShell.detail',
  'shell.auto': 'equipment.preset.autoShell.detail',
  'readOnly.auto': 'equipment.preset.autoRead.detail',
  'risky.block': 'equipment.preset.noRisky.detail',
  'capture.auto': 'equipment.preset.autoCapture.detail',
}
const ROW_TITLE: Record<PolicyRowId, TKey> = {
  edit: 'policy.edit.title',
  web: 'policy.web.title',
  shell: 'policy.shell.title',
  readOnly: 'policy.readOnly.title',
  risky: 'policy.risky.title',
  capture: 'policy.capture.title',
}
/** 기본 카드로 보이는 권한 4가지 */
const CARD_ROWS: { id: PolicyRowId; icon: ReactNode; desc: TKey }[] = [
  { id: 'edit', icon: <FilePenIcon />, desc: 'policy.edit.desc' },
  { id: 'web', icon: <SearchIcon />, desc: 'policy.web.desc' },
  { id: 'shell', icon: <TerminalIcon />, desc: 'policy.shell.desc' },
  { id: 'capture', icon: <CameraIcon />, desc: 'policy.capture.desc' },
]
const HM: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }

/** 일 하나에 카드 한 장: 아이콘·제목·한 줄 설명, 아래에 내용 (소개 탭의 지침 카드도 같이 쓴다) */
export function EquipCard({ icon, title, desc, badge, children, className }: { icon: ReactNode; title: string; desc?: string; badge?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn(PANE, 'gap-2.5', className)}>
      <div className="flex items-start gap-2.5">
        <span className="bg-(--surface) text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg phone:bg-(--fill) [&_svg]:size-4">{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] leading-[22px] font-semibold phone:text-base phone:leading-6">{title}</h3>
          {desc && <p className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">{desc}</p>}
        </div>
        {badge}
      </div>
      {children}
    </div>
  )
}

/** 켜짐·꺼짐 배지 + 지금 방식 한 줄 */
function StateLine({ state }: { state: PolicyState }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {state === 'block' ? <StateBadge tone="neutral">{t('v3tools.off')}</StateBadge> : <StateBadge tone="ok">{t('v3tools.on')}</StateBadge>}
      <span className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">{t(MODE_LINE[state])}</span>
    </span>
  )
}

const ChangedBadge = () => <StateBadge tone="info">{t('v3tools.changed')}</StateBadge>

/** [막기 · 승인 받기 · 승인 없이] — 묶음이 없는 칸은 빼고. 저장값이 칸 하나로 안 정해지면 아무 칸도 고르지 않고 '직접 고름' */
function LevelPicker({ id, eq, setEq, disabled }: { id: PolicyRowId; eq: Equipment; setEq: React.Dispatch<React.SetStateAction<Equipment>>; disabled?: boolean }) {
  const row = policyRow(id)
  const state = levelOf(eq, row)
  return (
    <div className="flex flex-col gap-1">
      <div className="bg-(--fill) grid auto-cols-fr grid-flow-col rounded-(--r-pill) p-[3px]" role="radiogroup" aria-label={t(ROW_TITLE[id])}>
        {policyLevels(row).map((level) => (
          <button
            key={level}
            type="button"
            role="radio"
            aria-checked={state === level}
            disabled={disabled}
            onClick={() => setEq((e) => withLevel(e, row, level))}
            className={cn(
              'focus-visible:outline-(--focus) flex min-h-10 items-center justify-center rounded-(--r-pill) px-1 text-[13px] font-semibold focus-visible:outline-2 disabled:opacity-60 phone:min-h-12 phone:text-base',
              state === level ? 'bg-(--surface) text-foreground shadow-[0_3px_8px_rgba(0,0,0,.12),0_0_0_.5px_rgba(0,0,0,.04)]' : 'text-muted-foreground',
            )}
          >
            {state === level && <CheckIcon aria-hidden className="mr-1 size-3.5" strokeWidth={3} />}
            {t(LEVEL_LABEL[level])}
          </button>
        ))}
      </div>
      {state === 'custom' && (
        <p className="text-muted-foreground text-[11px] phone:text-base">
          <b className="text-foreground">{t('policy.custom')}</b> · {t('policy.custom.hint')}
        </p>
      )}
    </div>
  )
}

/** 체크 칸 하나로 고르는 행 (보기만 하는 실행 = 승인 없이, 위험한 것 = 막기) */
function LevelCheck({ id, on, eq, setEq, desc, disabled }: { id: PolicyRowId; on: PolicyLevel; eq: Equipment; setEq: React.Dispatch<React.SetStateAction<Equipment>>; desc: string; disabled?: boolean }) {
  const row = policyRow(id)
  return (
    <label className={cn('flex min-h-10 items-center gap-2 text-xs phone:min-h-12 phone:text-base', disabled && 'opacity-60')}>
      <input type="checkbox" className="size-4 shrink-0" checked={levelOf(eq, row) === on} disabled={disabled} onChange={(e) => setEq((x) => withLevel(x, row, e.target.checked ? on : 'ask'))} />
      <span>
        <span className="font-medium">{t(ROW_TITLE[id])}</span> <span className="text-muted-foreground">{desc}</span>
      </span>
    </label>
  )
}

/** 규칙 한 줄 (고급 안): 제목 + 바꿈 배지 + 세 칸 */
function RuleRow({ title, isChanged, children }: { title: string; isChanged: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-(--line) pt-2.5">
      <div className="flex items-center gap-2">
        <b className="min-w-0 flex-1 text-sm phone:text-base">{title}</b>
        {isChanged && <ChangedBadge />}
      </div>
      {children}
    </div>
  )
}

/** 도우미 나눠 쓰기 — 카드 전체가 스위치(손가락 크기). 비용 경고는 켜짐·꺼짐과 상관없이 늘 보인다 (휴대폰도 PC와 똑같이 켜고 끈다) */
function HelpersCard({ isOn, isChanged, onChange }: { isOn: boolean; isChanged: boolean; onChange: (isOn: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={isOn} onClick={() => onChange(!isOn)} className={cn(PANE, 'gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-(--focus)')}>
      <span className="flex items-start gap-2.5">
        <span className="bg-(--surface) text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg phone:bg-(--fill) [&_svg]:size-4">
          <HelperIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-[22px] font-semibold phone:text-base phone:leading-6">{t('helpers.setting.title')}</span>
          <span className="text-muted-foreground mt-0.5 block text-xs leading-[18px] phone:text-base phone:leading-6">{t('helpers.setting.desc')}</span>
        </span>
        {isChanged && <ChangedBadge />}
        <SwitchTrack checked={isOn} className="mt-1" />
      </span>
      <StateLine state={isOn ? 'auto' : 'block'} />
      <span className="text-(--wait) flex items-start gap-1.5 text-xs font-semibold phone:text-base">
        <TriangleAlertIcon className="mt-px size-3.5 shrink-0" />
        {t('helpers.setting.warn')}
      </span>
    </button>
  )
}

/** 도구 탭. top = 맨 위 '일하는 방식'·'터미널에서 이어 하기' (고용 직원만, 패널이 넣어 줌) */
export function EquipmentTab({ staff, top }: { staff: Staff; top?: ReactNode }) {
  const [catalog, setCatalog] = useState<EquipmentCatalog | null>(null)
  const [eq, setEq] = useState<Equipment>(staff.equipment)
  const [savedAt, setSavedAt] = useState(0)
  const isDirty = JSON.stringify(eq) !== JSON.stringify(staff.equipment)

  /** 매뉴얼·연결 서비스 목록을 못 받았으면 true — [다시 불러오기] */
  const [isCatalogFailed, setIsCatalogFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    setIsCatalogFailed(false)
    window.office.equipmentCatalog(staff.cwd).then(setCatalog, () => setIsCatalogFailed(true))
  }, [staff.cwd, retry])
  // 브라우저 자동 허용은 결재 카드·직원 요청으로도 바뀐다 — 열어 둔 탭에도 따라 바꿔 저장할 때 되돌리지 않게
  useEffect(() => setEq((e) => ({ ...e, browserAuto: staff.equipment.browserAuto })), [staff.equipment.browserAuto])

  const toggleIn = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  // 바꾼 것 수: 권한 행 + 그 밖의 장비 칸 (연결된 서비스 승인 없이 쓰기는 allowedTools라 '연결된 서비스' 한 칸으로 센다)
  const others = (['mcpServers', 'skills', 'lightModelOff', 'shellNetwork', 'browserAuto', 'helpers'] as const).filter((k) => JSON.stringify(eq[k] ?? null) !== JSON.stringify(staff.equipment[k] ?? null)).length
  const ruleChanges = changedRows(staff.equipment, eq)
  const changed = isDirty ? Math.max(1, ruleChanges + others) : 0
  const isRowChanged = (id: PolicyRowId) => levelOf(eq, policyRow(id)) !== levelOf(staff.equipment, policyRow(id))
  // 월 예산은 없앴다 (실제 한도는 엔진 플랜 사용률이 정한다) — 예전에 정한 값도 지운다
  const handleSave = async () => {
    const before = staff.equipment
    try {
      await window.office.setEquipment(staff.id, { ...eq, monthlyBudgetUsd: 0 })
      setSavedAt(Date.now())
      showToast({
        kind: 'ok',
        title: t('v3tools.saved.toast'),
        desc: t('v3tools.saved.toastDesc', { n: changed }),
        actions: [{ label: t('v3tools.saved.undo'), onClick: () => void window.office.setEquipment(staff.id, before).then(() => setEq(before)) }],
      })
    } catch {
      showToast({ kind: 'err', title: t('v3tools.saved.failed') })
    }
  }
  // 도구 허용·금지는 PC에서만 (PC가 휴대폰에서 온 값을 버린다) — 휴대폰은 지금 상태만 보여 준다
  const isLocked = IS_REMOTE_SCREEN
  const pcBadge = isLocked ? (
    <span className="bg-(--fill) text-muted-foreground inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] phone:text-sm" title={t('pcOnly.hint')}>
      <LockIcon className="size-2.5" /> PC
    </span>
  ) : undefined
  const isShellBlocked = levelOf(eq, policyRow('shell')) === 'block'
  const editLevel = levelOf(eq, policyRow('edit'))
  const details = (Object.keys(DETAIL) as (keyof typeof DETAIL)[]).filter((k) => {
    const [id, level] = k.split('.') as [PolicyRowId, PolicyLevel]
    return levelOf(eq, policyRow(id)) === level
  })
  const isSkillsChanged = JSON.stringify(eq.skills) !== JSON.stringify(staff.equipment.skills)
  const rulesChanged = ruleChanges + (eq.browserAuto !== staff.equipment.browserAuto ? 1 : 0) + (eq.lightModelOff !== staff.equipment.lightModelOff ? 1 : 0) + (eq.shellNetwork !== staff.equipment.shellNetwork ? 1 : 0)

  return (
    <section data-split-rest className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 text-sm">
      <div className="flex flex-col gap-4 px-4 pb-4">
        {top}

        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <b className="text-base leading-6">{t('v3tools.tools.title')}</b>
            <p className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">{t('equipment.saveNote')}</p>
          </div>
          {savedAt > 0 && !isDirty && <span role="status" className="text-(--ok) inline-flex items-center gap-1 text-xs font-semibold phone:text-base">
              <CheckIcon aria-hidden className="size-3.5" strokeWidth={3} />
              {t('v3tools.saved.at', { time: fmtDate(savedAt, HM) })}
            </span>}
        </div>
        {isLocked && <PcOnlyState />}

        {/* D3 권한 3단 — 아래 카드는 '세부 조정' */}
        <ToolPresetPicker eq={eq} setEq={setEq} disabled={isLocked} />
        <b className="-mb-1 text-[13px] leading-5 phone:text-base">{t('uxd.preset.tuning')}</b>
        {/* 기본: 쓸 수 있는지(켜짐·꺼짐)와 지금 방식 한 줄만 — 막기·승인 받기·승인 없이는 아래 '고급' */}
        <div className="grid gap-3 @min-[560px]/panel:grid-cols-2">
          {CARD_ROWS.map((r) => (
            <EquipCard key={r.id} icon={r.icon} title={t(ROW_TITLE[r.id])} desc={t(r.desc)} badge={isRowChanged(r.id) ? <ChangedBadge /> : pcBadge}>
              <StateLine state={levelOf(eq, policyRow(r.id))} />
            </EquipCard>
          ))}

          <EquipCard icon={<BookOpenIcon />} title={t('equipment.skills.title')} desc={t('v3tools.skills.desc')} badge={isSkillsChanged ? <ChangedBadge /> : undefined}>
            <div className="flex flex-wrap gap-1.5">
              {/* 밖에서 업무 방법 가져오기 — 매뉴얼 탭 '매뉴얼 추가' 창의 가져오기 갈래로 (옛 '능력 추가' 창, 시안 knowhow-2026) */}
              <UiChip onClick={() => openManualAdd('import')} className="text-primary">
                <PlusIcon aria-hidden />
                {t('manualStart.button')}
              </UiChip>
              <UiChip selected={eq.skills === 'all'} onClick={() => setEq((e) => ({ ...e, skills: e.skills === 'all' ? [] : 'all' }))}>
                {eq.skills === 'all' && <CheckIcon aria-hidden strokeWidth={3} />}
                {t('equipment.skills.all')}
              </UiChip>
              {eq.skills !== 'all' &&
                catalog?.skills.map((sk) => {
                  const isOn = (eq.skills as string[]).includes(sk.name)
                  return (
                    <UiChip key={`${sk.source}-${sk.name}`} selected={isOn} title={sk.description} onClick={() => setEq((e) => ({ ...e, skills: toggleIn(e.skills as string[], sk.name) }))}>
                      {isOn && <CheckIcon aria-hidden strokeWidth={3} />}
                      {sk.name}
                    </UiChip>
                  )
                })}
            </div>
            {eq.skills !== 'all' && catalog?.skills.length === 0 && <p className="text-muted-foreground text-xs phone:text-base">{t('equipment.skills.empty')}</p>}
            {eq.skills !== 'all' && !catalog && !isCatalogFailed && <LoadingNote>{t('v3tools.skills.loading')}</LoadingNote>}
            {!catalog && isCatalogFailed && (
              <FailBox
                title={t('v3tools.skills.failed')}
                actions={
                  <Button size="sm" variant="secondary" onClick={() => setRetry((n) => n + 1)}>
                    {t('v2staff.reload')}
                  </Button>
                }
              />
            )}
          </EquipCard>

          {/* 도우미(서브에이전트): Claude는 Agent 도구, GPT(Codex)는 하위 에이전트(spawn_agent) — 두 엔진 모두 */}
          <HelpersCard isOn={eq.helpers === true} isChanged={(eq.helpers === true) !== (staff.equipment.helpers === true)} onChange={(isOn) => setEq((x) => ({ ...x, helpers: isOn }))} />
        </div>

        <AdvDetails note={rulesChanged > 0 ? `${t('v3tools.rules.note')} · ${t('v3tools.rules.changed', { n: rulesChanged })}` : t('v3tools.rules.note')}>
          <p className="text-[13px] leading-5 phone:text-base phone:leading-6">{t('v3tools.rules.desc', { name: staff.name })}</p>
          <RuleRow title={t('policy.edit.title')} isChanged={isRowChanged('edit')}>
            <LevelPicker id="edit" eq={eq} setEq={setEq} disabled={isLocked} />
            {editLevel === 'auto' && (
              <p className="text-(--wait) flex items-start gap-1 text-[11px] phone:text-base">
                <TriangleAlertIcon className="mt-0.5 size-3 shrink-0" />
                {t('policy.edit.autoWarn')}
              </p>
            )}
            {/* 결재 방식(acceptEdits)은 고용 때 정해지고 효과가 다르다 — 범위를 말로 알린다 */}
            {editLevel !== 'auto' && staff.approvalMode === 'acceptEdits' && <p className="text-muted-foreground text-[11px] phone:text-base">{t('policy.edit.profileNote')}</p>}
          </RuleRow>
          <RuleRow title={t('policy.web.title')} isChanged={isRowChanged('web')}>
            <LevelPicker id="web" eq={eq} setEq={setEq} disabled={isLocked} />
          </RuleRow>
          <RuleRow title={t('policy.shell.title')} isChanged={isRowChanged('shell') || isRowChanged('readOnly') || isRowChanged('risky')}>
            <LevelPicker id="shell" eq={eq} setEq={setEq} disabled={isLocked} />
            {levelOf(eq, policyRow('shell')) === 'auto' && <p className="text-(--wait) text-[11px] phone:text-base">{t('policy.shell.autoHint')}</p>}
            <LevelCheck id="readOnly" on="auto" eq={eq} setEq={setEq} desc={t('policy.readOnly.desc')} disabled={isLocked || isShellBlocked} />
            <LevelCheck id="risky" on="block" eq={eq} setEq={setEq} desc={t('policy.risky.desc')} disabled={isLocked || isShellBlocked} />
            {isShellBlocked && <p className="text-muted-foreground text-[11px] phone:text-base">{t('policy.shell.blockedNote')}</p>}
            {/* 명령 실행 중 인터넷은 GPT(Codex) 직원만 — Claude 직원은 샌드박스가 달라 해당 없다 */}
            {staff.provider === 'codex' && (
              <label className="flex items-start gap-2 text-xs phone:text-base">
                <input type="checkbox" className="mt-0.5 size-4" checked={eq.shellNetwork === true} onChange={(e) => setEq((x) => ({ ...x, shellNetwork: e.target.checked }))} />
                <span>
                  {t('equipment.shellNetwork')}
                  <span className="text-muted-foreground block">{t('equipment.shellNetwork.hint')}</span>
                </span>
              </label>
            )}
          </RuleRow>
          <RuleRow title={t('policy.capture.title')} isChanged={isRowChanged('capture')}>
            <LevelPicker id="capture" eq={eq} setEq={setEq} disabled={isLocked} />
          </RuleRow>
          {/* 브라우저 자동 허용: 자동결재·자율 진행 중 브라우저 조작을 승인 없이 (PC에서만 바꾼다 — 휴대폰 값은 PC가 무시한다) */}
          {!IS_REMOTE_SCREEN && (
            <RuleRow title={t('policy.browser.title')} isChanged={eq.browserAuto !== staff.equipment.browserAuto}>
              <label className="flex items-start gap-2 text-xs phone:text-base">
                <input type="checkbox" className="mt-0.5 size-4" checked={eq.browserAuto === true} onChange={(e) => setEq((x) => ({ ...x, browserAuto: e.target.checked }))} />
                <span>
                  {t('equipment.browserAuto')}
                  <span className="text-muted-foreground block">{t('equipment.browserAuto.hint')}</span>
                </span>
              </label>
            </RuleRow>
          )}
          {/* 가벼운 AI 자동 전환: Claude는 Haiku, GPT는 모델 목록에서 가장 싼 모델 (hired.ts pickModel) */}
          {(
            <RuleRow title={t('policy.ai.title')} isChanged={eq.lightModelOff !== staff.equipment.lightModelOff}>
              <label className="flex min-h-10 items-center gap-2 text-xs phone:min-h-12 phone:text-base">
                <input type="checkbox" className="size-4" checked={!eq.lightModelOff} onChange={(e) => setEq((x) => ({ ...x, lightModelOff: !e.target.checked }))} />
                {t('equipment.lightModel')}
              </label>
            </RuleRow>
          )}
        </AdvDetails>

        <AdvDetails label={t('v3tools.dev')} note={t('v3tools.dev.note')}>
          <McpSection cwd={staff.cwd} eq={eq} setEq={setEq} catalog={catalog} setCatalog={setCatalog} provider={staff.provider} />
          {details.length > 0 && (
            <div className="text-muted-foreground border-t border-(--line) pt-2 text-[11px] phone:text-sm">
              <b className="text-foreground">{t('equipment.preset.detailTitle')}</b>
              <ul className="mt-1 list-disc pl-4">
                {details.map((k) => (
                  <li key={k}>
                    <b>{t(ROW_TITLE[k.split('.')[0] as PolicyRowId])}</b> — {t(DETAIL[k]!)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </AdvDetails>
      </div>

      {/* 저장 줄은 아래에 붙어 있어 저장 버튼을 찾아 내려가지 않아도 된다. 바탕은 직원 패널과 같은 색 + 판 흐림 띠(.glass-band), 버튼은 plate(86절 후속) */}
      {isDirty && (
        <div className="glass-band sticky bottom-0 mt-auto flex items-center gap-3 border-t px-4 py-2.5 phone:pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex-1 text-xs leading-[18px] phone:text-base phone:leading-6">
            <b className="block">{t('equipment.changed', { n: changed })}</b>
            <span className="text-muted-foreground">{t('equipment.saveNote')}</span>
          </div>
          <LayerProvider value="plate">
            <Button variant="ghost" onClick={() => setEq(staff.equipment)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void handleSave()}>{t('common.save')}</Button>
          </LayerProvider>
        </div>
      )}
    </section>
  )
}
