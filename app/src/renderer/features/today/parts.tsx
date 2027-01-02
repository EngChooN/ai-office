// 오늘의 업무·결재함이 같이 쓰는 칸 부품 — 시안 report/a/kit.js·theme.css(.split .pane .row .det .dsec .tl .donebox .failbox .impact .adv)를 앱 토큰으로.
// 색은 index.css 변수(--surface·--fill·--ok 등)만 쓴다 → 다크는 저절로 따라간다.
// 배치: 페이지 틀(ui/page)의 @container/page 폭으로 나눈다 — 좁으면 1칸, 640 이상 목록 42% + 상세, 900 이상 목록 320 + 상세, 1150 이상 오른쪽 240 칸.
// 폰(phone:)은 목록 1칸이고 상세는 화면 전체를 덮는 새 화면(뒤로 버튼 + 아래 고정 버튼 줄)으로 연다.
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, FileIcon, MessageCircleIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FloatLayer } from '@/components/ui/layer'
import { Segmented } from '@/components/ui/segmented'
import { Dialog } from '@/components/ui/dialog'
import { ConfirmActions, ConfirmDesc, ConfirmDialogContent, ConfirmTitle } from '@/components/ui/confirm-dialog'
import { cn } from '@/lib/utils'
import type { Staff } from '@shared/types'
import { durationParts } from '@shared/todayQueue'
import { fmtDate, t } from '@shared/i18n'
import { PhoneLayer, useIsUnderChat } from '@/layout/PhoneLayer'
import { useBackButton } from '@/mobile/backStack'
import { Avatar } from '../StaffCard'
import { ErrorDetail } from '../ErrorDetail'
import { detailOffset, offsetOnScroll } from './detailFollow'

// ── 시간 글자 ──
export const hhmm = (ts: number) => fmtDate(ts, { hour: '2-digit', minute: '2-digit', hour12: false })

/** '1시간 12분' · '12분' · '방금' */
export function fmtDur(ms: number): string {
  const { d, h, m } = durationParts(ms)
  if (d > 0) return t('pending.dur.dh', { d, h })
  if (h > 0) return m > 0 ? t('pending.dur.hm', { h, m }) : t('pending.dur.h', { h })
  return m > 0 ? t('pending.dur.m', { m }) : t('pending.dur.now')
}

