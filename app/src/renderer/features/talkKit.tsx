import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDownIcon, ChevronLeftIcon, CopyIcon, MessagesSquareIcon, PresentationIcon, ReplyIcon, SparklesIcon, UsersIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { copyText } from '@/lib/copyText'
import { showToast } from '@/lib/toast'
import { EXIT_MS, useBump, useExit } from '@/lib/motion'
import { IS_TOUCH } from '@/shell'
import { IS_WINDOWS } from '@/lib/platform'
import { NEWLINE_HINT } from '@/lib/composerKeys'
import { useBackButton, useBackLayer } from '@/mobile/backStack'
import { t } from '@shared/i18n'
import { openQuickList, openRoomsTab, type ChatTab } from './chatView'

// 대화 4종(단체방·빠른 대화·단체방 만들기·빠른 대화 창)이 같이 쓰는 작은 부품 — 시안 kit.js·theme.css의 .pane·.sh·.more-link·.impact·.adv·.failbox·키 안내

/** 흰 판 (시안 .pane) — 768 미만 방 화면은 판 모양을 빼고 화면 가득 */
export function Pane({ className, children, label, as = 'section' }: { className?: string; children: ReactNode; label?: string; as?: 'section' | 'aside' }) {
  const Tag = as
  return (
    <Tag aria-label={label} className={cn('bg-surface min-w-0 overflow-hidden rounded-card shadow-(--shadow-card)', className)}>
      {children}
    </Tag>
  )
}

/** 판 머리 (시안 .sh): 제목 + 수 + 오른쪽 */
export function PaneHead({ title, count, right, className }: { title: ReactNode; count?: number | string; right?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-wrap items-baseline justify-between gap-2 px-4 pt-4 pb-1', className)}>
      <h2 className="m-0 text-[15px] leading-[22px] font-bold max-md:text-base">
        {title}
        {count !== undefined && <span className="text-primary"> {count}</span>}
      </h2>
      {right}
    </div>
  )
}

/**
 * 왼쪽 목록 맨 위 '단체방 | 빠른 대화' 전환 탭 (12-07 대표 A안): 방 목록(ChatRoomList)과 빠른 대화 목록(QuickList)이
 * 같은 자리에 같은 부품을 둔다 — 두 화면을 오가는 길은 이것 하나. 누르면 단체방은 마지막으로 본 방, 빠른 대화는 목록으로.
 * active가 null이면(회의실 등 다른 화면에 놓인 목록) 어느 쪽도 고른 표시가 없다. onPick은 겹쳐 펼친 목록을 닫을 때
 */
export function TalkTabs({ active, onPick, className }: { active: ChatTab | null; onPick?: () => void; className?: string }) {
  const go = (tab: ChatTab) => {
    if (tab === active) return
    if (tab === 'rooms') openRoomsTab()
    else openQuickList()
    onPick?.()
  }
  // 결재 탭·상태 막대와 같은 B안 유리 막대(Segmented) — 고른 칸은 밝은 유리 알약이 미끄러진다 (12-09 대표 '여기도 리퀴드가 아님').
  // 막대는 칸 폭만큼, PC는 줄 가운데에 (98절, 12-11 대표 지시), 폰·태블릿 배치는 오늘의 업무 탭 줄처럼 왼쪽 16px에 붙인다 (12-15 대표 지시)
  return (
    <Segmented
      role="tablist"
      size="sm"
      memoryKey="talk"
      aria-label={t('talk.tabs.label')}
      value={active ?? ('' as ChatTab)}
      onValueChange={go}
      options={(['rooms', 'quick'] as const).map((k) => {
        const Icon = k === 'rooms' ? MessagesSquareIcon : SparklesIcon
        return {
          value: k,
          label: (
            <>
              <Icon className="size-4 shrink-0 @max-[300px]/rl:hidden" />
              <span className="truncate">{t(k === 'rooms' ? 'talk.tab.rooms' : 'talk.tab.quick')}</span>
            </>
          ),
        }
      })}
      className={cn('talk-tabs phone:ml-4 phone:mr-auto mx-auto mt-4 max-w-[calc(100%-2rem)] shrink-0', className)}
    />
  )
}

