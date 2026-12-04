import { Fragment, memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { HelpersBar } from '@/components/helper-badge'
import { BookOpenIcon, BriefcaseIcon, CalendarClockIcon, CircleStopIcon, DownloadIcon, EllipsisIcon, FolderIcon, InfoIcon, PaperclipIcon, PlusIcon, SendIcon, SquareTerminalIcon, TrophyIcon, UserMinusIcon, XIcon, ZapIcon } from 'lucide-react'
import { NativeSelect } from '@/components/ui/select'
import { AttachButton, AttachmentView, DraftAttachments, useDraftAttachments } from '@/components/attachments'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ifUnchanged, keepNewer, useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { useShallow } from 'zustand/react/shallow'
import { handleComposerKey, NEWLINE_HINT, SEND_HINT, STOP_HINT } from '@/lib/composerKeys'
import { useOffice, useWorkMode } from '@/store'
import { DEFAULT_LOG_FONT_SIZE, LOG_FONT_SIZES, logFontStep, sanitizeLogFont } from '@/lib/logFont'
import { newStaffApprovalMode, ROLE_PRESETS, type AiProvider, type ApprovalMode, type LogEntry, type LogType, type ModelChoice, type Staff } from '@shared/types'
import { ENGINE_NAME } from '@shared/engineModel'
import { AvatarEditor } from './AvatarEditor'
import { EquipCard, EquipmentTab } from './EquipmentTab'
import { RefDocsEditor } from './RefDocsEditor'
import { ReviewTab } from './ReviewTab'
import { StaffExportDialog } from './StaffExportDialog'
import { LiveMiniView } from './LiveMiniView'
import { Avatar, StatusDot } from './StaffCard'
import { ProgressLine, WaitingCards } from './ProgressLine'
import { AutonomyCheck } from './Autonomy'
import { MemoryLengthSelect } from './MemoryLength'
import { EffortSelect, FastToggle } from './TuningControls'
import { useProviders } from './ProviderCards'
import { claudeModelName, CLAUDE_MODEL_ROWS, usageDotsText } from './modelOptions'
import { folderName, formatCost, formatTokens, shortPath } from './status'
import { Markdown } from '@/components/markdown'
import { splitInstruction, type InstructionParts } from '@shared/instructionHead'
import { JumpToBottom, useStickToBottom } from '@/components/stick-to-bottom'
import { manualLabel } from '@shared/manualName'
import { commandItem, manualItem, SlashMenu, useManualLabelOf, usePersonalManuals, useSlashKeys, useStaffCommands, type SlashMode } from '@/components/slash-menu'
import { matchCommands, runsOnEnter } from '@shared/slashCommands'
import { mergeRefDocs, REF_DOCS_TOTAL } from '@shared/refDocs'
import { fmtDate, t, trOr, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { IS_REMOTE_SCREEN } from '@/shell'
import { PcOnlyState } from '@/components/pc-only-state'
import { ApprovalStatusChips } from './AutoApprove'
import { ApprovalBand } from './ApprovalBand'
import { ApprovalTab, dayLabel } from './ApprovalTab'
import { STAFF_PANEL_TAB_LABEL, type StaffPanelTab } from './navGroups'
import { useStaffRecord, type OlderState } from './useStaffRecord'
import { dayStarts } from '@shared/recordLogs'
import { DuoIcon, IconText } from '@/components/duo-icon'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'

/** Codex 프로그램 설치 안내 (OpenAI 공식 문서) */
const CODEX_INSTALL_URL = 'https://developers.openai.com/codex/cli'
const LOG_LABEL: Record<LogType, TKey> = {
  instruction: 'staffPanel.log.instruction',
  reply: 'staffPanel.log.reply',
  tool: 'staffPanel.log.tool',
  approval: 'staffPanel.log.approval',
  status: 'staffPanel.log.status',
  result: 'staffPanel.log.result',
  error: 'staffPanel.log.error',
  delegate: 'staffPanel.log.delegate',
  commit: 'staffPanel.log.commit',
}
/** "지시·보고만" 보기에서 남기는 기록 */
const CONVERSATION_TYPES = new Set<LogType>(['instruction', 'reply'])
/** 고용 직후 빈 패널에 띄우는 예시 지시 */
const EXAMPLE_ORDERS: TKey[] = ['guideHint.panel.ex1', 'guideHint.panel.ex2', 'guideHint.panel.ex3']
const CONVERSATION_ONLY_KEY = 'office:logConversationOnly'

// 기록 보기 방식은 이 기기에서만 기억하면 충분하다 (못 읽으면 전체 보기)
function readConversationOnly() {
  try {
    return localStorage.getItem(CONVERSATION_ONLY_KEY) === '1'
  } catch {
    return false
  }
}

function writeConversationOnly(isOn: boolean) {
  try {
    localStorage.setItem(CONVERSATION_ONLY_KEY, isOn ? '1' : '0')
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}

const PANEL_WIDTH_KEY = 'office:staffPanelWidth'
const DEFAULT_PANEL_WIDTH = 380
const MIN_PANEL_WIDTH = 320
const MAX_PANEL_WIDTH = 960

// 가운데 화면이 너무 좁아지지 않도록 창 폭의 70%까지만 넓힌다
function clampPanelWidth(width: number) {
  return Math.round(Math.min(Math.max(width, MIN_PANEL_WIDTH), MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, window.innerWidth * 0.7)))
}

// 패널 폭도 이 기기에서만 기억한다 (못 읽으면 기본 폭)
function readPanelWidth() {
  try {
    const saved = Number(localStorage.getItem(PANEL_WIDTH_KEY))
    return saved > 0 ? clampPanelWidth(saved) : DEFAULT_PANEL_WIDTH
  } catch {
    return DEFAULT_PANEL_WIDTH
  }
}

function writePanelWidth(width: number) {
  try {
    localStorage.setItem(PANEL_WIDTH_KEY, String(width))
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}

const LOG_FONT_KEY = 'office:logFontSize'

// 글자 크기도 이 기기에서만 기억한다 (못 읽으면 기본 크기)
function readLogFont() {
  try {
    return sanitizeLogFont(Number(localStorage.getItem(LOG_FONT_KEY)))
  } catch {
    return DEFAULT_LOG_FONT_SIZE
  }
}

function writeLogFont(size: number) {
  try {
    localStorage.setItem(LOG_FONT_KEY, String(size))
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}

const LOG_COLOR: Partial<Record<LogType, string>> = {
  instruction: 'text-primary',
  approval: 'text-status-waiting',
  result: 'text-status-working',
  error: 'text-status-error',
  delegate: 'text-accent-a',
  commit: 'text-accent-b',
}
/** 기본 모델만 번역하고 모델 이름은 그대로 */
const modelLabel = (model: Staff['model']) => (model === 'default' ? t('staffPanel.model.default') : claudeModelName(model))

/** 프로필의 모델 고르기 — Codex 직원은 Codex가 알려 준 모델 목록 (고른 모델이 목록에 없어도 남겨 둔다) */
function ModelSelect({ staff }: { staff: Staff }) {
  const isCodex = staff.provider === 'codex'
  const { status } = useProviders(isCodex)
  const codexModels = status?.codex.models ?? []
  const onChange = (e: ChangeEvent<HTMLSelectElement>) => void window.office.updateStaff(staff.id, { model: e.target.value as ModelChoice })
  if (!isCodex) {
    // Claude: 기본 → Fable → Opus → Sonnet → Haiku, 오른쪽에 사용량 점(글자), 기본 아래 구분선
    return (
      <NativeSelect value={staff.model} onChange={onChange}>
        {CLAUDE_MODEL_ROWS.map((r) => (
          <Fragment key={r.value}>
            <option value={r.value}>{r.dots ? `${modelLabel(r.value)}  ${usageDotsText(r.dots)}` : modelLabel(r.value)}</option>
            {r.value === 'default' && <hr />}
          </Fragment>
        ))}
      </NativeSelect>
    )
  }
  const options = ['default', ...codexModels, ...(staff.model === 'default' || codexModels.includes(staff.model) ? [] : [staff.model])]
  return (
    <NativeSelect value={staff.model} onChange={onChange}>
      {options.map((m) => (
        <option key={m} value={m}>
          {modelLabel(m)}
        </option>
      ))}
    </NativeSelect>
  )
}

const ENGINES: AiProvider[] = ['claude', 'codex']

/** 프로필의 엔진 고르기 — 쉬는 중이고 연결된 엔진만, 바꾸기 전에 대화가 새로 시작된다고 확인받는다 (휴대폰도 원격으로 같은 길) */
function EngineSelect({ staff }: { staff: Staff }) {
  const { status } = useProviders()
  const [note, setNote] = useState('')
  const [isChanging, setIsChanging] = useState(false)
  const isBusy = staff.status === 'working' || staff.status === 'waiting'
  // 상태를 아직 모르면 막지 않는다 (바꿀 때 PC가 다시 확인한다)
  const isReady = (p: AiProvider) => !status || status[p].state === 'ready'
  const handleChange = async (provider: AiProvider) => {
    if (!window.confirm(t('staffPanel.engine.confirm', { name: staff.name, to: ENGINE_NAME[provider] }))) return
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
      <NativeSelect value={staff.provider} disabled={isBusy || isChanging} onChange={(e) => void handleChange(e.target.value as AiProvider)}>
        {ENGINES.map((p) => (
          <option key={p} value={p} disabled={p !== staff.provider && !isReady(p)}>
            {isReady(p) ? ENGINE_NAME[p] : t('staffPanel.engine.notReady', { engine: ENGINE_NAME[p] })}
          </option>
        ))}
      </NativeSelect>
      {isBusy && <span className="text-muted-foreground text-[11px]">{t('staffPanel.engine.busyHint')}</span>}
      {note && <span className="text-muted-foreground text-[11px]">{note}</span>}
    </>
  )
}

export function StaffPanel() {
  const staff = useOffice((s) => s.staff.find((x) => x.id === s.selectedId))
  const [width, setWidth] = useState(readPanelWidth)
  if (!staff) return null
  return <PanelBody key={staff.id} staff={staff} width={width} onResize={setWidth} />
}

const logKey = (l: LogEntry) => `${l.id}-${l.ts}`

// 지시를 입력하는 동안 기록 줄이 다시 그려지지 않도록 한 줄씩 메모한다
// 긴 기록: 화면 밖 줄은 그리기·배치를 건너뛴다(content-visibility). 높이는 한 번 그려진 값을 기억하고 처음엔 두 줄쯤으로 잡는다
// 대표의 지시는 은은한 주 색 바탕 + 왼쪽 2px 선으로 보고와 구분한다 (#19 — 같은 방향으로 이어져 어디까지가 내 말인지 헷갈림). 선은 안쪽 그림자라 폭을 차지하지 않는다
// 시각·종류 칸 폭은 다른 줄과 같게 둬서 글 시작 위치가 맞는다. 좌우 정렬은 좁은 기록에서 줄이 들쭉날쭉해져 쓰지 않는다
const LogRow = memo(function LogRow({ entry: l }: { entry: LogEntry }) {
  const isInstruction = l.type === 'instruction'
  return (
    <div className={cn('flex gap-2 [contain-intrinsic-size:auto_2.5em] [content-visibility:auto]', isInstruction && 'bg-primary/5 dark:bg-primary/7 -mx-1.5 my-0.5 rounded py-1.5 pr-1.5 pl-1.5 shadow-[inset_2px_0_0_color-mix(in_srgb,var(--primary)_45%,transparent)]')}>
      <span className="text-muted-foreground w-[3.4em] shrink-0 tabular-nums">
        {fmtDate(l.ts, {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })}
      </span>
      {isInstruction ? (
        <span className="w-[2.6em] shrink-0">
          <span className="text-primary bg-primary/14 -ml-[3px] inline-block max-w-full overflow-hidden rounded px-[3px] align-top text-[10.5px] leading-4 font-semibold tracking-[-0.1px] whitespace-nowrap">{t(LOG_LABEL[l.type])}</span>
        </span>
      ) : (
        <span className={cn('w-[2.6em] shrink-0 font-medium', LOG_COLOR[l.type] ?? 'text-muted-foreground')}>{t(LOG_LABEL[l.type])}</span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {l.type === 'reply' || l.type === 'result' ? <Markdown>{l.text}</Markdown> : isInstruction ? <InstructionBody text={l.text} /> : <span className="selectable break-words whitespace-pre-wrap"><IconText text={trOr(l.textI18n, l.text)} size={13} isLeadingOnly /></span>}
        <AttachmentView attachments={l.attachments} size="sm" />
      </div>
    </div>
  )
})


/** 지시 앞머리 '[○○의 도움 요청]' 등 → 보낸 곳 칩. 매뉴얼은 '매뉴얼 · 매뉴얼 이름' */
function SourceChip({ source }: { source: NonNullable<InstructionParts['source']> }) {
  const isManual = source.kind === 'manual'
  const name = isManual ? t('staffPanel.instr.manual') : source.name
  const tail = isManual ? source.name : t(source.kind === 'help' ? 'staffPanel.instr.help' : 'staffPanel.instr.order')
  return (
    <span className="border-border bg-card text-muted-foreground inline-flex max-w-full items-center gap-1 rounded-full border py-0 pr-[7px] pl-[3px] text-[11px] leading-[18px] whitespace-nowrap">
      <span className={cn('grid size-[13px] shrink-0 place-items-center rounded-full text-[8.5px] leading-[13px] font-bold text-white dark:text-background', isManual ? 'bg-status-waiting' : 'bg-accent-a')}>
        {isManual ? <BookOpenIcon className="size-2" /> : Array.from(name)[0]}
      </span>
      <b className="text-foreground font-semibold">{name}</b>
      <span className="truncate">· {tail}</span>
    </span>
  )
}

/**
 * 지시 본문: 앞머리는 칩·굵은 제목으로, 끝의 '(끝나면 … 보고하세요)'는 작은 안내로 바꿔 보인다 (저장된 글은 그대로).
 * 4줄이 넘으면 접고 '더 보기 (N줄)'. 접힘은 화면에서만 기억한다 (새로 열면 접힘)
 */
function InstructionBody({ text }: { text: string }) {
  const parts = useMemo(() => splitInstruction(text), [text])
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [lines, setLines] = useState(0) // 넘칠 때만 전체 줄 수, 아니면 0
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || isOpen) return
    const measure = () => {
      if (el.scrollHeight <= el.clientHeight + 1) return setLines(0)
      const p = el.querySelector('p') ?? el
      const lh = parseFloat(getComputedStyle(p).lineHeight) || parseFloat(getComputedStyle(p).fontSize) * 1.5
      setLines(Math.max(5, Math.round(el.scrollHeight / lh)))
    }
    measure()
    // 패널 폭·글자 크기가 바뀌면 줄 수도 바뀌니 다시 잰다 (화면 밖이라 처음에 못 잰 줄도 보이면 잰다)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isOpen, parts.body])
  return (
    <div className="min-w-0">
      {(parts.source || parts.title) && (
        <div className="mb-[3px] flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {parts.source && <SourceChip source={parts.source} />}
          {parts.title && <span className="text-[12.5px] font-semibold">{parts.title}</span>}
        </div>
      )}
      {parts.body && (
        // 지시는 대표가 엔터로 나눈 줄을 그대로 살린다 (마크다운은 한 줄 바꿈을 이어 붙인다)
        <div id={id} ref={ref} className={cn(!isOpen && 'line-clamp-4')}>
          <Markdown className="[&_li]:whitespace-pre-line [&_p]:whitespace-pre-line">{parts.body}</Markdown>
        </div>
      )}
      {(lines > 0 || isOpen) && (
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((v) => !v)} className="text-primary mt-0.5 text-[11.5px] font-medium hover:underline">
          {isOpen ? `${t('staffPanel.instr.less')} ▴` : `${t('staffPanel.instr.more', { n: lines })} ▾`}
        </button>
      )}
      {parts.reportTo && <div className="text-muted-foreground mt-1 flex items-center gap-1 text-[11px]">↩ {t('staffPanel.instr.reportTo', { name: parts.reportTo })}</div>}
    </div>
  )
}

/** 쓰고 있는 답 글 — 기록 줄과 같은 모양, 종류 칸이 깜빡인다 (다 쓰면 진짜 기록 줄로 바뀐다) */
function WritingRow({ text }: { text: string }) {
  return (
    <div className="flex gap-2" aria-live="off" title={t('tuning.writing')}>
      <span className="text-muted-foreground w-[3.4em] shrink-0" />
      <span className="text-muted-foreground w-[2.6em] shrink-0 animate-pulse font-medium">{t(LOG_LABEL.reply)}</span>
      <div className="min-w-0 flex-1">
        <Markdown>{text}</Markdown>
      </div>
    </div>
  )
}

/** 날짜가 바뀌는 자리의 구분선 (예: 11월 6일 (금), 올해가 아니면 연도도) */
const DayDivider = memo(function DayDivider({ ts }: { ts: number }) {
  const label = dayLabel(ts)
  return (
    <div role="separator" className="text-muted-foreground flex items-center gap-2 py-1 text-[11px] font-medium">
      <span className="bg-border h-px flex-1" />
      {label}
      <span className="bg-border h-px flex-1" />
    </div>
  )
})

/** 기록 맨 위: 이전 기록을 불러오는 중·다시 시도·더 보기, 더 없으면 '처음 기록이에요' */
function OlderLogsTop({ hasMore, state, onLoad }: { hasMore: boolean; state: OlderState; onLoad: () => void }) {
  if (!hasMore) return <p className="text-muted-foreground py-1 text-center text-[11px]">{t('staffPanel.log.first')}</p>
  if (state === 'loading') return <p className="text-muted-foreground py-1 text-center text-[11px]" aria-live="polite">{t('staffPanel.log.loadingOlder')}</p>
  return (
    <button type="button" onClick={onLoad} className="text-muted-foreground hover:text-foreground py-1 text-center text-[11px] underline-offset-2 hover:underline">
      {t(state === 'error' ? 'staffPanel.log.loadOlderFailed' : 'staffPanel.log.loadOlder')}
    </button>
  )
}

/** 패널 왼쪽 가장자리를 끌어 폭을 바꾼다. 더블클릭하면 기본 폭으로 */
function ResizeHandle({ width, onResize }: { width: number; onResize: (width: number) => void }) {
  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = width
    let latest = width
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const handleMove = (ev: PointerEvent) => {
      latest = clampPanelWidth(startWidth + startX - ev.clientX)
      onResize(latest)
    }
    const handleUp = () => {
      handle.removeEventListener('pointermove', handleMove)
      handle.removeEventListener('pointerup', handleUp)
      handle.removeEventListener('pointercancel', handleUp)
      writePanelWidth(latest)
    }
    handle.addEventListener('pointermove', handleMove)
    handle.addEventListener('pointerup', handleUp)
    handle.addEventListener('pointercancel', handleUp)
  }
  const handleDoubleClick = () => {
    onResize(DEFAULT_PANEL_WIDTH)
    writePanelWidth(DEFAULT_PANEL_WIDTH)
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('staffPanel.resize.label')}
      title={t('staffPanel.resize.title')}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleDoubleClick}
      className="hover:bg-primary/40 active:bg-primary/60 phone:hidden absolute inset-y-0 left-0 z-10 w-1.5 cursor-col-resize transition-colors"
    />
  )
}

// 패널 탭 — 고용 직원 / 외부 세션 / 빠른 대화 임시 직원
const HIRED_TABS: readonly StaffPanelTab[] = ['work', 'approvals', 'review', 'equip', 'profile']
const EXTERNAL_TABS: readonly StaffPanelTab[] = ['work', 'approvals', 'review']
const QUICK_TABS: readonly StaffPanelTab[] = ['work', 'approvals']

function PanelBody({ staff, width, onResize }: { staff: Staff; width: number; onResize: (width: number) => void }) {
  const select = useOffice((s) => s.select)
  const liveLogs = useOffice((s) => s.liveLogs)
  // 쓰던 지시는 다른 직원·페이지에 갔다 와도 남는다 (보내면 비운다)
  const [draft, setDraft] = useDraft(`staff:${staff.id}:draft`, '')
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const [tab, setTab] = useState<StaffPanelTab>('work')
  const isHired = staff.kind === 'hired'
  // 빠른 대화 임시 직원: 일·결재만 — 소개·장비·평가 탭과 해고·내보내기처럼 정식 직원으로 다루는 것은 두지 않는다
  const isQuick = Boolean(staff.isQuick)
  const tabs = isQuick ? QUICK_TABS : isHired ? HIRED_TABS : EXTERNAL_TABS

  // 직원 카드의 예시·버튼: 지시창을 채우고(빈 글이면 그대로, 쓰던 글이 있으면 뒤에 붙임) 대화 탭으로 — 보내기는 대표가
  const staffDraft = useOffice((s) => s.staffDraft)
  /** 직원이 지금 쓰고 있는 답 글 (글자가 나오는 대로) */
  const writingText = useOffice((s) => (s.selectedId ? s.drafts[s.selectedId] : undefined))
  const setStaffDraft = useOffice((s) => s.setStaffDraft)
  useEffect(() => {
    if (!staffDraft || staffDraft.staffId !== staff.id) return
    const text = staffDraft.text
    if (text) setDraft((prev) => (!prev.trim() ? text : prev.includes(text) ? prev : `${prev.trimEnd()}\n${text}`))
    setTab('work')
    setStaffDraft(null)
    requestAnimationFrame(() => {
      const el = composerRef.current
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    })
  }, [staffDraft, staff.id, setStaffDraft])

  // 카드 '확인하기'·결재함·단체방 '이 직원 보기'로 열면 결재 탭부터
  const staffTab = useOffice((s) => s.staffTab)
  const clearStaffTab = useOffice((s) => s.clearStaffTab)
  useEffect(() => {
    if (staffTab?.staffId !== staff.id) return
    setTab(tabs.includes(staffTab.tab) ? staffTab.tab : 'work')
    clearStaffTab()
  }, [staffTab, staff.id, clearStaffTab, tabs])

  // 기록은 날짜와 상관없이 최근부터, 위로 올리면 이전 기록을 이어 붙인다 (사용량은 오늘 것만)
  const logScrollRef = useRef<HTMLDivElement>(null)
  const history = useStaffRecord(staff.id, isHired, staff.costUsd, logScrollRef)
  const record = history.usage

  // 패널을 열면 보고를 확인한 것 — 카드의 안 읽은 보고 배지를 지운다 (열어 둔 채 새 보고가 와도 곧바로 지운다)
  const unread = staff.unreadReports ?? 0
  useEffect(() => {
    if (unread > 0) void window.office.markReportsRead(staff.id)
  }, [staff.id, unread])

  const logs = useMemo<readonly LogEntry[]>(() => {
    const base = history.logs ?? []
    if (!isHired) return base
    const lastId = base.at(-1)?.id ?? 0
    const live = liveLogs.filter((l) => l.staffId === staff.id && l.id > lastId)
    return live.length ? [...base, ...live] : base
  }, [history.logs, liveLogs, staff.id, isHired])
  const [isConversationOnly, setIsConversationOnly] = useState(readConversationOnly)
  // 저장값은 px 그대로 두고, 단계 중 가장 가까운 칸으로 읽는다 (옛 레트로 테마 크기 15·24가 남아 있어도)
  const [savedLogFont, setSavedLogFont] = useState(readLogFont)
  const logFontSteps = LOG_FONT_SIZES
  const logFont = logFontStep(savedLogFont, logFontSteps)
  const fontSize = logFontSteps[logFont]
  const handleLogFont = (step: number) => {
    const next = logFontSteps[Math.min(logFontSteps.length - 1, Math.max(0, logFont + step))]
    setSavedLogFont(next)
    writeLogFont(next)
  }
  const shownLogs = useMemo(() => (isConversationOnly ? logs.filter((l) => CONVERSATION_TYPES.has(l.type)) : logs), [logs, isConversationOnly])
  const handleConversationOnly = (isOn: boolean) => {
    setIsConversationOnly(isOn)
    writeConversationOnly(isOn)
  }

  // 직원을 바꾸면 패널째 새로 그려져(key) 바닥에서 시작한다
  const logScroll = useStickToBottom(shownLogs, logKey, `${tab}:${isConversationOnly}`)
  const dayStartIds = useMemo(() => dayStarts(shownLogs), [shownLogs])
  const stickRef = logScroll.ref
  const setLogScrollEl = useCallback(
    (el: HTMLDivElement | null) => {
      stickRef.current = el
      logScrollRef.current = el
    },
    [stickRef],
  )
  // 불러온 뒤에도 맨 위 가까이면(화면이 덜 찼거나 '지시·보고만'으로 거의 다 가려지면) 한 묶음 더 부른다
  const { maybeLoadOlder } = history
  useEffect(() => {
    if (tab === 'work') maybeLoadOlder()
  }, [tab, shownLogs, maybeLoadOlder])
  const handleLogScroll = () => {
    logScroll.onScroll()
    maybeLoadOlder()
  }

  const todayTokens = isHired ? null : record ? record.tokensIn + record.tokensOut : 0
  const handleClose = () => select(null)
  const draftFiles = useDraftAttachments(`staff:${staff.id}:files`)
  const [pickedManual, setPickedManual] = useDraft<ManualChoice | null>(`staff:${staff.id}:manual`, null)
  /** 지시창의 '자율 진행' — 켜고 보내면 묻지 않고 끝까지 (위험 작업은 건너뛰고 보고) */
  const [isAutonomous, setIsAutonomous] = useState(false)
  // now: 일하는 중이면 하던 일을 멈추고 바로 전한다 (끼어들기) · 아니면 하던 일이 끝난 뒤 이어서 처리한다
  const handleSend = async (isNow = false, typed = draft) => {
    const text = typed.trim().replace(/^\/\S*\s*/, (m) => (pickedManual ? '' : m))
    // 매뉴얼을 골랐으면 덧붙일 말 없이도 보낼 수 있다
    if (!text && draftFiles.files.length === 0 && !pickedManual) return
    // 보낼 글·첨부·매뉴얼을 떼어 두고 먼저 모두 비운다 — 연타로 두 번 가지 않고, 늦게 끝난 보내기가 그새 새로 쓴 것을 지우지 않는다. 못 보내면 되돌린다
    const files = draftFiles.files
    const choice = pickedManual
    setDraft('')
    draftFiles.clear()
    setPickedManual(null)
    // 내가 보낸 지시는 위를 읽던 중이어도 바로 보이게
    logScroll.scrollToBottom()
    try {
      const attachments = await draftFiles.upload(files)
      if (choice?.scope) {
        // 매뉴얼·대상 팀이 사라졌으면 main이 실행하지 않고 null을 돌려준다 — 실패로 보고 되돌린다
        if (!(await window.office.startRun({ manualName: choice.name, scope: choice.scope, input: text, attachments }))) throw new Error('run not started')
        return
      }
      // /명령(스킬 포함)은 그대로 보낸다 — 막힌 명령·/clear는 main이 판정한다. 개인 매뉴얼을 고르면 그 스킬을 쓰라고 분명히 적어 보낸다
      const body = text || (attachments?.length ? '첨부한 파일을 확인해 주세요.' : '')
      const instruction = choice ? `[업무 매뉴얼: ${choice.name}] "${choice.name}" 스킬(매뉴얼)을 사용해서 처리해 주세요.${body ? `\n${body}` : ''}` : body
      if (isNow) await window.office.interrupt(staff.id, instruction, attachments)
      else await window.office.instruct(staff.id, instruction, attachments, isAutonomous ? { isAutonomous: true } : undefined)
    } catch {
      setDraft((d) => keepNewer(d, typed))
      draftFiles.restore(files)
      setPickedManual((m) => keepNewer(m, choice))
      showToast(t('common.sendFailedKept'))
    }
  }
  const isBusy = staff.status === 'working' || staff.status === 'waiting'
  const hasDraft = Boolean(draft.trim()) || draftFiles.files.length > 0 || Boolean(pickedManual)

  // '/'로 시작하는 첫 낱말을 치는 동안: 위에 '내 매뉴얼'(개인 매뉴얼 + 랩·팀 프로세스), 아래에 'Claude 명령'.
  // 📘 매뉴얼·/ 명령 버튼으로 열면 그쪽만 보인다
  const slashQuery = isHired && !pickedManual ? (draft.match(/^\/(\S*)$/)?.[1] ?? null) : null
  const [slashMode, setSlashMode] = useState<SlashMode>('all')
  useEffect(() => {
    if (slashQuery === null) setSlashMode('all')
  }, [slashQuery])
  const openSlash = (mode: SlashMode) => {
    setSlashMode(mode)
    setDraft((d) => (d.startsWith('/') ? d : `/${d}`))
  }
  const isMenuOpen = slashQuery !== null
  const personalManuals = usePersonalManuals(isMenuOpen)
  const commands = useStaffCommands([staff.id], isMenuOpen && slashMode !== 'manual')
  const processes = useProcessChoices(staff)
  const q = (slashQuery ?? '').toLowerCase()
  const manualChoices: ManualChoice[] =
    !isMenuOpen || slashMode === 'command'
      ? []
      : [
          ...personalManuals
            .filter((m) => staff.equipment.skills === 'all' || staff.equipment.skills.includes(m.name))
            .map((m) => ({ name: m.name, label: manualLabel(m), description: m.description })),
          ...processes,
        ].filter((m) => m.name.toLowerCase().includes(q) || m.label.toLowerCase().includes(q))
  // 스킬 목록 중 매뉴얼실에 있는 개인 매뉴얼(이름 대조)은 '내 매뉴얼' 쪽에만 둔다
  const manualNames = new Set(personalManuals.map((m) => m.name))
  const slashCommands =
    !isMenuOpen || slashMode === 'manual' || !commands ? [] : matchCommands(commands.filter((c) => !manualNames.has(c.name)), q)
  const isLoading = slashMode !== 'manual' && !commands
  const slashItems =
    isLoading && manualChoices.length === 0
      ? null
      : [
          ...manualChoices.map((m) =>
            m.scope ? { ...manualItem(m.name), key: `run:${m.label}`, label: `🔁 ${m.label}`, tag: t('staffPanel.manual.startProcess') } : manualItem(m.name, m.description, m.label),
          ),
          ...slashCommands.map(commandItem),
        ]
  // 매뉴얼·프로세스는 고른 표시로 바꾸고, 명령은 "/이름 "까지 채워 인자를 이어 쓰게 한다(한 번 더 Enter로 보내기)
  // 매뉴얼·프로세스·꼭 넣을 인자가 있는 명령은 채우기만, 나머지 명령은 Enter면 바로 보낸다
  const handleSlashPick = (i: number, isEnter = false) => {
    if (i >= manualChoices.length) {
      const command = slashCommands[i - manualChoices.length]
      // Codex는 스킬을 '$이름'으로 부른다(번들 app-server 확인) — 메뉴는 '/'로 열어도 넣는 건 '$이름'
      const mark = staff.provider === 'codex' ? '$' : '/'
      if (isEnter && runsOnEnter(command)) return void handleSend(false, `${mark}${command.name}`)
      return setDraft(`${mark}${command.name} `)
    }
    setPickedManual(manualChoices[i])
    setDraft('')
  }
  const slashKeys = useSlashKeys(slashItems?.length ?? 0, slashQuery, handleSlashPick)

  // Esc는 Claude Code처럼 하던 일을 멈춘다 (쓰던 글은 그대로 둔다)
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashKeys.onKeyDown(e)) return
    if (e.key === 'Escape' && isBusy && !e.nativeEvent.isComposing) {
      e.preventDefault()
      return handleInterrupt()
    }
    handleComposerKey(e, () => void handleSend(), setDraft)
  }
  const handleInterrupt = () => void window.office.interrupt(staff.id)
  const [resumeError, setResumeError] = useState('')
  const handleResume = async () => {
    try {
      setResumeError(await window.office.resumeInTerminal(staff.id))
    } catch {
      setResumeError(t('staffPanel.resume.error', { engine: staff.provider === 'codex' ? 'Codex' : 'Claude Code' }))
    }
  }
  const handleFire = () => {
    // 쓰던 글은 직원 목록에서 빠지면 App이 정리한다
    if (window.confirm(t('staffPanel.fire.confirm', { name: staff.name }))) void window.office.fire(staff.id)
  }
  const [isExportOpen, setExportOpen] = useState(false)

  return (
    <aside
      style={{ width }}
      className="bg-card phone:fixed phone:inset-0 phone:bottom-[var(--ime,0px)] phone:h-auto phone:z-40 phone:w-full! phone:border-l-0 phone:pr-[env(safe-area-inset-right)] phone:pl-[env(safe-area-inset-left)] short:overflow-y-auto compact:absolute compact:inset-y-0 compact:right-0 compact:z-30 compact:max-w-[calc(100%-3rem)] compact:shadow-(--shadow-dialog) split:flex-row relative flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-l"
    >
      <ResizeHandle width={width} onResize={onResize} />
      {/* 좌우 분할(폴드 와이드 커버 등): 왼쪽 칸 200px에 머리·진행·결재·세로 탭·토큰, 오른쪽 칸에 탭 내용·입력.
          분할이 아니면 두 칸 모두 display: contents라 지금과 같은 한 줄 쌓기. 키보드가 열리면(split만, side 아님) 왼쪽 칸을 숨긴다 */}
      <div className="split:hidden side:flex side:w-[200px] side:shrink-0 side:flex-col side:gap-2.5 side:overflow-y-auto side:border-r side:px-3 side:py-2.5 contents">
      {/* 세로 폰(slim:): 머리 56px 한 줄 — 미니 뷰 대신 얼굴, 폴더·터미널 이어 하기는 ⋯ 안으로, 오늘 비용은 둘째 줄에 */}
      <header className="side:flex-col side:items-stretch side:gap-1.5 side:border-b-0 side:p-0 slim:min-h-14 slim:items-center slim:gap-2.5 slim:px-3 slim:py-1.5 flex items-start gap-3 border-b p-4">
        <div className="slim:hidden contents">
          <HeaderPortrait staff={staff} />
        </div>
        <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="slim:block hidden size-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{staff.name}</span>
            <StatusDot staff={staff} />
          </div>
          <div className="text-muted-foreground truncate text-xs">
            {roleLabel(staff.role)}
            {isHired && <span className="slim:inline hidden">{` · ${t('staffPanel.usage.today')} ${formatCost(record?.costUsd ?? 0)}`}</span>}
          </div>
          <WorkDirChip staff={staff} />
        </div>
        <div className="side:order-first side:self-end flex shrink-0 items-center">
          {/* 터미널에서 이어 하기는 모든 크기에서 ⋯ 안에. 대화만 보기·글자 크기는 분할·세로 폰에서만 여기 (아니면 원래 자리에 있다) */}
          <PopMenu icon={<EllipsisIcon />} label={t('staffPanel.more')} opens="down" className={isHired && staff.sessionId ? undefined : 'side:block slim:block hidden'}>
            {(close) => (
              <>
                {/* 사무실에서 나눈 대화를 터미널의 Claude Code에서 그대로 이어 쓴다 (쉬는 중일 때만) */}
                {isHired && staff.sessionId && (
                  <PopMenuItem
                    icon={<SquareTerminalIcon />}
                    onClick={() => (close(), void handleResume())}
                    title={isBusy ? t('staffPanel.resume.busyTitle') : t('staffPanel.resume.title', { engine: staff.provider === 'codex' ? 'Codex' : 'Claude Code' })}
                    className={isBusy ? 'pointer-events-none opacity-50' : undefined}
                  >
                    {t('staffPanel.resume.button')}
                    {isBusy && <span className="text-muted-foreground ml-1 text-xs">{t('staffPanel.resume.afterWork')}</span>}
                  </PopMenuItem>
                )}
                <div className="side:contents slim:contents hidden">
                <label className="hover:bg-accent flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm">
                  <input type="checkbox" checked={isConversationOnly} onChange={(e) => handleConversationOnly(e.target.checked)} />
                  {t('staffPanel.log.conversationOnly')}
                </label>
                <div className="flex min-h-9 items-center gap-2 px-2.5 text-sm">
                  <span className="flex-1">{t('staffPanel.font.label')}</span>
                  <Button size="icon" variant="outline" className="size-7" onClick={() => handleLogFont(-1)} disabled={logFont === 0} aria-label={t('staffPanel.font.smaller')}>
                    {t('staffPanel.font.smallerIcon')}
                  </Button>
                  <span className="w-6 text-center text-xs tabular-nums">{fontSize}</span>
                  <Button size="icon" variant="outline" className="size-7" onClick={() => handleLogFont(1)} disabled={logFont === logFontSteps.length - 1} aria-label={t('staffPanel.font.larger')}>
                    {t('staffPanel.font.largerIcon')}
                  </Button>
                </div>
                </div>
              </>
            )}
          </PopMenu>
          <Button variant="ghost" size="icon" onClick={handleClose} aria-label={t('common.close')}>
            <XIcon />
          </Button>
        </div>
      </header>
      {resumeError && (
        <p className="text-status-error flex flex-wrap items-center gap-2 border-b px-4 py-2 text-xs">
          {resumeError}
          {/* Codex 프로그램이 없을 때는 설치 명령 대신 설치 안내 페이지로 보낸다 */}
          {resumeError === t('staffPanel.resume.codexMissing') && (
            <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => window.open(CODEX_INSTALL_URL)}>
              {t('staffPanel.resume.codexInstall')}
            </Button>
          )}
        </p>
      )}

      {staff.progress && (
        <div className="side:block hidden [&>*]:rounded-xl [&>*]:border">
          <ProgressLine staff={staff} progress={staff.progress} variant="panel" />
        </div>
      )}
      {
        // 세로 폰: 탭 이름은 줄바꿈하지 않는다 — 다 못 들어가는 언어(영·일)는 옆으로 밀어 본다 (상태는 머리에 이미 있다)
        <div className="side:flex-col side:gap-0.5 side:border-b-0 side:px-0 side:text-sm slim:overflow-x-auto slim:px-1.5 flex border-b px-4 text-xs [scrollbar-width:none]">
          {tabs.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'side:mb-0 side:rounded-[10px] side:border-b-0 side:px-2.5 side:py-1.5 side:text-left slim:mb-0 slim:px-2.5 -mb-px shrink-0 border-b-2 px-3 py-2 whitespace-nowrap',
                tab === key ? 'border-primary text-foreground side:bg-accent font-medium' : 'text-muted-foreground border-transparent',
              )}
            >
              {t(STAFF_PANEL_TAB_LABEL[key])}
              {key === 'approvals' && staff.approvals.length > 0 && (
                <span
                  className="bg-status-waiting ml-1 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-semibold text-white dark:text-background"
                  aria-label={t('approvalTab.tabCount', { n: staff.approvals.length })}
                >
                  {staff.approvals.length}
                </span>
              )}
            </button>
          ))}
        </div>
      }

      <section className="side:flex side:mt-auto hidden flex-col gap-0.5 border-t pt-2 text-xs">
        <span>
          <span className="text-muted-foreground">{t('staffPanel.usage.today')}</span> {t('staffPanel.usage.tokens', { n: formatTokens(isHired ? (record?.tokensIn ?? 0) + (record?.tokensOut ?? 0) : (todayTokens ?? 0)) })}
          {isHired && ` · ${formatCost(record?.costUsd ?? 0)}`}
        </span>
        {isHired && <span className="text-muted-foreground">{t('staffPanel.usage.total', { cost: formatCost(staff.costUsd) })}</span>}
      </section>
      </div>

      <div className="split:flex split:min-w-0 split:flex-1 split:flex-col contents">
      {tab === 'approvals' ? (
        <ApprovalTab staff={staff} />
      ) : tab === 'review' && !isQuick ? (
        <ReviewTab staff={staff} />
      ) : tab === 'equip' && isHired && !isQuick ? (
        <EquipmentTab staff={staff} />
      ) : tab === 'profile' && isHired && !isQuick ? (
        <Profile staff={staff} />
      ) : (
        <>
          <ApprovalBand staff={staff} onView={() => setTab('approvals')} />
          {staff.progress && (
            <div className="split:hidden slim:hidden contents">
              <ProgressLine staff={staff} progress={staff.progress} variant="panel" />
            </div>
          )}
          {/* 세로 폰은 진행 줄을 숨기니 도우미 줄만 따로 (좌우 분할은 왼쪽 진행 줄에 있다) */}
          <HelpersBar staff={staff} className="slim:block hidden border-b px-3 py-1" />
          <section className="split:hidden slim:hidden flex items-center gap-4 border-b px-4 py-3 text-xs">
            <span className="text-muted-foreground">{t('staffPanel.usage.today')}</span>
            <span>{t('staffPanel.usage.tokens', { n: formatTokens(isHired ? (record?.tokensIn ?? 0) + (record?.tokensOut ?? 0) : (todayTokens ?? 0)) })}</span>
            {isHired && <span>{formatCost(record?.costUsd ?? 0)}</span>}
            {isHired && <span className="text-muted-foreground ml-auto">{t('staffPanel.usage.total', { cost: formatCost(staff.costUsd) })}</span>}
          </section>

          {/* 제목·보기 토글은 기록을 스크롤해도 보이도록 스크롤 영역 밖에 둔다 */}
          <div className="split:hidden slim:hidden flex items-center gap-2 px-4 pt-4 pb-2">
            <h3 className="text-muted-foreground text-xs font-semibold">{t('staffPanel.log.title')}</h3>
            <div className="ml-auto flex items-center rounded-md border" role="group" aria-label={t('staffPanel.font.label')}>
              <button
                type="button"
                onClick={() => handleLogFont(-1)}
                disabled={logFont === 0}
                aria-label={t('staffPanel.font.smaller')}
                title={t('staffPanel.font.smaller')}
                className="text-muted-foreground hover:text-foreground px-1.5 text-[10px] disabled:opacity-40"
              >
                {t('staffPanel.font.smallerIcon')}
              </button>
              <span className="text-muted-foreground border-x px-1 text-[10px] tabular-nums" title={t('staffPanel.font.sizeTitle')}>
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() => handleLogFont(1)}
                disabled={logFont === logFontSteps.length - 1}
                aria-label={t('staffPanel.font.larger')}
                title={t('staffPanel.font.larger')}
                className="text-muted-foreground hover:text-foreground px-1.5 text-[13px] disabled:opacity-40"
              >
                {t('staffPanel.font.largerIcon')}
              </button>
            </div>
            <label className="text-muted-foreground flex cursor-pointer items-center gap-1 text-[11px]">
              <input type="checkbox" checked={isConversationOnly} onChange={(e) => handleConversationOnly(e.target.checked)} />
              {t('staffPanel.log.conversationOnly')}
            </label>
          </div>
          {/* 가로 폰: 패널 전체를 밀어 올려 보도록 기록 칸 높이를 지킨다 */}
          <div data-split-rest="200" className="short:min-h-[70dvh] relative flex min-h-0 flex-1 flex-col">
            <section ref={setLogScrollEl} onScroll={handleLogScroll} className="split:pt-3 slim:pt-3 min-h-0 flex-1 overflow-y-auto px-4 pb-4" style={{ fontSize }}>
              <div ref={logScroll.contentRef} className="flex flex-col gap-2">
                {/* 고용 직후(기록이 하나도 없음): 다음에 할 일을 알려 주고 예시 지시를 칩으로 — 누르면 아래 칸에 채운다 */}
                {logs.length === 0 && isHired ? (
                  <div className="flex flex-col gap-2 text-sm">
                    <p className="text-muted-foreground">{t('guideHint.panel.emptyTitle')}</p>
                    <span className="text-muted-foreground text-xs">{t('guideHint.panel.examples')}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {EXAMPLE_ORDERS.map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setDraft(t(key))
                            composerRef.current?.focus()
                          }}
                          className="hover:border-primary hover:bg-accent rounded-full border px-2.5 py-1 text-left text-xs transition-colors"
                        >
                          {t(key)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  shownLogs.length === 0 && <p className="text-muted-foreground">{t('staffPanel.log.empty')}</p>
                )}
                {history.logs !== undefined && logs.length > 0 && <OlderLogsTop hasMore={history.hasMore} state={history.older} onLoad={() => void history.loadOlder()} />}
                {shownLogs.map((l) => (
                  <Fragment key={logKey(l)}>
                    {dayStartIds.has(l.id) && <DayDivider ts={l.ts} />}
                    <LogRow entry={l} />
                  </Fragment>
                ))}
                {/* 쓰고 있는 답 글: 다 쓰면 위 기록 줄로 바뀌고 사라진다 */}
                {isBusy && writingText && <WritingRow text={writingText} />}
              </div>
            </section>
            <JumpToBottom isNear={logScroll.isNear} unread={logScroll.unread} onClick={() => logScroll.scrollToBottom(true)} />
          </div>
          {staff.progress?.waiting && <WaitingCards items={staff.progress.waiting.map((w) => ({ ...w, staffId: staff.id }))} />}
        </>
      )}

      {(tab === 'review' && !isQuick) || tab === 'equip' || tab === 'approvals' ? null : isHired ? (
        // 작은 창(폰 키보드가 올라온 때 등)에서 매뉴얼·명령 메뉴가 길어지면 메뉴가 먼저 줄어 스크롤되고, 그래도 모자라면 입력 영역이 스크롤된다 — 패널 밖으로 밀리지 않게 (가로 폰은 패널을 스크롤하므로 그대로)
        <footer className="short:shrink-0 split:px-3 split:py-2 slim:px-3 slim:py-2 flex min-h-0 flex-col gap-2 overflow-y-auto border-t p-4">
          <DraftAttachments files={draftFiles.files} onRemove={draftFiles.remove} />
          {pickedManual && <PickedManual manual={pickedManual} onRemove={() => setPickedManual(null)} />}
          {slashQuery !== null && (
            <SlashMenu query={slashQuery} items={slashItems} active={slashKeys.active} onPick={handleSlashPick} emptyText={slashMode === 'manual' ? t('slashMenu.emptyManual') : undefined} />
          )}
          {/* 입력 상자 안: 왼쪽 첨부, 오른쪽 보내기. 일하는 중이면 비어 있을 땐 "멈추기", 글을 쓰면 "끝나면 보내기"·"지금 끼어들기" 두 갈래를 글자로 보여 준다 */}
          {/* 고용 직후 아직 아무 지시도 없으면 입력창을 강조해 어디에 쓰는지 보여 준다 */}
          <div
            data-tour="staff-composer"
            // PC·폰 모두 단체방 입력줄과 같은 모양 — 감싸개 테두리 없이 첨부(＋) · 테두리 입력창 · 보내기를 한 줄로 (PC 36px, 폰 40px)
            className="flex items-end gap-2"
          >
            <AttachButton onPick={draftFiles.add} className="split:hidden slim:hidden size-9 shrink-0" />
            {/* 분할 화면: 첨부·자율 진행·기억 길이·매뉴얼·명령·내보내기·해고를 ＋ 하나에 (자율 진행이 켜져 있으면 점) */}
            <PopMenu icon={<PlusIcon />} label={t('staffPanel.plusMenu')} hasDot={isAutonomous} className="split:block slim:block hidden [&>button]:size-9 phone:[&>button]:size-10" buttonClassName="phone:bg-primary/10 phone:text-primary phone:hover:bg-primary/15">
              {(close) => (
                <>
                  <AttachButton onPick={(files) => (draftFiles.add(files), close())} className="hover:bg-accent flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-left text-sm">
                    <PaperclipIcon className="size-4" />
                    {t('attach.attach')}
                  </AttachButton>
                  <div className="px-2.5 py-1.5">
                    <AutonomyCheck checked={isAutonomous} onChange={setIsAutonomous} />
                  </div>
                  <div className="px-2.5 py-1">
                    <MemoryLengthSelect staff={staff} />
                  </div>
                  <div className="flex items-center gap-3 px-2.5 py-1">
                    <EffortSelect staff={staff} />
                    <FastToggle staff={staff} />
                  </div>
                  <PopMenuItem onClick={() => (close(), openSlash('manual'))}>
                    <IconText text={t('slashMenu.manualButton')} size={16} />
                  </PopMenuItem>
                  <PopMenuItem onClick={() => (close(), openSlash('command'))}>{t('slashMenu.button')}</PopMenuItem>
                  {window.officePack && !isQuick && (
                    <PopMenuItem icon={<DownloadIcon />} onClick={() => (close(), setExportOpen(true))}>
                      {t('pack.export.button')}
                    </PopMenuItem>
                  )}
                  {!isQuick && (
                    <PopMenuItem icon={<UserMinusIcon />} onClick={() => (close(), void handleFire())} className="text-muted-foreground">
                      {t('staffPanel.fire.button')}
                    </PopMenuItem>
                  )}
                </>
              )}
            </PopMenu>
            <Textarea
              ref={composerRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              {...draftFiles.bind}
              placeholder={
                isBusy
                  ? t('staffPanel.composer.busyPlaceholder', { keys: `${STOP_HINT}${NEWLINE_HINT}` })
                  : t('staffPanel.composer.placeholder', { name: staff.name, keys: `${SEND_HINT}${NEWLINE_HINT}` })
              }
              className={cn(
                'field-sizing-content placeholder:truncate placeholder-shown:field-sizing-fixed placeholder-shown:h-9 placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap max-h-40 min-h-9 min-w-0 flex-1 resize-none py-[7px] phone:min-h-10 phone:placeholder-shown:h-10 phone:leading-6',
                logs.length === 0 && !hasDraft && 'border-primary ring-primary/30 ring-2',
              )}
              style={{ fontSize }}
            />
            {isBusy && !hasDraft ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9 shrink-0 px-2.5 text-xs"
                onClick={handleInterrupt}
                title={t('staffPanel.composer.stopTitle')}
              >
                <CircleStopIcon /> {t('staffPanel.composer.stop')}
              </Button>
            ) : isBusy ? (
              <div className="flex shrink-0 gap-1">
                <Button type="button" size="sm" variant="ghost" className="h-9 px-2 text-xs" onClick={() => void handleSend()} title={t('staffPanel.composer.queueTitle')}>
                  {t('staffPanel.composer.queue')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 px-2.5 text-xs"
                  onClick={() => void handleSend(true)}
                  title={t('staffPanel.composer.interruptTitle')}
                >
                  <ZapIcon /> {t('staffPanel.composer.interrupt')}
                </Button>
              </div>
            ) : (
              // 단체방 보내기와 같은 버튼
              <Button type="button" className="phone:w-10 phone:px-0" onClick={() => void handleSend()} disabled={!hasDraft} aria-label={t('staffPanel.composer.send')} title={t('staffPanel.composer.sendTitle')}>
                <SendIcon />
              </Button>
            )}
          </div>
          <div className="split:hidden slim:hidden flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
            <AutonomyCheck checked={isAutonomous} onChange={setIsAutonomous} className="min-w-0 flex-1" />
            <FastToggle staff={staff} />
            <EffortSelect staff={staff} />
            <MemoryLengthSelect staff={staff} />
          </div>
          <div className="split:hidden slim:hidden flex items-center gap-2">
            <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => openSlash('manual')} title={t('slashMenu.manualButtonTitle')}>
              <IconText text={t('slashMenu.manualButton')} size={13} />
            </Button>
            <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => openSlash('command')} title={t('slashMenu.buttonTitle')}>
              {t('slashMenu.button')}
            </Button>
            {window.officePack && !isQuick && (
              <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setExportOpen(true)}>
                <DownloadIcon /> {t('pack.export.button')}
              </Button>
            )}
            {!isQuick && (
              <Button size="sm" variant="ghost" className="text-muted-foreground ml-auto" onClick={handleFire}>
                <UserMinusIcon /> {t('staffPanel.fire.button')}
              </Button>
            )}
            <StaffExportDialog open={isExportOpen} onOpenChange={setExportOpen} initialId={staff.id} />
          </div>
        </footer>
      ) : (
        <ExternalActions staff={staff} />
      )}
      </div>
    </aside>
  )
}

