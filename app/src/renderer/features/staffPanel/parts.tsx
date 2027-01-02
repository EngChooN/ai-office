import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CheckIcon, HourglassIcon, PauseIcon, PlayIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SwitchTrack } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { t, type TKey } from '@shared/i18n'
import { approvalImpact, type ApprovalImpact } from '@shared/todayQueue'
import type { Approval } from '@shared/types'
import { currentWorkspace, useWorkspaces } from '../workspace/useWorkspaces'

// 직원 패널·비서 화면이 같이 쓰는 작은 부품 (시안 kit.js: badge·impact·adv·clamp·loading·skeleton)

/** 상태 배지 색 = 시안 badge 종류. 앞 기호는 글자 대신 아이콘 (20종 이모지 규칙) */
export type Tone = 'ok' | 'wait' | 'info' | 'err' | 'neutral' | 'question' | 'pause'

const TONE_VARIANT: Record<Tone, 'ok' | 'wait' | 'info' | 'err' | 'neutral'> = { ok: 'ok', wait: 'wait', info: 'info', err: 'err', neutral: 'neutral', question: 'wait', pause: 'neutral' }

/** 배지 앞 표시: ✓ / 모래시계 / ▶ / ! / – / ? / 일시정지 */
export function ToneMark({ tone, className }: { tone: Tone; className?: string }) {
  const icon = 'size-3 shrink-0'
  if (tone === 'ok') return <CheckIcon aria-hidden className={cn(icon, className)} strokeWidth={3} />
  if (tone === 'wait') return <HourglassIcon aria-hidden className={cn(icon, className)} strokeWidth={2.4} />
  if (tone === 'info') return <PlayIcon aria-hidden className={cn(icon, 'fill-current', className)} />
  if (tone === 'pause') return <PauseIcon aria-hidden className={cn(icon, className)} strokeWidth={3} />
  return (
    <span aria-hidden className={cn('font-extrabold', className)}>
      {tone === 'err' ? '!' : tone === 'question' ? '?' : '–'}
    </span>
  )
}

export function StateBadge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <Badge variant={TONE_VARIANT[tone]} className={cn('phone:h-auto phone:min-h-6 phone:text-base phone:whitespace-normal', className)}>
      <ToneMark tone={tone} />
      {children}
    </Badge>
  )
}

/** 영향 한 줄 (시안 R.impact): 승인 전에 '무슨 일이 생기는지'를 쉬운 말 알약으로 */
export function ImpactList({ items, className }: { items: readonly string[]; className?: string }) {
  if (items.length === 0) return null
  return (
    <ul className={cn('flex min-w-0 flex-wrap gap-x-2 gap-y-1', className)}>
      {items.map((it) => (
        <li key={it} className="bg-(--fill) text-foreground inline-flex items-center rounded-(--r-pill) px-2.5 py-0.5 text-[13px] leading-5 [overflow-wrap:anywhere] phone:text-base phone:leading-6">
          {it}
        </li>
      ))}
    </ul>
  )
}

/** 결재 영향 한 줄 — 결재함 상세와 같은 계산(approvalImpact)·같은 문구. 모르는 것은 '확인 못 함'으로 (안전하다고 지어내지 않는다) */
export function approvalImpactItems(a: Pick<Approval, 'toolName' | 'summary' | 'effectGuess' | 'impact' | 'questions'>): string[] {
  return a.questions ? [] : impactShortItems(approvalImpact(a))
}

/** 영향 → 짧은 알약 글자들. 돈은 '안 든다'가 확실할 때만 말한다 */
export function impactShortItems(imp: ApprovalImpact): string[] {
  const outside = imp.money === 'none' && imp.outside === 'none' ? t('pending.impact.short.noMoneyOutside') : t(`pending.impact.short.outside.${imp.outside}` as TKey)
  const items = [t(`pending.impact.short.files.${imp.files}` as TKey), outside]
  if (imp.install) items.unshift(t('pending.impact.short.install'))
  return [...new Set(items)]
}

/** 고급 접기 (시안 R.adv): 처음 쓰는 사람에게 필요 없는 설정을 접어 둔다(기본 닫힘). note는 접힌 줄 설명 */
export function AdvDetails({ note, label = t('v2staff.tab.adv'), children, className, defaultOpen }: { note: string; label?: string; children: ReactNode; className?: string; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className={cn('group bg-(--surface) min-w-0 rounded-(--r-in)', className)}>
      <summary className="text-muted-foreground flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 py-2 text-[13px] leading-5 font-semibold phone:min-h-10 phone:text-base phone:leading-6 [&::-webkit-details-marker]:hidden">
        <span className="bg-(--fill) text-foreground inline-flex h-[22px] shrink-0 items-center rounded-(--r-pill) px-2.5 text-xs phone:h-auto phone:text-base">{label}</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{note}</span>
        <span aria-hidden className="ml-auto size-2 shrink-0 translate-x-[-2px] translate-y-[-2px] rotate-45 border-r-[1.6px] border-b-[1.6px] border-current transition-transform group-open:translate-y-[2px] group-open:rotate-[-135deg]" />
      </summary>
      <div className="flex min-w-0 flex-col gap-2.5 px-3.5 pt-1 pb-3.5">{children}</div>
    </details>
  )
}

