import { Fragment, memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { HelperPanel, HelpersToggle, useHelpersOpen } from '@/components/helper-badge'
import { BookOpenIcon, BotIcon, CalendarClockIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, FolderIcon, InfoIcon, PaperclipIcon, PauseIcon, PencilIcon, PlusIcon, SendIcon, SlidersHorizontalIcon, UserMinusIcon, XIcon } from 'lucide-react'
import { NativeSelect } from '@/components/ui/select'
import { AttachButton, AttachmentView, DraftAttachments, useDraftAttachments } from '@/components/attachments'
import { flashAttachment, ViewerListContext, type ViewerList } from '@/components/image-viewer'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ifUnchanged, keepNewer, useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { useHeld } from '@/lib/motion'
import { useShallow } from 'zustand/react/shallow'
import { handleComposerKey } from '@/lib/composerKeys'
import { CopyMenuBubble, keyHintProps } from './talkKit'
import { useOffice, useWorkMode } from '@/store'
import { isImageAttachment, newStaffApprovalMode, ROLE_PRESETS, type AiProvider, type ApprovalMode, type Attachment, type LogEntry, type LogType, type DailyRecord, type ModelChoice, type Staff, type StaffProgress, type Task } from '@shared/types'
import { ENGINE_NAME } from '@shared/engineModel'
import { EquipCard, EquipmentTab } from './EquipmentTab'
import { RefDocsEditor } from './RefDocsEditor'
import { ReviewTab } from './ReviewTab'
import { Avatar } from './StaffCard'
import { WaitingCards } from './ProgressLine'
import { useProviders } from './ProviderCards'
import { claudeModelName, CLAUDE_MODEL_ROWS, usageDotsText } from './modelOptions'
import { folderName, formatCost, formatTokens, shortPath, useNow } from './status'
import { usageLevel } from './QuickChat'
import { Markdown } from '@/components/markdown'
import { splitInstruction, type InstructionParts } from '@shared/instructionHead'
import { JumpToBottom, useStickToBottom } from '@/components/stick-to-bottom'
import { FootSpacer, useFloatingFoot } from '@/components/floating-foot'
import { manualLabel } from '@shared/manualName'
import { commandItem, manualItem, SlashMenu, useManualLabelOf, usePersonalManuals, useSlashKeys, useStaffCommands, type SlashMode } from '@/components/slash-menu'
import { matchCommands, runsOnEnter } from '@shared/slashCommands'
import { mergeRefDocs, REF_DOCS_TOTAL } from '@shared/refDocs'
import { formatElapsed } from '@shared/dashboard'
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
import { continuesRun } from '@shared/chatRun'
import { DuoIcon, IconText } from '@/components/duo-icon'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { AdvDetails, Banner, BubbleSkeleton, Clamp, FailBox, LoadingNote, MoreDetails, PANE, StateBadge, ToneMark, type Tone } from './staffPanel/parts'
import { LookDialog, PanelMenu } from './staffPanel/PanelMenu'
import { ResumeCard, WorkStyleCard } from './staffPanel/WorkStyle'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmButton } from './today/parts'
import { NowAside } from './staffPanel/NowAside'
import { staffStatusText, staffTone } from './staffPanel/staffTone'

// 직원 패널 (시안 report/a/staff-panel.js·staff-tools.js): 머리(얼굴 48·이름·직무·상태) · 알약 탭(대화·결재·소개 + 고급 바뀐 파일·도구) · 대화방 틀의 대화 탭 · 결재 탭 · 소개 탭.
// 자리는 지금처럼 본문 오른쪽에 붙는 칸(끌어서 폭 조절) — 폭이 760 이상이면 오른쪽에 '지금 하는 일' 칸이 붙는다(시안 넓은 PC aside)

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
const CONVERSATION_TYPES = new Set<LogType>(['instruction', 'reply', 'result'])
/** 고용 직후 빈 패널에 띄우는 예시 지시 (시안: 칩 2개) */
const EXAMPLE_ORDERS: TKey[] = ['guideHint.panel.ex1', 'guideHint.panel.ex2']
const CONVERSATION_ONLY_KEY = 'office:logConversationOnly'
const HM: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }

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
const DEFAULT_PANEL_WIDTH = 400
const MIN_PANEL_WIDTH = 340
const MAX_PANEL_WIDTH = 1040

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