/** 오늘이면 '14:32', 어제면 '어제 14:32', 그 전이면 '12월 2일 14:32' */
export function fmtWhen(ts: number, now: number): string {
  if (now - ts >= 0 && now - ts < 60_000) return t('pending.when.justNow')
  const d = new Date(ts)
  const n = new Date(now)
  if (d.toDateString() === n.toDateString()) return t('pending.when.today', { time: hhmm(ts) })
  const y = new Date(now)
  y.setDate(y.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return t('pending.when.yesterday', { time: hhmm(ts) })
  return `${fmtDate(ts, { month: 'short', day: 'numeric' })} ${hhmm(ts)}`
}

// ── 배치 ──
const GRID = 'grid grid-cols-1 items-start gap-4 @min-[640px]/page:grid-cols-[minmax(260px,42%)_minmax(0,1fr)] @min-[900px]/page:grid-cols-[320px_minmax(0,1fr)] @min-[900px]/page:gap-6 phone:grid-cols-1! phone:gap-4!'
const GRID_ASIDE = '@min-[1150px]/page:grid-cols-[320px_minmax(0,1fr)_240px] phone:grid-cols-1!'

/** 목록 줄을 누르면 상세 칸을 보이는 자리로 내리고, 위로 올리면 되돌린다 (detailFollow). 폰·한 칸 배치는 상세가 옆에 없어 하지 않는다 */
function useDetailFollow() {
  const ref = useRef<HTMLDivElement>(null)
  const offset = useRef(0)
  const measure = () => {
    const col = ref.current
    const grid = col?.parentElement
    const page = col?.closest<HTMLElement>('[data-page-scroll]')
    const head = page?.querySelector<HTMLElement>('.page-head')
    if (!col || !grid || !page || !head) return null
    return { col, page, gridTop: grid.getBoundingClientRect().top, headBottom: Math.max(page.getBoundingClientRect().top, head.getBoundingClientRect().bottom) }
  }
  const apply = (col: HTMLElement, n: number) => {
    if (n === offset.current) return
    offset.current = n
    col.style.marginTop = n ? `${n}px` : ''
  }
  useEffect(() => {
    const page = ref.current?.closest<HTMLElement>('[data-page-scroll]')
    if (!page) return
    const onScroll = () => {
      if (!offset.current) return
      const m = measure()
      if (m) apply(m.col, offsetOnScroll(offset.current, m.gridTop, m.headBottom))
    }
    page.addEventListener('scroll', onScroll, { passive: true })
    return () => page.removeEventListener('scroll', onScroll)
  }, [])
  const follow = (e: MouseEvent<HTMLElement>) => {
    const row = (e.target as HTMLElement).closest('button')
    // 다시 그린 뒤에 본다 — 고른 줄(aria-current)을 눌렀을 때만, 거르기·더 보기는 빼고
    requestAnimationFrame(() => {
      const m = measure()
      if (!m || row?.getAttribute('aria-current') !== 'true' || m.col.closest('[data-layout=phone]')) return
      if (m.col.getBoundingClientRect().left < row.getBoundingClientRect().right) return
      apply(m.col, detailOffset(m.gridTop, m.headBottom))
    })
  }
  return { ref, follow }
}

/** 목록 + 상세 (+ 넓으면 오른쪽 칸). 폰은 목록 아래에 오른쪽 칸 — 상세는 DetailFrame이 새 화면으로 덮는다 (시안 .split) */
export function SplitLayout({ list, detail, aside }: { list: ReactNode; detail: ReactNode; aside?: ReactNode }) {
  const { ref, follow } = useDetailFollow()
  return (
    // data-toast-narrow: 넓은 PC에서 알림 카드를 오른쪽 칸 폭(240)에 맞춘다 (lib/toast)
    <div className={cn(GRID, aside && GRID_ASIDE)} data-toast-narrow={aside ? '' : undefined}>
      <div className="flex min-w-0 flex-col gap-4" onClick={follow}>{list}</div>
      <div ref={ref} data-split-detail className="flex min-w-0 flex-col gap-4">{detail}</div>
      {aside && <div className="flex min-w-0 flex-col gap-4 @min-[640px]/page:col-span-full @min-[1150px]/page:col-span-1">{aside}</div>}
    </div>
  )
}

/** 큰 판 (시안 .pane / .card) */
export function Pane({ className, children, pad = false, ...rest }: { className?: string; children: ReactNode; pad?: boolean } & React.ComponentProps<'section'>) {
  return (
    <section className={cn('min-w-0 overflow-hidden rounded-(--r-card) bg-(--surface) shadow-(--shadow-card)', pad && 'p-4', className)} {...rest}>
      {children}
    </section>
  )
}

/** 판 맨 위 탭 (시안 .tabs, 모서리와 동심원이 되게 --tab-inset 띄움) */
/** right = 탭 오른쪽에 둘 거르기 단추(팝업 버튼). 같은 줄 오른쪽 — 좁으면(@container/tabs) 단추가 아이콘만으로 줄고, 줄바꿈 없이 한 줄 — 탭 쪽이 남는 폭 안에서 줄고 넘치면 막대 안에서 옆으로 민다 (106절) */
/** isFloat = 판 안이 아니라 페이지 바탕에 바로 두는 탭 줄 (보고·결과물 A안) — 바깥 여백이 없고, 폰은 개수를 숨기고 칸 여백을 12로 줄여 세 탭이 오른쪽 단추 둘과 한 줄에 다 보이게 */
/** memoryKey = 누르면 다른 화면으로 가는 탭(매뉴얼/지식, 결과물/하루 기록)에서 직전 알약 자리부터 미끄러지게 (111절) */
export function PaneTabs<T extends string>({ value, onChange, options, label, right, memoryKey, isFloat }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; n?: number | string }[]; label: string; right?: React.ReactNode; memoryKey?: string; isFloat?: boolean }) {
  return (
    <div className={cn('@container/tabs flex items-center justify-between gap-x-2', isFloat ? 'phone:gap-x-1 phone:[--tab-pad-x:12px]' : 'phone:mx-2.5 phone:mt-2.5 mx-[13px] mt-[13px]')}>
      <Segmented
        className="min-w-0"
        role="tablist"
        aria-label={label}
        memoryKey={memoryKey}
        value={value}
        onValueChange={onChange}
        options={options.map((o) => ({
          value: o.value,
          label: (
            <>
              {o.label}
              {o.n != null && <span className={cn('text-muted-foreground tabular-nums', isFloat && 'phone:hidden')}> {o.n}</span>}
            </>
          ),
        }))}
      />
      {right != null && <div className="shrink-0">{right}</div>}
    </div>
  )
}