/** 자세히 접기 (시안 R.more = R.adv(…, '자세히')): 회색 알약 '자세히' + 줄 오른쪽 끝 꺾쇠, 누르면 아래로 펼친다.
 *  토큰 수·원문처럼 처음 쓰는 사람에게 필요 없는 것. 시안은 판과 같은 바탕이라 상자 없이 줄만 보이므로 바탕색은 깔지 않는다 */
export function MoreDetails({ label = t('common.more'), children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <details className={cn('group min-w-0', className)}>
      <summary className="text-muted-foreground flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 py-2 text-[13px] leading-5 font-semibold phone:min-h-10 phone:text-base phone:leading-6 [&::-webkit-details-marker]:hidden">
        <span className="bg-(--fill) text-foreground inline-flex h-[22px] shrink-0 items-center rounded-(--r-pill) px-2.5 text-xs phone:h-auto phone:text-base">{label}</span>
        <span aria-hidden className="ml-auto size-2 shrink-0 translate-x-[-2px] translate-y-[-2px] rotate-45 border-r-[1.6px] border-b-[1.6px] border-current transition-transform group-open:translate-y-[2px] group-open:rotate-[-135deg]" />
      </summary>
      <div className="flex min-w-0 flex-col gap-2 px-3.5 pt-1 pb-3">{children}</div>
    </details>
  )
}

/** 설정 줄 이름(굵게)·이름 아래 설명(작은 회색) — 직원 설정 창의 모든 설정 줄이 같은 글씨를 쓴다 */
export const SETTING_LABEL = 'min-w-0 flex-[1_1_180px] text-sm leading-5 font-semibold phone:text-base phone:leading-6'
export const SETTING_DESC = 'text-muted-foreground block text-xs leading-[18px] font-normal phone:text-base phone:leading-6'

/** 이름 + 옆 배지 ('바뀜' 등) — 좁으면 배지가 아래로 */
export function SettingTitle({ badge, children }: { badge?: ReactNode; children: ReactNode }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {children}
      {badge}
    </span>
  )
}

/** 줄 아래 작은 글씨 (경고·안내): 설정 줄 안에서 한 줄을 다 쓰고 아래로 내려간다 */
export const SETTING_NOTE = 'basis-full text-xs leading-[18px] phone:text-base phone:leading-6'

/** 설정 한 줄 (시안 work-style): 이름·설명(이름 아래 작은 글씨) 왼쪽, 고르는 칸 오른쪽 (좁으면 아래로). 줄 사이는 얇은 선 */
export function SettingRow({ label, desc, children, className }: { label: ReactNode; desc?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-h-14 min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-(--line) py-2', className)}>
      <div className={SETTING_LABEL}>
        {label}
        {desc && <span className={SETTING_DESC}>{desc}</span>}
      </div>
      {children}
    </div>
  )
}

/** 스위치 줄: 이름·설명까지 줄 전체가 스위치 (시안 .stafftools-swrow). 체크 칸 대신 쓴다. badge = 이름 옆 '바뀜' 같은 배지 */
export function SwitchRow({ label, desc, badge, checked, onChange, disabled, className }: { label: string; desc?: ReactNode; badge?: ReactNode; checked: boolean; onChange: (isOn: boolean) => void; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'focus-visible:outline-(--focus) flex min-h-14 w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-(--line) py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60',
        className,
      )}
    >
      <span className={SETTING_LABEL}>
        {badge ? <SettingTitle badge={badge}>{label}</SettingTitle> : label}
        {desc && <span className={SETTING_DESC}>{desc}</span>}
      </span>
      <span className="text-muted-foreground inline-flex min-h-10 items-center gap-2 text-[13px] phone:min-h-10 phone:text-base">
        <SwitchTrack checked={checked} />
        {t(checked ? 'v3tools.on' : 'v3tools.off')}
      </span>
    </button>
  )
}

/** 판 하나 (시안 .pane.pane-pad). PC 패널(흰 바탕) 안에선 회색 안쪽 판, 폰 전체 화면(연한 바탕)에선 시안처럼 흰 카드·큰 모서리 */
export const PANE = 'bg-(--surface-2) flex min-w-0 flex-col gap-3 rounded-(--r-in) p-4 phone:bg-(--surface) phone:rounded-(--r-card) phone:shadow-(--shadow-card)'

