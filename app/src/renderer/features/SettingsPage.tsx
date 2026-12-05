import { useEffect, useLayoutEffect, useState, type ComponentType, type ReactNode } from 'react'
import { Building2Icon, LinkIcon, SettingsIcon, SlidersHorizontalIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { HAS_DESK_PET, IS_WINDOWS, trayPlace } from '@/lib/platform'
import { PcOnlyState } from '@/components/pc-only-state'
import { IS_REMOTE_SCREEN } from '@/shell'
import { ConnectCards } from './connect/ConnectSection'
import { ADV_SECTIONS, SECTION_ID } from './settingsSections'
import { QuickApprovalToggle } from './QuickChat'
import { InternalAiRow, PROVIDER_SECTION_ID, ProviderAccountCard } from './ProviderCards'
import { COMPANY_LEVELS, type DayNight, type EquipmentMcp, type HooksStatus, type ThemeId } from '@shared/types'
import type { UiMode } from '@shared/uiTheme'
import { moreTourCount } from './CoachTour'
import { showToast } from '@/lib/toast'
import { PET_OPACITY_RANGE, PET_SIZE_RANGE, petOpacity, petSize } from '@shared/deskPet'
import { officeOf } from '@shared/officeLevel'
import { ToolListDialog } from './knowhow/ToolDialogs'
import { AUTO_APPROVE_SECTION_ID, ApprovalRulesList, AutoApproveSection } from './AutoApprove'
import { AppVersionRow } from './AppUpdate'
import { DemoDaySettings } from './results/DemoDaySettings'
import { FeedbackButton } from './FeedbackButton'
import { DonateButton } from './DonateButton'
import { AdvBox, CardGrid, FullRow, Hint, SavedProvider, SavedStatus, SetCard, SetFoot, SetRow, SwitchRow, useMarkSaved, useSaveSetting } from './settingsKit'
import { LANG_NAMES, LANGS, t, type LangSetting, type TKey } from '@shared/i18n'

// 설정 (시안 report/a/settings.js, dev-plan §3 settings): 분류 5개(일반 · AI·업무 · 사무실 · 연결 · 고급 설정).
// PC(본문 900 이상)는 왼쪽 분류 200 + 카드 2칸, 좁은 창·폰은 위 가로 칩 + 카드 1칸.
// 처음 쓰는 사람에게 필요한 것만 첫 화면에 두고, 앞으로의 규칙(자동 승인)·아껴 쓰기·빠른 대화·여러 PC·연결 방식·앱 밖 직원은
// 각 분류 아래 '고급 설정' 접기와 '고급 설정' 분류에 모은다. 바꾸면 그 줄에 "✓ 저장했어요 · 14:20".

const THEMES: { value: ThemeId; labelKey: TKey }[] = [
  { value: 'wood', labelKey: 'settingsPage.theme.wood' },
  { value: 'mint', labelKey: 'settingsPage.theme.mint' },
  { value: 'pastel', labelKey: 'settingsPage.theme.pastel' },
  { value: 'night', labelKey: 'settingsPage.theme.night' },
]
const DAY_NIGHT: { value: DayNight; labelKey: TKey }[] = [
  { value: 'auto', labelKey: 'settingsPage.dayNight.auto' },
  { value: 'day', labelKey: 'settingsPage.dayNight.day' },
  { value: 'evening', labelKey: 'settingsPage.dayNight.evening' },
  { value: 'night', labelKey: 'settingsPage.dayNight.night' },
  { value: 'off', labelKey: 'settingsPage.dayNight.off' },
]
const MAX_PLANTS = 6
const UI_MODES: { value: UiMode; labelKey: TKey }[] = [
  { value: 'system', labelKey: 'settingsPage.uiMode.system' },
  { value: 'light', labelKey: 'settingsPage.uiMode.light' },
  { value: 'dark', labelKey: 'settingsPage.uiMode.dark' },
]

type Category = 'general' | 'ai' | 'office' | 'connect' | 'advanced'
const CATEGORIES: { id: Category; labelKey: TKey; Icon: ComponentType<{ className?: string }> }[] = [
  { id: 'general', labelKey: 'settingsPage.cat.general', Icon: SettingsIcon },
  { id: 'ai', labelKey: 'settingsPage.cat.ai', Icon: SparklesIcon },
  { id: 'office', labelKey: 'settingsPage.cat.office', Icon: Building2Icon },
  { id: 'connect', labelKey: 'settingsPage.cat.connect', Icon: LinkIcon },
  { id: 'advanced', labelKey: 'v3set.cat.advanced', Icon: SlidersHorizontalIcon },
]
/** 바로가기로 여는 섹션 → 그 섹션이 있는 분류 (섹션을 다른 분류로 옮기면 여기도 같이). 고급 접기 안이면 settingsSections ADV_SECTIONS */
const SECTION_CATEGORY: Record<string, Category> = {
  [PROVIDER_SECTION_ID]: 'ai',
  [SECTION_ID.workMode]: 'general',
  [SECTION_ID.tray]: 'general',
  [SECTION_ID.deskPet]: 'general',
  [SECTION_ID.workHours]: 'ai',
  [AUTO_APPROVE_SECTION_ID]: 'ai',
  [SECTION_ID.remote]: 'connect',
  [SECTION_ID.hooks]: 'connect',
}

/** 다른 화면에서 설정의 특정 섹션을 열 때 — 분류를 바꾼 뒤 그 섹션으로 스크롤한다 (설정 화면이 열려 있지 않으면 다음에 열릴 때) */
let pendingSection: string | null = null
const sectionListeners = new Set<() => void>()
export function requestSettingsSection(id: string) {
  pendingSection = id
  for (const fn of sectionListeners) fn()
}

/** 개발 서버(http://localhost)로 띄운 개발 빌드인지 — 설치본은 file://로 열린다 */
const IS_DEV_BUILD = window.location.protocol === 'http:'

const IX_PREVIEWS = ['handoff', 'review', 'help', 'celebrate', 'chat', 'coffee', 'wave'] as const

/** 개발용: 사무실을 다른 레벨로 그려 보기 · 직원 상호작용 7종 실행 (회사 경험치·업무에는 영향 없음) */
function DevPreviewCards() {
  const company = useOffice((s) => s.company)
  const previewLevel = useOffice((s) => s.previewLevel)
  const setPreviewLevel = useOffice((s) => s.setPreviewLevel)
  const setView = useOffice((s) => s.setView)
  const [isMissing, setMissing] = useState(false)
  const run = (kind: (typeof IX_PREVIEWS)[number]) => {
    setView('map')
    // 지도 장면이 깨어난 뒤 실행한다 (무대는 지도를 열 때 불러오므로 여기서도 늦게 가져온다 — 설정 화면이 Phaser를 싣지 않게)
    setTimeout(
      () =>
        void import('@/map/officeStage')
          .then(({ officeStage }) => setMissing(!officeStage.mainScene()?.previewInteraction(kind)))
          .catch(() => setMissing(true)),
      400,
    )
  }
  return (
    <>
      <SetCard title={t('settingsPage.levelPreview.title')} desc={t('settingsPage.levelPreview.desc', { level: company.level })}>
        <SetRow label={t('settingsPage.levelPreview.label')}>
          {/* 20단계라 버튼 대신 선택 상자 */}
          <NativeSelect value={previewLevel ?? ''} onChange={(e) => setPreviewLevel(e.target.value ? Number(e.target.value) : null)} aria-label={t('settingsPage.levelPreview.label')}>
            <option value="">{t('settingsPage.levelPreview.real', { level: company.level })}</option>
            {COMPANY_LEVELS.map((l, i) => (
              <option key={l.title} value={i + 1}>
                {t('settingsPage.levelPreview.option', { level: i + 1, title: l.title, floors: officeOf(i + 1).floors })}
              </option>
            ))}
          </NativeSelect>
          <Button size="sm" variant="outline" onClick={() => setPreviewLevel(null)} disabled={previewLevel === null}>
            {t('settingsPage.levelPreview.reset')}
          </Button>
        </SetRow>
      </SetCard>
      <SetCard title={t('settingsPage.ixPreview.title')} desc={t('settingsPage.ixPreview.desc')}>
        <SetFoot>
          {IX_PREVIEWS.map((kind) => (
            <Button key={kind} size="sm" variant="outline" onClick={() => run(kind)}>
              {t(`settingsPage.ixPreview.${kind}`)}
            </Button>
          ))}
          {isMissing && <Hint className="basis-full">{t('settingsPage.ixPreview.missing')}</Hint>}
        </SetFoot>
      </SetCard>
    </>
  )
}

// ── 일반 ──

function GeneralCards() {
  const settings = useOffice((s) => s.settings)
  const save = useSaveSetting()
  return (
    <>
      <SetCard title={t('v3set.card.screen')}>
        <SetRow rowKey="language" label={t('settings.language.title')} desc={t('settings.language.desc')}>
          <NativeSelect value={settings.language} onChange={(e) => save('language', { language: e.target.value as LangSetting })} aria-label={t('settings.language.label')}>
            <option value="auto">{t('settings.language.auto')}</option>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {LANG_NAMES[l]}
              </option>
            ))}
          </NativeSelect>
        </SetRow>
        {/* 화면 모드는 휴대폰에서도 바꾼다 — PC 설정 하나를 같이 쓴다 (main/remoteGuard.ts) */}
        <SetRow rowKey="uiMode" label={t('settingsPage.uiMode.title')} desc={IS_REMOTE_SCREEN ? t('settingsPage.uiMode.sharedWithPc') : t('settingsPage.uiMode.desc')}>
          <Segmented aria-label={t('settingsPage.uiMode.title')} value={settings.uiMode} onValueChange={(uiMode) => save('uiMode', { uiMode })} options={UI_MODES.map((m) => ({ value: m.value, label: t(m.labelKey) }))} />
        </SetRow>
      </SetCard>
      <SetCard title={t('v3set.card.work')}>
        <SwitchRow id={SECTION_ID.workMode} rowKey="isWorkMode" label={t('settingsPage.workMode.title')} desc={t('v3set.workMode.desc')} checked={settings.isWorkMode} onChange={(v) => save('isWorkMode', { isWorkMode: v })} />
        {/* 왼쪽 메뉴 스위치(Sidebar WorkModeRow)는 PC 창에만 있다 */}
        {!IS_REMOTE_SCREEN && (
          <SetFoot>
            <Hint>{t('v3set.workMode.hint')}</Hint>
          </SetFoot>
        )}
      </SetCard>
      {/* 로그인 시 켜기·메뉴바(트레이)·바탕화면 비서는 PC 데스크톱 기능이라 휴대폰·원격 화면에선 숨긴다. 로그인 켜기는 설치본만 등록된다 */}
      {!IS_REMOTE_SCREEN && (
        <SetCard title={t('v3set.card.computer')} desc={t('v3set.card.computerDesc')}>
          <SwitchRow rowKey="launchAtLogin" label={t('v3set.login.label')} desc={t('v3set.login.desc')} checked={settings.launchAtLogin} onChange={(v) => save('launchAtLogin', { launchAtLogin: v })} />
          <SwitchRow id={SECTION_ID.tray} rowKey="isTrayOn" label={t('v3set.tray.label', { place: trayPlace() })} desc={t('v3set.tray.desc', { place: trayPlace() })} checked={settings.isTrayOn} onChange={(v) => save('isTrayOn', { isTrayOn: v })} />
          {HAS_DESK_PET && (
            <SwitchRow
              id={SECTION_ID.deskPet}
              rowKey="isDeskPetOn"
              label={t('v3set.pet.label')}
              desc={t('v3set.pet.desc')}
              checked={settings.isDeskPetOn}
              onChange={(v) => save('isDeskPetOn', { isDeskPetOn: v })}
              extra={
                window.officeDeskPet && (
                  <Button size="sm" variant="ghost" onClick={() => void window.officeDeskPet?.summon()} title={t('deskPet.summonHint')}>
                    {t('v3set.pet.preview')}
                  </Button>
                )
              }
            />
          )}
        </SetCard>
      )}
      <AppInfoCard />
    </>
  )
}

