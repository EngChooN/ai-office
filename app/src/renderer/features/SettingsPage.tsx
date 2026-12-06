import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  BriefcaseIcon,
  CalendarDaysIcon,
  CameraIcon,
  ChevronRightIcon,
  ClockIcon,
  FlagIcon,
  GlobeIcon,
  HeartIcon,
  InfoIcon,
  LeafIcon,
  LinkIcon,
  ListChecksIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  MoonIcon,
  NewspaperIcon,
  PackageIcon,
  PaletteIcon,
  PanelTopIcon,
  PowerIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SproutIcon,
  SunIcon,
  SunMoonIcon,
  TerminalIcon,
  UserRoundIcon,
  WrenchIcon,
  ZapIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { HAS_DESK_PET, IS_WINDOWS, trayPlace } from '@/lib/platform'
import { notifiableVersion, updateActions, useUpdateStore } from '@/lib/update'
import { PcOnlyState } from '@/components/pc-only-state'
import { IS_REMOTE_SCREEN } from '@/shell'
import { ConnectCards } from './connect/ConnectSection'
import { FOLD_SECTIONS, SECTION_ID, SIMPLE_SECTIONS } from './settingsSections'
import { QuickApprovalToggle } from './QuickChat'
import { InternalAiRow, PROVIDER_SECTION_ID, PROVIDERS, ProviderAccountRows, ProviderBadges, useProviders } from './ProviderCards'
import { COMPANY_LEVELS, type DayNight, type EquipmentMcp, type HooksStatus, type RemoteStatus, type ThemeId } from '@shared/types'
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
import { FoldProvider, FoldRow, Hint, More, SavedProvider, SavedStatus, SetFoot, SetGroup, SetRow, SwitchRow, useMarkSaved, useSaveSetting, type RowIconDef } from './settingsKit'
import { APP_VERSION } from '@/lib/changelog'
import { LANG_NAMES, LANGS, t, type LangSetting, type TKey } from '@shared/i18n'

// 설정 (E안 '간단히 | 모두 보기', 대표 결정 12-06 — docs/design-refresh/renewal/settings/mockup-e.html, dev-reference §40).
// 위: 제목 '설정' + 머리 버튼(업데이트 소식 · 간단히|모두 보기) → '지금 상태' 한 줄 → 한 열 목록(분류는 묶음 제목만).
// 처음엔 '간단히'(꼭 필요한 10개 안팎), '모두 보기'엔 모든 설정이 한 번씩. 고른 보기는 기억한다.
// 상세가 긴 칸(자동 승인·연결 방식·바탕화면 비서 등)은 '›' 접는 줄 아래에 펼친다. 바꾸면 그 줄에 "✓ 저장했어요 · 14:20".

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

/** 줄 앞 색 아이콘 (시안 E .c-* 색) */
const BLUE = '#3478F6'
const INDIGO = '#5E5CE6'
const GRAY = '#8E8E93'
const GREEN = '#30B158'
const ORANGE = '#FF9500'
const TEAL = '#30A9C9'
const PINK = '#F2577A'
const PURPLE = '#AF52DE'
const DARK = '#3A3A3C'
const ic = (Icon: RowIconDef['Icon'], color: string): RowIconDef => ({ Icon, color })

type SettingsView = 'simple' | 'all'
const VIEW_KEY = 'ai-office.settingsView'
const readView = (): SettingsView => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'all' ? 'all' : 'simple'
  } catch {
    return 'simple'
  }
}

/** 다른 화면에서 설정의 특정 칸을 열 때 — '간단히'에 없는 칸이면 '모두 보기'로 바꾸고, 접는 줄이면 펼친 뒤 스크롤한다 (설정 화면이 열려 있지 않으면 다음에 열릴 때) */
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
function DevPreviewRows() {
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
      <SetRow icon={ic(WrenchIcon, DARK)} label={t('v3set.e.levelPreview.label')} desc={t('settingsPage.levelPreview.desc', { level: company.level })}>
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
      <SetRow
        icon={ic(WrenchIcon, DARK)}
        label={t('v3set.e.ixPreview.label')}
        desc={t('settingsPage.ixPreview.desc')}
        after={
          <div className="flex flex-wrap gap-2">
            {IX_PREVIEWS.map((kind) => (
              <Button key={kind} size="sm" variant="outline" onClick={() => run(kind)}>
                {t(`settingsPage.ixPreview.${kind}`)}
              </Button>
            ))}
            {isMissing && <Hint className="basis-full">{t('settingsPage.ixPreview.missing')}</Hint>}
          </div>
        }
      />
    </>
  )
}