/** 판 안 소제목 (시안 .sh): 제목 + 파란 숫자 + 오른쪽 작은 설명 */
export function SectionHead({ title, n, note, as: Tag = 'h2' }: { title: string; n?: number | string; note?: string; as?: 'h2' | 'h3' }) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2 px-4 pt-4 pb-1">
      <Tag className="phone:text-base phone:leading-6 m-0 text-[15px] leading-[22px] font-bold">
        {title}
        {n != null && <span className="text-primary ml-1 tabular-nums">{n}</span>}
      </Tag>
      {note && <span className="text-muted-foreground phone:text-base text-xs">{note}</span>}
    </div>
  )
}

/** 결재함 종류 묶음 머리 (시안 .inbox-grp) */
export function GroupBand({ label, n }: { label: string; n: number }) {
  return (
    <div className="text-muted-foreground phone:text-base flex justify-between gap-2 border-t border-(--line) bg-(--surface-2) px-4 pt-2 pb-1.5 text-xs font-bold">
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 tabular-nums">{t('pending.countN', { n })}</span>
    </div>
  )
}

/** 직원 얼굴 (없으면 빈 원) */
const FACE_SIZE = { 20: 'size-5', 28: 'size-7', 32: 'size-8', 48: 'size-12' } as const

export function Face({ staff, size = 32 }: { staff?: Pick<Staff, 'avatar' | 'name' | 'teamId'> | null; size?: keyof typeof FACE_SIZE }) {
  if (!staff) return <span aria-hidden className={cn('shrink-0 rounded-full bg-(--fill)', FACE_SIZE[size])} />
  return <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className={cn('shrink-0 rounded-full bg-(--surface-2)', FACE_SIZE[size])} />
}

export type Tone = 'ok' | 'wait' | 'err' | 'info' | 'neutral'

export function StatusBadge({ tone, icon, children }: { tone: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <Badge variant={tone} className="phone:h-7 phone:text-sm">
      {icon}
      {children}
    </Badge>
  )
}

/** 목록 한 줄 (시안 R.row): 얼굴 · 제목(두 줄까지) · 할 일 · 배지 · 보조 줄 · › */
export function Row({
  face,
  title,
  kind,
  badge,
  meta,
  isSelected,
  onClick,
  right,
  tour,
}: {
  face?: ReactNode
  title: string
  kind?: string
  badge?: ReactNode
  meta?: ReactNode
  isSelected?: boolean
  onClick?: () => void
  right?: ReactNode
  /** 연습·둘러보기가 가리킬 이름 (data-tour) */
  tour?: string
}) {
  const body = (
    <>
      {face}
      <div className="min-w-0 flex-1">
        <div className="phone:text-base phone:leading-6 line-clamp-2 text-sm leading-5 [overflow-wrap:anywhere]">
          <b className="font-[650]">{title}</b>
          {kind && <span className="text-muted-foreground"> · {kind}</span>}
        </div>
        <div className="text-muted-foreground phone:text-base phone:leading-6 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px]">
          {badge}
          {meta}
        </div>
      </div>
      {right ?? (onClick && <ChevronRightIcon aria-hidden className="text-muted-foreground mt-1.5 size-4 shrink-0" />)}
    </>
  )
  const cls = cn(
    'relative flex min-h-16 w-full min-w-0 items-start gap-3 px-4 py-3 text-left',
    // 줄 사이 선은 왼쪽 16 들여서 (시안 .row+.row::before), 고른 줄은 파란 바탕 + 위아래 선 숨김
    '[&+&]:before:absolute [&+&]:before:top-0 [&+&]:before:right-0 [&+&]:before:left-4 [&+&]:before:h-px [&+&]:before:bg-(--line)',
    isSelected ? 'bg-(--sel) before:hidden [&+*]:before:hidden' : 'bg-(--surface) hover:bg-(--fill)',
  )
  if (!onClick) return <div data-tour={tour} className={cn(cls, 'hover:bg-(--surface)')}>{body}</div>
  return (
    <button type="button" data-tour={tour} onClick={onClick} aria-current={isSelected ? 'true' : undefined} className={cn(cls, 'focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:-outline-offset-3 focus-visible:outline-solid')}>
      {body}
    </button>
  )
}

/** 판 아래 '더 보기' 글자 버튼 (시안 .more-link) */
export function MoreLink({ children, onClick, className }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn('text-primary phone:min-h-10 phone:text-base min-h-9 cursor-pointer bg-transparent py-2 text-left text-[13px] font-semibold hover:underline', className)}>
      {children}
    </button>
  )
}