/** 앱 정보: 버전·새 버전 확인 → 안내 다시 보기 → 피드백·후원 */
function AppInfoCard() {
  const isWorkMode = useOffice((s) => s.settings.isWorkMode)
  const requestTour = useOffice((s) => s.requestTour)
  const requestPractice = useOffice((s) => s.requestPractice)
  const hasPractice = useOffice((s) => Boolean(s.tutorial?.hasPractice))
  const update = (patch: Parameters<typeof window.office.updateSettings>[0]) => void window.office.updateSettings(patch)
  return (
    <SetCard title={t('v3set.card.appInfo')}>
      <AppVersionRow />
      <SetFoot>
        {/* 처음 안내·연습은 PC에서만 (휴대폰·원격 화면은 둘러보기·힌트만) */}
        {!IS_REMOTE_SCREEN && (
          <Button variant="outline" size="sm" onClick={() => update({ isOnboarded: false })}>
            {t('settingsPage.guide.onboarding')}
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={requestTour}>
          {t('helpMenu.tour', { n: moreTourCount(isWorkMode) })}
        </Button>
        {!IS_REMOTE_SCREEN && (
          <Button variant="outline" size="sm" onClick={requestPractice}>
            {t('settingsPage.guide.practice')}
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            update({ seenHints: [], isHintsOff: false })
            showToast(t('helpMenu.hintsResetToast'))
          }}
        >
          {t('helpMenu.hintsReset')}
        </Button>
        {hasPractice && !IS_REMOTE_SCREEN && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => void window.office.tutorialCleanup()}>
            {t('tutorial.done.cleanup')}
          </Button>
        )}
      </SetFoot>
      {!IS_REMOTE_SCREEN && (
        <SetFoot>
          <span className="phone:text-base contents [&>button]:min-h-10 [&>button]:text-[13px] [&>button]:font-semibold phone:[&>button]:min-h-12 phone:[&>button]:text-base">
            <FeedbackButton />
            <DonateButton />
          </span>
        </SetFoot>
      )}
    </SetCard>
  )
}