const PROFILE_DATE: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
}

/** 직원 프로필·성장: 레벨·경험치·누적 실적·소속 팀·예약 업무 */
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
        <div className="flex flex-col gap-2 text-xs">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="text-xs" aria-label={t('staffPanel.profile.card.instructions')} />
          <span className="text-muted-foreground text-[11px]">{t('staffPanel.instructions.restartNote')}</span>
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
        <div className="flex flex-col gap-2 text-xs">
          <p className={cn('selectable line-clamp-6 whitespace-pre-wrap', !staff.systemPrompt.trim() && 'text-muted-foreground')}>{staff.systemPrompt.trim() || t('staffPanel.instructions.empty')}</p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => setEditing(staff.systemPrompt)}>
              {t('staffPanel.instructions.edit')}
            </Button>
            {isBusy && <span className="text-muted-foreground text-[11px]">{t('staffPanel.instructions.busy')}</span>}
          </div>
        </div>
      )}
    </EquipCard>
  )
}

function Profile({ staff }: { staff: Staff }) {
  // 업무 모드에선 레벨·경험치를 숨기고 업무 지표 칸만 남긴다
  const isWorkMode = useWorkMode()
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const schedules = useOffice(useShallow((s) => s.schedules.filter((x) => x.staffId === staff.id)))
  const setView = useOffice((s) => s.setView)
  const team = teams.find((tm) => tm.id === staff.teamId)
  const st = staff.stats
  const items = [
    { label: t('staffPanel.profile.tasksDone'), value: st.tasksDone },
    { label: t('staffPanel.profile.toolCalls'), value: st.toolCalls },
    { label: t('staffPanel.profile.approvals'), value: st.approvals },
    { label: t('staffPanel.profile.totalPay'), value: formatCost(staff.costUsd) },
  ]
  return (
    <section data-split-rest className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
      {!isWorkMode && <AvatarEditor value={staff.avatar} onChange={(avatar) => void window.office.updateStaff(staff.id, { avatar })} />}
      <NameRole key={`${staff.name}\n${staff.role}`} staff={staff} />
      <InstructionsCard key={staff.systemPrompt} staff={staff} />
      <EquipCard icon={<TrophyIcon />} title={t('staffPanel.profile.card.record')}>
        {!isWorkMode && (
          <div className="flex flex-col gap-1.5">
            {/* 경험치 규칙은 늘 보일 필요가 없어 ⓘ(마우스를 올리면) 안으로 */}
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold">Lv.{st.level}</span>
              <span className="text-muted-foreground inline-flex items-center gap-1 text-xs" title={t('staffPanel.profile.xpRule')}>
                {t('staffPanel.profile.xp', { n: st.xp })}
                <InfoIcon className="size-3" aria-label={t('staffPanel.profile.xpRule')} />
              </span>
            </div>
            <div className="bg-muted h-2 overflow-hidden rounded-full">
              <div className="bg-primary h-full rounded-full" style={{ width: `${Math.round(st.progress * 100)}%` }} />
            </div>
          </div>
        )}
        <div className="slim:grid-cols-2 grid grid-cols-4 gap-2">
          {items.map((it) => (
            <div key={it.label} className="text-center">
              <div className="text-base font-semibold tabular-nums">{it.value}</div>
              <div className="text-muted-foreground text-[11px]">{it.label}</div>
            </div>
          ))}
        </div>
      </EquipCard>
      <EquipCard icon={<BriefcaseIcon />} title={t('staffPanel.profile.card.way')}>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">{t('staffPanel.profile.engine')}</span>
          <EngineSelect staff={staff} />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">{t('staffPanel.profile.model')}</span>
          <ModelSelect staff={staff} />
          {staff.provider !== 'codex' && <span className="text-muted-foreground text-[11px]">{t('staffPanel.profile.dots')}</span>}
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">{t('staffPanel.profile.team')} {team?.leadId === staff.id && (isWorkMode ? t('staffPanel.profile.lead') : t('staffPanel.profile.leader'))}</span>
          <NativeSelect
            value={staff.teamId ?? ''}
            onChange={(e) =>
              void window.office.updateStaff(staff.id, {
                teamId: e.target.value || null,
              })
            }
          >
            <option value="">{t('staffPanel.noTeam')}</option>
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        {/* 결재 방식은 고용 때 정해져 표시만 — 이 직원 설정과 회사 전체 자동결재를 다른 줄로 나눠 무엇이 무엇인지 보이게 */}
        {staff.kind === 'hired' && (
          <div className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">{t('hire.approval')}</span>
            <span className="font-medium">{t(staff.approvalMode === 'acceptEdits' ? 'hire.approval.acceptEdits' : 'hire.approval.ask')}</span>
            <span className="text-muted-foreground text-[11px]">{t('staffPanel.profile.approvalNote')}</span>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground">{t('approvalStatus.company')}</span>
              <ApprovalStatusChips />
            </div>
          </div>
        )}
      </EquipCard>
      <EquipCard icon={<FolderIcon />} title={t('staffPanel.profile.card.place')}>
        <WorkDir staff={staff} />
        {staff.kind === 'hired' && <StaffRefDocs staff={staff} />}
      </EquipCard>
      <EquipCard icon={<CalendarClockIcon />} title={t('staffPanel.profile.schedules')}>
        <div className="flex flex-col gap-1 text-xs">
          {schedules.length === 0 && <span className="text-muted-foreground">{t('staffPanel.profile.none')}</span>}
          {schedules.map((sc) => (
            <span key={sc.id}>
              {sc.time} · {sc.label}
              {!sc.enabled && t('staffPanel.profile.scheduleOff')}
            </span>
          ))}
          <Button size="sm" variant="outline" className="mt-1 w-fit" onClick={() => setView('schedule')}>
            {t('staffPanel.profile.manageSchedules')}
          </Button>
        </div>
      </EquipCard>
      <EquipCard icon={<BookOpenIcon />} title={t('staffPanel.profile.skills')}>
        <div className="flex flex-wrap gap-1 text-xs">
          {staff.equipment.skills === 'all' ? (
            <span className="bg-muted rounded-full px-2 py-0.5">{t('staffPanel.profile.skillsAll')}</span>
          ) : staff.equipment.skills.length === 0 ? (
            <button type="button" className="text-primary hover:underline" onClick={() => setView('manuals')}>
              {t('staffPanel.profile.skillsNone')}
            </button>
          ) : (
            staff.equipment.skills.map((n) => (
              <span key={n} className="bg-primary/15 text-primary rounded-full px-2 py-0.5 font-medium">
                <DuoIcon name="manual" size={12} className="mr-1" />
                {n}
              </span>
            ))
          )}
        </div>
      </EquipCard>
      <p className="text-muted-foreground text-xs">{t('staffPanel.profile.hiredAt', { date: fmtDate(staff.hiredAt, PROFILE_DATE) })}</p>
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
    <div className="flex flex-col gap-2 text-xs">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t('staffPanel.profile.name')}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={handleKeyDown} className="h-8 text-xs" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t('staffPanel.profile.role')}</span>
          <Input value={role} maxLength={40} onChange={(e) => setRole(e.target.value)} onKeyDown={handleKeyDown} className="h-8 text-xs" />
        </label>
      </div>
      {isDirty && (
        <div className="flex items-center gap-2">
          <Button size="sm" className="h-7 text-xs" disabled={!isValid} onClick={handleSave}>
            {t('common.save')}
          </Button>
          <span className="text-muted-foreground text-[11px]">{isValid ? t('staffPanel.profile.nameHint') : t('staffPanel.profile.nameRequired')}</span>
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
        <span className="text-status-waiting text-[11px]">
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
  return (
    <div className="flex flex-col gap-1 text-xs">
      <span className="text-muted-foreground">{t('staffPanel.workDir.title')}</span>
      {staff.ownCwd ? (
        <span className="flex min-w-0 flex-col" title={staff.ownCwd}>
          <span className="truncate text-sm font-medium">{folderName(staff.ownCwd)}</span>
          <span className="selectable text-muted-foreground truncate font-mono text-[11px]">{shortPath(staff.ownCwd)}</span>
        </span>
      ) : (
        <span>{t('staffPanel.workDir.none')}</span>
      )}
      {/* 작업 폴더는 직원이 읽고 쓰는 범위라 PC에서만 바꾼다 (PC가 휴대폰에서 온 값을 버린다) */}
      {IS_REMOTE_SCREEN ? (
        <PcOnlyState />
      ) : (
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => void handlePick()}>
            {staff.ownCwd ? t('staffPanel.workDir.change') : t('staffPanel.workDir.pick')}
          </Button>
          {staff.ownCwd && (
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => void window.office.updateStaff(staff.id, { cwd: '' })}>
              {t('staffPanel.workDir.clear')}
            </Button>
          )}
        </div>
      )}
      <span className="text-muted-foreground text-[11px]">{t('staffPanel.workDir.hint')}</span>
    </div>
  )
}