/** 파란 글자 링크 버튼 (시안 .more-link) */
export function MoreLink({ onClick, children, className, disabled }: { onClick?: () => void; children: ReactNode; className?: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn('text-primary inline-flex items-center gap-1 py-2 text-left text-[13px] leading-5 font-semibold hover:underline disabled:text-muted-foreground disabled:no-underline max-md:min-h-12 max-md:text-sm', className)}>
      {children}
    </button>
  )
}

/** 영향 한 줄 (시안 R.impact): 승인하면 무슨 일이 생기는지 알약 몇 개 */
export function Impact({ items }: { items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className="flex min-w-0 flex-wrap gap-x-2 gap-y-1 text-[13px] leading-5 max-md:text-base">
      {items.map((x) => (
        <span key={x} className="bg-fill inline-flex items-center rounded-full px-2.5 py-0.5 [overflow-wrap:anywhere]">
          {x}
        </span>
      ))}
    </div>
  )
}

/** 접힌 '고급'·'자세히' (시안 R.adv): 기본 닫힘, 접힌 줄에 꼬리표 + 한 줄 요약 */
export function Adv({ label, note, children, defaultOpen = false, className }: { label: string; note?: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(defaultOpen)
  return (
    <div className={cn('bg-(--surface) rounded-in', className)}>
      <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((v) => !v)} className="text-muted-foreground flex min-h-11 w-full items-center gap-2 px-3.5 py-2 text-left text-[13px] leading-5 font-semibold max-md:min-h-12 max-md:text-sm">
        <span className="bg-fill text-foreground inline-flex h-[22px] shrink-0 items-center rounded-full px-2.5 text-xs">{label}</span>
        {note && <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{note}</span>}
        <ChevronDownIcon className={cn('ml-auto size-4 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />
      </button>
      {isOpen && (
        <div id={id} className="flex flex-col gap-3 px-3.5 pb-3.5">
          {children}
        </div>
      )}
    </div>
  )
}

/** 실패 상자 (시안 .failbox): 빨간 제목 + 설명 + 버튼 */
export function FailBox({ title, children, actions, className }: { title: string; children?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cn('bg-err-bg rounded-(--r-in) p-4 text-left', className)}>
      <b className="text-err block text-sm leading-5 max-md:text-base">! {title}</b>
      {children && <div className="text-foreground mt-0.5 text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm">{children}</div>}
      {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** 키 안내 글 (시안 .chat-keys): PC는 Enter 보내기·줄바꿈 키, 휴대폰은 '줄바꿈은 Enter, 보내기는 버튼' */
export const keyHintText = () => t(IS_TOUCH ? 'talk.keys.touch' : IS_WINDOWS ? 'talk.keys.win' : 'talk.keys.mac')

/**
 * 입력칸 키 안내: 입력 아래 줄을 따로 두지 않고(입력부 높이 = 시안 R.roomInput) 자리표시 뒤에 줄바꿈 키를 붙인다 — 비서 입력칸과 같은 방식.
 * 휴대폰(터치)은 Enter가 원래 줄바꿈이라 자리표시는 그대로. 전체 안내는 title(마우스 올림·화면 읽기 설명)로 늘 남긴다
 */
export function keyHintProps(placeholder: string) {
  return { placeholder: IS_TOUCH ? placeholder : `${placeholder} · ${String(NEWLINE_HINT)}`, title: keyHintText() }
}

/**
 * 자리표시가 칸에 다 들어가는 문구를 고른다 — 긴 것부터 넣어 보고 안 들어가면 다음 것, 다 안 들어가면 마지막 것.
 * textarea 자리표시는 Chrome에서 …이 안 붙고 글자 중간이 잘리므로(12-10 폰 390 '정리드에게 지시하' 잘림) 칸 폭을 재서 문구를 바꾼다.
 * 칸 폭이 바뀌면(보내는 방식 ▾ 등장·게임 테마 글꼴·창 크기) 다시 잰다. 칸은 탭에 따라 생겼다 없어지므로 ref 대신 요소를 받는다
 */
export function useFitPlaceholder(el: HTMLTextAreaElement | null, candidates: string[]) {
  const key = candidates.join('\n')
  const [fit, setFit] = useState(candidates[0])
  useLayoutEffect(() => {
    const list = key.split('\n')
    if (!el) return setFit(list[0])
    const ctx = document.createElement('canvas').getContext('2d')
    const measure = () => {
      const st = getComputedStyle(el, '::placeholder')
      const box = el.clientWidth - parseFloat(st.paddingLeft || '0') - parseFloat(st.paddingRight || '0')
      if (!ctx || box <= 0) return setFit(list[0])
      ctx.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      setFit(list.find((s) => ctx.measureText(s).width <= box) ?? list[list.length - 1])
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    // 테마(글꼴)만 바뀌고 칸 폭은 그대로일 때도 다시 잰다
    const mo = new MutationObserver(measure)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin', 'class'] })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [el, key])
  return fit
}

/**
 * 입력칸 아래 짧은 한 줄 힌트 (C2): 키(Enter 전송·Shift+Enter 줄바꿈 — 폰은 화면 키보드라 뺌) · 파일 끌어놓기 · / 명령 · @ 부르기.
 * 그 입력칸이 지원하는 것만 켠다 — @는 방 대화에만, / 는 직원 1:1에만
 */
export function ComposerHintLine({ isFiles = false, isSlash = false, isMention = false }: { isFiles?: boolean; isSlash?: boolean; isMention?: boolean }) {
  const parts = [!IS_TOUCH && t('composerHint.keys'), isFiles && t(IS_TOUCH ? 'composerHint.filesTouch' : 'composerHint.files'), isSlash && t('composerHint.slash'), isMention && t('composerHint.mention')].filter(Boolean)
  if (parts.length === 0) return null
  // 폰 앱은 안내 줄을 두지 않는다 — 입력칸을 바닥에 붙인다 (12-10 폰 피드백 3번)
  return <p className="text-muted-foreground mobile:hidden m-0 px-3 text-[11px] leading-4 max-md:text-xs">{parts.join(' · ')}</p>
}

/** 빠른 대화 임시 직원 표시: 얼굴 대신 sparkle 원 (시안 quickchat .quickchat-ico) */
export function QuickIcon({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span aria-hidden className={cn('bg-sel text-primary inline-flex shrink-0 items-center justify-center rounded-full', className)} style={{ width: size, height: size }}>
      <SparklesIcon style={{ width: Math.round(size * 0.55), height: Math.round(size * 0.55) }} />
    </span>
  )
}

/**
 * 방 목록 맨 위 바로가기 동그라미 (시안 sidebar-unify C안 .sc): 회의실 = 발표판, 빠른 대화 = QuickIcon과 같은 반짝이.
 * 펼친 목록 36 · 접은 띠 40으로 같은 모양. 답 기다리는 회의 결정 수는 오른쪽 위 노란 숫자 — 읽는 이름은 줄·칸 aria-label에
 */
export function ShortcutIcon({ kind, size, pending = 0 }: { kind: 'meeting' | 'quick'; size: 36 | 40; pending?: number }) {
  const Icon = kind === 'meeting' ? PresentationIcon : SparklesIcon
  return (
    <span aria-hidden className={cn('bg-surface border-line text-primary relative inline-flex shrink-0 items-center justify-center rounded-full border', size === 40 ? 'size-10' : 'size-9')}>
      <Icon className={size === 40 ? 'size-[18px]' : 'size-[17px]'} />
      {pending > 0 && <span className="bg-status-waiting text-background ring-surface absolute -top-[3px] -right-[5px] grid h-[19px] min-w-[19px] place-items-center rounded-full px-[5px] text-[11px] font-bold ring-2">{pending > 99 ? '99+' : pending}</span>}
    </span>
  )
}

/** 채팅방 A안 제목 알약(90절): 방 아이콘 + 이름(한 줄, 넘치면 …, 전체는 title) + 부제. 머리 버튼과 같은 유리 층에 입력칸과 같은 진하기(.lgs-plate).
 *  단체방은 사람들 아이콘, 빠른 대화는 반짝이(icon) */
export function RoomTitlePill({ name, subline, isLoaded, icon = <UsersIcon className="size-[17px]" />, className }: { name: string; /** 비우면 이름 한 줄 */ subline?: string; isLoaded: boolean; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('glass glass-btn lgs-plate flex h-[46px] min-w-0 items-center gap-[9px] rounded-full pr-4 pl-[7px]', className)} title={isLoaded ? name : undefined}>
      <span aria-hidden className="bg-sel text-primary inline-flex size-8 shrink-0 items-center justify-center rounded-full">
        {icon}
      </span>
      {/* 불러오기 전엔 방을 몰라 '전체 방'으로 보이지 않게 윤곽 (시안 loading) */}
      {isLoaded ? (
        <span className="flex min-w-0 flex-col">
          <h1 className="m-0 truncate text-[15px] leading-[19px] font-bold">{name}</h1>
          {subline && <span className="lgs-sub truncate text-xs leading-[15px] font-medium">{subline}</span>}
        </span>
      ) : (
        <Sk className="h-4 w-2/5 flex-none" />
      )}
    </div>
  )
}

/** 폰 대화 화면 왼쪽 위 뒤로 ○ — 단체방·빠른 대화·비서 공통. 보이는 동안 휴대폰 뒤로 가기도 같은 일을 한다. name: 돌아갈 곳 이름(없으면 '뒤로') */
export function RoomBackButton({ name, onClick }: { name?: string; onClick: () => void }) {
  const ref = useBackButton(onClick)
  return (
    <Button ref={ref} variant="ghost" size="icon" className="glass glass-btn size-[46px] shrink-0 rounded-full" onClick={onClick} aria-label={name ? t('talk.backTo', { name }) : t('talk.back')}>
      <ChevronLeftIcon className="size-[22px]" />
    </Button>
  )
}

/** 회색 윤곽 (불러오는 중, 시안 .sk) */
export function Sk({ className }: { className?: string }) {
  return <span aria-hidden className={cn('bg-surface-2 block h-3.5 rounded-md', className)} />
}

/** 불러오는 중 글 (시안 .loading-note): 도는 원 + 글 */
export function LoadingNote({ text, className }: { text: string; className?: string }) {
  return (
    <div role="status" className={cn('text-muted-foreground flex items-center gap-2 text-[13px] leading-5 max-md:text-base', className)}>
      <span aria-hidden className="border-line border-t-primary size-3.5 shrink-0 animate-spin rounded-full border-2 motion-reduce:animate-none" />
      {text}
    </div>
  )
}

/**
 * 대화 목록 맨 위 (useLoadOlderOnTop과 같이): 이전 대화를 불러오는 중 / 더 없으면 '처음 대화예요' / 실패하면 다시 시도.
 * hasMore가 null(아직 모름)이고 쉬는 중이면 아무것도 그리지 않는다 — 위로 올리면 저절로 불러온다
 */
export function OlderTop({ hasMore, state, onRetry, className }: { hasMore: boolean | null; state: 'idle' | 'loading' | 'error'; onRetry?: () => void; className?: string }) {
  if (state === 'loading') return <LoadingNote text={t('talk.older.loading')} className={cn('justify-center py-1', className)} />
  if (state === 'error')
    return (
      <div className={cn('flex flex-wrap items-center justify-center gap-2 py-1 text-xs max-md:text-sm', className)}>
        <span className="text-err">{t('talk.older.failed')}</span>
        {onRetry && (
          <button type="button" onClick={onRetry} className="text-primary font-semibold hover:underline">
            {t('talk.older.retry')}
          </button>
        )}
      </div>
    )
  if (hasMore === false) return <p className={cn('text-muted-foreground m-0 py-1 text-center text-xs max-md:text-sm', className)}>{t('talk.older.first')}</p>
  return null
}

/** 안 읽음 수 (시안 .count) — 100 이상은 99+ */
export function CountBadge({ n, label }: { n: number; label: string }) {
  // 숫자가 바뀌면 살짝 커졌다 돌아온다 (29절)
  const bump = useBump(n)
  if (!n) return null
  return (
    <span key={bump.key} aria-label={label} className={cn(bump.className, 'bg-primary text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs leading-[18px] font-bold')}>
      {n > 99 ? '99+' : n}
    </span>
  )
}

/** 시:분 */
export const hhmm = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// ── 말풍선 길게 누르기 메뉴 (514, 대표 결정 12-04): PC는 마우스 올림 버튼, 휴대폰 앱(폰·태블릿)은 손가락으로 길게 눌러 아래 시트 ─────────

/** 길게 누르기로 보는 시간 — 안드로이드·iOS가 글 선택을 시작하기(약 500ms) 전에 연다 */
export const LONG_PRESS_MS = 450
/** 이만큼 손가락이 움직이면 스크롤로 보고 취소 */
const PRESS_SLOP_PX = 10
/** 이 위에서 누르면 길게 누르기를 보지 않는다 — 인용·더 보기 같은 안쪽 버튼은 원래 동작대로 */
const PRESS_SKIP = 'button, input, textarea, select, [contenteditable="true"]'

/** 지금 폰 배치인지 — CSS phone: 변형과 같은 표시(<html data-layout="phone">)를 본다. feature 화면은 useLayout을 쓰지 않는다 */
export const isPhoneNow = () => typeof document !== 'undefined' && document.documentElement.matches('[data-layout=phone]')

/** 길게 누르기를 받는 화면인지 — CSS mobile: 변형과 같은 표시(<html data-shell="mobile">). 태블릿은 PC 배치라 폰 배치로 가르면 빠진다 */
export const isTouchShellNow = () => typeof document !== 'undefined' && document.documentElement.matches('[data-shell=mobile]')

/** 말풍선 겉에 붙일 class: 휴대폰 앱에서 iOS 길게 누르기 말풍선(복사·찾기 띠)을 끈다. 글 선택·스크롤은 그대로 */
export const PRESS_SURFACE_CLASS = 'mobile:[-webkit-touch-callout:none]'

/** 열기 단축키: 메뉴 키 또는 Shift+F10 (Windows·화면 읽기 프로그램의 문맥 메뉴 키) */
export const isMenuKey = (e: Pick<KeyboardEvent, 'key' | 'shiftKey'>) => e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')

/**
 * 손가락·펜으로 길게 누르기 (휴대폰 앱의 폰·태블릿 배치 모두, 마우스는 제외). 움직이면(스크롤) 취소, 이미 글을 고른 중이면 열지 않는다.
 * 연 뒤 손을 뗄 때 생기는 누르기(click)와 안드로이드 문맥 메뉴(contextmenu)는 삼킨다.
 * 돌려준 값은 말풍선 div에 그대로 펼쳐 붙인다
 */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const isFired = useRef(false)
  const cb = useRef(onLongPress)
  useEffect(() => {
    cb.current = onLongPress
  })
  const cancel = useCallback(() => {
    clearTimeout(timer.current)
    start.current = null
  }, [])
  useEffect(() => cancel, [cancel])
  const fire = () => {
    cancel()
    isFired.current = true
    window.getSelection()?.removeAllRanges()
    navigator.vibrate?.(10)
    cb.current()
  }
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      // 포털로 띄운 시트 안의 누르기도 React 나무를 따라 올라오니 말풍선 DOM 안에서 생긴 것만 본다
      if (!e.currentTarget.contains(e.target as Node)) return
      isFired.current = false
      cancel()
      if (e.button !== 0 || e.pointerType === 'mouse' || !isTouchShellNow()) return
      if ((e.target as Element).closest?.(PRESS_SKIP)) return
      const el = e.currentTarget
      const sel = window.getSelection()
      // 선택 손잡이를 옮기는 중이면 글 선택이 먼저
      if (sel && !sel.isCollapsed && sel.anchorNode && el.contains(sel.anchorNode)) return
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
      timer.current = setTimeout(fire, LONG_PRESS_MS)
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const s = start.current
      if (s && s.id === e.pointerId && Math.hypot(e.clientX - s.x, e.clientY - s.y) > PRESS_SLOP_PX) cancel()
    },
    onPointerUp: cancel,
    // 브라우저가 스크롤을 시작하면 pointercancel이 온다
    onPointerCancel: cancel,
    onContextMenu(e: MouseEvent<HTMLElement>) {
      if (!isFired.current && !start.current) return
      e.preventDefault()
      // 화면이 바빠 타이머가 밀리면 안드로이드가 먼저 길게 누름으로 보고 글을 고른다(곧 pointercancel이 와 시트도 안 열린다) — 그때는 기다리지 않고 바로 연다
      if (start.current) fire()
    },
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (!isFired.current || !e.currentTarget.contains(e.target as Node)) return
      isFired.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }
}

export interface SheetAction {
  key: string
  label: string
  icon: ReactNode
  onSelect(): void
}

/**
 * 아래 시트 메뉴 (시안 sheet: 손잡이 + 한 줄 미리보기 + 48px 줄 버튼 + 닫기). 폰은 화면 폭 가득, 태블릿은 가운데 480px.
 * 열리면 첫 줄에 초점, ↑↓로 옮기고 Esc(안드로이드 뒤로 가기)·바깥 누르기로 닫으며, 닫히면 연 자리로 초점을 돌린다
 */
export function ActionSheet({ label, preview, actions, onClose, isReturnFocus = true, state = 'open' }: { label: string; preview?: string; actions: SheetAction[]; onClose: () => void; isReturnFocus?: boolean; /** 닫히는 중(closed)이면 아래로 내려가며 사라진다 (29절 6번, useExit) */ state?: 'open' | 'closed' }) {
  const listRef = useRef<HTMLDivElement>(null)
  const isBackdropDown = useRef(false)
  useEffect(() => {
    const back = isReturnFocus && document.activeElement instanceof HTMLElement ? document.activeElement : null
    listRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true })
    return () => {
      if (back?.isConnected) back.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 열릴 때 한 번
  }, [])
  useBackLayer(state === 'open', onClose)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    if (items.length === 0) return
    e.preventDefault()
    const i = items.indexOf(document.activeElement as HTMLElement)
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next].focus()
  }
  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex flex-col justify-end', state === 'closed' && 'pointer-events-none')} onKeyDown={onKeyDown}>
      {/* 바깥 누르기: 여기서 눌러 여기서 뗄 때만 닫는다 (길게 누른 손을 떼는 순간 닫히지 않게) */}
      <div
        aria-hidden
        data-state={state}
        className="mo-shade absolute inset-0 bg-overlay"
        onPointerDown={() => (isBackdropDown.current = true)}
        onClick={() => {
          if (isBackdropDown.current) onClose()
          isBackdropDown.current = false
        }}
      />
      <div role="dialog" data-state={state} aria-label={label} className="mo-hold-sheet glass-menu text-popover-foreground rounded-t-card relative mx-auto flex max-h-[80dvh] w-full max-w-[480px] flex-col phone:max-w-none overflow-y-auto px-3 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] text-base">
        <span aria-hidden className="mx-auto mb-2 block h-[5px] w-9 shrink-0 rounded-[3px] bg-(--grabber)" />
        {preview && <p className="text-muted-foreground m-0 truncate px-3 pb-2 text-sm leading-5">{preview}</p>}
        <div ref={listRef} role="menu" aria-label={label} className="flex flex-col gap-0.5">
          {actions.map((a) => (
            <button
              key={a.key}
              type="button"
              role="menuitem"
              onClick={() => {
                onClose()
                a.onSelect()
              }}
              className="hover:bg-accent focus-visible:bg-accent flex min-h-12 items-center gap-3 rounded-(--r-menu-item) px-3 text-left text-base outline-none [&_svg]:size-5 [&_svg]:shrink-0"
            >
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="bg-fill hover:bg-fill-hover mt-2 min-h-12 rounded-(--r-menu-item) text-base font-semibold">
          {t('common.close')}
        </button>
      </div>
    </div>,
    document.body,
  )
}

/**
 * 말풍선 하나의 동작 메뉴 묶음 (대화방·빠른 대화가 쓰고, 직원 패널·비서 말풍선도 같은 방식으로 붙일 수 있게 여기 둔다).
 * - 폰: 길게 누르기(pressProps를 말풍선에) 또는 trigger(초점을 받으면 보이는 ⋯ 버튼)·메뉴 키 → ActionSheet
 * - 태블릿(휴대폰 앱의 PC 배치): 손가락 길게 누르기 → ActionSheet, 마우스·키보드는 PC와 같음
 * - PC: trigger에 초점이 오면 말풍선 group-focus-within으로 마우스 올림 버튼이 보이니, 누르면 그 첫 버튼으로 초점을 옮긴다(onDesktop)
 * actions가 비면 아무것도 붙이지 않는다
 */
const PRESS_HINT_KEY = 'ao.hint.bubblePress'

export function useBubbleActions({ actions, label, preview, onDesktop }: { actions: SheetAction[]; label: string; preview?: string; onDesktop?: () => void }) {
  // 'press' = 손가락으로 길게 눌러 엶 → 닫을 때 초점을 되돌리지 않는다(입력칸이 다시 잡혀 키보드가 뜨지 않게)
  const [openedBy, setOpenedBy] = useState<'press' | 'key' | null>(null)
  const hasActions = actions.length > 0
  const open = useCallback(
    (by: 'press' | 'key') => {
      if (!hasActions) return
      if (by === 'press' || isPhoneNow() || !onDesktop) setOpenedBy(by)
      else onDesktop()
    },
    [hasActions, onDesktop],
  )
  const press = useLongPress(() => open('press'))
  useEffect(() => {
    if (!hasActions || !isTouchShellNow()) return
    try {
      if (localStorage.getItem(PRESS_HINT_KEY)) return
      localStorage.setItem(PRESS_HINT_KEY, '1')
    } catch {
      return
    }
    showToast({ title: t('v3chat.bubble.pressHint') })
  }, [hasActions])
  const pressProps = hasActions
    ? {
        ...press,
        onKeyDown(e: KeyboardEvent<HTMLElement>) {
          if (!isMenuKey(e) || !e.currentTarget.contains(e.target as Node)) return
          e.preventDefault()
          open('key')
        },
      }
    : {}
  // ⋯: PC·폰 모두 투명(자리 차지 없음·누르기 통과)이고 키보드 초점이 올 때만 보인다(PC 작은 원, 폰 48px 원) — PC는 마우스 올림 버튼으로 충분하다. 휴대폰 앱(폰·태블릿)은 길게 누르기 안내를 처음 한 번 띄운다
  const trigger = hasActions ? (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={openedBy !== null}
      aria-label={label}
      title={label}
      onClick={() => open('key')}
      className="bg-popover text-foreground absolute -right-2 -bottom-3 z-10 inline-flex size-6 items-center justify-center rounded-full border text-xs leading-none opacity-0 shadow-sm pointer-events-none focus-visible:pointer-events-auto focus-visible:opacity-100 phone:size-12 phone:text-base phone:shadow-md"
    >
      ⋯
    </button>
  ) : null
  // 닫힌 뒤에도 내려가는 동안 그려 둔다 — 어떻게 열었는지(초점 돌려주기)는 마지막 값을 쓴다
  const sheetExit = useExit(openedBy !== null, EXIT_MS.hold)
  const lastOpenedBy = useRef(openedBy)
  if (openedBy) lastOpenedBy.current = openedBy
  const sheet = sheetExit.isMounted ? <ActionSheet label={label} preview={preview} actions={actions} state={sheetExit.state} isReturnFocus={lastOpenedBy.current === 'key'} onClose={() => setOpenedBy(null)} /> : null
  return { pressProps, trigger, sheet, isOpen: openedBy !== null }
}

/** 말풍선에 마우스를 올리면 뜨는 메뉴의 작은 단추 (답장·복사) */
export function BubbleMenuButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="hover:bg-accent text-foreground flex items-center gap-1 rounded-(--r-menu-item) px-1.5 py-0.5 text-[11px]">
      {children}
    </button>
  )
}