/** 일반 › 고급: 바탕화면 비서 크기·투명도 */
function GeneralAdvCards() {
  const settings = useOffice((s) => s.settings)
  const save = useSaveSetting()
  if (IS_REMOTE_SCREEN || !HAS_DESK_PET) return null
  return (
    <SetCard title={t('v3set.card.petLook')} desc={t('deskPet.settingHint')}>
      <SetRow rowKey="deskPetSize" label={t('deskPet.size')}>
        <RangeInput min={PET_SIZE_RANGE.min} max={PET_SIZE_RANGE.max} step={PET_SIZE_RANGE.step} value={petSize(settings.deskPetSize)} onChange={(v) => save('deskPetSize', { deskPetSize: v })} label={t('deskPet.size')} valueText={`${petSize(settings.deskPetSize)}px`} />
      </SetRow>
      <SetRow rowKey="deskPetOpacity" label={t('deskPet.opacity')}>
        <RangeInput min={PET_OPACITY_RANGE.min} max={PET_OPACITY_RANGE.max} step={PET_OPACITY_RANGE.step} value={petOpacity(settings.deskPetOpacity)} onChange={(v) => save('deskPetOpacity', { deskPetOpacity: v })} label={t('deskPet.opacity')} valueText={`${petOpacity(settings.deskPetOpacity)}%`} />
      </SetRow>
    </SetCard>
  )
}

