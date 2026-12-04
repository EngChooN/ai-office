import { useId, useState, type ReactNode } from 'react'
import { ChevronDownIcon, SparklesIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { IS_TOUCH } from '@/shell'
import { IS_WINDOWS } from '@/lib/platform'
import { NEWLINE_HINT } from '@/lib/composerKeys'
import { t } from '@shared/i18n'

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
    <div role="alert" className={cn('bg-err-bg rounded-card p-3 text-left', className)}>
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

/** 빠른 대화 임시 직원 표시: 얼굴 대신 sparkle 원 (시안 quickchat .quickchat-ico) */
export function QuickIcon({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span aria-hidden className={cn('bg-sel text-primary inline-flex shrink-0 items-center justify-center rounded-full', className)} style={{ width: size, height: size }}>
      <SparklesIcon style={{ width: Math.round(size * 0.55), height: Math.round(size * 0.55) }} />
    </span>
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

/** 안 읽음 수 (시안 .count) — 100 이상은 99+ */
export function CountBadge({ n, label }: { n: number; label: string }) {
  if (!n) return null
  return (
    <span aria-label={label} className="bg-primary text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs leading-[18px] font-bold">
      {n > 99 ? '99+' : n}
    </span>
  )
}

/** 시:분 */
export const hhmm = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