/** 말풍선 위 한 줄 인용의 모양 (단체방·직원 패널 공용). onJump가 없으면 누를 수 없는 표시용 */
export function ReplyQuoteLine({ name, text, onJump, isOnPrimary = false }: { name: string; text: string; onJump?: () => void; isOnPrimary?: boolean }) {
  const cls = cn('mb-1 block w-full truncate rounded-md px-2 py-0.5 text-left text-[11px]', isOnPrimary ? 'bg-primary-foreground/15' : 'bg-muted text-muted-foreground')
  if (!onJump)
    return (
      <div className={cls}>
        ↩ {name} · {text}
      </div>
    )
  return (
    <button type="button" onClick={onJump} title={t('chat.reply.jump')} className={cls}>
      ↩ {name} · {text}
    </button>
  )
}

/** 입력칸 위 답장 줄의 모양 (단체방·직원 패널 공용) — title은 '○○에게 답장' */
export function ReplyBarLine({ title, text, onCancel, className }: { title: string; text: string; onCancel: () => void; className?: string }) {
  return (
    <div className={cn('bg-muted flex items-center gap-2 rounded-md px-2 py-1 text-xs', className)}>
      <ReplyIcon className="text-primary size-3.5 shrink-0" />
      <span className="shrink-0 font-medium">{title}</span>
      <span className="text-muted-foreground min-w-0 truncate">· {text}</span>
      <button type="button" onClick={onCancel} aria-label={t('chat.reply.cancel')} className="hit-44 text-muted-foreground hover:text-foreground relative ml-auto shrink-0">
        <XIcon className="size-3.5" />
      </button>
    </div>
  )
}