/** 슬라이더 (시안 .settings-range): 손잡이 누름 칸 40(PC)·48(폰) + 오른쪽 값 */
function RangeInput({ min, max, step = 1, value, onChange, label, valueText }: { min: number; max: number; step?: number; value: number; onChange: (v: number) => void; label: string; valueText: string }) {
  return (
    <span className="flex w-[260px] max-w-full items-center gap-3">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} aria-valuetext={valueText} className="accent-primary phone:h-12 h-10 min-w-0 flex-1 cursor-pointer" />
      <output className="phone:text-base min-w-12 text-right text-sm font-bold tabular-nums">{valueText}</output>
    </span>
  )
}

// ── AI·업무 ──

function AiCards() {
  const settings = useOffice((s) => s.settings)
  const save = useSaveSetting()
  return (
    <>
      <ProviderAccountCard />
      <SetCard title={t('v3set.card.report')}>
        <SetRow rowKey="reportStyle" label={t('settingsPage.reportStyle.title')} desc={t('v3set.reportStyle.desc')}>
          <Segmented
            aria-label={t('settingsPage.reportStyle.title')}
            value={settings.reportStyle ?? 'easy'}
            onValueChange={(reportStyle) => save('reportStyle', { reportStyle })}
            options={[
              { value: 'easy', label: t('v3set.reportStyle.easy') },
              { value: 'expert', label: t('v3set.reportStyle.expert') },
            ]}
          />
        </SetRow>
        <SwitchRow rowKey="isSecretaryBriefOn" label={t('settingsPage.secretaryBrief.title')} desc={t('settingsPage.secretaryBrief.desc')} checked={settings.isSecretaryBriefOn} onChange={(v) => save('isSecretaryBriefOn', { isSecretaryBriefOn: v })} />
        <SwitchRow rowKey="isSecretaryWebOn" label={t('v3set.web.label')} desc={t('v3set.web.desc')} checked={settings.isSecretaryWebOn} onChange={(v) => save('isSecretaryWebOn', { isSecretaryWebOn: v })} />
      </SetCard>
      <ConnectedServicesCard />
    </>
  )
}