const LOG_COLOR: Partial<Record<LogType, string>> = {
  approval: 'text-status-waiting',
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
      {isBusy && <span className="text-muted-foreground text-xs phone:text-base">{t('staffPanel.engine.busyHint')}</span>}
      {note && <span className="text-muted-foreground text-xs phone:text-base">{note}</span>}
      <Dialog open={isPendingOpen} onOpenChange={(v) => !v && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('v3tools.engine.title')}</DialogTitle>
            <DialogDescription>{shownPending && t('v3tools.engine.desc', { name: staff.name, from: ENGINE_NAME[staff.provider], to: ENGINE_NAME[shownPending] })}</DialogDescription>
          </DialogHeader>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm leading-[22px] phone:text-base phone:leading-6">
            <li>{t('v3tools.engine.lost')}</li>
            <li>{shownPending && t('v3tools.engine.keep', { to: ENGINE_NAME[shownPending] })}</li>
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => pending && void handleChange(pending)}>{t('v3tools.engine.confirm')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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

/** 연속 메시지 묶기: 내 지시끼리·직원 답끼리 5분 안에 이어지면 묶는다. 일 기록 줄·날짜선은 끊는다 (logKey 모음) */
function continuedKeys(logs: readonly LogEntry[], dayStartIds: Set<number>) {
  const keys = new Set<string>()
  let prev: { from: string; ts: number } | null = null
  for (const l of logs) {
    const from = l.type === 'instruction' ? 'me' : l.type === 'reply' || l.type === 'result' ? 'staff' : null
    if (!from) {
      prev = null
      continue
    }
    const cur = { from, ts: l.ts }
    if (!dayStartIds.has(l.id) && continuesRun(prev, cur)) keys.add(logKey(l))
    prev = cur
  }
  return keys
}

/** 묶음 안 말풍선의 시간: PC에서 마우스를 올리거나 안에 초점이 있을 때만 (폰엔 없음) */
function RunTime({ time }: { time: string }) {
  return <span className="text-muted-foreground shrink-0 text-[11px] leading-[22px] tabular-nums opacity-0 transition-opacity group-focus-within/run:opacity-100 group-hover/run:opacity-100 phone:hidden">{time}</span>
}

/**
 * 기록 한 줄 (시안 대화방 말풍선): 내 지시 = 오른쪽 연파랑 말풍선, 직원 답·보고 = 얼굴 + 연회색 말풍선(보고는 3줄 넘으면 접음),
 * 도구·상태 같은 일 기록 = 얼굴 칸만큼 들인 작은 한 줄. 지시 입력 중에 다시 그려지지 않도록 한 줄씩 메모한다.
 * 긴 기록: 화면 밖 줄은 그리기·배치를 건너뛴다(content-visibility)
 */
const LogItem = memo(function LogItem({ entry: l, name, avatar, teamId, isContinued = false }: { entry: LogEntry; name: string; avatar: number; teamId: string | null; isContinued?: boolean }) {
  const time = fmtDate(l.ts, HM)
  if (l.type === 'instruction')
    return (
      // 묶음 안 글은 위 글과 4px만 띄운다 (목록 간격 16px - 12px)
      <div className={cn('group/run ml-auto flex max-w-[min(560px,88%)] min-w-0 flex-col items-end [contain-intrinsic-size:auto_4em] [content-visibility:auto]', isContinued && '-mt-3 [contain-intrinsic-size:auto_3em]')}>
        {!isContinued && (
          <div className="text-muted-foreground mb-1 flex items-center gap-2 text-xs leading-[18px] phone:text-sm">
            <span className="tabular-nums">{time}</span>
            <b className="text-foreground font-semibold">{t('v2staff.me')}</b>
          </div>
        )}
        <div className="flex min-w-0 items-end justify-end gap-1.5">
          {isContinued && <RunTime time={time} />}
          <CopyMenuBubble text={l.text} className={cn('bg-(--sel) text-foreground selectable min-w-0 rounded-[18px] px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] phone:text-base phone:leading-6', !isContinued && 'rounded-tr-[4px]')}>
            <InstructionBody text={l.text} />
            <AttachmentView attachments={l.attachments} size="sm" />
          </CopyMenuBubble>
        </div>
      </div>
    )
  if (l.type === 'reply' || l.type === 'result')
    return (
      <div className={cn('group/run flex max-w-[min(560px,92%)] min-w-0 flex-col [contain-intrinsic-size:auto_5em] [content-visibility:auto]', isContinued && '-mt-3 [contain-intrinsic-size:auto_4em]')}>
        {!isContinued && (
          <div className="text-muted-foreground mb-1 flex items-center gap-2 text-xs leading-[18px] phone:text-sm">
            <Avatar avatar={avatar} name={name} teamId={teamId} className="size-6" />
            <b className="text-foreground font-semibold">{name}</b>
            <span className="tabular-nums">{time}</span>
          </div>
        )}
        <div className="flex min-w-0 items-end gap-1.5">
          <CopyMenuBubble text={l.text} className={cn('bg-(--fill) selectable min-w-0 rounded-[18px] px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] phone:text-base phone:leading-6', !isContinued && 'rounded-tl-[4px]')}>
            <Clamp lines={l.type === 'result' ? 3 : 8}>
              <Markdown>{l.text}</Markdown>
            </Clamp>
          </CopyMenuBubble>
          {isContinued && <RunTime time={time} />}
        </div>
        {l.attachments && l.attachments.length > 0 && (
          <div className="mt-2">
            <AttachmentView attachments={l.attachments} size="sm" />
          </div>
        )}
      </div>
    )
  return (
    <div className="text-muted-foreground flex min-w-0 gap-2 pl-8 text-xs leading-[18px] [contain-intrinsic-size:auto_1.5em] [content-visibility:auto] phone:text-sm phone:leading-5">
      <span className="w-[3.2em] shrink-0 tabular-nums">{time}</span>
      <span className={cn('shrink-0 font-semibold', LOG_COLOR[l.type])}>{t(LOG_LABEL[l.type])}</span>
      <span className={cn('selectable min-w-0 flex-1 break-words whitespace-pre-wrap', l.type === 'error' && 'text-status-error')}>
        <IconText text={trOr(l.textI18n, l.text)} size={13} isLeadingOnly />
      </span>
    </div>
  )
})

/** 지시 앞머리 '[○○의 도움 요청]' 등 → 보낸 곳 칩. 매뉴얼은 '매뉴얼 · 매뉴얼 이름' */
function SourceChip({ source }: { source: NonNullable<InstructionParts['source']> }) {
  const isManual = source.kind === 'manual'
  const name = isManual ? t('staffPanel.instr.manual') : source.name
  const tail = isManual ? source.name : t(source.kind === 'help' ? 'staffPanel.instr.help' : 'staffPanel.instr.order')
  return (
    <span className="bg-card text-muted-foreground inline-flex max-w-full items-center gap-1 rounded-full py-0 pr-[7px] pl-[3px] text-[11px] leading-[18px] whitespace-nowrap">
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
    // 패널 폭이 바뀌면 줄 수도 바뀌니 다시 잰다 (화면 밖이라 처음에 못 잰 줄도 보이면 잰다)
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
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((v) => !v)} className="text-primary mt-0.5 text-[13px] font-semibold hover:underline phone:text-base">
          {isOpen ? t('v2staff.clampLess') : t('v2staff.clampMore', { n: lines })}
        </button>
      )}
      {parts.reportTo && <div className="text-muted-foreground mt-1 flex items-center gap-1 text-[11px]">↩ {t('staffPanel.instr.reportTo', { name: parts.reportTo })}</div>}
    </div>
  )
}

/** 날짜가 바뀌는 자리의 구분선 (예: 11월 6일 (금), 올해가 아니면 연도도) */
const DayDivider = memo(function DayDivider({ ts }: { ts: number }) {
  const label = dayLabel(ts)
  return (
    <div role="separator" className="text-muted-foreground flex items-center gap-2 py-1 text-xs font-medium phone:text-sm">
      <span className="bg-(--line) h-px flex-1" />
      {label}
      <span className="bg-(--line) h-px flex-1" />
    </div>
  )
})