// ── 화면 ──

function LanguageRow() {
  const language = useOffice((s) => s.settings.language)
  const save = useSaveSetting()
  return (
    <SetRow rowKey="language" icon={ic(GlobeIcon, BLUE)} label={t('settings.language.title')} desc={t('v3set.e.language.desc')}>
      <NativeSelect value={language} onChange={(e) => save('language', { language: e.target.value as LangSetting })} aria-label={t('settings.language.label')}>
        <option value="auto">{t('settings.language.auto')}</option>
        {LANGS.map((l) => (
          <option key={l} value={l}>
            {LANG_NAMES[l]}
          </option>
        ))}
      </NativeSelect>
    </SetRow>
  )
}

function UiModeRow() {
  const uiMode = useOffice((s) => s.settings.uiMode)
  const save = useSaveSetting()
  // 화면 모드는 휴대폰에서도 바꾼다 — PC 설정 하나를 같이 쓴다 (main/remoteGuard.ts)
  return (
    <SetRow rowKey="uiMode" icon={ic(MoonIcon, INDIGO)} label={t('settingsPage.uiMode.title')} desc={IS_REMOTE_SCREEN ? t('settingsPage.uiMode.sharedWithPc') : t('v3set.e.uiMode.desc')}>
      <Segmented aria-label={t('settingsPage.uiMode.title')} value={uiMode} onValueChange={(v) => save('uiMode', { uiMode: v })} options={UI_MODES.map((m) => ({ value: m.value, label: t(m.labelKey) }))} />
    </SetRow>
  )
}

function WorkModeRow() {
  const isWorkMode = useOffice((s) => s.settings.isWorkMode)
  const save = useSaveSetting()
  return <SwitchRow id={SECTION_ID.workMode} rowKey="isWorkMode" icon={ic(BriefcaseIcon, GRAY)} label={t('settingsPage.workMode.title')} desc={t('v3set.e.workMode.desc')} checked={isWorkMode} onChange={(v) => save('isWorkMode', { isWorkMode: v })} />
}

const screenRows = (
  <>
    <LanguageRow />
    <UiModeRow />
    <WorkModeRow />
  </>
)

// ── AI ──

function ProvidersFold() {
  return (
    <FoldRow id={PROVIDER_SECTION_ID} icon={ic(SparklesIcon, DARK)} label={t('provider.section.title')} desc={t('v3set.e.ai.desc')} value={<ProviderBadges />}>
      <ProviderAccountRows />
    </FoldRow>
  )
}

function ReportStyleRow() {
  const reportStyle = useOffice((s) => s.settings.reportStyle)
  const save = useSaveSetting()
  return (
    <SetRow rowKey="reportStyle" icon={ic(MessageSquareTextIcon, TEAL)} label={t('settingsPage.reportStyle.title')} desc={t('v3set.e.reportStyle.desc')}>
      <Segmented
        aria-label={t('settingsPage.reportStyle.title')}
        value={reportStyle ?? 'easy'}
        onValueChange={(v) => save('reportStyle', { reportStyle: v })}
        options={[
          { value: 'easy', label: t('v3set.reportStyle.easy') },
          { value: 'expert', label: t('v3set.reportStyle.expert') },
        ]}
      />
    </SetRow>
  )
}

/** 자리 비울 때 자동 승인: 지금 값(꺼짐·켜짐·완전 자율·매일 시간대) + › 상세(시간·완전 자율·자세히) */
function AutoApproveFold() {
  const auto = useOffice((s) => s.autoApprove)
  const { config, isActive } = auto
  const value = config.isFull && isActive ? t('v3set.e.auto.full') : isActive ? t('v3set.e.auto.on') : config.mode === 'daily' ? t('v3set.e.auto.daily', { start: config.start, end: config.end }) : t('v3set.e.auto.off')
  return (
    <FoldRow id={AUTO_APPROVE_SECTION_ID} icon={ic(ShieldCheckIcon, ORANGE)} label={t('v3set.card.auto')} desc={t('v3set.e.auto.desc')} value={value}>
      <div className="px-4 py-3">
        <Hint className="mb-2">{t('v3set.card.autoDesc')}</Hint>
        <AutoApproveSection />
      </div>
    </FoldRow>
  )
}