/** 연결한 서비스 이름 몇 개만 줄에 ('노션·슬랙 2개 연결됨') — 더 많으면 '외 n' */
const SERVICE_NAMES_SHOWN = 2

/**
 * 연결한 서비스 (시안 settings cat-ai 따로 카드): '노션·슬랙 2개 연결됨 [관리]'.
 * 관리 창은 매뉴얼·지식 쪽 ToolListDialog (직원별 켜고 끄기는 직원 도구 탭). 개수는 그 창과 같은 목록(앱 기본 장비 빼고)
 */
function ConnectedServicesCard() {
  const cwd = useOffice((s) => s.staff.find((x) => x.kind === 'hired')?.cwd ?? '')
  const [servers, setServers] = useState<EquipmentMcp[] | 'loading' | 'failed'>('loading')
  const [isToolsOpen, setIsToolsOpen] = useState(false)
  useEffect(() => {
    if (isToolsOpen) return
    let isLive = true
    window.office.equipmentCatalog(cwd).then(
      (c) => isLive && setServers(c.mcpServers.filter((m) => !m.isBuiltin)),
      () => isLive && setServers('failed'),
    )
    return () => {
      isLive = false
    }
  }, [cwd, isToolsOpen])
  const names = Array.isArray(servers) ? servers.map((m) => m.name) : []
  const label =
    servers === 'loading'
      ? t('v3set.tools.loading')
      : servers === 'failed'
        ? t('v3set.tools.label')
        : names.length === 0
        ? t('v3set.tools.none')
        : t('v3set.tools.count', { names: names.slice(0, SERVICE_NAMES_SHOWN).join(', ') + (names.length > SERVICE_NAMES_SHOWN ? ` ${t('v3set.tools.more', { n: names.length - SERVICE_NAMES_SHOWN })}` : ''), n: names.length })
  return (
    <SetCard title={t('v3set.tools.label')} desc={t('v3set.tools.cardDesc')}>
      <SetRow label={label}>
        <Button size="sm" variant="outline" onClick={() => setIsToolsOpen(true)}>
          {t('v3set.tools.manage')}
        </Button>
      </SetRow>
      <ToolListDialog open={isToolsOpen} onOpenChange={setIsToolsOpen} />
    </SetCard>
  )
}