/**
 * 복사 메뉴가 있는 말풍선 (직원 패널 기록·비서 대화): 폰·태블릿은 손가락으로 길게 누르면 시트, PC는 마우스를 올리면 뜨는 버튼(키보드는 초점 때 보이는 ⋯로 그 첫 버튼에 초점).
 * onReply를 주면(직원 패널) [답장][복사], 없으면(비서) [복사]만. menuSide: 올림 버튼이 붙는 쪽 — 왼쪽 말풍선은 짧으면 오른쪽 기준일 때 메뉴가 화면 밖으로 잘린다.
 * 답장이 있으면 메뉴를 말풍선 위로 올린다(아래 끝만 2px쯤 겹쳐 마우스가 끊기지 않게) — 짧은 말풍선에서 맨 위 인용 줄과 글을 덮어 누르지 못했다.
 * 단체방·빠른 대화 말풍선은 ChatExtras useBubbleMenu
 */
export function CopyMenuBubble({ text, className, children, onReply, menuSide = 'right' }: { text: string; className?: string; children: ReactNode; onReply?: () => void; menuSide?: 'left' | 'right' }) {
  const body = text.trim()
  const menuRef = useRef<HTMLDivElement>(null)
  const [isCopied, setIsCopied] = useState(false)
  const copyHover = () =>
    void copyText(body).then((ok) => {
      if (!ok) return showToast({ kind: 'err', title: t('v3chat.bubble.copyFail') })
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 1200)
    })
  const actions: SheetAction[] = []
  if (onReply) actions.push({ key: 'reply', label: t('chat.reply.action'), icon: <ReplyIcon />, onSelect: onReply })
  if (body)
    actions.push({
      key: 'copy',
      label: t('chat.copy'),
      icon: <CopyIcon />,
      onSelect: () =>
        void copyText(body).then((ok) => showToast(ok ? { kind: 'ok', title: t('chat.copied') } : { kind: 'err', title: t('v3chat.bubble.copyFail') })),
    })
  const focusMenu = useCallback(() => menuRef.current?.querySelector('button')?.focus(), [])
  const { pressProps, trigger, sheet } = useBubbleActions({ actions, label: t('v3chat.bubble.menu'), preview: body.replace(/\s+/g, ' ') || undefined, onDesktop: focusMenu })
  return (
    <>
      <div {...pressProps} className={cn('group/bubble relative', PRESS_SURFACE_CLASS, className)}>
        {children}
        {actions.length > 0 && (
          <div ref={menuRef} className={cn('glass-menu text-popover-foreground absolute z-10 hidden w-max gap-0.5 whitespace-nowrap rounded-(--r-menu) p-1.5 group-hover/bubble:flex group-focus-within/bubble:flex phone:hidden!', onReply ? '-top-8' : '-top-3', menuSide === 'left' ? 'left-1' : 'right-1')}>
            {onReply && (
              <BubbleMenuButton onClick={onReply}>
                <ReplyIcon className="size-3" /> {t('chat.reply.action')}
              </BubbleMenuButton>
            )}
            {body && (
              <BubbleMenuButton onClick={copyHover}>
                <CopyIcon className="size-3" /> {isCopied ? t('chat.copied') : t('chat.copy')}
              </BubbleMenuButton>
            )}
          </div>
        )}
        {trigger}
      </div>
      {sheet}
    </>
  )
}