/** 외부 직원: 정식 채용(대화 이어받기) 또는 해고(세션 종료) */
function ExternalActions({ staff }: { staff: Staff }) {
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const select = useOffice((s) => s.select)
  const [isRecruiting, setIsRecruiting] = useState(false)
  const [role, setRole] = useState<string>(ROLE_PRESETS[1])
  const [model, setModel] = useState<ModelChoice>('default')
  const [teamId, setTeamId] = useState('')
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>(newStaffApprovalMode(IS_REMOTE_SCREEN))
  const [order, setOrder] = useDraft(`staff:${staff.id}:order`, '')
  const [isSending, setIsSending] = useState(false)

  /** 원래 창은 그대로 두고, 대화를 복사한 분신이 사무실에서 지시를 받아 일한다 */
  const orderFiles = useDraftAttachments(`staff:${staff.id}:orderFiles`)
  const handleFork = async () => {
    const text = order.trim()
    if (!text) return
    setIsSending(true)
    // 보낼 지시·첨부를 떼어 두고 먼저 비운다 — 늦게 끝나도 그새 새로 쓴 것을 지우지 않는다. 분신을 못 만들면 되돌린다
    const files = orderFiles.files
    orderFiles.clear()
    setOrder('')
    try {
      const attachments = await orderFiles.upload(files)
      const clone = await window.office.forkExternal(staff.id, text, attachments)
      if (!clone) throw new Error('fork failed')
      select(clone.id)
    } catch {
      setOrder((v) => keepNewer(v, order))
      orderFiles.restore(files)
      showToast(t('common.sendFailedKept'))
    } finally {
      setIsSending(false)
    }
  }

  const handleFire = async () => {
    if (!window.confirm(t('staffPanel.external.fireConfirm', { name: staff.name }))) return
    if (!(await window.office.fireExternal(staff.id))) window.alert(t('staffPanel.external.fireFailed'))
  }
  const handleRecruit = async () => {
    if (!window.confirm(t('staffPanel.external.recruitConfirm', { name: staff.name }))) return
    const hired = await window.office.recruitExternal(staff.id, {
      role,
      model,
      teamId: teamId || null,
      approvalMode,
    })
    if (hired) select(hired.id)
  }

  // Codex 터미널·앱 세션은 보기 전용 — 분신·채용(Claude 세션 복사·이어받기)·해고(프로세스 종료)는 연결할 수 없어 숨긴다
  if (staff.provider === 'codex') return <footer className="text-muted-foreground border-t p-4 text-xs">{t('staffPanel.external.codexReadOnly')}</footer>

  return (
    <footer className="flex flex-col gap-2 border-t p-4 text-xs">
      <DraftAttachments files={orderFiles.files} onRemove={orderFiles.remove} />
      <Textarea value={order} onChange={(e) => setOrder(e.target.value)} {...orderFiles.bind} placeholder={t('staffPanel.external.placeholder', { name: staff.name })} className="max-h-32 min-h-14 resize-none" />
      <div className="flex items-center gap-2">
        <AttachButton onPick={orderFiles.add} />
        <Button size="sm" onClick={handleFork} disabled={!order.trim() || isSending || !staff.sessionId}>
          <SendIcon /> {t('staffPanel.external.fork')}
        </Button>
        <span className="text-muted-foreground">{t('staffPanel.external.forkHint')}</span>
      </div>
      <div className="border-t" />
      {isRecruiting ? (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <NativeSelect value={role} onChange={(e) => setRole(e.target.value)} className="h-8 flex-1 text-xs">
              {ROLE_PRESETS.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={model} onChange={(e) => setModel(e.target.value as ModelChoice)} className="h-8 w-24 text-xs">
              <option value="default">{t('staffPanel.external.modelDefault')}</option>
              <option value="fable">Fable</option>
              <option value="opus">Opus</option>
              <option value="sonnet">Sonnet</option>
              <option value="haiku">Haiku</option>
            </NativeSelect>
          </div>
          <div className="flex gap-2">
            <NativeSelect value={teamId} onChange={(e) => setTeamId(e.target.value)} className="h-8 flex-1 text-xs">
              <option value="">{t('staffPanel.noTeam')}</option>
              {teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </NativeSelect>
            {/* 휴대폰에서 정식 채용하면 늘 '매번 묻기' (파일 수정 자동 승인은 PC에서만) */}
            <NativeSelect value={approvalMode} onChange={(e) => setApprovalMode(e.target.value as ApprovalMode)} className="h-8 w-28 text-xs">
              <option value="ask">{t('staffPanel.external.approveAll')}</option>
              <option value="acceptEdits" disabled={IS_REMOTE_SCREEN}>
                {t('staffPanel.external.acceptEdits')}
              </option>
            </NativeSelect>
          </div>
          {IS_REMOTE_SCREEN && <PcOnlyState />}
          <div className="flex gap-2">
            <Button size="sm" onClick={handleRecruit}>
              {t('staffPanel.external.recruit')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setIsRecruiting(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setIsRecruiting(true)} disabled={!staff.sessionId}>
            {t('staffPanel.external.recruit')}
          </Button>
          <Button size="sm" variant="ghost" className="text-muted-foreground ml-auto" onClick={handleFire} disabled={!staff.pid}>
            <UserMinusIcon /> {t('staffPanel.external.fire')}
          </Button>
        </div>
      )}
    </footer>
  )
}

/** 지시창에서 고를 수 있는 매뉴얼 — scope가 있으면 랩·팀 프로세스(실행 시작), 없으면 개인 매뉴얼(스킬로 지시) */
interface ManualChoice {
  name: string
  label: string
  description?: string
  scope?: { kind: 'lab' | 'team'; id: string }
}

/** 이 직원이 속한 랩·팀의 프로세스 */
function useProcessChoices(staff: Staff): ManualChoice[] {
  const labs = useOffice((s) => s.labs)
  const teams = useOffice((s) => s.teams)
  const labelOf = useManualLabelOf()
  return [
    ...labs
      .filter((l) => l.memberIds.includes(staff.id))
      .flatMap((l) => (l.manuals ?? []).map((m): ManualChoice => ({ name: m, label: `${labelOf(m)} · ${l.name}`, scope: { kind: 'lab', id: l.id } }))),
    ...teams
      .filter((tm) => tm.id === staff.teamId)
      .flatMap((tm) => (tm.manuals ?? []).map((m): ManualChoice => ({ name: m, label: `${labelOf(m)} · ${tm.name}`, scope: { kind: 'team', id: tm.id } }))),
  ]
}

/** 고른 매뉴얼 표시 — 보내면 프로세스는 실행을 시작하고, 개인 매뉴얼은 그 스킬을 쓰라고 지시한다 */
function PickedManual({ manual, onRemove }: { manual: ManualChoice; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="bg-primary/15 text-primary rounded-full px-2 py-0.5 font-medium">
        <DuoIcon name={manual.scope ? 'repeat' : 'manual'} size={13} className="mr-1" />{manual.label}
      </span>
      <button type="button" className="text-muted-foreground" onClick={onRemove}>
        {t('staffPanel.manual.remove')}
      </button>
    </div>
  )
}

/** 머리말 '일하는 곳: 폴더 이름' — 누르면 전체 경로를 펼친다(다시 누르면 접음). 경로는 고를 수 있게 둔다 */
function WorkDirChip({ staff }: { staff: Staff }) {
  const [isFull, setIsFull] = useState(false)
  const hasFolder = staff.kind !== 'hired' || staff.ownCwd
  if (!hasFolder) return <div className="text-muted-foreground slim:hidden truncate text-xs">{t('staffPanel.workPlace.any')}</div>
  return (
    <button
      type="button"
      onClick={() => setIsFull((v) => !v)}
      aria-expanded={isFull}
      title={isFull ? undefined : staff.cwd}
      className="text-muted-foreground hover:text-foreground slim:hidden block max-w-full truncate text-left text-xs"
    >
      {t('staffPanel.workPlace')}{' '}
      {isFull ? <span className="selectable">{shortPath(staff.cwd)}</span> : <b className="text-foreground font-medium">{folderName(staff.cwd)}</b>}
    </button>
  )
}

/** 머리말 얼굴 자리: 사무실 지도에서 지금 움직이는 모습을 작게 (업무 탭 높이를 뺏지 않게 머리말 안에 둔다). 업무 모드면 정지 아바타 */
function HeaderPortrait({ staff }: { staff: Staff }) {
  const isWorkMode = useWorkMode()
  if (isWorkMode) return <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-12" />
  // 분할 왼쪽 칸에서는 칸 폭 가득·높이 120px (같은 미니 뷰 하나를 크기만 바꾼다)
  return <LiveMiniView staff={staff} isCompact className="side:h-[120px] side:w-full side:rounded-xl w-28 shrink-0" />
}