/** AI·업무 › 고급: 쓸 AI 고르기 · 직원 화면 찍기 · 자동 승인 · 근무시간 · AI 사용량 · 빠른 대화 */
function AiAdvCards() {
  const settings = useOffice((s) => s.settings)
  const save = useSaveSetting()
  const markSaved = useMarkSaved()
  const setWorkHours = (patch: Partial<typeof settings.workHours>) => save('workHours', { workHours: { ...settings.workHours, ...patch } })
  return (
    <>
      <SetCard title={t('v3set.card.pickAi')} desc={t('v3set.card.pickAiDesc')}>
        <InternalAiRow />
      </SetCard>
      <SetCard title={t('v3set.card.capture')}>
        {/* 화면 찍기 허용은 PC에서만 (PC가 휴대폰에서 온 값을 버린다) */}
        {IS_REMOTE_SCREEN ? (
          <SetRow label={t('v3set.capture.label')} desc={t('v3set.capture.desc')}>
            <PcOnlyState isOn={settings.isStaffCaptureOn} />
          </SetRow>
        ) : (
          <SwitchRow rowKey="isStaffCaptureOn" label={t('v3set.capture.label')} desc={t('v3set.capture.desc')} checked={settings.isStaffCaptureOn} onChange={(v) => save('isStaffCaptureOn', { isStaffCaptureOn: v })} />
        )}
      </SetCard>
      <SetCard title={t('v3set.card.auto')} desc={t('v3set.card.autoDesc')}>
        <div className="border-t border-(--line) px-4 py-3">
          <AutoApproveSection />
        </div>
        <SetRow label={t('rule.title')} desc={t('rule.desc')} after={<ApprovalRulesList />} />
      </SetCard>
      <SetCard id={SECTION_ID.workHours} title={t('settingsPage.workHours.title')} desc={t('settingsPage.workHours.desc')}>
        <SwitchRow rowKey="workHoursOn" label={t('v3set.workHours.label')} checked={settings.workHours.isEnabled} onChange={(v) => void markSaved('workHoursOn', () => window.office.updateSettings({ workHours: { ...settings.workHours, isEnabled: v } }))} />
        <SetRow rowKey="workHours" label={t('v3set.workHours.time')} isDisabled={!settings.workHours.isEnabled}>
          <Input type="time" value={settings.workHours.start} onChange={(e) => e.target.value && setWorkHours({ start: e.target.value })} className="w-32" disabled={!settings.workHours.isEnabled} aria-label={t('v3set.workHours.start')} />
          <span className="text-muted-foreground">~</span>
          <Input type="time" value={settings.workHours.end} onChange={(e) => e.target.value && setWorkHours({ end: e.target.value })} className="w-32" disabled={!settings.workHours.isEnabled} aria-label={t('v3set.workHours.end')} />
        </SetRow>
      </SetCard>
      <SetCard title={t('v3set.card.usage')}>
        <SwitchRow
          rowKey="tokenSaverMode"
          label={t('v3set.saver.label')}
          desc={t('v3set.saver.desc')}
          checked={settings.tokenSaverMode === true}
          onChange={(v) => save('tokenSaverMode', { tokenSaverMode: v })}
          after={
            <details className="phone:text-base text-xs">
              <summary className="text-primary cursor-pointer font-semibold">{t('v3set.more')}</summary>
              <p className="text-muted-foreground m-0 mt-1">{t('settingsPage.tokenSaver.desc')}</p>
            </details>
          }
        />
      </SetCard>
      {/* 빠른 대화 시작 창의 '파일 고칠 때' 기본값 (휴대폰은 1차에서 빠른 대화가 없다) */}
      {!IS_REMOTE_SCREEN && (
        <SetCard title={t('quick.settings.title')} desc={t('quick.settings.desc')}>
          <SetRow rowKey="quickApproval" label={t('quick.approval.label')} desc={t('v3set.quick.desc')}>
            <QuickApprovalToggle value={settings.quickApproval ?? 'ask'} onChange={(quickApproval) => save('quickApproval', { quickApproval })} />
          </SetRow>
        </SetCard>
      )}
    </>
  )
}

// ── 사무실 ──

function OfficeCards() {
  const settings = useOffice((s) => s.settings)
  const setView = useOffice((s) => s.setView)
  const setDecorating = useOffice((s) => s.setDecorating)
  const save = useSaveSetting()
  return (
    <>
      <SetCard title={t('v3set.card.look')}>
        <SetRow rowKey="theme" label={t('v3set.theme.label')}>
          <Segmented aria-label={t('v3set.theme.label')} className="flex-wrap rounded-(--r-in)" value={settings.theme} onValueChange={(theme) => save('theme', { theme })} options={THEMES.map((x) => ({ value: x.value, label: t(x.labelKey) }))} />
        </SetRow>
        <SetRow rowKey="dayNight" label={t('settingsPage.dayNight.title')}>
          <NativeSelect value={settings.dayNight} onChange={(e) => save('dayNight', { dayNight: e.target.value as DayNight })} aria-label={t('settingsPage.dayNight.title')} className="max-w-full">
            {DAY_NIGHT.map((d) => (
              <option key={d.value} value={d.value}>
                {t(d.labelKey)}
              </option>
            ))}
          </NativeSelect>
        </SetRow>
        <SetRow rowKey="plants" label={t('v3set.plants.label')}>
          <RangeInput min={0} max={MAX_PLANTS} value={settings.plants} onChange={(plants) => save('plants', { plants })} label={t('v3set.plants.label')} valueText={t('v3set.plants.n', { n: settings.plants })} />
        </SetRow>
        <SwitchRow rowKey="isChatterOn" label={t('settingsPage.chatter.title')} desc={t('v3set.chatter.desc')} checked={settings.isChatterOn} onChange={(v) => save('isChatterOn', { isChatterOn: v })} />
      </SetCard>
      {/* '배치 처음으로'는 지금 사무실에 효과가 없어 뺐다(dev-reference §6-4) — 꾸미기의 '전부 치우기'로 안내 */}
      {!IS_REMOTE_SCREEN && (
        <SetCard title={t('v3set.card.layout')}>
          <SetRow label={t('v3set.layout.label')} desc={t('v3set.layout.desc')}>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setView('map')
                setDecorating(true)
              }}
            >
              {t('v3set.layout.open')}
            </Button>
          </SetRow>
        </SetCard>
      )}
      <SetCard title={t('gallery.demo.title')} desc={t('v2results.demoSettingsDesc')}>
        <div className="phone:[&_*]:text-base border-t border-(--line) px-4 py-3">
          <DemoDaySettings />
        </div>
      </SetCard>
    </>
  )
}

