// 3D 사무실 아래 메뉴 — 유리 독 (01-02 대표: 시안 docs/design-refresh/feedback-0102/windows/dock-2.html 1안).
// 글자 없이 큰 아이콘만 두고, 올리면 커지면서 이름이 뜬다. 누르면 창이 열리고, 맨 앞 창이면 내려 둔다. 열린 창은 아래에 점이 생기고, 메뉴에 없는 창(직원·브라우저·작은 창)은 오른쪽 칸에 모인다
import { Fragment } from 'react'
import { createPortal } from 'react-dom'
import { useShallow } from 'zustand/react/shallow'
import { AppWindowIcon, ChevronsDownIcon, ChevronsUpIcon, GlobeIcon, LayoutGridIcon, type LucideIcon } from 'lucide-react'
import { Avatar } from '@/features/StaffCard'
import { NAV_GROUPS, useOpenGroup } from '@/features/nav'
import { groupBadge, type NavGroupId } from '@/features/navGroups'
import { BROWSER_WINDOW, lowerWindow, raiseWindow, STAFF_WINDOW, sweepWindows, tidyWindows, useOfficeWindow } from '@/features/officeWindow'
import { cn } from '@/lib/utils'
import { useOffice, type View } from '@/store'
import { t } from '@shared/i18n'

/** 아이콘 바탕색 — 흰 그림이 또렷하게 보이는 진하기 */
const COLORS: Record<Exclude<NavGroupId, 'map'>, string> = {
  today: '#2f6fe4',
  memo: '#b87900',
  talk: '#1f9d48',
  inbox: '#dc4430',
  results: '#12899b',
  secretary: '#8250df',
  staff: '#4a5fd8',
  schedule: '#d13a6e',
  knowhow: '#96633f',
  shop: '#d2660f',
  payroll: '#21867a',
  config: '#636878',
}
const WINDOW_COLOR = '#2f6fe4'
const BROWSER_COLOR = '#1878c2'
const TOOL_COLOR = '#4b4e5a'

/** 아이콘 44 + 사이 14 (빽빽하지 않게, 01-03 대표) */
const ITEM_W = 58
/** 가르는 선 하나가 차지하는 폭 (선 1 + 양옆 2 + 사이 14) */
const RULE_W = 19
/** 판 안쪽 여백 + 오른쪽 아래 확대 단추가 비켜 설 자리 (양옆) */
const SIDE_W = 32 + 144
/** 이 메뉴 뒤에 가르는 선을 둔다: 일 · 사람과 자료 · 꾸미기와 설정 */
const RULE_AFTER: readonly NavGroupId[] = ['secretary', 'knowhow', 'config']

type Mark = 'front' | 'open' | 'low' | null

function Tile({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <span aria-hidden style={{ backgroundColor: color }} className="grid size-full place-items-center rounded-[13px] bg-linear-to-b from-white/25 to-transparent text-white shadow-[inset_0_1px_rgb(255_255_255/0.44),0_3px_8px_rgb(0_0_0/0.27)]">
      <Icon className="size-[23px]" />
    </span>
  )
}

const Rule = () => <span aria-hidden className="mx-0.5 mb-[3px] h-[38px] w-px self-end bg-black/20 shadow-[1px_0_rgb(255_255_255/0.35)]" />