function SecretaryRows() {
  const settings = useOffice((s) => s.settings)
  const save = useSaveSetting()
  return (
    <>
      <SwitchRow
        rowKey="isSecretaryBriefOn"
        icon={ic(SunIcon, ORANGE)}
        label={t('settingsPage.secretaryBrief.title')}
        desc={t('v3set.e.brief.desc')}
        checked={settings.isSecretaryBriefOn}
        onChange={(v) => save('isSecretaryBriefOn', { isSecretaryBriefOn: v })}
        after={<More><p>{t('settingsPage.secretaryBrief.desc')}</p></More>}
      />
      <SwitchRow rowKey="isSecretaryWebOn" icon={ic(SearchIcon, BLUE)} label={t('v3set.web.label')} desc={t('v3set.e.web.desc')} checked={settings.isSecretaryWebOn} onChange={(v) => save('isSecretaryWebOn', { isSecretaryWebOn: v })} />
    </>
  )
}

/** 연결한 서비스 이름 몇 개만 줄에 ('노션·슬랙 2개 연결됨') — 더 많으면 '외 n' */
const SERVICE_NAMES_SHOWN = 2

/**
 * 연결한 서비스: '노션·슬랙 2개 연결됨 [관리]'.
 * 관리 창은 매뉴얼·지식 쪽 ToolListDialog (직원별 켜고 끄기는 직원 도구 탭). 개수는 그 창과 같은 목록(앱 기본 장비 빼고)
 */
function ConnectedServicesRow() {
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
        ? t('v3set.e.services.desc')
        : names.length === 0
        ? t('v3set.tools.none')
        : t('v3set.tools.count', { names: names.slice(0, SERVICE_NAMES_SHOWN).join(', ') + (names.length > SERVICE_NAMES_SHOWN ? ` ${t('v3set.tools.more', { n: names.length - SERVICE_NAMES_SHOWN })}` : ''), n: names.length })
  return (
    <SetRow icon={ic(LinkIcon, PURPLE)} label={t('v3set.tools.label')} desc={label}>
      <Button size="sm" variant="outline" onClick={() => setIsToolsOpen(true)}>
        {t('v3set.tools.manage')}
      </Button>
      <ToolListDialog open={isToolsOpen} onOpenChange={setIsToolsOpen} />
    </SetRow>
  )
}

// ── 직원 일하는 방식 ──

function ApprovalRulesFold() {
  return (
    <FoldRow id="settings-approval-rules" icon={ic(ListChecksIcon, ORANGE)} label={t('rule.title')} desc={t('v3set.e.rules.desc')}>
      <div className="px-4 py-3">
        <Hint className="mb-2">{t('rule.desc')}</Hint>
        <ApprovalRulesList />
      </div>
    </FoldRow>
  )
}

function CaptureRow() {
  const isStaffCaptureOn = useOffice((s) => s.settings.isStaffCaptureOn)
  const save = useSaveSetting()
  const more = <More><p>{t('v3set.capture.desc')}</p></More>
  // 화면 찍기 허용은 PC에서만 (PC가 휴대폰에서 온 값을 버린다)
  if (IS_REMOTE_SCREEN)
    return (
      <SetRow icon={ic(CameraIcon, PINK)} label={t('v3set.e.capture.label')} desc={t('v3set.e.capture.desc')} after={more}>
        <PcOnlyState isOn={isStaffCaptureOn} />
      </SetRow>
    )
  return <SwitchRow rowKey="isStaffCaptureOn" icon={ic(CameraIcon, PINK)} label={t('v3set.e.capture.label')} desc={t('v3set.e.capture.desc')} checked={isStaffCaptureOn} onChange={(v) => save('isStaffCaptureOn', { isStaffCaptureOn: v })} after={more} />
}

function WorkHoursFold() {
  const workHours = useOffice((s) => s.settings.workHours)
  const save = useSaveSetting()
  const markSaved = useMarkSaved()
  const setWorkHours = (patch: Partial<typeof workHours>) => save('workHours', { workHours: { ...workHours, ...patch } })
  return (
    <FoldRow id={SECTION_ID.workHours} icon={ic(ClockIcon, GREEN)} label={t('settingsPage.workHours.title')} desc={t('v3set.e.workHours.desc')} value={workHours.isEnabled ? `${workHours.start}~${workHours.end}` : t('v3set.e.off')}>
      <SwitchRow rowKey="workHoursOn" label={t('v3set.workHours.label')} desc={t('settingsPage.workHours.desc')} checked={workHours.isEnabled} onChange={(v) => void markSaved('workHoursOn', () => window.office.updateSettings({ workHours: { ...workHours, isEnabled: v } }))} />
      <SetRow rowKey="workHours" label={t('v3set.workHours.time')} isDisabled={!workHours.isEnabled}>
        <Input type="time" value={workHours.start} onChange={(e) => e.target.value && setWorkHours({ start: e.target.value })} className="w-32" disabled={!workHours.isEnabled} aria-label={t('v3set.workHours.start')} />
        <span className="text-muted-foreground">~</span>
        <Input type="time" value={workHours.end} onChange={(e) => e.target.value && setWorkHours({ end: e.target.value })} className="w-32" disabled={!workHours.isEnabled} aria-label={t('v3set.workHours.end')} />
      </SetRow>
    </FoldRow>
  )
}