// ── 연결 › 고급: 앱 밖에서 일하는 직원 (이 PC의 다른 프로그램에서 일하는 AI — 다른 PC와는 상관없다) ──

function OutsideStaffCard() {
  const [hooks, setHooks] = useState<HooksStatus | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const markSaved = useMarkSaved()
  useEffect(() => {
    void window.office.hooksStatus().then(setHooks)
  }, [])
  const toggle = (key: 'hooks' | 'askHook', isOn: boolean) =>
    void markSaved(key, async () => {
      setIsBusy(true)
      try {
        setHooks(key === 'hooks' ? await window.office.setHooksInstalled(isOn) : await window.office.setAskHookInstalled(isOn))
      } finally {
        setIsBusy(false)
      }
    })
  return (
    <SetCard id={SECTION_ID.hooks} title={t('v3set.outside.title')} desc={t('v3set.outside.desc')}>
      {IS_WINDOWS && (
        <SetFoot>
          <Hint>{t('settingsPage.notOnWindows')}</Hint>
        </SetFoot>
      )}
      {IS_REMOTE_SCREEN ? (
        <>
          <SetRow label={t('v3set.outside.notify')}>
            <PcOnlyState isOn={hooks?.installed} />
          </SetRow>
          <SetRow label={t('v3set.outside.ask')}>
            <PcOnlyState isOn={hooks?.isAskInstalled} />
          </SetRow>
        </>
      ) : (
        <>
          <SwitchRow rowKey="hooks" label={t('v3set.outside.notify')} desc={t('v3set.outside.notifyDesc')} checked={!!hooks?.installed} disabled={!hooks || isBusy} onChange={(v) => toggle('hooks', v)} />
          <SwitchRow rowKey="askHook" label={t('v3set.outside.ask')} desc={t('v3set.outside.askDesc')} checked={!!hooks?.isAskInstalled} disabled={!hooks || isBusy} onChange={(v) => toggle('askHook', v)} />
        </>
      )}
      <SetFoot>
        <details className="phone:text-base min-w-0 flex-1 text-xs">
          <summary className="text-primary phone:min-h-12 flex min-h-10 cursor-pointer items-center font-semibold">{t('v3set.more')}</summary>
          <p className="text-muted-foreground m-0 mt-1">{t('settingsPage.hooks.desc')}</p>
          <p className="text-muted-foreground m-0 mt-1">{t('settingsPage.hooks.detail')}</p>
          <p className="text-muted-foreground m-0 mt-1">{t('settingsPage.askHook.detail')}</p>
        </details>
      </SetFoot>
    </SetCard>
  )
}

/** 분류 하나의 본문 */
function CategoryBody({ category, isAdvOpen, onAdvOpenChange }: { category: Category; isAdvOpen: boolean; onAdvOpenChange: (v: boolean) => void }) {
  const adv = (note: TKey, cards: ReactNode) => (
    <AdvBox note={t(note)} isOpen={isAdvOpen} onOpenChange={onAdvOpenChange}>
      {cards}
    </AdvBox>
  )
  const hasGeneralAdv = !IS_REMOTE_SCREEN && HAS_DESK_PET
  switch (category) {
    case 'general':
      return (
        <>
          <GeneralCards />
          {hasGeneralAdv && adv('v3set.adv.note.general', <GeneralAdvCards />)}
        </>
      )
    case 'ai':
      return (
        <>
          <AiCards />
          {adv('v3set.adv.note.ai', <AiAdvCards />)}
        </>
      )
    case 'office':
      return (
        <>
          <FullRow>
            <Hint>{t('v3set.officeHidden')}</Hint>
          </FullRow>
          <OfficeCards />
          {IS_DEV_BUILD && adv('v3set.adv.note.dev', <DevPreviewCards />)}
        </>
      )
    case 'connect':
      return <ConnectCards part="all" isAdvOpen={isAdvOpen} onAdvOpenChange={onAdvOpenChange} outsideCard={<OutsideStaffCard />} />
    case 'advanced':
      return (
        <>
          <FullRow>
            <Hint>{t('v3set.adv.intro')}</Hint>
          </FullRow>
          <AiAdvCards />
          <GeneralAdvCards />
          <ConnectCards part="advanced" isAdvOpen={false} onAdvOpenChange={() => {}} />
          <OutsideStaffCard />
          {IS_DEV_BUILD && <DevPreviewCards />}
        </>
      )
  }
}