/** 판 안 한 줄 안내 (목록이 비었을 때) */
export function PaneNote({ children }: { children: ReactNode }) {
  return <div className="text-muted-foreground phone:text-base flex items-center gap-1.5 border-t border-(--line) p-4 text-xs">{children}</div>
}

// ── 상세 ──

/**
 * 상세 판 (시안 .pane.det): 이동 경로 → 제목 → 배지·얼굴·이름·보조 → 버튼 → 본문 → (결정 칸: 영향 한 줄 + 버튼) → 접힌 칸.
 * 폰: isPhoneOpen이면 화면 전체를 덮는 새 화면(뒤로 + 제목, 아래 고정 버튼 줄), 아니면 숨긴다.
 */
export function DetailFrame({
  crumb,
  title,
  badge,
  staff,
  name,
  meta,
  actions,
  phoneActions,
  decide,
  top,
  children,
  after,
  isPhoneOpen,
  onBack,
  backLabel,
  phoneTitle,
  onOpenChat,
  footer,
}: {
  crumb: string[]
  title: string
  badge?: ReactNode
  staff?: Pick<Staff, 'avatar' | 'name' | 'teamId'> | null
  name?: string
  meta?: string
  actions?: ReactNode
  /** 폰 아래 고정 줄 (없으면 actions) */
  phoneActions?: ReactNode
  /** 있으면 버튼을 본문 아래 결정 칸에 (영향 한 줄과 함께) */
  decide?: ReactNode
  top?: ReactNode
  children?: ReactNode
  after?: ReactNode
  isPhoneOpen: boolean
  onBack: () => void
  backLabel: string
  phoneTitle: string
  /** 있으면 머리의 얼굴·이름과 '대화 보기'로 그 직원 대화를 연다 (처리 대기 카드) */
  onOpenChat?: () => void
  /** 있으면 판 아래에 붙는 버튼 줄(최소 64) — 판 높이를 화면 아래 16까지로 하고 내용만 판 안에서 움직인다 (메일 결재 상세, FooterPane) */
  footer?: ReactNode
}) {
  const bar = phoneActions ?? actions
  const backRef = useBackButton(onBack, isPhoneOpen)
  const isUnderChat = useIsUnderChat(isPhoneOpen)
  // 글을 크게(150% 이상) 키웠거나 화면이 아주 낮으면 고정 줄이 본문을 가린다 → 고정을 풀고 본문 끝에 세로로 쌓는다 (시안 1번 폰 200%)
  const isBarInline = useIsCrampedPhone() && Boolean(bar)
  // 폰 새 화면은 자판이 열리면(--ime) 아래를 그만큼 비워 본문 끝 입력칸까지 내려 볼 수 있게 — PC에서는 fixed가 아니라 bottom이 아무 일도 안 한다
  return (
    <PhoneLayer isOn={isPhoneOpen}>
      <div className={cn('min-w-0', isPhoneOpen ? 'phone:fixed phone:inset-0 phone:mt-(--pocket-bar,0px) phone:flex phone:flex-col phone:bg-(--page)' : 'phone:hidden', isPhoneOpen && (isUnderChat ? 'phone:z-30' : 'phone:z-40'))} style={isPhoneOpen ? { bottom: 'var(--ime, 0px)' } : undefined}>
        {/* 폰 새 화면 머리: 뒤로(유리 원) + 제목 */}
        <header className="island-top phone:flex hidden box-content h-16 shrink-0 items-center gap-2 px-4">
          <button ref={backRef} type="button" onClick={onBack} aria-label={t('pending.backTo', { name: backLabel })} className="glass glass-btn focus-ring inline-flex size-12 shrink-0 items-center justify-center rounded-full">
            <ChevronLeftIcon className="size-6" />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[20px] leading-7 font-bold">{phoneTitle}</h1>
          <span className="w-12 shrink-0" />
        </header>
        <div className={cn('phone:min-h-0 phone:flex-1 phone:overflow-y-auto phone:px-4 phone:pb-4', bar && !isBarInline && 'phone:pb-28')}>
          <PaneOrFooter footer={footer}>
            <div className="min-w-0">
              <nav aria-label={t('pending.crumbLabel')} className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-1.5 text-xs">
                {crumb.map((c, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5">
                    {i > 0 && <ChevronRightIcon aria-hidden className="size-3" />}
                    {c}
                  </span>
                ))}
              </nav>
              <h2 className="phone:text-[20px] mt-1.5 mb-1 text-xl leading-7 font-bold [overflow-wrap:anywhere]">{title}</h2>
              <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-2 text-xs">
                {badge}
                {onOpenChat && (staff || name) ? (
                  <button type="button" onClick={onOpenChat} aria-label={t('pending.openChatOf', { name: name ?? '' })} className="focus-ring group/who inline-flex items-center gap-2 rounded-sm">
                    <Face staff={staff} size={20} />
                    {name && <b className="text-foreground font-semibold group-hover/who:underline">{name}</b>}
                  </button>
                ) : (
                  <>
                    {(staff || name) && <Face staff={staff} size={20} />}
                    {name && <b className="text-foreground font-semibold">{name}</b>}
                  </>
                )}
                {meta && <span>· {meta}</span>}
                {/* 결정 버튼보다 약한 글자 버튼 — 폰 아래 고정 줄에는 넣지 않는다 (12-09 대표: 머리 줄, 얼굴·이름 옆) */}
                {onOpenChat && (
                  <button type="button" onClick={onOpenChat} className="focus-ring text-primary phone:-my-2 phone:py-2 inline-flex items-center gap-1 rounded-sm font-semibold hover:underline">
                    <MessageCircleIcon aria-hidden className="size-3.5 phone:size-4" />
                    {t('pending.seeChat')}
                  </button>
                )}
              </div>
              {actions && !decide && <div className="phone:hidden mt-3 flex flex-wrap gap-2">{actions}</div>}
            </div>
            {top}
            {children}
            {/* 결정 칸은 버튼이 없어도 그린다 — '다시 요청'을 누르면 버튼 대신 의견 칸(decide)만 남는다 (12-09 오큐에이: 의견 칸이 안 뜨던 문제) */}
            {decide && (
              <div className="flex flex-col gap-2.5 border-t border-(--line) pt-4">
                {decide}
                {actions && <div className="phone:hidden flex flex-wrap gap-2">{actions}</div>}
              </div>
            )}
            {after}
          </PaneOrFooter>
          {isBarInline && <div className="phone:flex mt-4 hidden flex-col gap-2 [&>*]:h-auto [&>*]:min-h-12 [&>*]:w-full [&>*]:whitespace-normal">{bar}</div>}
        </div>
        {/* 폰 아래 고정 버튼 줄 (시안 .actbar) */}
        {/* 감싸는 판 없이 버튼마다 떠 있는 유리(float) — 버튼 묶음 틀은 다른 화면에 없는 모양이라 뺐다 (12-15 대표) */}
        {bar && !isBarInline && (
          <FloatLayer className="phone:flex fixed inset-x-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-10 hidden flex-wrap justify-end gap-2 [&>*]:flex-1">
            {bar}
          </FloatLayer>
        )}
      </div>
    </PhoneLayer>
  )
}