/** 불러오는 중 한 줄 (시안 .loading-note): 돌아가는 고리 + 글 */
export function LoadingNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn('text-muted-foreground flex items-center gap-2 text-[13px] leading-5 phone:text-base phone:leading-6', className)}>
      <span aria-hidden className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-(--line) border-t-primary motion-reduce:animate-none" />
      {children}
    </div>
  )
}

/** 말풍선 자리 회색 막대 3개 (시안 loading 상태) — 화면 읽기에는 숨긴다 */
export function BubbleSkeleton({ tall = 66 }: { tall?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="bg-(--surface-2) size-8 shrink-0 rounded-full" />
        <span className="bg-(--surface-2) h-11 w-[55%] rounded-md" />
      </div>
      <div className="flex justify-end">
        <span className="bg-(--surface-2) h-9 w-[40%] rounded-md" />
      </div>
      <div className="flex items-center gap-3">
        <span className="bg-(--surface-2) size-8 shrink-0 rounded-full" />
        <span className="bg-(--surface-2) w-[65%] rounded-md" style={{ height: tall }} />
      </div>
    </div>
  )
}

/** 긴 글 접기: lines줄이 넘으면 접고 '더 보기 (전체 n줄)'. 폭이 바뀌면 다시 잰다 */
export function Clamp({ lines, children, moreKey = 'v2staff.clampMore', lessKey = 'v2staff.clampLess', className }: { lines: number; children: ReactNode; moreKey?: 'v2staff.clampMore' | 'v2sec.more'; lessKey?: 'v2staff.clampLess' | 'v2sec.less'; className?: string }) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [total, setTotal] = useState(0) // 넘칠 때만 전체 줄 수, 아니면 0
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || isOpen) return
    const measure = () => {
      if (el.scrollHeight <= el.clientHeight + 1) return setTotal(0)
      const p = el.querySelector('p') ?? el
      const lh = parseFloat(getComputedStyle(p).lineHeight) || parseFloat(getComputedStyle(p).fontSize) * 1.5
      setTotal(Math.max(lines + 1, Math.round(el.scrollHeight / lh)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isOpen, lines, children])
  return (
    <div className={cn('min-w-0', className)}>
      <div id={id} ref={ref} className="overflow-hidden" style={isOpen ? undefined : { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical' }}>
        {children}
      </div>
      {(total > 0 || isOpen) && (
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((v) => !v)} className="text-primary py-1 text-[13px] leading-5 font-semibold hover:underline phone:text-base phone:leading-6">
          {isOpen ? t(lessKey) : t(moreKey, { n: total })}
        </button>
      )}
    </div>
  )
}

/** 띠 (시안 R.banner): wait·err·info·ok */
export function Banner({ tone, title, desc, actions, className }: { tone: 'wait' | 'err' | 'info' | 'ok'; title: ReactNode; desc?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div
      role={tone === 'err' ? 'alert' : 'status'}
      className={cn(
        'flex min-w-0 flex-wrap items-start gap-x-2.5 gap-y-2 rounded-(--r-in) px-4 py-3 text-sm leading-5 phone:text-base phone:leading-6',
        tone === 'wait' && 'bg-(--wait-bg) text-(--wait)',
        tone === 'err' && 'bg-(--err-bg) text-(--err)',
        tone === 'info' && 'bg-(--sel) text-(--primary-press)',
        tone === 'ok' && 'bg-(--ok-bg) text-(--ok)',
        className,
      )}
    >
      <div className="min-w-[140px] flex-1">
        <b className="block font-semibold">{title}</b>
        {desc && <span className="block">{desc}</span>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** 완료 상자 (시안 .donebox) */
export function DoneBox({ title, children, actions, className }: { title: ReactNode; children?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn('bg-(--ok-bg) text-foreground rounded-(--r-in) p-4', className)}>
      <div className="flex items-center gap-1.5 text-base leading-6 font-bold text-(--ok)">
        <CheckIcon aria-hidden className="size-4 shrink-0" strokeWidth={3} />
        {title}
      </div>
      {children && <div className="mt-1 text-[13px] leading-5 phone:text-base phone:leading-6">{children}</div>}
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** 실패 상자 (시안 .failbox) */
export function FailBox({ title, children, actions, className }: { title: ReactNode; children?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cn('bg-(--err-bg) rounded-(--r-in) p-3', className)}>
      <b className="block text-sm leading-5 font-semibold text-(--err) phone:text-base phone:leading-6">! {title}</b>
      {children && <div className="text-foreground mt-0.5 text-[13px] leading-5 phone:text-base phone:leading-6">{children}</div>}
      {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** 지금 보는 PC 이름 (원격 PC 창이면 그 이름) — 결재함·직원 패널·비서 결재 상자가 함께 쓴다 */
export function useDeviceName(): string {
  const ws = useWorkspaces()
  return currentWorkspace(ws)?.name ?? t('pending.device.thisPc')
}