// 커질 때 자리(폭)는 그대로 두고 그림만 키운다 — 폭이 바뀌면 최대화한 창의 크기까지 같이 흔들린다
function Item({ label, hint = label, mark = null, badge = 0, tour, isDisabled, onClick, children }: { label: string; hint?: string; mark?: Mark; badge?: number; tour?: string; isDisabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={badge > 0 ? `${label} ${badge}` : label}
      data-tour={tour}
      data-mark={mark ?? undefined}
      aria-pressed={mark === null ? undefined : mark !== 'low'}
      disabled={isDisabled}
      onClick={onClick}
      className="group relative size-11 cursor-pointer rounded-[13px] outline-none hover:z-10 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus) disabled:cursor-default"
    >
      <span className="relative block size-full origin-bottom duration-150 group-enabled:group-hover:scale-[1.34] group-disabled:opacity-45 motion-safe:transition-transform">
        {children}
        {badge > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] rounded-full bg-[#d92d20] px-1 text-center text-[11px] leading-[18px] font-bold text-white tabular-nums">{badge}</span>}
      </span>
      <span role="presentation" className="pointer-events-none absolute bottom-[calc(100%+28px)] left-1/2 w-max max-w-60 -translate-x-1/2 rounded-full bg-[#1c1d23] px-3 py-1 text-[13px] leading-5 font-semibold text-white opacity-0 shadow-lg group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity">{hint}</span>
      {mark && <span aria-hidden className={cn('absolute -bottom-2 left-1/2 h-[5px] -translate-x-1/2 rounded-full ring-1 ring-white/60', mark === 'front' ? 'w-3.5 bg-[#2f6fe4]' : 'w-[5px] bg-[#1c1d23]', mark === 'low' && 'opacity-45')} />}
    </button>
  )
}

export function Dock3d({ badges }: { badges: Partial<Record<View, number>> }) {
  const openGroup = useOpenGroup()
  const { wins, order, low, titles, stage, isFull } = useOfficeWindow(useShallow((s) => ({ isFull: s.full !== null, wins: s.wins, order: s.order, low: s.low, titles: s.titles, stage: s.stage })))
  const staff = useOffice((s) => s.staff.find((x) => x.id === s.selectedId))
  const markOf = (key: string): Mark => (low.includes(key) ? 'low' : order.at(-1) === key ? 'front' : order.includes(key) ? 'open' : null)
  /** 열린 창이면 앞으로, 이미 맨 앞이면 내려 둔다 */
  const press = (key: string) => (markOf(key) === 'front' ? lowerWindow(key) : raiseWindow(key))
  const groups = NAV_GROUPS.filter((g) => g.id !== 'map')
  // 앞뒤가 바뀌어도 아이콘 자리는 그대로 두게 이름 차례로
  const extras = [...order, ...low].filter((k) => !wins.some((w) => w.key === k)).sort()
  const isSwept = order.length === 0 && low.length > 0
  const count = groups.length + extras.length + 2
  const ruleCount = RULE_AFTER.length + (extras.length > 0 ? 1 : 0)
  const isTwoRows = stage !== null && stage.w < count * ITEM_W + ruleCount * RULE_W + SIDE_W
  const nav = (
    <nav
      data-hud
      data-tour="office-dock"
      aria-label={t('v3office.d3.dock')}
      style={isTwoRows ? { maxWidth: Math.ceil(count / 2) * ITEM_W + 34 } : undefined}
      className={cn('phone:hidden absolute bottom-2.5 left-1/2 z-10 flex w-max -translate-x-1/2 items-end gap-3.5 rounded-[24px] border border-white/40 bg-white/25 px-4 pt-2.5 pb-3.5 shadow-[0_14px_40px_rgb(0_0_0/0.27)] backdrop-blur-[30px] backdrop-saturate-150 dark:border-white/20 dark:bg-white/15 [[data-solid]_&]:bg-(--glass-solid) [[data-solid]_&]:backdrop-filter-none', isTwoRows && 'flex-wrap justify-center gap-y-4')}
    >
      {groups.map((g) => (
        <Fragment key={g.id}>
        <Item tour={`nav-${g.id}`} label={g.label} mark={markOf(g.id)} badge={groupBadge(g, badges, false)} onClick={() => (markOf(g.id) ? press(g.id) : openGroup(g))}>
          <Tile icon={g.icon} color={COLORS[g.id as keyof typeof COLORS]} />
        </Item>
        {!isTwoRows && RULE_AFTER.includes(g.id) && <Rule />}
        </Fragment>
      ))}
      {extras.map((key) => {
        const isStaff = key === STAFF_WINDOW
        const label = isStaff ? (staff?.name ?? '') : key === BROWSER_WINDOW ? t('equip.browser.name') : (titles[key] ?? '')
        return (
          <Item key={key} label={label} mark={markOf(key)} onClick={() => press(key)}>
            {isStaff && staff ? <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-full rounded-[13px]" /> : key === BROWSER_WINDOW ? <Tile icon={GlobeIcon} color={BROWSER_COLOR} /> : <Tile icon={AppWindowIcon} color={WINDOW_COLOR} />}
          </Item>
        )
      })}
      {!isTwoRows && extras.length > 0 && <Rule />}
      {/* 한 번에 모두 내리고, 다시 누르면 내렸던 창들이 그대로 뜬다 (01-03 대표) */}
      <Item label={t(isSwept ? 'd3.window.unsweep' : 'd3.window.sweep')} isDisabled={order.length + low.length === 0} onClick={sweepWindows}>
        <Tile icon={isSwept ? ChevronsUpIcon : ChevronsDownIcon} color={TOOL_COLOR} />
      </Item>
      <Item label={t('d3.window.tidy')} hint={t('d3.window.tidy')} isDisabled={order.length === 0} onClick={tidyWindows}>
        <Tile icon={LayoutGridIcon} color={TOOL_COLOR} />
      </Item>
    </nav>
  )
  // 사무실 모드: 창이 아래로 내려와도 메뉴는 늘 그 위에 — 가려지면 다른 창을 열 수 없다. 모달(50)보다는 아래
  const body = stage && document.querySelector('.app-body')
  if (!body) return nav
  return createPortal(
    <div data-dock-layer className={cn('pointer-events-none absolute inset-y-0 left-0 z-45 [&>nav]:pointer-events-auto', isFull && 'invisible')} style={{ width: stage.w }}>
      {nav}
    </div>,
    body,
  )
}