/** 폰에서 아래 고정 줄을 풀어야 하나: 글자 배율 150% 이상(뿌리 글자 24px 이상) 또는 보이는 높이 420 미만 */
function useIsCrampedPhone(): boolean {
  const read = () => {
    if (typeof window === 'undefined') return false
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    return root >= 24 || window.innerHeight < 420
  }
  const [is, setIs] = useState(read)
  useEffect(() => {
    const on = () => setIs(read())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return is
}

function PaneOrFooter({ footer, children }: { footer?: ReactNode; children: ReactNode }) {
  if (footer == null || footer === false) return <Pane className="flex flex-col gap-5 p-5 phone:p-4">{children}</Pane>
  return <FooterPane footer={footer}>{children}</FooterPane>
}

/** 화면이 이보다 낮으면(배율 200% 등) 버튼 고정을 풀고 페이지 전체가 움직인다 */
const FOOTER_PANE_MIN_H = 360

/**
 * 아래 버튼 줄이 붙은 상세 판: 판 높이를 페이지 스크롤 칸 아래 16까지로 맞추고 내용만 판 안에서 움직인다.
 * 더 내려갈 내용이 있으면 버튼 줄 위 28을 흐리게 해 글이 버튼 줄에 닿아 보이지 않게. 판이 한 칸으로 내려가 너무 낮아지면·폰이면 고정을 푼다
 */
function FooterPane({ footer, children }: { footer: ReactNode; children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [maxH, setMaxH] = useState<number | null>(null)
  const [isMore, setIsMore] = useState(false)
  useLayoutEffect(() => {
    const box = boxRef.current
    const page = box?.closest<HTMLElement>('[data-page-scroll]')
    if (!box || !page) return
    const fit = () => {
      if (box.closest('[data-layout=phone]')) return setMaxH(null)
      // 페이지를 맨 위로 올렸을 때의 판 위치 기준 — 페이지가 조금 내려가 있어도, 상세 칸을 내려 둔 상태여도(useDetailFollow) 같은 높이
      const follow = parseFloat(box.closest<HTMLElement>('[data-split-detail]')?.style.marginTop || '0')
      const top = box.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - follow
      const h = Math.floor(page.clientHeight - top - 16)
      setMaxH(h >= FOOTER_PANE_MIN_H ? h : null)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(page)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const check = () => setIsMore(el.scrollHeight - el.scrollTop - el.clientHeight > 1)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    el.addEventListener('scroll', check, { passive: true })
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', check)
    }
  }, [maxH])
  const isFixed = maxH != null
  return (
    <div ref={boxRef} className="min-w-0">
      <Pane className="flex flex-col" style={isFixed ? { maxHeight: maxH } : undefined}>
        <div ref={scrollRef} className={cn('min-h-0 flex-1', isFixed && 'overflow-y-auto overscroll-contain')}>
          <div className="flex flex-col gap-5 p-5 phone:p-4">{children}</div>
        </div>
        <div className="relative flex min-h-16 shrink-0 flex-col justify-center gap-2.5 border-t border-(--line) px-5 py-3 phone:px-4">
          {isFixed && isMore && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full h-7 bg-gradient-to-t from-(--surface) to-transparent" />}
          {footer}
        </div>
      </Pane>
    </div>
  )
}

/** 상세 칸 하나 (시안 .dsec): 회색 작은 제목 + 내용 */
export function DSec({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="text-muted-foreground phone:text-base mb-2 flex items-center justify-between gap-2 text-[13px] leading-5 font-bold">
        <span>{title}</span>
        {side && <span className="text-xs font-normal">{side}</span>}
      </h3>
      {children}
    </div>
  )
}

/** 인용 상자 (시안 .quote) */
export function Quote({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('phone:text-base phone:leading-6 max-w-[720px] rounded-(--r-in) bg-(--surface-2) p-3 text-sm leading-[22px] [overflow-wrap:anywhere] whitespace-pre-wrap', className)}>{children}</div>
}

/** 긴 글: 세 줄까지 보이고 '더 보기 (전체 n줄)' */
export function ClampQuote({ text, lines = 3 }: { text: string; lines?: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const total = text.split('\n').filter((l) => l.trim()).length
  const isLong = text.length > 160 || total > lines
  return (
    <Quote>
      <div className={cn(!isOpen && isLong && (lines === 3 ? 'line-clamp-3' : 'line-clamp-2'))}>{text}</div>
      {isLong && (
        <MoreLink onClick={() => setIsOpen((v) => !v)} className="mt-1 block">
          {isOpen ? t('pending.less') : t('pending.moreLines', { n: Math.max(total, lines + 1) })}
        </MoreLink>
      )}
    </Quote>
  )
}

export interface TimelineItem {
  at: number
  text: string
  /** now 초록(끝남) · cur 파랑(지금) · err 빨강 · quit 회색(대표가 그만둔 기획) */
  tone?: 'now' | 'cur' | 'err' | 'quit'
  /** 접어 둘 원문 (오류 원문 등) — 줄 아래 [자세히]를 눌러야 보인다 */
  detail?: string
}

/** 처리 이력 (시안 .tl): 시각 + 글. now = 초록(끝난 지금), cur = 파랑(진행 중 지금), err = 빨강 */
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ul className="phone:text-base m-0 list-none p-0 text-[13px] leading-5">
      {items.map((it, i) => (
        <li key={i} className={cn('flex gap-2.5 py-1', it.tone === 'now' && 'text-(--ok) font-[650]', it.tone === 'cur' && 'text-primary font-[650]', it.tone === 'err' && 'text-(--err) font-[650]', it.tone === 'quit' && 'text-muted-foreground font-[650]')}>
          <time className="text-muted-foreground w-11 shrink-0 tabular-nums phone:w-14">{hhmm(it.at)}</time>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {it.text}
            <ErrorDetail raw={it.detail} className="mt-0.5" />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** 끝남 상자 (시안 .donebox) */
export function DoneBox({ icon, title, desc }: { icon: ReactNode; title: string; desc: string }) {
  return (
    <div role="status" className="rounded-(--r-in) bg-(--ok-bg) p-4 text-foreground">
      <div className="flex items-center gap-1.5 text-base leading-6 font-bold text-(--ok)">
        {icon}
        {title}
      </div>
      <div className="phone:text-base mt-1 text-[13px] leading-5">{desc}</div>
    </div>
  )
}

/** 실패 상자 (시안 .failbox) */
export function FailBox({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div role="alert" className="rounded-(--r-in) bg-(--err-bg) p-3">
      <b className="phone:text-base block text-sm leading-5 text-(--err)">{title}</b>
      {children && <div className="phone:text-base mt-0.5 text-xs leading-[18px] text-foreground">{children}</div>}
    </div>
  )
}

/** 영향 한 줄 (시안 R.impact): 회색 알약 여러 개 */
export function ImpactLine({ items }: { items: string[] }) {
  return (
    <div className="phone:text-base flex min-w-0 flex-wrap gap-x-2 gap-y-1 text-[13px] leading-5">
      {items.map((x) => (
        <span key={x} className="inline-flex items-center rounded-full bg-(--fill) px-2.5 py-0.5 [overflow-wrap:anywhere]">
          {x}
        </span>
      ))}
    </div>
  )
}

/** '실행하면 바뀌는 것' 표 (시안 .inbox-impact) */
export function ImpactTable({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="m-0 overflow-hidden rounded-(--r-in) bg-(--surface-2)">
      {rows.map(([k, v], i) => (
        <div key={k} className={cn('phone:text-base flex min-w-0 gap-2.5 px-3 py-2.5 text-[13px] leading-5', i > 0 && 'border-t border-(--line)')}>
          <dt className="text-muted-foreground w-[72px] shrink-0 font-semibold phone:w-24">{k}</dt>
          <dd className="m-0 min-w-0 flex-1 [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** 접힌 칸 (시안 R.adv / R.more): '고급' 또는 '자세히' 꼬리표 + 한 줄 설명, 기본 닫힘 */
export function Adv({ tag, note, children, isOpen }: { tag: string; note?: string; children: ReactNode; isOpen?: boolean }) {
  return (
    <details open={isOpen} className="group min-w-0 rounded-(--r-card) bg-(--surface)">
      <summary className="text-muted-foreground phone:min-h-10 phone:text-base flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 py-2 text-[13px] font-[650] [&::-webkit-details-marker]:hidden">
        <span className="text-foreground inline-flex h-[22px] shrink-0 items-center rounded-full bg-(--fill) px-2.5 text-xs">{tag}</span>
        {note && <span className="min-w-0 [overflow-wrap:anywhere]">{note}</span>}
        <ChevronDownIcon aria-hidden className="ml-auto size-4 shrink-0 transition-transform motion-reduce:transition-none group-open:rotate-180" />
      </summary>
      <div className="flex min-w-0 flex-col gap-2.5 px-3.5 pt-1 pb-3.5">{children}</div>
    </details>
  )
}

/** 파일 한 줄 (시안 .fileline) */
export function FileLine({ name, sub, action }: { name: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
      <FileIcon aria-hidden className="text-muted-foreground size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <b className="phone:text-base block text-[13px] leading-5 font-semibold [overflow-wrap:anywhere]">{name}</b>
        {sub && <span className="text-muted-foreground phone:text-base text-xs">{sub}</span>}
      </div>
      {action}
    </div>
  )
}

/** 본문 맨 위 띠 (시안 R.banner) — detail = [자세히]에 접을 오류 원문 (비면 그리지 않음) */
export function Banner({ tone, title, desc, detail, actions }: { tone: 'err' | 'info' | 'wait' | 'ok'; title: string; desc?: string; detail?: string; actions?: ReactNode }) {
  const color = { err: 'bg-(--err-bg) text-(--err)', info: 'bg-(--sel) text-(--primary-press) dark:text-primary', wait: 'bg-(--wait-bg) text-(--wait)', ok: 'bg-(--ok-bg) text-(--ok)' }[tone]
  return (
    <div role={tone === 'err' ? 'alert' : 'status'} className={cn('phone:text-base flex min-w-0 flex-wrap items-start gap-2.5 rounded-(--r-in) px-4 py-3 text-sm leading-5', color)}>
      <div className="min-w-0 flex-1">
        <b className="block">{title}</b>
        {desc && <span>{desc}</span>}
        <ErrorDetail raw={detail} />
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** 연습 중 띠 (대표 결정 12-05) — 오늘의 업무·결재함 위. 연습 때문에 숨긴 진짜 일이 있으면 건수를 덧붙여 묻히지 않게 */
export function PracticeBanner({ hiddenReal }: { hiddenReal: number }) {
  const desc = t('today.banner.practiceDesc') + (hiddenReal > 0 ? ' ' + t('today.banner.practiceHidden', { n: hiddenReal }) : '')
  return <Banner tone="wait" title={t('today.banner.practice')} desc={desc} />
}

/** 불러오는 중 한 줄 (시안 .loading-note) */
export function LoadingNote({ text }: { text: string }) {
  return (
    <div role="status" className="text-muted-foreground phone:text-base flex items-center gap-2 text-[13px]">
      <span aria-hidden className="border-t-primary size-3.5 shrink-0 animate-spin rounded-full border-2 border-(--line) motion-reduce:animate-none" />
      {text}
    </div>
  )
}

const Sk = ({ className }: { className?: string }) => <span aria-hidden className={cn('block h-3.5 rounded-md bg-(--surface-2)', className)} />

/** 회색 줄 뼈대 (시안 R.skRows) */
export function SkRows({ n }: { n: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex min-h-16 items-start gap-3 px-4 py-3">
          <Sk className="size-8 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Sk className="w-4/5" />
            <Sk className="w-[55%]" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** 상세 뼈대 */
export function SkDetail({ tall = 120 }: { tall?: number }) {
  return (
    <Pane className="phone:hidden flex flex-col gap-5 p-5" aria-hidden>
      <Sk className="h-5 w-[45%]" />
      <Sk className="w-4/5" />
      <Sk className="w-[55%]" />
      <Sk className="w-full" />
      <span className="block rounded-md bg-(--surface-2)" style={{ height: tall }} />
    </Pane>
  )
}

/** 빈 상태 (시안 R.empty): 얼굴 · 제목 · 설명 · 버튼 */
export function EmptyCard({ face, title, desc, action, className }: { face?: ReactNode; title: string; desc?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center rounded-(--r-card) bg-(--surface) p-8 text-center', className)}>
      {face}
      <h3 className="mt-3 mb-1 text-lg leading-[26px] font-semibold">{title}</h3>
      {desc && <p className="text-muted-foreground phone:text-base m-0 text-sm leading-[22px]">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** PC 상세 자리 안내 (아무것도 고르지 않았을 때) */
export function DetailHint({ title, desc }: { title: string; desc: string }) {
  return (
    <Pane className="phone:hidden flex flex-col gap-2 p-5">
      <h2 className="m-0 text-lg leading-[26px] font-semibold">{title}</h2>
      <p className="text-muted-foreground m-0 text-sm">{desc}</p>
    </Pane>
  )
}

/** 확인 창을 거치는 버튼 (window.confirm 대신 앱 창) */
export function ConfirmButton({
  label,
  icon,
  title,
  desc,
  confirmLabel,
  onConfirm,
  variant = 'ghost',
  isDanger = false,
  disabled,
  className,
  size,
  ariaLabel,
  buttonTitle,
}: {
  label?: string
  icon?: ReactNode
  title: string
  desc?: string
  confirmLabel: string
  onConfirm: () => void | Promise<void>
  variant?: 'ghost' | 'outline' | 'secondary' | 'default'
  isDanger?: boolean
  disabled?: boolean
  className?: string
  size?: 'sm' | 'icon'
  /** 글자 없는 아이콘 버튼의 이름 */
  ariaLabel?: string
  /** 마우스를 올리면 보이는 설명 */
  buttonTitle?: string
}) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <Button variant={variant} size={size} disabled={disabled} onClick={() => setIsOpen(true)} className={className} aria-label={ariaLabel} title={buttonTitle}>
        {icon}
        {label}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen} win="ask">
        <ConfirmDialogContent {...(desc ? {} : { 'aria-describedby': undefined })}>
          <ConfirmTitle>{title}</ConfirmTitle>
          {desc && <ConfirmDesc>{desc}</ConfirmDesc>}
          <ConfirmActions
            isDanger={isDanger}
            confirmLabel={confirmLabel}
            onConfirm={() => {
              setIsOpen(false)
              void onConfirm()
            }}
            onCancel={() => setIsOpen(false)}
          />
        </ConfirmDialogContent>
      </Dialog>
    </>
  )
}
