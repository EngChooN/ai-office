import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, ChevronLeftIcon, ClipboardPlusIcon, FilterIcon, PlayIcon, PlusIcon, RotateCcwIcon, SearchIcon, SendIcon, SparklesIcon, Trash2Icon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LayerProvider } from '@/components/ui/layer'
import { useFloatingFoot } from '@/components/floating-foot'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AttachButton, DraftAttachments, useDraftAttachments } from '@/components/attachments'
import { MentionTextarea } from '@/components/mention-text'
import { cn } from '@/lib/utils'
import { useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { handleComposerKey } from '@/lib/composerKeys'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { AiProvider, ChatMessage, QuickChatStats, Staff } from '@shared/types'
import { isLongAnswer, quickRoomId } from '@shared/quickChat'
import { friendlyError } from '@shared/ipcError'
import { roomKey } from '@shared/chatUnread'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { MessageList } from './ChatPage'
import { usePendingSends } from './usePendingSends'
import { engineName, openQuickStart, quickStateOf, quickTitleOf, startQuick, usageLevel, useQuickChats, type QuickState } from './QuickChat'
import { ErrorDetail } from './ErrorDetail'
import { useProviders } from './ProviderCards'
import { useChatView } from './chatView'
import { useNow } from './status'
import { useDecide } from './useDecide'
import { ComposerHintLine, FailBox, hhmm, keyHintProps, LoadingNote, MoreLink, Pane, PaneHead, QuickIcon, RoomTitlePill, Sk, TalkTabs } from './talkKit'

// 빠른 대화 = 임시 직원과 1:1 (시안 report/a/quickchat.js). '대화' 안 두 번째 탭 — 왼쪽 목록 맨 위 TalkTabs로 단체방과 오간다.
// 폰: 목록 1칸(대화는 뒤로='빠른 대화' 전체 화면) · 태블릿: 목록 42% + 대화 · PC: 목록 320 + 대화 · 넓은 PC: + 오른쪽 240 '빠른 대화는'·'이 대화'

/** 찾기·AI 거르기를 보이는 대화 수 */
const TOOLS_MIN = 7
const BADGE: Record<Exclude<QuickState, 'open'>, { variant: 'wait' | 'info' | 'ok' | 'neutral'; key: TKey }> = {
  waiting: { variant: 'wait', key: 'talk.quick.stWaiting' },
  writing: { variant: 'info', key: 'talk.quick.stWriting' },
  answered: { variant: 'ok', key: 'talk.quick.stAnswered' },
  closed: { variant: 'neutral', key: 'talk.quick.stClosed' },
}

/** 대화마다 마지막 글을 쓴 사람 (답변 받음 판단) */
function useLastFrom() {
  const chat = useOffice((s) => s.chat)
  return useMemo(() => {
    const last = new Map<string, ChatMessage>()
    for (const m of chat) if (m.room?.startsWith('quick:')) last.set(m.room, m)
    return last
  }, [chat])
}

export function QuickChatPage({ staff }: { staff: Staff | undefined }) {
  const chats = useQuickChats()
  const isLoaded = useOffice((s) => s.isLoaded)
  const isPhoneList = useChatView((s) => s.isPhoneList)
  const openCount = chats.filter((s) => !s.quickClosedAt).length
  const closedCount = chats.length - openCount
  const showDetail = Boolean(staff) && !isPhoneList
  return (
    // 칸 나누기는 창 폭이 아니라 이 화면 폭(@container/quick)으로 — 직원 패널을 넓혀 680 아래로 줄면 폰처럼 한 칸(목록 또는 대화, 대화 머리 ‹로 목록).
    // 680·832·1180 = 패널을 닫았을 때 예전 창 폭 768·1024·1400에서 메뉴판 폭을 뺀 값. 폰(768 미만)은 680을 넘어도 한 칸(md: — 92절 후속)
    <div className="@container/quick flex h-full min-h-0 flex-col">
      {/* 머리: 제목 + 설명 · '＋ 새 빠른 대화'(주). 단체방으로 가는 길은 왼쪽 목록 맨 위 전환 탭(TalkTabs, 12-07 대표 A안).
          폰은 이 머리 없이 단체방 목록처럼 목록 안 '대화 목록 n · ＋ 새 빠른 대화' 머리가 대신한다 (92절 후속) */}
      {isPhoneList && !showDetail && <span data-phone-list hidden />}
      <header className="flex shrink-0 flex-wrap items-center gap-3 px-4 pt-3 pb-2 max-md:hidden md:px-6 md:pt-4">
        <div className="min-w-0 flex-1 pl-1">
          <h1 className="m-0 text-[20px] leading-7 font-bold tracking-[-0.4px] md:text-[24px] md:leading-8">{t('talk.tab.quick')}</h1>
          <p className="text-muted-foreground m-0 text-[13px] leading-[18px] max-md:text-sm">{chats.length > TOOLS_MIN ? t('talk.quick.counts', { open: openCount, closed: closedCount }) : t('talk.quick.sub')}</p>
        </div>
        {/* page-actions: PC 머리 버튼을 하나씩 유리(주 = 파란 유리)로 — 다른 페이지 머리와 같은 규칙(index.css). 막대 통째 판은 두지 않는다 */}
        <div className="page-actions flex items-center gap-2">
          <Button onClick={() => openQuickStart()} className="max-md:hidden">
            <PlusIcon />
            {t('talk.quick.new')}
          </Button>
        </div>
      </header>
      <div className={cn('grid min-h-0 flex-1 grid-cols-1 gap-4 md:@min-[680px]/quick:grid-cols-[minmax(260px,42%)_minmax(0,1fr)] md:px-4 md:pb-4 @min-[832px]/quick:grid-cols-[320px_minmax(0,1fr)] lg:gap-6 lg:px-6 lg:pb-6 @min-[1180px]/quick:grid-cols-[320px_minmax(0,1fr)_240px]')}>
        <QuickList current={staff} className={cn(showDetail && 'max-md:hidden @max-[680px]/quick:hidden')} isLoaded={isLoaded} />
        <div className={cn('flex min-h-0 min-w-0 flex-col', !showDetail && 'max-md:hidden @max-[680px]/quick:hidden')}>
          {!isLoaded ? <LoadingConv /> : staff ? <Conversation key={staff.id} staff={staff} /> : <StartPanel />}
        </div>
        <QuickAside staff={staff} className="hidden @min-[1180px]/quick:flex" />
      </div>
    </div>
  )
}

/** 왼쪽 목록: 열린 대화 / 닫힌 대화 탭, 묶음 '답을 기다려요'·'최근', 찾기·AI 거르기(많을 때). 모든 대화를 이 목록 안에서 스크롤한다. */
function QuickList({ current, className, isLoaded }: { current: Staff | undefined; className?: string; isLoaded: boolean }) {
  const chats = useQuickChats()
  const openChatRoom = useOffice((s) => s.openChatRoom)
  const lastFrom = useLastFrom()
  const [tab, setTab] = useState<'open' | 'closed'>(() => (current?.quickClosedAt ? 'closed' : 'open'))
  useEffect(() => {
    if (current) setTab(current.quickClosedAt ? 'closed' : 'open')
  }, [current?.id, current?.quickClosedAt])
  const [query, setQuery] = useState('')
  const [engine, setEngine] = useState<AiProvider | null>(null)
  const now = useNow(60_000)
  const q = query.trim()
  const list = chats.filter((s) => (tab === 'closed') === Boolean(s.quickClosedAt) && (!engine || s.provider === engine) && (!q || quickTitleOf(s).includes(q)))
  const stateOf = (s: Staff) => quickStateOf(s, lastFrom.get(quickRoomId(s.id))?.from)
  const waiting = list.filter((s) => stateOf(s) === 'waiting')
  const recent = list.filter((s) => stateOf(s) !== 'waiting')
  const groups: [string, Staff[]][] = tab === 'open' ? [[t('talk.quick.groupWaiting', { count: waiting.length }), waiting], [t('talk.quick.groupRecent'), recent]] : [[t('talk.quick.groupRecent'), list]]
  const metaOf = (s: Staff) => {
    const st = stateOf(s)
    const last = lastFrom.get(quickRoomId(s.id))
    if (st === 'waiting') return `${engineName(s.provider)} · ${t('talk.quick.metaAsk')} · ${t('talk.quick.minutes', { count: Math.max(1, Math.floor((now - s.statusSince) / 60_000)) })}`
    const ts = s.quickClosedAt ?? last?.ts ?? s.hiredAt
    const isToday = new Date(ts).toDateString() === new Date(now).toDateString()
    return `${engineName(s.provider)} · ${isToday ? hhmm(ts) : fmtDate(ts, { month: 'numeric', day: 'numeric' })}`
  }
  const nextEngine = () => setEngine((e) => (e === null ? 'claude' : e === 'claude' ? 'codex' : null))
  return (
    // 폰은 단체방 목록(ChatRoomList)처럼 화면 가득·둥근 틀 없이 (92절 후속)
    <Pane label={t('talk.tab.quick')} className={cn('flex min-h-0 flex-col max-md:rounded-none max-md:shadow-none', className)}>
      {/* 맨 위 '단체방 | 빠른 대화' 전환 탭 — 단체방 방 목록과 같은 자리·같은 부품 */}
      <TalkTabs active="quick" />
      {/* 폰 머리: 단체방 목록의 '방 목록 n · ＋ 새 방' + 설명과 같은 자리·모양. PC는 화면 머리(header)가 맡는다 */}
      <div className="md:hidden">
        <PaneHead
          className="pt-3"
          title={t('talk.quick.listTitle')}
          count={chats.length}
          right={
            <MoreLink onClick={() => openQuickStart()} className="py-0">
              <PlusIcon className="size-3.5" />
              {t('talk.quick.new')}
            </MoreLink>
          }
        />
        <p className="text-muted-foreground m-0 px-4 pb-2.5 text-xs leading-[18px] max-md:text-base">{t('talk.quick.sub')}</p>
      </div>
      {/* 바로 위 '단체방/빠른 대화' 탭(ui/segmented)과 같은 유리 막대 + 고른 칸 밝은 유리(86절 D1) */}
      <div role="tablist" aria-label={t('talk.quick.listTabs')} className="glass-field mx-4 mt-3 max-md:mt-0.5 flex w-max max-w-[calc(100%-2rem)] rounded-full p-(--tab-inset)">
        {(['open', 'closed'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('flex h-10 items-center justify-center gap-1.5 rounded-full px-(--tab-pad-x) text-sm max-md:h-12 max-md:text-base', tab === k ? 'lg-on font-semibold' : 'font-medium hover:bg-white/50 dark:hover:bg-white/10')}>
            {t(k === 'open' ? 'talk.quick.tabOpen' : 'talk.quick.tabClosed')}
            <span className="text-muted-foreground">{k === 'open' ? chats.filter((s) => !s.quickClosedAt).length : chats.filter((s) => s.quickClosedAt).length}</span>
          </button>
        ))}
      </div>
      {chats.length >= TOOLS_MIN && (
        <div className="flex flex-wrap gap-2 px-4 pt-3">
          <label className="glass-field flex h-8 min-w-0 flex-[1_1_180px] items-center gap-2 rounded-full px-3 max-md:h-11 max-md:px-3.5">
            <SearchIcon className="text-muted-foreground size-4 shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('talk.quick.find')} aria-label={t('talk.quick.find')} className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none max-md:text-base" />
          </label>
          {/* 엔진 거르기 알약도 칩 유리 — 옆 찾기 칸(유리)과 맞춘다 (86절 D2) */}
          <button type="button" data-slot="chip" onClick={nextEngine} className="bg-fill inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold max-md:min-h-11 max-md:text-base">
            <FilterIcon className="size-4" />
            {t('talk.quick.aiFilter', { name: engine ? engineName(engine) : t('talk.quick.all') })}
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto max-md:pb-[var(--phone-foot,0px)]">
        {!isLoaded && (
          <div aria-hidden className="flex flex-col gap-3 p-4">
            <Sk className="h-4 w-4/5" />
            <Sk className="h-4 w-1/2" />
            <Sk className="h-4 w-3/5" />
          </div>
        )}
        {isLoaded && chats.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
            <QuickIcon size={48} />
            <h4 className="m-0 mt-2 text-lg leading-[26px] font-bold">{t('talk.quick.emptyTitle')}</h4>
            <p className="text-muted-foreground m-0 text-sm leading-[22px] max-md:text-base">{t('talk.quick.emptyDesc')}</p>
            <Button className="mt-3" onClick={() => openQuickStart()}>
              <PlusIcon />
              {t('talk.quick.new')}
            </Button>
          </div>
        )}
        {isLoaded &&
          chats.length > 0 &&
          groups.map(([title, rows]) => {
            if (rows.length === 0) return null
            return (
              <div key={title}>
                {/* 폰은 단체방 목록 묶음 제목과 같은 크기·흐린 색 (12-11 목록 손질) */}
                <h2 className="max-md:text-muted-foreground m-0 px-4 pt-3 pb-1 text-[13px] leading-5 font-bold max-md:text-sm max-md:leading-[18px]">{title}</h2>
                <div className="border-line border-t">
                  {rows.map((s) => {
                    const st = stateOf(s)
                    const isSel = current?.id === s.id
                    return (
                      <button key={s.id} type="button" aria-current={isSel ? 'true' : undefined} onClick={() => (openChatRoom(quickRoomId(s.id)), useChatView.setState({ isPhoneList: false }))} className={cn('flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left', isSel ? 'md:bg-sel max-md:hover:bg-fill' : 'hover:bg-fill')}>
                        {/* 폰은 단체방 줄과 같은 얼굴 28·위 2 */}
                        <span className="flex shrink-0 max-md:pt-0.5">
                          <QuickIcon size={32} className="max-md:size-7!" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <b className="line-clamp-2 text-sm leading-5 font-[650] [overflow-wrap:anywhere] max-md:text-base">{quickTitleOf(s)}</b>
                          <span className="text-muted-foreground mt-1.5 max-md:mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px] max-md:text-sm">
                            {st !== 'open' && <QuickBadge state={st} />}
                            <span>{metaOf(s)}</span>
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        {isLoaded && chats.length > 0 && list.length === 0 && <p className="text-muted-foreground px-4 py-4 text-sm">{q || engine ? t('talk.list.noMatch') : t(tab === 'open' ? 'talk.quick.noneOpen' : 'talk.quick.noneClosed')}</p>}
      </div>
    </Pane>
  )
}

function QuickBadge({ state }: { state: Exclude<QuickState, 'open'> }) {
  const b = BADGE[state]
  return (
    <Badge variant={b.variant}>
      {state === 'writing' && <PlayIcon className="fill-current" />}
      {t(b.key)}
    </Badge>
  )
}

/** 대화를 여는 중 (시안 loading) */
function LoadingConv() {
  return (
    <Pane className="flex min-h-0 flex-1 flex-col">
      <div className="p-4">
        <LoadingNote text={t('talk.quick.opening')} />
      </div>
      <div aria-hidden className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex justify-end">
          <Sk className="h-9 w-[45%]" />
        </div>
        <div className="flex gap-2.5">
          <Sk className="size-8 rounded-full" />
          <Sk className="h-[60px] w-[60%]" />
        </div>
      </div>
      <div className="border-line border-t p-3">
        <div className="bg-fill text-muted-foreground flex min-h-11 items-center rounded-full px-4 text-sm">{t('talk.quick.openingInput')}</div>
      </div>
    </Pane>
  )
}

/** 대화를 고르지 않았을 때 (빈 화면·처음): 어떤 AI와 + 예시 칩 + 입력칸에서 바로 시작. 실패하면 이유·다시 시도·다른 AI */
function StartPanel() {
  const defaultApproval = useOffice((s) => s.settings.quickApproval ?? 'ask')
  const [provider, setProvider] = useState<AiProvider>('claude')
  const [text, setText] = useState('')
  const files = useDraftAttachments()
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<{ engine: AiProvider; reason: string; raw: string } | null>(null)
  const { status } = useProviders(true)
  const examples = [t('talk.quick.ex1'), t('talk.quick.ex2'), t('talk.quick.ex3')]
  const fail = (p: AiProvider, reason: string, question: string, raw = '') => {
    setError({ engine: p, reason, raw })
    showToast({ kind: 'err', title: t('talk.quick.startFailToast'), desc: t('talk.quick.startFailToastDesc'), actions: [{ label: t('talk.quick.retry'), onClick: () => void start(question, p) }] })
  }
  const start = async (question = text, p = provider) => {
    if (!question.trim() && files.files.length === 0) return
    setIsBusy(true)
    setError(null)
    try {
      // 로그인 안 된 AI는 대화를 만들지 않고 이유를 보여 준다 (다시 시도 때는 로그인 상태를 다시 본다)
      const latest = error ? await window.office.providerStatus().catch(() => status) : status
      if (latest && latest[p].state !== 'ready') return fail(p, t('quick.needLoginReason', { engine: engineName(p) }), question)
      await startQuick({ provider: p, cwd: '', approvalMode: defaultApproval, model: 'default', question, files: files.files })
      setText('')
      files.clear()
    } catch (e) {
      const { text: reason, raw } = friendlyError(e, t('quick.start.failed'))
      fail(p, reason, question, raw)
    } finally {
      setIsBusy(false)
    }
  }
  const who = (on: AiProvider | null) => (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('talk.quick.whoTitle')}>
      {(['claude', 'codex'] as const).map((p) => (
        <button key={p} type="button" role="radio" aria-checked={p === on} onClick={() => (setProvider(p), error && void start(text, p))} className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full py-0 pr-4 pl-1.5 text-[13px] font-semibold max-md:min-h-12 max-md:text-sm', p === on ? 'bg-foreground text-background' : 'bg-fill')}>
          <QuickIcon size={24} />
          {engineName(p)}
          {p === on && <CheckIcon className="size-4" />}
        </button>
      ))}
    </div>
  )
  return (
    <Pane className="flex flex-col gap-5 overflow-y-auto p-5 max-md:rounded-none max-md:shadow-none">
      {error ? (
        <>
          <FailBox
            title={t('talk.quick.startFail')}
            actions={
              <>
                <Button size="sm" disabled={isBusy} onClick={() => void start(text, error.engine)}>
                  <RotateCcwIcon />
                  {t('talk.quick.retry')}
                </Button>
                {!IS_REMOTE_SCREEN && (
                  <Button size="sm" variant="secondary" onClick={() => void (error.engine === 'codex' ? window.office.openCodexLogin() : window.office.openClaudeLogin())}>
                    {t('talk.quick.connect')}
                  </Button>
                )}
              </>
            }
          >
            {error.reason} {text.trim() && t('talk.quick.questionKept', { text: text.trim() })}
            <ErrorDetail raw={error.raw} />
          </FailBox>
          <div>
            <div className="text-muted-foreground mb-1.5 text-xs font-semibold max-md:text-sm">{t('talk.quick.otherAi')}</div>
            {who(null)}
          </div>
        </>
      ) : (
        <>
          <h2 className="m-0 text-lg leading-[26px] font-[650]">{t('talk.quick.whoTitle')}</h2>
          {who(provider)}
          <div className="flex flex-wrap gap-2">
            {examples.map((x) => (
              // 예시 알약 = 칩과 같은 유리(data-slot="chip", 86절 D2)
              <button key={x} type="button" data-slot="chip" onClick={() => setText(x)} className="bg-fill hover:bg-fill-hover min-h-10 rounded-full px-4 text-[13px] font-semibold max-md:min-h-12 max-md:text-sm">
                {x}
              </button>
            ))}
          </div>
        </>
      )}
      {files.files.length > 0 && <DraftAttachments files={files.files} onRemove={files.remove} />}
      <div className="bg-fill flex min-h-12 items-end gap-2 rounded-[24px] p-1">
        {/* ＋ 파일 붙이기 (대화 안 입력 줄의 ＋와 같다) */}
        <AttachButton onPick={files.add} className="text-primary hover:bg-fill-hover inline-flex size-10 shrink-0 items-center justify-center rounded-full">
          <span className="sr-only">{t('talk.plus.attach')}</span>
          <PlusIcon aria-hidden className="size-5" />
        </AttachButton>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => handleComposerKey(e, () => void start(), setText)}
          {...files.bind}
          rows={1}
          {...keyHintProps(t('talk.quick.askPh', { engine: engineName(provider) }))}
          aria-label={t('talk.quick.askPh', { engine: engineName(provider) })}
          className="field-sizing-content placeholder:text-muted-foreground placeholder:truncate max-h-32 min-h-10 flex-1 resize-none bg-transparent py-2 text-sm outline-none max-md:text-base"
        />
        <Button disabled={(!text.trim() && files.files.length === 0) || isBusy} onClick={() => void start()} className="shrink-0">
          <SendIcon />
          {isBusy ? t('approval.processing') : t('quick.send')}
        </Button>
      </div>
      <ComposerHintLine />
    </Pane>
  )
}

/** 대화 글을 업무 카드 본문·지식으로 옮길 때 쓰는 기록 (최근부터 글자 수 안에서) */
function transcript(messages: ChatMessage[], staffName: string, max: number) {
  const out: string[] = []
  let size = 0
  for (const m of [...messages].reverse()) {
    const line = `${m.from === 'me' ? t('talk.me') : staffName}: ${m.text.trim()}`
    if (size + line.length > max) break
    out.unshift(line)
    size += line.length + 2
  }
  return out.join('\n\n')
}

/** 업무로 만들기: 대화 제목·내용으로 업무 카드를 만든다 (업무 보드에 생기고, 보고·결과물에 남는다) */
async function makeTask(s: Staff, messages: ChatMessage[]) {
  try {
    const task = await window.office.createTask({ title: quickTitleOf(s), detail: `${t('talk.quick.taskFrom')}\n\n${transcript(messages, engineName(s.provider), 4000)}`, teamId: null })
    showToast({ kind: 'ok', title: t('talk.quick.taskMade'), desc: quickTitleOf(s), taskId: task.id, actions: [{ label: t('talk.quick.toBoard'), onClick: () => useOffice.getState().setView('board') }] })
  } catch {
    showToast({ kind: 'err', title: t('talk.quick.taskFail') })
  }
}

/** 지식으로 남기기: 마지막 답을 회사 지식(배운 점)으로 */
async function saveAsKnowledge(s: Staff, messages: ChatMessage[]) {
  const answer = [...messages].reverse().find((m) => m.from === s.id)
  if (!answer) return
  try {
    await window.office.saveKnowledge({ kind: 'learning', title: quickTitleOf(s).slice(0, 80), body: answer.text.trim().slice(0, 1000), tags: ['quick'] })
    showToast({ kind: 'ok', title: t('talk.quick.knowSaved'), desc: quickTitleOf(s), actions: [{ label: t('talk.quick.toKnow'), onClick: () => useOffice.getState().setView('knowledge') }] })
  } catch {
    showToast({ kind: 'err', title: t('talk.quick.knowFail') })
  }
}

/** 대화 닫기: 닫힌 대화로 보관하고 알림 (결과 보기 = 그 대화) */
async function closeChat(s: Staff) {
  try {
    await window.office.closeQuickChat(s.id)
    showToast({ kind: 'ok', title: t('talk.quick.closed'), desc: t('talk.quick.closedDesc', { title: quickTitleOf(s) }), actions: [{ label: t('talk.quick.seeResult'), onClick: () => useOffice.getState().openChatRoom(quickRoomId(s.id)) }] })
  } catch {
    showToast({ kind: 'err', title: t('talk.quick.closeFail') })
  }
}

/** 대화 한 개: 머리(제목·빠른 대화·엔진, 업무로 만들기, ✕ 닫기) + 대화 + 상태 줄 + 입력 줄(＋ 첨부) */
function Conversation({ staff: s }: { staff: Staff }) {
  const room = quickRoomId(s.id)
  const pendingSends = usePendingSends()
  const chat = useOffice((st) => st.chat)
  const messages = useMemo(() => chat.filter((m) => m.room === room), [chat, room])
  const last = messages.at(-1)
  const state = quickStateOf(s, last?.from)
  const engine = engineName(s.provider)
  const title = quickTitleOf(s)
  const hasAnswer = messages.some((m) => m.from === s.id)
  const isPhoneList = useChatView((st) => st.isPhoneList)
  // 폰 아래 고정 승인·반려: 기다리는 허락 요청 중 가장 먼저 온 것 (질문은 카드에서 답한다)
  const permit = s.approvals.find((a) => !a.questions)
  const foot = useFloatingFoot()
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const remove = async () => {
    setIsDeleting(true)
    try {
      await window.office.deleteQuickChat(s.id)
      useOffice.getState().setChatRoom(null)
      useChatView.setState({ isPhoneList: true })
      setIsDeleteOpen(false)
    } catch {
      showToast({ kind: 'err', title: t('quick.deleteFailed') })
    } finally {
      setIsDeleting(false)
    }
  }
  // 제목 알약 부제: 단체방('팀 방 · 4명 · ○○ 리더')과 같은 결로 '빠른 대화 · 엔진 · 상태'
  const subline = [t('talk.tab.quick'), engine, t(s.quickClosedAt ? 'talk.quick.stClosed' : 'talk.quick.openChat')].join(' · ')
  const pillIcon = <SparklesIcon className="size-[17px]" />
  // 머리 오른쪽 ○: 열린 대화는 ✕ 닫기, 닫힌 대화는 지우기
  const endButton = (size: string) =>
    s.quickClosedAt ? (
      <Button variant="ghost" size="icon" className={cn('glass glass-btn shrink-0 rounded-full', size)} onClick={() => setIsDeleteOpen(true)} aria-label={t('quick.delete')} title={t('quick.delete')}>
        <Trash2Icon className="size-5" />
      </Button>
    ) : (
      <Button variant="ghost" size="icon" className={cn('glass glass-btn shrink-0 rounded-full', size)} onClick={() => void closeChat(s)} aria-label={t('talk.quick.close')} title={t('talk.quick.close')}>
        <XIcon className="size-5" />
      </Button>
    )
  // 떠 있는 머리 높이 → --head-h (대화 목록 위 여백·위 흐림 높이, ChatPage와 같은 방식)
  const headRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = foot.boxRef.current
    const head = headRef.current
    if (!box || !head) return
    const set = () => box.style.setProperty('--head-h', `${head.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(head, { box: 'border-box' })
    return () => ro.disconnect()
  }, [foot.boxRef])
  return (
    <Pane label={title} className="flex min-h-0 flex-1 flex-col max-md:rounded-none max-md:shadow-none">
      {/* 폰에서 대화를 열면 아래 탭을 숨긴다 (PhoneShell — index.css .phone-shell:has([data-phone-room])) */}
      {!isPhoneList && <span data-phone-room hidden />}
      {/* 상단 A안(90절, 단체방과 같은 모양): 막힌 띠 없이 뒤로 ○ · 제목 알약(반짝이 + 제목 + '빠른 대화 · 엔진 · 상태') · 오른쪽 ○ 가 떠 있고,
          대화는 그 밑으로 흐려지며 지나간다. 머리 높이는 --head-h, 상태 줄·입력줄·폰 승인 줄 높이는 --foot-h로 대화 목록이 비운다 */}
      <div ref={foot.boxRef} data-room-float={!isPhoneList || undefined} className="relative flex min-h-0 flex-1 flex-col">
        <MessageList room={room} searchQuery="" pending={pendingSends.items} onRetry={pendingSends.retry} isQuick hello={<p className="text-muted-foreground m-auto py-10 text-center text-sm max-md:text-base">{t('talk.quick.helloConv', { engine })}</p>} />
        <div aria-hidden className="room-fade-t" />
        <div aria-hidden className="room-fade-b" />
        <div ref={headRef} className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 px-3 pt-[calc(var(--phone-head,0px)+6px)] md:px-4 md:pt-3.5 [&>*]:pointer-events-auto">
          {/* 폰: 뒤로 · 제목 알약 · ✕ 대화 닫기(닫힌 대화는 지우기). 버튼이 하나라 ⋯ 로 묶지 않는다 — 업무로 만들기는 아래 상태 줄에 */}
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <Button variant="ghost" size="icon" className="glass glass-btn size-[46px] shrink-0 rounded-full" onClick={() => useChatView.setState({ isPhoneList: true })} aria-label={t('talk.backTo', { name: t('talk.tab.quick') })}>
              <ChevronLeftIcon className="size-[22px]" />
            </Button>
            <RoomTitlePill name={title} subline={subline} isLoaded icon={pillIcon} className="flex-1" />
            {endButton('size-[46px]')}
          </div>
          {/* 768+: 좁은 본문(한 칸)이면 ‹ · 제목 알약(왼쪽, 420까지) · 업무로 만들기 · ✕. 업무로 만들기 글자는 머리 폭 520 이상, 좁으면 동그라미로 접는다 */}
          <div className="@container/head flex min-w-0 items-center gap-2 max-md:hidden">
            <Button variant="ghost" size="icon" className="glass glass-btn hidden size-11 shrink-0 rounded-full @max-[680px]/quick:inline-flex" onClick={() => useChatView.setState({ isPhoneList: true })} aria-label={t('talk.backTo', { name: t('talk.tab.quick') })}>
              <ChevronLeftIcon className="size-5" />
            </Button>
            <RoomTitlePill name={title} subline={subline} isLoaded icon={pillIcon} className="max-w-[420px] min-w-0 shrink" />
            <span className="flex-1" />
            <Button variant="ghost" size="icon" className="glass glass-btn size-11 shrink-0 rounded-full @min-[520px]/head:h-10 @min-[520px]/head:w-auto @min-[520px]/head:gap-1.5 @min-[520px]/head:px-3.5" disabled={!hasAnswer} onClick={() => void makeTask(s, messages)} aria-label={t('talk.quick.toTask')} title={t('talk.quick.toTask')}>
              <ClipboardPlusIcon className="size-5 @min-[520px]/head:size-[17px]" />
              <span className="hidden text-sm font-semibold @min-[520px]/head:inline">{t('talk.quick.toTask')}</span>
            </Button>
            {endButton('size-11')}
          </div>
        </div>
        <div ref={foot.footRef} className="foot-float flex flex-col">
          <QuickFoot staff={s} state={state} lastTs={last?.ts} longAnswer={last && last.from === s.id && isLongAnswer(last.text) ? last.text : undefined} onTask={() => void makeTask(s, messages)} onKnow={() => void saveAsKnowledge(s, messages)} hasAnswer={hasAnswer} />
          <QuickComposer staff={s} onSend={pendingSends.send} hasActBar={Boolean(permit)} />
          {permit && <QuickActBar key={permit.id} approvalId={permit.id} />}
        </div>
      </div>
      <Dialog open={isDeleteOpen} onOpenChange={(open) => !isDeleting && setIsDeleteOpen(open)}>
        <DialogContent isConfirm>
          <DialogHeader>
            <DialogTitle>{t('quick.delete')}</DialogTitle>
            <DialogDescription className="whitespace-pre-line">{t('quick.confirmDelete', { title })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={isDeleting} onClick={() => setIsDeleteOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" disabled={isDeleting} onClick={() => void remove()}>
              <Trash2Icon />
              {isDeleting ? t('approval.processing') : t('quick.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Pane>
  )
}

/** 폰 아래 고정 행동 줄 (시안 quickchat.js waiting actbar): 반려(보조) · 승인(주). 아래 탭 자리에 뜬 유리 알약, 입력 줄은 그 위. 키보드가 열리면 숨긴다 */
function QuickActBar({ approvalId }: { approvalId: string }) {
  const { isBusy, isDone, isFailed, decide } = useDecide(approvalId)
  if (isDone) return null
  return (
    <div className="shrink-0 px-4 pb-[max(16px,env(safe-area-inset-bottom))] md:hidden in-data-keyboard:hidden">
      {isFailed && <p className="text-err m-0 px-2 pb-2 text-sm">{t('secretary.approvals.failed')}</p>}
      {/* 떠 있는 유리 줄 위 버튼은 흐림 없는 유리 질감(plate, 86절 B1) */}
      <LayerProvider value="plate">
        <div className="glass flex gap-2 rounded-full p-2">
          <Button size="lg" variant="secondary" className="flex-1" disabled={isBusy} onClick={() => void decide(false)}>
            {t('inbox.reject')}
          </Button>
          <Button size="lg" className="flex-1" disabled={isBusy} onClick={() => void decide(true)}>
            {isBusy ? t('approval.processing') : t('inbox.approve')}
          </Button>
        </div>
      </LayerProvider>
    </div>
  )
}

/** 긴 답 원문을 클립보드로 */
async function copyAnswer(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    showToast({ kind: 'ok', title: t('quick.long.copied') })
  } catch {
    showToast({ kind: 'err', title: t('quick.long.copyFail') })
  }
}

/** 입력 줄 위 상태: 쓰는 중(엔진 · n초째 · 멈추기) / 답변 받음 · 닫힘 + 지식으로 남기기·업무로 만들기. 답이 길면(시안 long) 원문 복사 안내 + 업무로 만들기를 앞에 */
function QuickFoot({ staff: s, state, lastTs, longAnswer, onTask, onKnow, hasAnswer }: { staff: Staff; state: QuickState; lastTs: number | undefined; longAnswer?: string; onTask: () => void; onKnow: () => void; hasAnswer: boolean }) {
  const now = useNow(5_000)
  if (state === 'writing') {
    const sec = Math.max(1, Math.floor((now - s.statusSince) / 1000))
    return (
      // 떠 있는 입력줄 위라 뒤로 대화가 지나가도 읽히게 유리 판에 (단체방·직원 패널과 같게)
      <div className="lg-plate text-primary-press mx-4 mt-2 flex shrink-0 flex-wrap items-center gap-2 self-start rounded-2xl px-3 py-1.5 text-xs max-md:text-sm">
        <QuickBadge state="writing" />
        <span>{t(sec < 60 ? 'talk.quick.writingSec' : 'talk.quick.writingMin', { engine: engineName(s.provider), count: sec < 60 ? sec : Math.floor(sec / 60) })}</span>
        <MoreLink className="py-0" onClick={() => void window.office.interrupt(s.id)}>
          {t('talk.quick.stop')}
        </MoreLink>
      </div>
    )
  }
  if (state !== 'answered' && state !== 'closed') return null
  return (
    <div className="lg-plate mx-4 mt-2 flex shrink-0 flex-col items-center gap-1 self-center rounded-2xl px-4 py-2">
      {state === 'answered' && lastTs && <p className="text-ok m-0 text-xs font-semibold max-md:text-sm">{t('talk.quick.answeredAt', { time: hhmm(lastTs) })}</p>}
      {state === 'closed' && <p className="text-muted-foreground m-0 text-xs max-md:text-sm">{t('quick.head.closed')}</p>}
      {longAnswer && (
        <p className="text-muted-foreground m-0 flex flex-wrap items-center justify-center gap-x-1 text-center text-xs max-md:text-sm">
          <span>{t('quick.long.lead')} ·</span>
          <MoreLink className="py-0" onClick={() => void copyAnswer(longAnswer)}>
            {t('quick.long.copy')}
          </MoreLink>
          <span>· {t('quick.long.tail')}</span>
        </p>
      )}
      {hasAnswer && (
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {longAnswer ? (
            <>
              <Button size="sm" variant="secondary" onClick={onTask}>
                {t('talk.quick.toTask')}
              </Button>
              <Button size="sm" variant="ghost" onClick={onKnow}>
                {t('talk.quick.toKnowledge')}
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="secondary" onClick={onKnow}>
                {t('talk.quick.toKnowledge')}
              </Button>
              <Button size="sm" variant="ghost" onClick={onTask}>
                {t('talk.quick.toTask')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** 빠른 대화 입력 줄: ＋(첨부) · 글(자리표시에 키 안내) · 보내기. 전달 방식은 없다(일하는 중이면 끝나면 보내기). 닫힌 대화도 보내면 다시 열린다 */
function QuickComposer({ staff: s, onSend, hasActBar }: { staff: Staff; onSend: ReturnType<typeof usePendingSends>['send']; hasActBar: boolean }) {
  const room = quickRoomId(s.id)
  const [draft, setDraft] = useDraft(`chat:${room}:draft`, '')
  const files = useDraftAttachments(`chat:${room}:files`)
  const addFailed = useChatView((st) => st.addFailed)
  const send = async () => {
    const text = draft.trim()
    if (!text && files.files.length === 0) return
    const picked = files.files
    setDraft('')
    files.clear()
    try {
      const attachments = await files.upload(picked)
      if (!(await onSend({ text, attachments, room, mode: 'wait', replyTo: undefined }))) throw new Error('send failed')
    } catch {
      addFailed({ room: roomKey(room), text, files: picked, mode: 'wait' })
    }
  }
  return (
    // 아래 고정 줄이 있으면 화면 끝 여백은 그 줄이 가진다 (시안 .app.has-actbar .room-foot)
    <div className={cn('flex shrink-0 flex-col gap-2 px-3 pt-2 md:px-4 md:py-3', hasActBar ? 'pb-3 in-data-keyboard:pb-[34px]' : 'pb-[34px]', 'phone:pb-2')}>
      {files.files.length > 0 && (
        <div className="lg-plate rounded-2xl px-3 py-2">
          <DraftAttachments files={files.files} onRemove={files.remove} />
        </div>
      )}
      {/* 입력칸 2안(90절): ＋ · 글 · 보내기가 한 알약 — ChatPage와 같은 크기. 빠른 대화의 ＋는 파일 붙이기 하나라 메뉴 없이 바로 고르기 */}
      <div className="glass-field lgx-field flex min-w-0 items-end gap-2.5 rounded-[25px] p-1.5 max-md:rounded-[27px] max-md:p-[7px]">
        <AttachButton onPick={files.add} className="lgs lg-on text-primary inline-flex size-[38px] shrink-0 items-center justify-center rounded-full max-md:size-10">
          <span className="sr-only">{t('talk.plus.attach')}</span>
          <PlusIcon aria-hidden className="size-5" />
        </AttachButton>
        <div className="flex min-w-0 flex-1 items-end">
          <MentionTextarea
            value={draft}
            targets={[]}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => handleComposerKey(e, () => void send(), setDraft)}
            {...files.bind}
            rows={1}
            {...keyHintProps(t('talk.input.quick'))}
            aria-label={t('talk.input.quick')}
            className="field-sizing-content placeholder-shown:field-sizing-fixed placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap placeholder:truncate placeholder:text-muted-foreground max-h-32 min-h-[38px] flex-1 resize-none border-0 bg-transparent px-0 py-[9px] text-sm leading-5 shadow-none placeholder-shown:h-[38px] focus-visible:ring-0 max-md:min-h-10 max-md:py-2 max-md:text-base max-md:leading-6 max-md:placeholder-shown:h-10"
          />
        </div>
        <Button onClick={() => void send()} disabled={!draft.trim() && files.files.length === 0} size="icon" className="glass-send lgs-in size-[38px] shrink-0 rounded-full max-md:size-10" aria-label={t('quick.send')} title={t('quick.send')}>
          <SendIcon className="size-[18px] max-md:size-5" />
        </Button>
      </div>
    </div>
  )
}

/** 넓은 PC 오른쪽 240: '빠른 대화는'(설명 3줄) · '이 대화'(메시지·첨부·글자 수·AI 사용량 + 업무로 만들기) */
function QuickAside({ staff: s, className }: { staff: Staff | undefined; className?: string }) {
  const chat = useOffice((st) => st.chat)
  const room = s ? quickRoomId(s.id) : ''
  const messages = useMemo(() => (s ? chat.filter((m) => m.room === room) : []), [chat, room, s])
  const [stats, setStats] = useState<QuickChatStats | null>(null)
  const lastId = messages.at(-1)?.id
  useEffect(() => {
    if (!s) return
    let isLive = true
    window.office
      .quickChatStats()
      .then((v) => isLive && setStats(v))
      .catch(() => isLive && setStats(null))
    return () => {
      isLive = false
    }
    // 대화가 바뀌거나 새 글이 올 때 다시 잰다
  }, [s?.id, lastId])
  const files = messages.reduce((n, m) => n + (m.attachments?.length ?? 0), 0)
  const chars = messages.reduce((n, m) => n + m.text.length, 0)
  const use = s && stats?.perChat?.[s.id]
  return (
    <aside className={cn('flex min-h-0 flex-col gap-4 overflow-y-auto', className)}>
      <Pane className="p-4">
        <div className="text-muted-foreground mb-1.5 text-xs font-semibold">{t('talk.quick.asideWhat')}</div>
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] leading-5">
          <li>· {t('talk.quick.aside1')}</li>
          <li>· {t('talk.quick.aside2')}</li>
          <li>· {t('talk.quick.aside3')}</li>
        </ul>
      </Pane>
      {s && (
        <Pane className="p-4">
          <div className="text-muted-foreground mb-1.5 text-xs font-semibold">{t('talk.quick.asideThis')}</div>
          <p className="m-0 text-[13px] leading-5">
            {[t('talk.quick.msgCount', { count: messages.length }), t('talk.quick.fileCount', { count: files }), chars > 1000 ? t('talk.quick.charCount', { count: chars.toLocaleString() }) : null, use ? t('talk.quick.usage', { level: usageLevel(use.tokensIn + use.tokensOut) }) : null].filter(Boolean).join(' · ')}
          </p>
          <MoreLink disabled={!messages.some((m) => m.from === s.id)} onClick={() => void makeTask(s, messages)}>
            {t('talk.quick.toTask')} ›
          </MoreLink>
        </Pane>
      )}
    </aside>
  )
}