function SaverRow() {
  const tokenSaverMode = useOffice((s) => s.settings.tokenSaverMode)
  const save = useSaveSetting()
  return (
    <SwitchRow
      rowKey="tokenSaverMode"
      icon={ic(LeafIcon, GREEN)}
      label={t('v3set.saver.label')}
      desc={t('v3set.e.saver.desc')}
      checked={tokenSaverMode === true}
      onChange={(v) => save('tokenSaverMode', { tokenSaverMode: v })}
      after={
        <More>
          <p>{t('v3set.saver.desc')}</p>
          <p>{t('settingsPage.tokenSaver.desc')}</p>
        </More>
      }
    />
  )
}

/** 빠른 대화 시작 창의 '파일 고칠 때' 기본값 (휴대폰은 1차에서 빠른 대화가 없다) */
function QuickApprovalRow() {
  const quickApproval = useOffice((s) => s.settings.quickApproval)
  const save = useSaveSetting()
  if (IS_REMOTE_SCREEN) return null
  return (
    <SetRow rowKey="quickApproval" icon={ic(ZapIcon, BLUE)} label={t('v3set.e.quick.label')} desc={t('quick.settings.desc')}>
      <QuickApprovalToggle value={quickApproval ?? 'ask'} onChange={(v) => save('quickApproval', { quickApproval: v })} />
    </SetRow>
  )
}

// ── 사무실 (업무 모드에선 묶음째 숨김) ──