/** 기록 맨 위: 이전 기록을 불러오는 중·더 보기, 더 없으면 '처음 기록이에요' (실패는 탭 위 빨간 띠가 알린다) */
function OlderLogsTop({ hasMore, state, onLoad }: { hasMore: boolean; state: OlderState; onLoad: () => void }) {
  if (!hasMore) return <p className="text-muted-foreground py-1 text-center text-xs phone:text-sm">{t('v2staff.first')}</p>
  if (state === 'loading') return <LoadingNote className="justify-center py-1">{t('v2staff.loading')}</LoadingNote>
  return (
    <button type="button" onClick={onLoad} className="text-primary self-center py-1 text-[13px] font-semibold hover:underline phone:text-base">
      {t('v2staff.olderMore')}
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
const HIRED_TABS: readonly StaffPanelTab[] = ['work', 'approvals', 'profile', 'review', 'equip']
const EXTERNAL_TABS: readonly StaffPanelTab[] = ['work', 'approvals', 'review']
const QUICK_TABS: readonly StaffPanelTab[] = ['work', 'approvals']
/** PC는 고급 메뉴(도구·바뀐 파일) 안에, 폰은 탭 줄에 그대로 */
const ADV_TABS: readonly StaffPanelTab[] = ['review', 'equip']
/** 탭 이름은 비서 지침과 같은 표(navGroups STAFF_PANEL_TAB_LABEL) */
const TAB_LABEL = STAFF_PANEL_TAB_LABEL

/** 탭 이름 + 결재 수 */
function tabLabel(k: StaffPanelTab, approvals: number) {
  return (
    <>
      <span className="truncate">{t(TAB_LABEL[k])}</span>
      {k === 'approvals' && approvals > 0 && (
        <span className="text-muted-foreground font-semibold" aria-label={t('approvalTab.tabCount', { n: approvals })}>
          {approvals}
        </span>
      )}
    </>
  )
}

/** 탭 줄 (시안 R.tabs 알약): PC '대화 · 결재 n · 소개' + 오른쪽 '고급 도구·바뀐 파일 ▾', 폰은 5칸 한 줄 (폰 판정은 phone: 변형으로만).
 *  좁은 패널(460 미만)은 알약 여백을 줄이고, 그래도 넘치면 고급 묶음이 다음 줄로 내려가 글자가 잘리지 않는다.
 *  폰은 칸 폭을 글자 길이대로 나눠(flex-auto) 320폭에서도 '바뀐 파일'이 다 보인다 (dev-reference ⑨). 넘치는 언어는 옆으로 밀고, 고른 탭은 보이게 당긴다 */
function PanelTabs({ tabs, tab, onTab, approvals }: { tabs: readonly StaffPanelTab[]; tab: StaffPanelTab; onTab: (tab: StaffPanelTab) => void; approvals: number }) {
  const [isAdvOpen, setIsAdvOpen] = useState(false)
  const advRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isAdvOpen) return
    const onDown = (e: PointerEvent) => !advRef.current?.contains(e.target as Node) && setIsAdvOpen(false)
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setIsAdvOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [isAdvOpen])
  // 폰 탭 줄이 넘칠 때(영어 등 좁은 폭)만 고른 탭이 잘리지 않게 그 줄 안에서만 민다.
  // scrollIntoView는 줄 밖(패널·화면)까지 움직이고 고른 탭을 가장자리에 딱 붙여 첫 탭이 반쯤 가려졌다 — 줄의 scrollLeft만 직접 맞춘다.
  // 첫 탭을 고르면 맨 앞(0), 마지막 탭이면 맨 끝으로 붙여 양 끝 탭이 반쯤 걸리지 않게 한다
  const phoneTabsRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = phoneTabsRef.current?.querySelector<HTMLElement>('[role=tablist]')
    if (!box || !box.offsetParent) return
    const items = [...box.querySelectorAll<HTMLElement>('[role=tab]')]
    const i = items.findIndex((el) => el.getAttribute('aria-selected') === 'true')
    if (box.scrollWidth <= box.clientWidth || i < 0) return void (box.scrollLeft = 0)
    if (i === 0) return void (box.scrollLeft = 0)
    if (i === items.length - 1) return void (box.scrollLeft = box.scrollWidth)
    const edge = 24
    const b = box.getBoundingClientRect()
    const r = items[i].getBoundingClientRect()
    if (r.left < b.left + edge) box.scrollLeft -= b.left + edge - r.left
    else if (r.right > b.right - edge) box.scrollLeft += r.right - (b.right - edge)
  }, [tab, tabs.length])
  const main = tabs.filter((k) => !ADV_TABS.includes(k))
  const adv = tabs.filter((k) => ADV_TABS.includes(k))
  const isAdvOn = adv.includes(tab)
  return (
    <div className="side:px-0 side:pb-0 flex min-w-0 flex-wrap items-center gap-2 px-4 pb-2 phone:flex-nowrap phone:px-3 @max-[459px]/panel:gap-1.5">
      {/* PC·태블릿: 주 탭 + 고급 메뉴 */}
      <Segmented
        role="tablist"
        aria-label={t('v2staff.more')}
        value={tab}
        onValueChange={onTab}
        variant="pills"
        className="side:w-full side:flex-col min-w-0 overflow-hidden phone:hidden @max-[459px]/panel:gap-1.5"
        itemClassName="side:justify-start @max-[459px]/panel:px-3"
        options={main.map((k) => ({ value: k, label: tabLabel(k, approvals) }))}
      />
      {/* 폰: 5칸 한 줄 (시안 staff-panel·staff-tools 폰: 회색 트랙 안 흰 알약, 칸은 글자 길이대로·여백 6). 글자를 줄이지 않고,
          그래도 넘치면(일본어·좁은 폭) 옆으로 밀어 본다 — 칸을 똑같이 줄이면 모든 탭이 '…'가 됨 */}
      <div ref={phoneTabsRef} className="side:hidden hidden min-w-0 flex-1 phone:block">
        <Segmented
          role="tablist"
          aria-label={t('v2staff.more')}
          value={tab}
          onValueChange={onTab}
          block
          className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          itemClassName="flex-auto shrink-0 px-1.5 phone:text-[15px]"
          options={tabs.map((k) => ({ value: k, label: tabLabel(k, approvals) }))}
        />
      </div>
      {/* 고급 탭을 보고 있으면 '고급 [바뀐 파일][도구]'로 펼쳐 보인다 (시안 advgrp) */}
      {adv.length > 0 && isAdvOn && (
        <div role="group" aria-label={t('v2staff.tab.adv')} className="side:ml-0 side:border-l-0 side:pl-0 flex min-w-0 items-center gap-2 border-l border-(--line) pl-3 phone:hidden @max-[459px]/panel:gap-1.5 @max-[459px]/panel:pl-2">
          <span className="bg-(--surface-2) text-foreground inline-flex h-[22px] shrink-0 items-center rounded-(--r-pill) px-2 text-xs font-semibold @max-[459px]/panel:px-1.5">{t('v2staff.tab.adv')}</span>
          <Segmented
            role="tablist"
            aria-label={t('v2staff.tab.advMenu')}
            value={tab}
            onValueChange={onTab}
            variant="pills"
            className="min-w-0 @max-[459px]/panel:gap-1.5"
            itemClassName="@max-[459px]/panel:px-3"
            options={adv.map((k) => ({ value: k, label: tabLabel(k, approvals) }))}
          />
        </div>
      )}
      {adv.length > 0 && !isAdvOn && (
        <div ref={advRef} className="side:ml-0 relative ml-auto phone:hidden">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={isAdvOpen}
            aria-label={`${t('v2staff.tab.adv')}: ${t('v2staff.tab.advMenu')}`}
            onClick={() => setIsAdvOpen((v) => !v)}
            className="text-foreground inline-flex h-10 items-center gap-1.5 rounded-(--r-pill) bg-(--glass-bg) px-2.5 text-sm font-medium whitespace-nowrap shadow-(--glass-edge) hover:bg-(--fill)"
          >
            <span className="bg-(--fill) text-foreground inline-flex h-[22px] items-center rounded-(--r-pill) px-2 text-xs">{t('v2staff.tab.adv')}</span>
            <span className="@max-[379px]/panel:hidden">{t('v2staff.tab.advMenu')}</span>
            <ChevronDownIcon aria-hidden className="size-3.5" />
          </button>
          {isAdvOpen && (
            <div role="menu" className="glass-menu text-popover-foreground absolute top-[calc(100%+4px)] right-0 z-30 flex w-48 flex-col rounded-(--r-menu) p-1.5">
              {adv.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="menuitemradio"
                  aria-checked={tab === k}
                  onClick={() => (onTab(k), setIsAdvOpen(false))}
                  className={cn('hover:bg-(--fill) flex min-h-10 items-center rounded-(--r-menu-item) px-3 text-left text-sm', tab === k && 'font-semibold')}
                >
                  {t(TAB_LABEL[k])}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** 진행 띠 배지 (진행 상태 → 시안 배지) */
const RUN_BADGE: Record<StaffProgress['state'], { tone: Tone; key: TKey }> = {
  working: { tone: 'info', key: 'v2staff.run.badge' },
  queued: { tone: 'pause', key: 'v2staff.run.queued' },
  approval: { tone: 'wait', key: 'v2staff.run.approval' },
  error: { tone: 'err', key: 'v2staff.run.error' },
  netWait: { tone: 'neutral', key: 'v2staff.run.netWait' },
}

/** 대화 탭 위 진행 띠 (시안 .staff-panel-run): "▶ 진행 중 · {지시} · 12분째 · 최근 14:05 [멈추기]" + 도우미 n명 ▾ */
function RunStrip({ staff, progress, lastAt, onStop }: { staff: Staff; progress: StaffProgress; lastAt: number | null; onStop: (() => void) | null }) {
  const now = useNow(30_000)
  const helpers = useHelpersOpen()
  const badge = RUN_BADGE[progress.state]
  const text = [progress.text, formatElapsed(now - staff.statusSince), lastAt ? t('v2staff.run.latest', { time: fmtDate(lastAt, HM) }) : ''].filter(Boolean).join(' · ')
  return (
    <div role="status" className="bg-(--sel) @container shrink-0 px-4 py-2.5 text-[13px] leading-5 text-(--primary-press) phone:text-base phone:leading-6">
      <div className="flex flex-wrap items-center gap-2">
        <StateBadge tone={badge.tone}>{t(badge.key)}</StateBadge>
        <span className="min-w-[140px] flex-1 truncate" title={progress.text}>
          {progress.requestedBy && `${t('progress.helpFrom', { name: progress.requestedBy })} · `}
          {text}
        </span>
        {onStop && (
          <Button size="sm" variant="ghost" onClick={onStop} title={t('v2staff.run.stopTitle')}>
            <PauseIcon /> {t('v2staff.run.stop')}
          </Button>
        )}
      </div>
      <div className="flex">
        <HelpersToggle staff={staff} isOpen={helpers.isOpen} onToggle={helpers.toggle} isStandalone />
      </div>
      <HelperPanel staff={staff} isOpen={helpers.isOpen} className="bg-(--surface) mt-1.5 rounded-(--r-in) border-t-0" />
    </div>
  )
}

/** 지금 검토를 기다리는 이 직원의 보고 카드 (검토 칸, 최근 것) */
const reviewTaskOf = (staffId: string, tasks: readonly Task[]) =>
  tasks.filter((x) => x.assigneeId === staffId && x.status === 'review').sort((a, b) => b.updatedAt - a.updatedAt)[0]

/** 보고 검토 줄 (시안 long: 입력줄 위 [검토 완료][다시 요청]) — 업무 보드의 검토 카드와 같은 처리 */
function ReviewRow({ task }: { task: Task }) {
  const [isRework, setIsRework] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const run = async (job: () => Promise<unknown>, done: TKey) => {
    setIsBusy(true)
    try {
      await job()
      showToast({ title: t(done), desc: task.title, taskId: task.id })
      setIsRework(false)
      setFeedback('')
    } catch {
      showToast({ kind: 'err', title: t('v2staff.review.failed'), desc: task.title })
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="text-muted-foreground truncate text-xs phone:text-sm">{t('v2staff.review.label', { title: task.title })}</span>
      {isRework ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder={t('v2staff.review.reworkPh')} aria-label={t('v2staff.review.reworkPh')} className="h-10 min-w-0 flex-1 basis-48" autoFocus />
          <Button size="sm" disabled={isBusy || !feedback.trim()} onClick={() => void run(() => window.office.reworkTask(task.id, feedback.trim()), 'v2staff.review.reworkToast')}>
            {t('v2staff.review.send')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setIsRework(false)}>
            {t('v2staff.review.cancel')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={isBusy} onClick={() => void run(() => window.office.updateTask(task.id, { status: 'done' }), 'v2staff.review.doneToast')}>
            {t('v2staff.review.done')}
          </Button>
          <Button size="sm" variant="outline" disabled={isBusy} onClick={() => setIsRework(true)}>
            {t('v2staff.review.rework')}
          </Button>
        </div>
      )}
    </div>
  )
}

/** 보내지 못한 지시 — 내 말풍선 아래 실패 상자 (시안 error), 다시 보내기·계정 연결 확인·고쳐 보내기 */
interface FailedSend {
  text: string
  files: File[]
  choice: ManualChoice | null
  isNow: boolean
}

function PanelBody({ staff, width, onResize }: { staff: Staff; width: number; onResize: (width: number) => void }) {
  const select = useOffice((s) => s.select)
  const setView = useOffice((s) => s.setView)
  const openNewTask = useOffice((s) => s.openNewTask)
  const liveLogs = useOffice((s) => s.liveLogs)
  const tasks = useOffice((s) => s.tasks)
  // 쓰던 지시는 다른 직원·페이지에 갔다 와도 남는다 (보내면 비운다)
  const [draft, setDraft] = useDraft(`staff:${staff.id}:draft`, '')
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const [tab, setTab] = useState<StaffPanelTab>('work')
  const isHired = staff.kind === 'hired'
  // 빠른 대화 임시 직원: 대화·결재만 — 소개·도구·바뀐 파일 탭과 퇴사·내보내기처럼 정식 직원으로 다루는 것은 두지 않는다
  const isQuick = Boolean(staff.isQuick)
  const tabs = isQuick ? QUICK_TABS : isHired ? HIRED_TABS : EXTERNAL_TABS

  // 직원 카드의 예시·버튼: 지시창을 채우고(빈 글이면 그대로, 쓰던 글이 있으면 뒤에 붙임) 대화 탭으로 — 보내기는 대표가
  const staffDraft = useOffice((s) => s.staffDraft)
  /** 직원이 지금 쓰고 있는 답 글 (글자가 나오는 대로) */
  const writingText = useOffice((s) => (s.selectedId ? s.drafts[s.selectedId] : undefined))
  const setStaffDraft = useOffice((s) => s.setStaffDraft)
  const focusComposer = () =>
    requestAnimationFrame(() => {
      const el = composerRef.current
      el?.focus()
      el?.setSelectionRange(el.value.length, el.value.length)
    })
  useEffect(() => {
    if (!staffDraft || staffDraft.staffId !== staff.id) return
    const text = staffDraft.text
    if (text) setDraft((prev) => (!prev.trim() ? text : prev.includes(text) ? prev : `${prev.trimEnd()}\n${text}`))
    setTab('work')
    setStaffDraft(null)
    focusComposer()
  }, [staffDraft, staff.id, setStaffDraft])

  // 카드 '확인하기'·결재함·단체방 '이 직원 보기'로 열면 결재 탭부터
  const staffTab = useOffice((s) => s.staffTab)
  const clearStaffTab = useOffice((s) => s.clearStaffTab)
  useEffect(() => {
    if (staffTab?.staffId !== staff.id) return
    setTab(tabs.includes(staffTab.tab) ? staffTab.tab : 'work')
    clearStaffTab()
  }, [staffTab, staff.id, clearStaffTab, tabs])

  // 기록은 날짜와 상관없이 최근부터, 위로 올리면 이전 기록을 이어 붙인다
  const logScrollRef = useRef<HTMLDivElement>(null)
  const history = useStaffRecord(staff.id, isHired, staff.costUsd, logScrollRef)
  const isFirstLoading = history.logs === undefined && !history.isFirstFailed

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
  const shownLogs = useMemo(() => (isConversationOnly ? logs.filter((l) => CONVERSATION_TYPES.has(l.type)) : logs), [logs, isConversationOnly])
  // 이 직원과의 대화에 올라온 사진: 하나를 크게 보면 대화 속 다른 사진으로 이전·다음 (12-06 4·5단계), 원래 메시지로 가기는 그 썸네일로
  const logPhotos = useMemo<ViewerList>(
    () => ({
      items: shownLogs.flatMap((l) =>
        (l.attachments ?? []).filter((a) => !a.artifact && isImageAttachment(a)).map((a) => ({ attachment: a, messageId: l.id, meta: `${l.type === 'instruction' ? t('talk.me') : staff.name} · ${fmtDate(l.ts, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` })),
      ),
      place: staff.name,
      onGoto: (item) => flashAttachment(document.querySelector('[data-staff-panel]'), item.attachment.id),
    }),
    [shownLogs, staff.name],
  )
  const handleConversationOnly = (isOn: boolean) => {
    setIsConversationOnly(isOn)
    writeConversationOnly(isOn)
  }
  const [failed, setFailed] = useState<FailedSend | null>(null)

  // 대화 탭 입력줄은 단체방처럼 기록 위에 떠 있다 (12-06 대표: 입력줄 뒤 바탕 없이)
  const foot = useFloatingFoot<HTMLElement>()
  // 직원을 바꾸면 패널째 새로 그려져(key) 바닥에서 시작한다
  const logScroll = useStickToBottom(shownLogs, logKey, `${tab}:${isConversationOnly}`)
  const dayStartIds = useMemo(() => dayStarts(shownLogs), [shownLogs])
  const continued = useMemo(() => continuedKeys(shownLogs, dayStartIds), [shownLogs, dayStartIds])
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

  const handleClose = () => select(null)
  const draftFiles = useDraftAttachments(`staff:${staff.id}:files`)
  const [pickedManual, setPickedManual] = useDraft<ManualChoice | null>(`staff:${staff.id}:manual`, null)
  /** 도구 탭 '일하는 방식'의 '중간 확인 없이 끝까지'(자율 진행) — 켜고 보내면 묻지 않고 끝까지 (위험 작업은 건너뛰고 보고). 지시마다 붙는 값이라 패널이 들고 있다 */
  const [isAutonomous, setIsAutonomous] = useState(false)
  const isBusy = staff.status === 'working' || staff.status === 'waiting'
  /** 일하는 중에 보낼 때: 끝나면 보내기(기본) · 지금 끼어들기 (시안 progress 고르기 칩) */
  const [sendMode, setSendMode] = useState<'after' | 'now'>('after')

  /** 실제로 보낸다 — 못 보내면 throw (부른 쪽이 실패 상자로 남긴다) */
  const deliver = async ({ text, files, choice, isNow }: FailedSend) => {
    const attachments: Attachment[] | undefined = await draftFiles.upload(files)
    if (choice?.scope) {
      // 매뉴얼·대상 팀이 사라졌으면 main이 실행하지 않고 null을 돌려준다 — 실패로 본다
      if (!(await window.office.startRun({ manualName: choice.name, scope: choice.scope, input: text, attachments }))) throw new Error('run not started')
      return
    }
    // /명령(스킬 포함)은 그대로 보낸다 — 막힌 명령·/clear는 main이 판정한다. 개인 매뉴얼을 고르면 그 스킬을 쓰라고 분명히 적어 보낸다
    const body = text || (attachments?.length ? '첨부한 파일을 확인해 주세요.' : '')
    const instruction = choice ? `[업무 매뉴얼: ${choice.name}] "${choice.name}" 스킬(매뉴얼)을 사용해서 처리해 주세요.${body ? `\n${body}` : ''}` : body
    if (isNow) await window.office.interrupt(staff.id, instruction, attachments)
    else await window.office.instruct(staff.id, instruction, attachments, isAutonomous ? { isAutonomous: true } : undefined)
  }
  // now: 일하는 중이면 하던 일을 멈추고 바로 전한다 (끼어들기) · 아니면 하던 일이 끝난 뒤 이어서 처리한다
  const handleSend = async (isNow = false, typed = draft) => {
    const text = typed.trim().replace(/^\/\S*\s*/, (m) => (pickedManual ? '' : m))
    // 매뉴얼을 골랐으면 덧붙일 말 없이도 보낼 수 있다
    if (!text && draftFiles.files.length === 0 && !pickedManual) return
    // 보낼 글·첨부·매뉴얼을 떼어 두고 먼저 모두 비운다 — 연타로 두 번 가지 않고, 늦게 끝난 보내기가 그새 새로 쓴 것을 지우지 않는다
    const payload: FailedSend = { text, files: draftFiles.files, choice: pickedManual, isNow }
    setDraft('')
    draftFiles.clear()
    setPickedManual(null)
    setFailed(null)
    setSendMode('after')
    // 내가 보낸 지시는 위를 읽던 중이어도 바로 보이게
    logScroll.scrollToBottom()
    try {
      await deliver(payload)
    } catch {
      // 적은 글은 실패 상자에 그대로 남긴다 (다시 보내기·고쳐 보내기)
      setFailed(payload)
    }
  }
  const handleRetry = async () => {
    if (!failed) return
    const payload = failed
    setFailed(null)
    try {
      await deliver(payload)
    } catch {
      setFailed(payload)
    }
  }
  /** 고쳐 보내기: 실패한 글·첨부·매뉴얼을 입력칸으로 되돌린다 (그새 쓴 글은 덮어쓰지 않는다) */
  const handleEditFailed = () => {
    if (!failed) return
    setDraft((d) => keepNewer(d, failed.text))
    draftFiles.restore(failed.files)
    setPickedManual((m) => keepNewer(m, failed.choice))
    setFailed(null)
    focusComposer()
  }
  const hasDraft = Boolean(draft.trim()) || draftFiles.files.length > 0 || Boolean(pickedManual)

  // '/'로 시작하는 첫 낱말을 치는 동안: 위에 '내 매뉴얼'(개인 매뉴얼 + 랩·팀 프로세스), 아래에 'Claude 명령'.
  // ＋ › 매뉴얼대로 시키기·명령어 목록으로 열면 그쪽만 보인다
  const slashQuery = isHired && !pickedManual ? (draft.match(/^\/(\S*)$/)?.[1] ?? null) : null
  const [slashMode, setSlashMode] = useState<SlashMode>('all')
  useEffect(() => {
    if (slashQuery === null) setSlashMode('all')
  }, [slashQuery])
  const openSlash = (mode: SlashMode) => {
    setTab('work')
    setSlashMode(mode)
    setDraft((d) => (d.startsWith('/') ? d : `/${d}`))
    focusComposer()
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

  const sendNow = () => void handleSend(isBusy && sendMode === 'now')
  // Esc는 Claude Code처럼 하던 일을 멈춘다 (쓰던 글은 그대로 둔다)
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashKeys.onKeyDown(e)) return
    if (e.key === 'Escape' && isBusy && !e.nativeEvent.isComposing) {
      e.preventDefault()
      return handleInterrupt()
    }
    handleComposerKey(e, sendNow, setDraft)
  }
  const handleInterrupt = () => void window.office.interrupt(staff.id)
  const tone = staffTone(staff)
  const reviewTask = isHired && !isQuick ? reviewTaskOf(staff.id, tasks) : undefined
  // 고르지 못하는 탭(빠른 대화의 소개 등)은 대화 탭으로 보인다
  const shownTab: StaffPanelTab = tab === 'approvals' ? tab : tab === 'review' && !isQuick ? tab : (tab === 'equip' || tab === 'profile') && isHired && !isQuick ? tab : 'work'
  const isChat = shownTab === 'work'
  /** 폰 소개·바뀐 파일·도구 탭 (시안 staff-tools): 위 막대 '이름 · 탭' + 흰 직원 카드, 연한 바탕 위 흰 카드들. 대화·결재 탭은 지금 머리 그대로 */
  const isToolsLook = shownTab === 'equip' || shownTab === 'review' || shownTab === 'profile'
  // ⋯ 메뉴: 보통 머리와 폰 도구 쪽 직원 카드가 같이 쓴다 (한쪽만 보인다)
  // 머리 막대의 ⋯는 유리(25절), 폰 직원 카드 안의 ⋯는 내용층이라 그대로
  const menu = (buttonClassName?: string) => (
    <PanelMenu
      staff={staff}
      isConversationOnly={isConversationOnly}
      onConversationOnly={handleConversationOnly}
      onManual={isHired ? () => openSlash('manual') : null}
      buttonClassName={buttonClassName}
    />
  )

  return (
    <aside
      data-staff-panel
      style={{ width }}
      className={cn(
        // 판: 옆 칸·폰 전체 화면은 불투명, 좁은 창(compact)에서 본문 위에 겹칠 때만 진한 유리 (45절 ④)
        'glass-panel panel-opaque compact:panel-glass @container/panel phone:fixed',
        // 폰 도구 쪽 탭: 시안 바탕(연한 회색 + 빛)이라 흰 카드가 떠 보인다
        'phone:inset-0 phone:bottom-[var(--ime,0px)] phone:h-auto phone:z-40 phone:w-full! phone:border-l-0 phone:pr-[env(safe-area-inset-right)] phone:pl-[env(safe-area-inset-left)] short:overflow-y-auto compact:absolute compact:inset-y-0 compact:right-0 compact:z-30 compact:max-w-[calc(100%-3rem)] compact:shadow-(--shadow-dialog) split:flex-row relative flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-l',
        isToolsLook && 'phone:bg-background phone:[background-image:var(--page-glow)]',
      )}
    >
      <ResizeHandle width={width} onResize={onResize} />
      {/* 좌우 분할(폴드 와이드 커버 등): 왼쪽 칸 200px에 머리·탭, 오른쪽 칸에 탭 내용·입력.
          분할이 아니면 두 칸 모두 display: contents라 한 줄 쌓기. 키보드가 열리면(split만, side 아님) 왼쪽 칸을 숨긴다 */}
      <div className="split:hidden side:flex side:w-[200px] side:shrink-0 side:flex-col side:gap-2.5 side:overflow-y-auto side:border-r side:px-3 side:py-2.5 contents">
        {/* 폰 소개·바뀐 파일·도구 탭 머리 (시안 staff-tools 폰): 위 막대 [뒤로] '이름 · 탭' + 흰 직원 카드(얼굴 · 이름 · 직무 · 상태 · 작업 폴더 · ⋯) */}
        {isToolsLook && (
          <div className="side:hidden hidden min-w-0 flex-col gap-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 phone:flex">
            <div className="relative flex min-h-12 items-center">
              <Button variant="ghost" size="icon" className="glass-field relative z-10 size-12 rounded-full" onClick={handleClose} aria-label={t('v2staff.back')}>
                <ChevronLeftIcon className="size-6" />
              </Button>
              <h1 className="absolute inset-x-14 m-0 truncate text-center text-[17px] leading-6 font-semibold">
                {staff.name} · {t(TAB_LABEL[shownTab])}
              </h1>
            </div>
            <div className="bg-(--surface) flex min-w-0 flex-wrap items-center gap-3 rounded-(--r-card) p-4 shadow-(--shadow-card)">
              <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="bg-(--surface-2) size-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-[1_1_160px]">
                <b className="block truncate text-lg leading-[26px] font-bold">{staff.name}</b>
                <span className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-1 text-base leading-6">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{roleLabel(staff.role)} ·</span>
                  <ToneMark tone={tone} className={cn('shrink-0', tone === 'err' && 'text-(--err)', tone === 'wait' && 'text-(--wait)', tone === 'info' && 'text-primary')} />
                  <span>{staffStatusText(staff)}</span>
                </span>
              </div>
              {staff.ownCwd && (
                <span title={staff.ownCwd} className="bg-(--fill) inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 rounded-(--r-pill) px-3 py-1 text-base leading-6 [overflow-wrap:anywhere]">
                  <FolderIcon aria-hidden className="size-4 shrink-0" />
                  {t('v3hire.sum.folder', { folder: folderName(staff.ownCwd) })}
                </span>
              )}
              <div className="text-primary">{menu()}</div>
            </div>
          </div>
        )}
        {/* 머리 (시안 .staff-panel-ph): 얼굴 48 · 이름 · "직무 · 상태" · [일 시키기] [⋯] [✕]. 폰은 뒤로·얼굴·이름 · ＋ · ⋯
            머리 버튼은 하나씩 B안 유리(.glass-field, 25절 유리 규칙). 아이콘 버튼은 동그란 유리 */}
        <header className={cn('side:flex-wrap side:p-0 flex min-w-0 items-center gap-3 p-4 phone:gap-2 phone:px-2 phone:pt-[max(0.5rem,env(safe-area-inset-top))] phone:pb-2', isToolsLook && 'phone:hidden side:flex')}>
          <Button variant="ghost" size="icon" className="glass-field hidden phone:inline-flex side:hidden" onClick={handleClose} aria-label={t('v2staff.back')}>
            <ChevronLeftIcon className="size-6" />
          </Button>
          <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-12 shrink-0 rounded-xl phone:size-10" />
          <div className="min-w-0 flex-1">
            <b className="block truncate text-lg leading-[26px] font-bold phone:text-[17px] phone:leading-6">{staff.name}</b>
            <span className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs leading-[18px] phone:text-sm phone:leading-5">
              <span className="min-w-0 truncate">{roleLabel(staff.role)} ·</span>
              <ToneMark tone={tone} className={cn('shrink-0', tone === 'err' && 'text-(--err)', tone === 'wait' && 'text-(--wait)', tone === 'info' && 'text-primary')} />
              <span className="shrink-0">{staffStatusText(staff)}</span>
            </span>
          </div>
          <div className="side:order-first side:w-full side:justify-end flex shrink-0 items-center gap-2">
            {isHired && !isQuick && (
              <>
                <Button variant="secondary" className="glass-field side:hidden phone:hidden @max-[439px]/panel:hidden" onClick={() => openNewTask({ assigneeId: staff.id })}>
                  {t('v2staff.assign')}
                </Button>
                {/* 좁은 패널·폰: ＋ 아이콘 (시안 폰 위 막대 ＋) */}
                <Button variant="ghost" size="icon" className="glass-field side:inline-flex hidden phone:inline-flex @max-[439px]/panel:inline-flex" onClick={() => openNewTask({ assigneeId: staff.id })} aria-label={t('v2staff.assign')} title={t('v2staff.assign')}>
                  <PlusIcon />
                </Button>
              </>
            )}
            {menu('glass-field')}
            <Button variant="ghost" size="icon" className="glass-field phone:hidden" onClick={handleClose} aria-label={t('common.close')}>
              <XIcon />
            </Button>
          </div>
        </header>
        <PanelTabs tabs={tabs} tab={tab} onTab={setTab} approvals={staff.approvals.length} />
      </div>

      <div className="split:flex split:min-w-0 split:flex-1 split:flex-col contents">
        <div className="flex min-h-0 flex-1 border-t">
          <div className="flex min-w-0 flex-1 flex-col">
            {shownTab === 'approvals' ? (
              <ApprovalTab staff={staff} onSeeResult={() => setTab('work')} />
            ) : shownTab === 'review' ? (
              <ReviewTab staff={staff} onAsked={() => setTab('work')} />
            ) : shownTab === 'equip' ? (
              <EquipmentTab
                staff={staff}
                top={
                  <>
                    <WorkStyleCard staff={staff} modelSelect={<ModelSelect staff={staff} />} isAutonomous={isAutonomous} onAutonomous={setIsAutonomous} />
                    <ResumeCard staff={staff} isHired={isHired && !isQuick} />
                  </>
                }
              />
            ) : shownTab === 'profile' ? (
              <Profile staff={staff} usage={history.usage} />
            ) : (
              <>
                {history.older === 'error' && (
                  <div className="shrink-0 px-4 pt-3">
                    <Banner
                      tone="err"
                      title={t('v2staff.olderFailed')}
                      actions={
                        <Button size="sm" variant="outline" onClick={() => void history.loadOlder()}>
                          {t('v2staff.reload')}
                        </Button>
                      }
                    />
                  </div>
                )}
                <ApprovalBand staff={staff} onView={() => setTab('approvals')} />
                {staff.progress && <RunStrip staff={staff} progress={staff.progress} lastAt={logs.at(-1)?.ts ?? null} onStop={isBusy ? handleInterrupt : null} />}
                {/* 가로 폰: 패널 전체를 밀어 올려 보도록 기록 칸 높이를 지킨다 */}
                <div ref={foot.boxRef} data-split-rest="200" className="short:min-h-[70dvh] relative flex min-h-0 flex-1 flex-col">
                  <section ref={setLogScrollEl} onScroll={handleLogScroll} aria-live="polite" aria-busy={isFirstLoading} className="min-h-0 flex-1 overflow-y-auto p-4">
                    <div ref={logScroll.contentRef} className="flex flex-col gap-4">
                      {isFirstLoading ? (
                        <>
                          <LoadingNote>{t('v2staff.loading')}</LoadingNote>
                          <BubbleSkeleton />
                        </>
                      ) : history.isFirstFailed ? (
                        <Banner
                          tone="err"
                          title={t('v2staff.firstFailed')}
                          actions={
                            <Button size="sm" variant="outline" onClick={history.reload}>
                              {t('v2staff.reload')}
                            </Button>
                          }
                        />
                      ) : logs.length === 0 && isHired && !failed ? (
                        // 고용 직후(기록이 하나도 없음): 얼굴 + 다음에 할 일 + 예시 지시 칩 — 누르면 아래 칸에 채운다
                        <div className="flex flex-col items-center px-2 py-6 text-center">
                          <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-12 rounded-xl" />
                          <h4 className="mt-3 mb-1 text-lg leading-[26px] font-bold">{t('v2staff.empty.title')}</h4>
                          <p className="text-muted-foreground text-sm leading-[22px] phone:text-base phone:leading-6">{t('v2staff.empty.desc', { name: staff.name })}</p>
                          <div className="mt-4 flex flex-wrap justify-center gap-2">
                            {EXAMPLE_ORDERS.map((key) => (
                              <Chip
                                key={key}
                                className="h-auto max-w-full py-2 whitespace-normal"
                                onClick={() => {
                                  setDraft(t(key))
                                  focusComposer()
                                }}
                              >
                                {t(key)}
                              </Chip>
                            ))}
                          </div>
                        </div>
                      ) : (
                        shownLogs.length === 0 && !failed && <p className="text-muted-foreground text-sm">{t('staffPanel.log.empty')}</p>
                      )}
                      {history.logs !== undefined && logs.length > 0 && <OlderLogsTop hasMore={history.hasMore} state={history.older} onLoad={() => void history.loadOlder()} />}
                      <ViewerListContext.Provider value={logPhotos}>
                        {shownLogs.map((l) => (
                          <Fragment key={logKey(l)}>
                            {dayStartIds.has(l.id) && <DayDivider ts={l.ts} />}
                            <LogItem entry={l} name={staff.name} avatar={staff.avatar} teamId={staff.teamId} isContinued={continued.has(logKey(l))} />
                          </Fragment>
                        ))}
                      </ViewerListContext.Provider>
                      {failed && (
                        <div className="ml-auto flex w-full max-w-[min(560px,88%)] min-w-0 flex-col items-end gap-2">
                          {failed.text && <div className="bg-(--sel) selectable rounded-[18px] rounded-tr-[4px] px-3 py-2 text-sm leading-[22px] whitespace-pre-wrap opacity-70 phone:text-base">{failed.text}</div>}
                          <FailBox
                            className="w-full"
                            title={t('v2staff.sendFail.title')}
                            actions={
                              <>
                                <Button size="sm" onClick={() => void handleRetry()}>
                                  {t('v2staff.sendFail.retry')}
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setView('settings')}>
                                  {t('v2staff.sendFail.account')}
                                </Button>
                                <Button size="sm" variant="ghost" onClick={handleEditFailed}>
                                  {t('v2staff.sendFail.edit')}
                                </Button>
                              </>
                            }
                          >
                            {t('v2staff.sendFail.desc', { name: staff.name })}
                          </FailBox>
                        </div>
                      )}
                      {/* 쓰고 있는 답: 깜빡이지 않는 한 줄 — 다 쓰면 위 말풍선으로 올라온다 */}
                      {isBusy && writingText && (
                        <div aria-live="off" className="text-muted-foreground flex items-center gap-2 self-center text-[13px] phone:text-base">
                          <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-5" />
                          {t('v2staff.writing', { name: staff.name })}
                        </div>
                      )}
                      <FootSpacer />
                    </div>
                  </section>
                  <JumpToBottom isNear={logScroll.isNear} unread={logScroll.unread} onClick={() => logScroll.scrollToBottom(true)} />
                  {isHired && (
                    // 대화방 공통 입력줄 (시안 R.roomInput): ＋ · 둥근 입력칸 · 보내기 — 단체방처럼 바탕 없이 기록 위에 떠 있다.
                    // 작은 창에서 매뉴얼·명령 메뉴가 길어지면 기록 칸 높이 안에서 스크롤된다
                    <footer ref={foot.footRef} className="foot-float flex max-h-full flex-col gap-2 overflow-y-auto px-3 pt-2 pb-3 phone:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                      {staff.progress?.waiting && <WaitingCards items={staff.progress.waiting.map((w) => ({ ...w, staffId: staff.id }))} className="-mx-2 -mb-1 max-h-48 px-2 pt-1" />}
                      {(reviewTask || draftFiles.files.length > 0 || pickedManual || isAutonomous) && (
                        // 쓰는 중 정보(검토·첨부·매뉴얼·자율 진행)는 한 장의 떠 있는 유리 판에 — 뒤로 대화가 지나가도 읽히게 (단체방과 같게)
                        <div className="lg-plate flex flex-col gap-2 rounded-2xl px-3 py-2 empty:hidden">
                          {reviewTask && <ReviewRow key={reviewTask.id} task={reviewTask} />}
                          <DraftAttachments files={draftFiles.files} onRemove={draftFiles.remove} />
                          {pickedManual && <PickedManual manual={pickedManual} onRemove={() => setPickedManual(null)} />}
                          {/* '중간 확인 없이 끝까지'가 켜져 있으면 입력줄 위에 알리고 바로 끌 수 있게 */}
                          {isAutonomous && (
                            <div role="status" className="text-primary flex flex-wrap items-center gap-2 text-[13px] leading-5 font-semibold phone:text-base phone:leading-6">
                              <BotIcon aria-hidden className="size-4 shrink-0" />
                              <span className="min-w-0 flex-1">{t('v3tools.ws.autoOn')}</span>
                              <Button size="sm" variant="ghost" onClick={() => setIsAutonomous(false)}>
                                {t('v3tools.ws.autoOff')}
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                      {slashQuery !== null && (
                        <SlashMenu query={slashQuery} items={slashItems} active={slashKeys.active} onPick={handleSlashPick} emptyText={slashMode === 'manual' ? t('slashMenu.emptyManual') : undefined} />
                      )}
                      <div data-tour="staff-composer" className="flex items-end gap-2">
                        {/* ＋: 파일 붙이기 · 매뉴얼대로 시키기 · 고급(명령어 목록 · 일하는 방식 → 도구 탭). 자율 진행이 켜져 있으면 점 */}
                        <PopMenu icon={<PlusIcon />} label={t('v2staff.plus')} hasDot={isAutonomous} buttonClassName="glass-field size-11 text-primary phone:size-12">
                          {(close) => (
                            <>
                              <AttachButton onPick={(files) => (draftFiles.add(files), close())} className="hover:bg-accent flex min-h-9 items-center gap-2 rounded-(--r-menu-item) px-2.5 text-left text-sm">
                                <PaperclipIcon className="size-4" />
                                {t('v2staff.plus.file')}
                              </AttachButton>
                              <PopMenuItem icon={<BookOpenIcon />} onClick={() => (close(), openSlash('manual'))}>
                                {t('v2staff.plus.manual')}
                              </PopMenuItem>
                              <div className="text-muted-foreground mt-1 border-t px-2.5 pt-2 pb-0.5 text-[11px] font-semibold">{t('v2staff.plus.adv')}</div>
                              <PopMenuItem onClick={() => (close(), openSlash('command'))}>{t('v2staff.plus.commands')}</PopMenuItem>
                              {tabs.includes('equip') && (
                                <PopMenuItem icon={<SlidersHorizontalIcon />} onClick={() => (close(), setTab('equip'))}>
                                  {t('v3tools.ws.open')}
                                </PopMenuItem>
                              )}
                            </>
                          )}
                        </PopMenu>
                        {/* 둥근 입력칸 (12-06 3단계 B안): 일하는 중일 때만 칸 안 오른쪽에 보내는 방식 ▾ — 끝나면 보내기(기본) · 지금 끼어들기. 쉬는 중엔 바로 보낸다 */}
                        <div className="glass-field flex min-h-11 min-w-0 flex-1 items-end rounded-[22px] phone:min-h-12">
                          <Textarea
                            ref={composerRef}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={handleKeyDown}
                            {...draftFiles.bind}
                            disabled={isFirstLoading}
                            {...keyHintProps(t('v2staff.composer.ph', { name: staff.name }))}
                            placeholder={isFirstLoading ? t('v2staff.loadingPh') : keyHintProps(t('v2staff.composer.ph', { name: staff.name })).placeholder}
                            aria-label={t('v2staff.composer.ph', { name: staff.name })}
                            className="field-sizing-content placeholder:truncate placeholder-shown:field-sizing-fixed placeholder-shown:h-11 placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] bg-transparent px-4 py-[11px] leading-[22px] shadow-none focus-visible:ring-0 phone:min-h-12 phone:placeholder-shown:h-12 phone:py-3 phone:leading-6"
                          />
                          {isBusy && (
                            <PopMenu
                              label={t('v2staff.composer.mode')}
                              icon={
                                <>
                                  {t(sendMode === 'now' ? 'v2staff.composer.now' : 'v2staff.composer.after')}
                                  <ChevronDownIcon className="size-3.5" />
                                </>
                              }
                              className="mr-1.5 mb-1.5 phone:mr-1 phone:mb-1"
                              buttonClassName={cn('h-8 w-auto gap-0.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap hover:bg-(--fill-hover) phone:h-10 phone:px-3 phone:text-sm', sendMode === 'now' ? 'bg-(--wait-bg) text-(--wait)' : 'lg-chip text-foreground phone:bg-transparent phone:text-muted-foreground')}
                            >
                              {(close) =>
                                (['after', 'now'] as const).map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    role="menuitemradio"
                                    aria-checked={sendMode === m}
                                    onClick={() => {
                                      setSendMode(m)
                                      close()
                                      composerRef.current?.focus()
                                    }}
                                    className="hover:bg-accent flex min-h-12 items-center gap-2 rounded-(--r-menu-item) px-2.5 py-1.5 text-left"
                                  >
                                    <span className="min-w-0 flex-1">
                                      <b className="block text-sm font-semibold phone:text-base">{t(`v2staff.composer.${m}`)}</b>
                                      <span className="text-muted-foreground block text-xs phone:text-sm">{t(`v2staff.composer.${m}Hint`)}</span>
                                    </span>
                                    {sendMode === m && <CheckIcon className="text-primary size-4 shrink-0" />}
                                  </button>
                                ))
                              }
                            </PopMenu>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          className="glass-send size-11 rounded-full phone:size-12"
                          onClick={sendNow}
                          disabled={!hasDraft || isFirstLoading}
                          aria-label={isBusy && sendMode === 'now' ? t('v2staff.composer.now') : t('v2staff.composer.send')}
                          title={isBusy ? t(sendMode === 'now' ? 'staffPanel.composer.interruptTitle' : 'staffPanel.composer.queueTitle') : t('staffPanel.composer.sendTitle')}
                        >
                          <SendIcon />
                        </Button>
                      </div>
                    </footer>
                  )}
                </div>
                {!isHired && staff.progress?.waiting && <WaitingCards items={staff.progress.waiting.map((w) => ({ ...w, staffId: staff.id }))} />}
              </>
            )}

            {isChat && !isHired && <ExternalActions staff={staff} />}
          </div>
          {/* 넓은 패널(760 이상): 오른쪽 '지금 하는 일' 칸 (시안 넓은 PC aside 240) */}
          {isHired && !isQuick && <NowAside staff={staff} className="phone:hidden hidden w-[240px] shrink-0 @min-[760px]/panel:flex" />}
        </div>
      </div>
    </aside>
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

/**
 * 소개 탭 (시안 staff-tools long, fill-spec §6-2): 이름·직무 · 생김새·레벨([생김새 바꾸기]) · 업무 지침 · 팀·일하는 곳 · 예약 업무 ·
 * 고급(일하는 AI·승인 방식) · 맨 아래 오늘 AI 사용량(+자세히 토큰). 업무 모드에선 레벨·경험치·생김새를 숨기고 끝낸 일 수만
 */
function Profile({ staff, usage }: { staff: Staff; usage: DailyRecord | null }) {
  const isWorkMode = useWorkMode()
  const [isLookOpen, setIsLookOpen] = useState(false)
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const schedules = useOffice(useShallow((s) => s.schedules.filter((x) => x.staffId === staff.id)))
  const setView = useOffice((s) => s.setView)
  const team = teams.find((tm) => tm.id === staff.teamId)
  const st = staff.stats
  const todayTokens = usage ? usage.tokensIn + usage.tokensOut : 0
  return (
    <section data-split-rest className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
      <div className="grid min-w-0 gap-3 @min-[720px]/panel:grid-cols-2 @min-[720px]/panel:items-start">
        <div className="flex min-w-0 flex-col gap-3">
          <section className={PANE}>
            <b className="text-[15px] leading-[22px] phone:text-base phone:leading-6">{t('v3tools.intro.nameRole')}</b>
            <NameRole key={`${staff.name}\n${staff.role}`} staff={staff} />
          </section>
          <section className={PANE}>
            <b className="text-[15px] leading-[22px] phone:text-base phone:leading-6">{t(isWorkMode ? 'v3tools.intro.record' : 'v3tools.intro.look')}</b>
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
          </section>
        </div>
        <InstructionsCard key={staff.systemPrompt} staff={staff} />
      </div>
      <EquipCard icon={<FolderIcon />} title={t('v3tools.intro.place')}>
        <label className="flex flex-col gap-1 text-xs phone:text-base">
          <span className="text-muted-foreground">
            {t('staffPanel.profile.team')} {team?.leadId === staff.id && (isWorkMode ? t('staffPanel.profile.lead') : t('staffPanel.profile.leader'))}
          </span>
          <NativeSelect value={staff.teamId ?? ''} onChange={(e) => void window.office.updateStaff(staff.id, { teamId: e.target.value || null })}>
            <option value="">{t('staffPanel.noTeam')}</option>
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <WorkDir staff={staff} />
        {staff.kind === 'hired' && <StaffRefDocs staff={staff} />}
      </EquipCard>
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
      {/* 일하는 AI(엔진)·승인 방식은 처음 쓰는 사람에게 필요 없는 말이라 고급 안에. 쓸 AI 종류·생각 깊이는 고급 › 도구 '일하는 방식' */}
      <AdvDetails note={t('v3tools.intro.adv')}>
        <label className="flex flex-col gap-1 text-xs phone:text-base">
          <span className="text-muted-foreground">{t('staffPanel.profile.engine')}</span>
          <EngineSelect staff={staff} />
        </label>
        {/* 결재 방식은 고용 때 정해져 표시만 — 이 직원 설정과 회사 전체 자동결재를 다른 줄로 나눠 무엇이 무엇인지 보이게 */}
        {staff.kind === 'hired' && (
          <div className="flex flex-col gap-1 text-xs phone:text-base">
            <span className="text-muted-foreground">{t('hire.approval')}</span>
            <span className="font-medium">{t(staff.approvalMode === 'acceptEdits' ? 'hire.approval.acceptEdits' : 'hire.approval.ask')}</span>
            <span className="text-muted-foreground">{t('staffPanel.profile.approvalNote')}</span>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground">{t('approvalStatus.company')}</span>
              <ApprovalStatusChips />
            </div>
          </div>
        )}
      </AdvDetails>
      {/* 맨 아래: 오늘 AI 사용량 — 토큰 수는 자세히 안에 (토큰은 처음 쓰는 사람이 모르는 말) */}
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
      {!isWorkMode && <LookDialog staff={staff} isOpen={isLookOpen} onClose={() => setIsLookOpen(false)} />}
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
          <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={handleKeyDown} className="h-10 text-sm phone:h-12 phone:text-base" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">{t('staffPanel.profile.role')}</span>
          <Input value={role} maxLength={40} onChange={(e) => setRole(e.target.value)} onKeyDown={handleKeyDown} className="h-10 text-sm phone:h-12 phone:text-base" />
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

  // 확인은 ConfirmButton 앱 창에서 받는다 (window.confirm 대신)
  const handleFire = async () => {
    const isDone = await window.office.fireExternal(staff.id).catch(() => false)
    if (!isDone) showToast(t('staffPanel.external.fireFailed'))
  }
  const handleRecruit = async () => {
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
            <ConfirmButton
              variant="default"
              size="sm"
              label={t('staffPanel.external.recruit')}
              title={t('staffPanel.external.recruit')}
              desc={t('staffPanel.external.recruitConfirm', { name: staff.name })}
              confirmLabel={t('staffPanel.external.recruit')}
              onConfirm={handleRecruit}
            />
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
          <ConfirmButton
            size="sm"
            className="text-muted-foreground ml-auto"
            icon={<UserMinusIcon />}
            label={t('staffPanel.external.fire')}
            title={t('staffPanel.external.fire')}
            desc={t('staffPanel.external.fireConfirm', { name: staff.name })}
            confirmLabel={t('staffPanel.external.fire')}
            isDanger
            disabled={!staff.pid}
            onConfirm={handleFire}
          />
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