/** 설정: 왼쪽 분류(PC) 또는 위 가로 칩(좁은 창·폰) → 고른 분류의 카드 */
export function SettingsPage() {
  const isWorkMode = useOffice((s) => s.settings.isWorkMode)
  const [category, setCategory] = useState<Category>('general')
  const [isAdvOpen, setIsAdvOpen] = useState(false)
  const [scrollTo, setScrollTo] = useState<string | null>(null)
  // 업무 모드에서는 사무실 분류를 숨긴다 (시안 cat-office)
  const cats = CATEGORIES.filter((c) => !(isWorkMode && c.id === 'office'))
  const shown: Category = isWorkMode && category === 'office' ? 'general' : category
  const pick = (c: Category) => {
    setCategory(c)
    setIsAdvOpen(false)
  }

  // 바로가기(requestSettingsSection): 그 섹션의 분류로 바꾸고(고급 접기 안이면 펼치고), 그려진 뒤 스크롤
  useEffect(() => {
    const take = () => {
      if (!pendingSection) return
      const id = pendingSection
      pendingSection = null
      setCategory(SECTION_CATEGORY[id] ?? 'general')
      setIsAdvOpen(ADV_SECTIONS.has(id))
      setScrollTo(id)
    }
    take()
    sectionListeners.add(take)
    return () => void sectionListeners.delete(take)
  }, [])
  useLayoutEffect(() => {
    if (!scrollTo) return
    // 연결 카드는 상태를 읽은 뒤에 그려지므로 한 번 더 기다린다
    const go = () => document.getElementById(scrollTo)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    go()
    const timer = setTimeout(go, 300)
    setScrollTo(null)
    return () => clearTimeout(timer)
  }, [scrollTo, category])

  const catLabel = t(CATEGORIES.find((c) => c.id === shown)!.labelKey)
  return (
    // 저장 상태는 머리 오른쪽에 (시안 settings head .saved). 폰 머리는 위 막대가 제목을 맡아 숨긴다 — 줄마다 "✓ 저장했어요"가 있다
    <SavedProvider>
      <Page title={t('nav.settings')} description={t('v3set.desc')} actions={<SavedStatus />} isPhoneHeadHidden>
        <div className="grid grid-cols-1 items-start gap-4 @min-[900px]/page:grid-cols-[200px_minmax(0,1fr)] @min-[900px]/page:gap-6">
          <nav aria-label={t('v3set.catNav')} className="sticky top-(--page-head-h) hidden flex-col gap-1 rounded-(--r-card) bg-(--surface) p-2 shadow-(--shadow-card) @min-[900px]/page:flex">
            {cats.map(({ id, labelKey, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => pick(id)}
                aria-current={shown === id ? 'page' : undefined}
                className={cn('focus-ring flex min-h-11 items-center gap-2 rounded-(--r-pill) px-3 text-left text-sm font-semibold hover:bg-(--fill)', shown === id && 'bg-(--fill) font-bold')}
              >
                <Icon className="size-[18px] shrink-0" />
                {t(labelKey)}
              </button>
            ))}
          </nav>
          <div className="flex min-w-0 flex-col gap-4">
            {/* 좁은 창·폰: 가로로 밀어 보는 칩 줄 (넘치면 끝이 흐려진다) */}
            <div className="-mx-1 overflow-x-auto px-1 py-1 [mask-image:linear-gradient(to_right,transparent,#000_8px,#000_calc(100%-24px),transparent)] [scrollbar-width:none] @min-[900px]/page:hidden [&::-webkit-scrollbar]:hidden" role="group" aria-label={t('v3set.catNav')}>
              <div className="flex w-max gap-2 pr-6">
                {cats.map(({ id, labelKey }) => (
                  <Chip key={id} selected={shown === id} onClick={() => pick(id)}>
                    {t(labelKey)}
                  </Chip>
                ))}
              </div>
            </div>
            <h2 className="m-0 text-lg leading-[26px] font-bold">{catLabel}</h2>
            <CardGrid>
              <CategoryBody category={shown} isAdvOpen={isAdvOpen} onAdvOpenChange={setIsAdvOpen} />
            </CardGrid>
          </div>
        </div>
      </Page>
    </SavedProvider>
  )
}