function OfficeRows() {
  const settings = useOffice((s) => s.settings)
  const setView = useOffice((s) => s.setView)
  const setDecorating = useOffice((s) => s.setDecorating)
  const save = useSaveSetting()
  return (
    <>
      <SetRow rowKey="theme" icon={ic(PaletteIcon, PINK)} label={t('v3set.theme.label')}>
        <Segmented aria-label={t('v3set.theme.label')} className="flex-wrap rounded-(--r-in)" value={settings.theme} onValueChange={(theme) => save('theme', { theme })} options={THEMES.map((x) => ({ value: x.value, label: t(x.labelKey) }))} />
      </SetRow>
      <SetRow rowKey="dayNight" icon={ic(SunMoonIcon, INDIGO)} label={t('settingsPage.dayNight.title')}>
        <NativeSelect value={settings.dayNight} onChange={(e) => save('dayNight', { dayNight: e.target.value as DayNight })} aria-label={t('settingsPage.dayNight.title')} className="max-w-full">
          {DAY_NIGHT.map((d) => (
            <option key={d.value} value={d.value}>
              {t(d.labelKey)}
            </option>
          ))}
        </NativeSelect>
      </SetRow>
      <SetRow rowKey="plants" icon={ic(SproutIcon, GREEN)} label={t('v3set.plants.label')}>
        <RangeInput min={0} max={MAX_PLANTS} value={settings.plants} onChange={(plants) => save('plants', { plants })} label={t('v3set.plants.label')} valueText={t('v3set.plants.n', { n: settings.plants })} />
      </SetRow>
      <SwitchRow rowKey="isChatterOn" icon={ic(MessageCircleIcon, TEAL)} label={t('settingsPage.chatter.title')} desc={t('v3set.chatter.desc')} checked={settings.isChatterOn} onChange={(v) => save('isChatterOn', { isChatterOn: v })} />
      {/* '배치 처음으로'는 지금 사무실에 효과가 없어 뺐다(dev-reference §6-4) — 꾸미기의 '전부 치우기'로 안내 */}
      {!IS_REMOTE_SCREEN && (
        <SetRow icon={ic(PackageIcon, GRAY)} label={t('v3set.layout.label')} desc={t('v3set.e.layout.desc')}>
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
      )}
      <FoldRow id="settings-demo-day" icon={ic(CalendarDaysIcon, ORANGE)} label={t('gallery.demo.title')} desc={t('v3set.e.demo.desc')} value={settings.demoDay.isEnabled ? t('v3set.e.on') : t('v3set.e.off')}>
        <div className="phone:[&_*]:text-base px-4 py-3">
          <Hint className="mb-2">{t('v2results.demoSettingsDesc')}</Hint>
          <DemoDaySettings />
        </div>
      </FoldRow>
    </>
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

// ── 이 컴퓨터 (PC 데스크톱 기능이라 휴대폰·원격 화면에선 숨긴다. 로그인 켜기는 설치본만 등록된다) ──

function LoginRow() {
  const launchAtLogin = useOffice((s) => s.settings.launchAtLogin)
  const save = useSaveSetting()
  return <SwitchRow rowKey="launchAtLogin" icon={ic(PowerIcon, GREEN)} label={t('v3set.login.label')} desc={t('v3set.e.login.desc')} checked={launchAtLogin} onChange={(v) => save('launchAtLogin', { launchAtLogin: v })} />
}

function TrayRow() {
  const isTrayOn = useOffice((s) => s.settings.isTrayOn)
  const save = useSaveSetting()
  return <SwitchRow id={SECTION_ID.tray} rowKey="isTrayOn" icon={ic(PanelTopIcon, GRAY)} label={t('v3set.tray.label', { place: trayPlace() })} desc={t('v3set.e.tray.desc', { place: trayPlace() })} checked={isTrayOn} onChange={(v) => save('isTrayOn', { isTrayOn: v })} />
}

/** 바탕화면 비서: 켜기 + 미리 보기 + 크기·투명도를 › 상세 한 곳에 */
function DeskPetFold() {
  const settings = useOffice((s) => s.settings)
  const save = useSaveSetting()
  if (!HAS_DESK_PET) return null
  return (
    <FoldRow id={SECTION_ID.deskPet} icon={ic(UserRoundIcon, PURPLE)} label={t('v3set.pet.label')} desc={t('v3set.e.pet.desc')} value={settings.isDeskPetOn ? t('v3set.e.on') : t('v3set.e.off')}>
      <SwitchRow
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
      <SetRow rowKey="deskPetSize" label={t('deskPet.size')} desc={t('deskPet.settingHint')}>
        <RangeInput min={PET_SIZE_RANGE.min} max={PET_SIZE_RANGE.max} step={PET_SIZE_RANGE.step} value={petSize(settings.deskPetSize)} onChange={(v) => save('deskPetSize', { deskPetSize: v })} label={t('deskPet.size')} valueText={`${petSize(settings.deskPetSize)}px`} />
      </SetRow>
      <SetRow rowKey="deskPetOpacity" label={t('deskPet.opacity')}>
        <RangeInput min={PET_OPACITY_RANGE.min} max={PET_OPACITY_RANGE.max} step={PET_OPACITY_RANGE.step} value={petOpacity(settings.deskPetOpacity)} onChange={(v) => save('deskPetOpacity', { deskPetOpacity: v })} label={t('deskPet.opacity')} valueText={`${petOpacity(settings.deskPetOpacity)}%`} />
      </SetRow>
    </FoldRow>
  )
}

// ── 연결 › 앱 밖에서 일하는 직원 (이 PC의 다른 프로그램에서 일하는 AI — 다른 PC와는 상관없다) ──

function OutsideStaffRows() {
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
  const more = (
    <More>
      <p>{t('v3set.e.outsideNote')}</p>
      <p>{t('settingsPage.hooks.desc')}</p>
      <p>{t('settingsPage.hooks.detail')}</p>
      <p>{t('settingsPage.askHook.detail')}</p>
      {IS_WINDOWS && <p>{t('settingsPage.notOnWindows')}</p>}
    </More>
  )
  const notifyIcon = ic(TerminalIcon, DARK)
  if (IS_REMOTE_SCREEN)
    return (
      <>
        <SetRow id={SECTION_ID.hooks} icon={notifyIcon} label={t('v3set.outside.notify')} desc={t('v3set.e.notify.desc')}>
          <PcOnlyState isOn={hooks?.installed} />
        </SetRow>
        <SetRow icon={notifyIcon} label={t('v3set.outside.ask')} desc={t('v3set.e.ask.desc')} after={more}>
          <PcOnlyState isOn={hooks?.isAskInstalled} />
        </SetRow>
      </>
    )
  return (
    <>
      <SwitchRow id={SECTION_ID.hooks} rowKey="hooks" icon={notifyIcon} label={t('v3set.outside.notify')} desc={t('v3set.e.notify.desc')} checked={!!hooks?.installed} disabled={!hooks || isBusy} onChange={(v) => toggle('hooks', v)} />
      <SwitchRow rowKey="askHook" icon={notifyIcon} label={t('v3set.outside.ask')} desc={t('v3set.e.ask.desc')} checked={!!hooks?.isAskInstalled} disabled={!hooks || isBusy} onChange={(v) => toggle('askHook', v)} after={more} />
    </>
  )
}

// ── 앱 정보 ──

/** 처음 안내 다시 보기: 처음 안내 · 나머지 화면 둘러보기 · 연습 · 힌트 (처음 안내·연습은 PC에서만 — 휴대폰·원격 화면은 둘러보기·힌트만) */
function GuideFold() {
  const isWorkMode = useOffice((s) => s.settings.isWorkMode)
  const requestTour = useOffice((s) => s.requestTour)
  const requestPractice = useOffice((s) => s.requestPractice)
  const hasPractice = useOffice((s) => Boolean(s.tutorial?.hasPractice))
  const update = (patch: Parameters<typeof window.office.updateSettings>[0]) => void window.office.updateSettings(patch)
  return (
    <FoldRow id="settings-guide" icon={ic(FlagIcon, BLUE)} label={t('settingsPage.guide.onboarding')} desc={t('v3set.e.guide.desc')}>
      <SetFoot>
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
    </FoldRow>
  )
}

/** 의견·후원은 휴대폰·원격 화면에도 (대표 결정 12-06). 원격은 PC 오류 기록을 못 읽어 확인 창 없이 바로 피드백 페이지로 */
function FeedbackFold() {
  return (
    <FoldRow id="settings-feedback" icon={ic(HeartIcon, PINK)} label={t('v3set.e.feedback.label')}>
      <SetFoot>
        <span className="phone:text-base contents [&>button]:min-h-10 [&>button]:text-[13px] [&>button]:font-semibold phone:[&>button]:min-h-12 phone:[&>button]:text-base">
          <FeedbackButton />
          <DonateButton />
        </span>
      </SetFoot>
    </FoldRow>
  )
}

const versionRow = <AppVersionRow id={SECTION_ID.version} icon={ic(InfoIcon, GRAY)} />

// ── 지금 상태 한 줄 ──

/** 휴대폰 연결 켜짐 여부만 가볍게 (연결 묶음의 자세한 상태는 ConnectCards가 따로 읽는다) */
function useRemoteOn(): boolean | null {
  const [status, setStatus] = useState<RemoteStatus | null>(null)
  useEffect(() => {
    void window.office.remoteStatus().then(setStatus)
    return window.office.onRemoteStatus(setStatus)
  }, [])
  return status ? status.isEnabled : null
}

function StatusChip({ isOn, label, onClick }: { isOn: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring phone:h-[30px] phone:text-[13px] inline-flex h-[34px] shrink-0 items-center gap-[7px] rounded-full bg-(--surface) pr-2.5 pl-3 text-sm whitespace-nowrap shadow-(--shadow-card) hover:bg-(--fill)"
    >
      <i aria-hidden className={cn('size-2 rounded-full', isOn ? 'bg-[#34C759]' : 'bg-[#AEAEB2]')} />
      {label}
      <ChevronRightIcon aria-hidden className="phone:hidden size-3.5 text-(--text-3)" />
    </button>
  )
}

/** 맨 위 '지금 상태' (시안 E .status): AI 연결 수 · 자동 승인 · 업무 모드 · 휴대폰 · 버전. 누르면 그 설정으로 */
function StatusLine({ view, onGo }: { view: SettingsView; onGo: (id: string) => void }) {
  const { status: providers } = useProviders()
  const auto = useOffice((s) => s.autoApprove)
  const isAutoOn = auto.isActive
  const isWorkMode = useOffice((s) => s.settings.isWorkMode)
  const isRemoteOn = useRemoteOn()
  const update = useUpdateStore((s) => s.status)
  const aiN = providers ? PROVIDERS.filter((p) => providers[p].state === 'ready').length : null
  const newVersion = notifiableVersion(update)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground phone:hidden mr-0.5 text-[13px] font-semibold">{t('v3set.e.status')}</span>
      <StatusChip isOn={!!aiN} label={aiN === null ? t('v3set.e.st.aiChecking') : aiN > 0 ? t('v3set.e.st.ai', { n: aiN }) : t('v3set.e.st.aiNone')} onClick={() => onGo(PROVIDER_SECTION_ID)} />
      <StatusChip isOn={isAutoOn} label={isAutoOn ? t('v3set.e.st.autoOn') : auto.config.mode === 'daily' ? t('v3set.e.st.autoDaily', { start: auto.config.start, end: auto.config.end }) : t('v3set.e.st.autoOff')} onClick={() => onGo(AUTO_APPROVE_SECTION_ID)} />
      <StatusChip isOn={isWorkMode} label={isWorkMode ? t('v3set.e.st.workOn') : t('v3set.e.st.workOff')} onClick={() => onGo(SECTION_ID.workMode)} />
      {isRemoteOn !== null && <StatusChip isOn={isRemoteOn} label={isRemoteOn ? t('v3set.e.st.phoneOn') : t('v3set.e.st.phoneOff')} onClick={() => onGo(view === 'simple' ? SECTION_ID.phone : SECTION_ID.remote)} />}
      <StatusChip
        isOn={!!update && update.state !== 'failed'}
        label={newVersion ? t('v3set.e.st.newVersion', { version: newVersion }) : update?.state === 'upToDate' ? t('v3set.e.st.latest') : t('v3set.e.st.version', { version: update?.current ?? APP_VERSION })}
        onClick={() => onGo(SECTION_ID.version)}
      />
    </div>
  )
}

/** 머리 막대 '업데이트 소식' (버튼만 유리 — .page-actions). 새 버전이 있으면 배지 + 안내 창 */
function UpdatesButton() {
  const setView = useOffice((s) => s.setView)
  const newVersion = notifiableVersion(useUpdateStore((s) => s.status))
  return (
    <Button
      variant="outline"
      data-tour="nav-updates"
      onClick={() => {
        setView('updates')
        // 새 버전이 있으면 안내 창을 다시 연다 (옛 '업데이트 소식' 탭과 같게)
        if (newVersion) updateActions.openNotice()
      }}
    >
      <NewspaperIcon />
      {t('nav.updates')}
      {newVersion && (
        <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs leading-5 font-bold" title={t('update.badge', { version: newVersion })}>
          {t('update.badgeShort')}
        </span>
      )}
    </Button>
  )
}

// ── 두 보기 ──

function SimpleList({ onShowAll }: { onShowAll: () => void }) {
  return (
    <>
      <SetGroup title={t('v3set.e.group.screen')}>{screenRows}</SetGroup>
      <SetGroup title={t('v3set.e.group.ai')}>
        <ProvidersFold />
        <ReportStyleRow />
        <AutoApproveFold />
      </SetGroup>
      <SetGroup title={IS_REMOTE_SCREEN ? t('v3set.e.group.connect') : t('v3set.e.group.computerPhone')}>
        {!IS_REMOTE_SCREEN && (
          <>
            <LoginRow />
            <TrayRow />
          </>
        )}
        <ConnectCards part="simple" />
      </SetGroup>
      <SetGroup title={t('v3set.e.group.appInfo')}>{versionRow}</SetGroup>
      <div className="phone:flex-col phone:items-start flex items-center gap-3 rounded-(--r-card) border border-dashed border-(--line-strong,rgba(60,60,67,.25)) px-[18px] py-3">
        <p className="text-muted-foreground phone:text-base m-0 min-w-0 flex-1 text-sm">{t('v3set.e.more')}</p>
        <Button size="sm" variant="secondary" onClick={onShowAll}>
          {t('v3set.e.all')}
        </Button>
      </div>
    </>
  )
}

function AllList() {
  const isWorkMode = useOffice((s) => s.settings.isWorkMode)
  return (
    <>
      <SetGroup title={t('v3set.e.group.screen')}>{screenRows}</SetGroup>
      <SetGroup title={t('v3set.e.group.aiAll')}>
        <ProvidersFold />
        <ReportStyleRow />
        <SecretaryRows />
        <InternalAiRow icon={ic(SparklesIcon, DARK)} />
        <ConnectedServicesRow />
      </SetGroup>
      <SetGroup title={t('v3set.e.group.work')}>
        <AutoApproveFold />
        <ApprovalRulesFold />
        <CaptureRow />
        <WorkHoursFold />
        <SaverRow />
        <QuickApprovalRow />
      </SetGroup>
      {/* 업무 모드에서는 사무실 묶음을 숨긴다 (시안 cat-office) */}
      {!isWorkMode && (
        <SetGroup title={t('v3set.e.group.office')} note={t('v3set.e.officeNote')}>
          <OfficeRows />
        </SetGroup>
      )}
      {!IS_REMOTE_SCREEN && (
        <SetGroup title={t('v3set.e.group.computer')}>
          <LoginRow />
          <TrayRow />
          <DeskPetFold />
        </SetGroup>
      )}
      <ConnectCards part="all" outsideRows={<OutsideStaffRows />} />
      <SetGroup title={t('v3set.e.group.appInfo')}>
        {versionRow}
        <GuideFold />
        <FeedbackFold />
      </SetGroup>
      {IS_DEV_BUILD && (
        <SetGroup title={t('v3set.e.group.dev')} note={t('v3set.e.devNote')}>
          <DevPreviewRows />
        </SetGroup>
      )}
    </>
  )
}

/** 설정: 머리(업데이트 소식 · 간단히|모두 보기) → 지금 상태 → 고른 보기의 한 열 목록 */
export function SettingsPage() {
  const [view, setView] = useState<SettingsView>(readView)
  const [openFolds, setOpenFolds] = useState<ReadonlySet<string>>(() => new Set())
  const [scrollTo, setScrollTo] = useState<string | null>(null)
  const pick = (v: SettingsView) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // 저장소를 못 쓰면 이번에만
    }
  }
  const setFold = useCallback((id: string, isOpen: boolean) => {
    setOpenFolds((s) => {
      const next = new Set(s)
      if (isOpen) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  // 바로가기·지금 상태: '간단히'에 없는 칸이면 '모두 보기'로 바꾸고(고른 보기 기억은 그대로 — 사용자가 직접 고른 보기만 기억), 접는 줄이면 펼친 뒤 스크롤
  const go = useCallback(
    (id: string) => {
      if (!SIMPLE_SECTIONS.has(id)) setView('all')
      if (FOLD_SECTIONS.has(id)) setFold(id, true)
      setScrollTo(id)
    },
    [setFold],
  )

  useEffect(() => {
    const take = () => {
      if (!pendingSection) return
      const id = pendingSection
      pendingSection = null
      go(id)
    }
    take()
    sectionListeners.add(take)
    return () => void sectionListeners.delete(take)
  }, [go])
  useEffect(() => {
    if (!scrollTo) return
    // 연결 줄은 상태를 읽은 뒤에 그려진다 — 칸이 생길 때까지 0.1초마다 찾고(최대 3초), 찾으면 스크롤 + 위 칸이 늦게 그려져 밀린 만큼 0.4초 뒤 한 번 더
    let tries = 0
    let timer = 0
    const find = () => {
      const el = document.getElementById(scrollTo)
      if (el) {
        el.scrollIntoView({ block: 'start', behavior: 'smooth' })
        timer = window.setTimeout(() => {
          document.getElementById(scrollTo)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
          setScrollTo(null)
        }, 400)
      } else if (++tries < 30) timer = window.setTimeout(find, 100)
      else setScrollTo(null)
    }
    timer = window.setTimeout(find, 0)
    return () => clearTimeout(timer)
  }, [scrollTo])

  const viewSwitch: ReactNode = (
    <Segmented
      aria-label={t('v3set.e.viewSwitch')}
      className="phone:w-full"
      itemClassName="phone:flex-1"
      value={view}
      onValueChange={pick}
      options={[
        { value: 'simple', label: t('v3set.e.simple') },
        { value: 'all', label: t('v3set.e.all') },
      ]}
    />
  )
  return (
    // 저장 상태는 제목 아래 설명 끝에 (시안 E .sub). 폰은 위 막대가 제목을 맡고, 줄마다 "✓ 저장했어요"가 있다
    <SavedProvider>
      <FoldProvider open={openFolds} setOpen={setFold}>
        <Page
          title={t('navGroup.config')}
          description={
            <>
              {t('v3set.desc')} · <SavedStatus />
            </>
          }
          actions={
            <>
              <UpdatesButton />
              {viewSwitch}
            </>
          }
        >
          <div className="mx-auto flex w-full max-w-[780px] flex-col gap-4">
            <StatusLine view={view} onGo={go} />
            {view === 'simple' ? <SimpleList onShowAll={() => pick('all')} /> : <AllList />}
          </div>
        </Page>
      </FoldProvider>
    </SavedProvider>
  )
}
