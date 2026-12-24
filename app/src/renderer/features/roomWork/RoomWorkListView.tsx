import { memo, useCallback, useRef, useState, type ReactNode } from 'react'
import { ChevronRightIcon, FileTextIcon, MessageSquareIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { isStaleItem, type RoomWorkItem, type RoomWorkList } from '@shared/roomWork'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { dayText } from '../results/parts'
import { topStateText } from './controls'
import { StateMark, UnresolvedChip } from './parts'
import { useThreadUnread } from './thread'
import { CountBadge } from '../talkKit'
import type { RoomWorkNav, RoomWorkTab } from './RoomWorkSheet'
import { StaleNote, TidyBar, TidyCheck, TidyConfirm, TidyQuick, type TidyKind } from './tidy'

// '이 방의 업무' 목록 (49절 A안, 시안 room-history/a.html listHTML): 지금 하는 일(줄마다 종류 칸·상태·하위 진행·추가/수정 수) →
// 지난 업무(끝난 날별, 30일) → [지난 업무 더 보기]. 줄을 누르면 onOpen — 가운데가 그 업무 대화로 바뀐다. 줄 끝 파란 수는 업무 대화방에만 보이는 안 읽은 글.
// 51절: 제목 줄 오른쪽 [정리] → 고르기 모드(동그라미 체크·빠른 고르기·아래 고정 줄), 7일 넘게 그대로인 시작 전 업무가 있으면 목록 위 안내 줄.
// 51절 추가(시안 aside-split.html): 제목 아래 탭 [지금 하는 일 n | 지난 업무 (| 직원 n — 폰 시트)], 머리는 스크롤해도 위에 붙는다

/** 종류 표시: 큰 일(기획서) 문서 · 작은 일(대화로 시킴) 말풍선 */
function KindIcon({ kind, className }: { kind: RoomWorkItem['kind']; className?: string }) {
  const Icon = kind === 'plan' ? FileTextIcon : MessageSquareIcon
  return <Icon aria-hidden className={className} />
}

const kindLabel = (kind: RoomWorkItem['kind']) => t(kind === 'plan' ? 'rh.aside.kind.plan' : 'rh.aside.kind.chat')

/** 작은 알약 '추가 n'·'수정 n' — 아직 반영 안 된 요청이 있으면 파랑 */
function CountChip({ text, isNew }: { text: string; isNew: boolean }) {
  return <span className={cn('inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-semibold whitespace-nowrap max-md:h-6 max-md:px-2.5 max-md:text-[13px]', isNew ? 'bg-sel text-primary' : 'bg-fill text-muted-foreground')}>{text}</span>
}

/** 시작 전 줄 메타 끝 'n월 n일부터' (7일 넘게 그대로면 노랑) */
const sinceText = (at: number) => t('rh.aside.since', { date: fmtDate(at, { month: 'long', day: 'numeric' }) })

/**
 * 지금 하는 일 한 줄 (시안 .trow). isPicked가 있으면 고르기 모드 — 종류 칸 대신 동그라미 체크, › 없음, 누르면 고르기.
 * memo: item은 useRoomWorkList가 내용이 같으면 지난 객체를 넘기고, onOpen(id)은 쓰는 곳이 고정해 넘긴다 — 바뀐 줄만 다시 그린다
 */
const CurrentRow = memo(function CurrentRow({ item, name, isFirst, isStale, isPicked, unread, onOpen }: { item: RoomWorkItem; name: string; isFirst: boolean; isStale: boolean; isPicked?: boolean; unread: number; onOpen: (id: string) => void }) {
  const { add, change, unresolved } = item.requests
  // 완료 보고가 올라온 업무는 '반영 안 된 요청' 노란 알약, 아니면 추가·수정 수 (반영 전이면 파랑)
  const isReported = item.state === 'review' || item.state === 'done'
  const hasExtra = !!item.sub || add > 0 || change > 0
  const isPicking = isPicked !== undefined
  return (
    <button
      type="button"
      onClick={() => onOpen(item.taskId)}
      aria-pressed={isPicking ? isPicked : undefined}
      className={cn('relative flex w-full min-w-0 items-start gap-3 py-2.5 pr-3 pl-4 text-left', isPicked ? 'bg-sel' : 'hover:bg-fill', !isFirst && "before:border-line before:absolute before:top-0 before:right-0 before:left-[60px] before:border-t before:content-['']")}
    >
      {isPicking ? (
        <TidyCheck isOn={!!isPicked} />
      ) : (
        <span title={kindLabel(item.kind)} className="bg-fill text-muted-foreground mt-px grid size-8 shrink-0 place-items-center rounded-[10px] max-md:size-9">
          <KindIcon kind={item.kind} className="size-[18px]" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="line-clamp-2 text-sm leading-[1.38] font-semibold break-keep [overflow-wrap:anywhere] max-md:text-base">{item.title}</b>
        <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs leading-[1.3] max-md:text-sm">
          <StateMark state={item.state} size={14} className="max-md:size-4" />
          <span className="min-w-0 truncate">
            {[name, topStateText(item.state)].join(' · ')}
            {item.state === 'queued' && (
              <>
                {' · '}
                <span className={cn('whitespace-nowrap', isStale && 'text-wait font-semibold')}>{sinceText(item.updatedAt)}</span>
              </>
            )}
          </span>
        </span>
        {(hasExtra || (isReported && unresolved > 0)) && (
          <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-1.5">
            {item.sub && item.sub.total > 0 && (
              <span className="text-muted-foreground flex items-center gap-1.5 text-xs tabular-nums max-md:text-sm">
                <span aria-hidden className="bg-fill relative block h-1 w-16 overflow-hidden rounded-sm">
                  <span className="bg-primary absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(item.sub.done / item.sub.total) * 100}%` }} />
                </span>
                {t('rh.aside.sub', { done: item.sub.done, total: item.sub.total })}
              </span>
            )}
            {isReported ? (
              <UnresolvedChip count={unresolved} />
            ) : (
              <>
                {add > 0 && <CountChip text={t('rh.aside.chip.add', { count: add })} isNew={unresolved > 0} />}
                {change > 0 && <CountChip text={t('rh.aside.chip.change', { count: change })} isNew={unresolved > 0} />}
              </>
            )}
          </span>
        )}
      </span>
      {!isPicking && (
        <span className="mt-1.5 flex shrink-0 items-center gap-1">
          <CountBadge n={unread} label={t('chat.unread.count', { count: unread })} />
          <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 opacity-70" />
        </span>
      )}
    </button>
  )
})

/** 지난 업무 한 줄 (시안 .prow): 상태 동그라미 · 제목 한 줄 · 종류 · › (memo — CurrentRow와 같이) */
const PastRow = memo(function PastRow({ item, isFirst, unread, onOpen }: { item: RoomWorkItem; isFirst: boolean; unread: number; onOpen: (id: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(item.taskId)} className={cn('hover:bg-fill relative flex min-h-10 w-full min-w-0 items-center gap-2.5 pr-3 pl-4 text-left max-md:min-h-12', !isFirst && "before:border-line before:absolute before:top-0 before:right-0 before:left-11 before:border-t before:content-['']")}>
      <StateMark state={item.state} size={16} className="max-md:size-[18px]" />
      <span className="min-w-0 flex-1 truncate text-sm max-md:text-base">{item.title}</span>
      <UnresolvedChip count={item.requests.unresolved} />
      <CountBadge n={unread} label={t('chat.unread.count', { count: unread })} />
      <span title={kindLabel(item.kind)} className="text-muted-foreground shrink-0 opacity-70">
        <KindIcon kind={item.kind} className="size-[15px]" />
      </span>
      <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0 opacity-70" />
    </button>
  )
})

/**
 * 목록 머리 (시안 .lhead): 제목 · [정리](지금 하는 일 탭에 업무가 있을 때) · 끝(폰 시트의 닫기) + 알약 탭. 칸이 스크롤돼도 위에 붙는다.
 * 바탕은 판 색 단색 — 흐림 띠(.glass-band)는 스크롤마다 뒤를 다시 흐려 창이 끊겼다 (폰 시트 SHEET_HEAD와 같은 불투명)
 * title: 옆 칸은 h2, 폰 시트는 DialogTitle · staffCount가 있으면 직원 탭까지 셋
 */
export function RoomWorkHead({ nav, count, staffCount, title, end, className }: { nav: RoomWorkNav; count: number; staffCount?: number; title: ReactNode; end?: ReactNode; className?: string }) {
  const tabs: { value: RoomWorkTab; label: ReactNode }[] = [
    { value: 'now', label: <TabLabel text={t('rh.aside.now')} count={count} isOn={nav.tab === 'now'} /> },
    { value: 'past', label: t('rh.aside.past') },
    ...(staffCount !== undefined ? [{ value: 'staff' as const, label: <TabLabel text={t('rh.tab.staff')} count={staffCount} isOn={nav.tab === 'staff'} /> }] : []),
  ]
  return (
    <div data-sheet-drag className={cn('sticky top-0 z-[3] bg-(--panel-solid,var(--surface)) pb-1.5', className)}>
      <div className="flex min-h-14 min-w-0 items-center gap-1 pt-4 pr-3 pb-1.5 pl-4 max-md:pt-5">
        <div className="min-w-0 flex-1">{title}</div>
        {nav.tab === 'now' && count > 0 && (
          <button type="button" onClick={() => nav.startTidy()} className="text-primary hover:bg-fill h-8 shrink-0 rounded-full px-3 text-sm font-semibold max-md:h-11 max-md:text-base">
            {t('rh.tidy.start')}
          </button>
        )}
        {end}
      </div>
      <div className="px-4 pt-1">
        <Segmented<RoomWorkTab> role="tablist" size="sm" className="mx-auto" aria-label={t('rh.tab.label')} value={nav.tab} onValueChange={nav.setTab} options={tabs} />
      </div>
    </div>
  )
}

/** 탭 글 + 수 (고른 탭이면 수가 파랑) */
function TabLabel({ text, count, isOn }: { text: string; count: number; isOn: boolean }) {
  return (
    <>
      {text}
      <b className={cn('font-bold tabular-nums', isOn ? 'text-primary' : 'opacity-80')}>{count}</b>
    </>
  )
}

/**
 * 목록 본문 (머리는 쓰는 곳이 RoomWorkHead로 — 고르기 모드면 TidyHead). nav: 상세 열기·탭·지난 업무 더 보기·고르기 모드 (useRoomWorkNav).
 * 직원 탭(폰 시트) 본문은 시트가 그린다
 */
export function RoomWorkListView({ list, nav }: { list: RoomWorkList; nav: RoomWorkNav }) {
  // 직원 이름만 — 직원 상태(걷기·말풍선 등)가 바뀔 때마다 목록이 다시 그려지지 않게
  const names = useOffice(useShallow((s) => Object.fromEntries(s.staff.map((x) => [x.id, x.name]))))
  const nameOf = (id: string | null) => (id ? names[id] : undefined) ?? t('talk.work.noOne')
  const [ask, setAsk] = useState<TidyKind | null>(null)
  const unread = useThreadUnread().byTask
  const now = Date.now()
  const { current, past, olderCount } = list
  const staleIds = current.filter((x) => isStaleItem(x, now)).map((x) => x.taskId)
  const stale = new Set(staleIds)
  // 고른 업무 가운데 아직 지금 하는 일에 있는 것만 (그사이 끝났거나 지워진 줄은 뺀다)
  const picked = nav.picked ? current.filter((x) => nav.picked!.has(x.taskId)).map((x) => x.taskId) : []
  // 줄에 넘기는 누르기는 고정 — 고른 목록·nav는 최신 값을 ref로 읽는다
  const latest = useRef({ nav, picked })
  latest.current = { nav, picked }
  const open = useCallback((id: string) => latest.current.nav.open(id), [])
  const toggle = useCallback((id: string) => {
    const { nav, picked } = latest.current
    nav.setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
  }, [])
  if (nav.picked) {
    const sel = new Set(picked)
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* 줄만 스크롤하고 아래 고정 줄은 칸 밖 바닥에 — 줄이 고정 줄 밑으로 지나가지 않는다. 폰 시트는 칸 없이(contents) 시트 전체 스크롤 + 붙는 줄 그대로 */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto phone:contents">
          <TidyQuick staleIds={staleIds} allIds={current.map((x) => x.taskId)} picked={sel} onPick={nav.setPicked} />
          {current.map((it, i) => (
            <CurrentRow key={it.taskId} item={it} name={nameOf(it.assigneeId)} isFirst={i === 0} isStale={stale.has(it.taskId)} isPicked={sel.has(it.taskId)} unread={0} onOpen={toggle} />
          ))}
          <span className="flex-1" />
        </div>
        <TidyBar count={picked.length} onAsk={setAsk} />
        <TidyConfirm kind={ask} ids={picked} onClose={() => setAsk(null)} onDone={nav.endTidy} />
      </div>
    )
  }
  const empty = (key: TKey) => <p className="text-muted-foreground m-0 px-4 pt-2 pb-4 text-sm break-keep max-md:text-base">{t(key)}</p>
  if (nav.tab === 'past') {
    if (past.length === 0 && olderCount === 0 && !nav.pastAll) return empty('rh.aside.pastEmpty')
    return (
      <div className="flex min-w-0 flex-col pb-2">
        {past.map((g) => (
          <div key={g.day} className="flex min-w-0 flex-col">
            <div className="text-muted-foreground px-4 pt-2.5 pb-0.5 text-xs font-semibold max-md:text-sm">{dayText(g.dayStart, now)}</div>
            {g.items.map((it, i) => (
              <PastRow key={it.taskId} item={it} isFirst={i === 0} unread={unread[it.taskId] ?? 0} onOpen={open} />
            ))}
          </div>
        ))}
        {(olderCount > 0 || nav.pastAll) && (
          <button type="button" onClick={nav.toggleMore} className="bg-fill text-primary hover:bg-fill-hover mx-4 mt-2 mb-1 inline-flex h-8 w-fit items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold max-md:h-11 max-md:text-[15px]">
            {nav.pastAll ? t('rh.aside.less') : t('rh.aside.more', { count: olderCount })}
          </button>
        )}
      </div>
    )
  }
  if (current.length === 0) return empty(past.length === 0 && olderCount === 0 ? 'rh.aside.empty' : 'rh.aside.nowEmpty')
  return (
    <div className="flex min-w-0 flex-col pb-2">
      {staleIds.length > 0 && <StaleNote count={staleIds.length} onGo={() => nav.startTidy(staleIds)} />}
      {current.map((it, i) => (
        <CurrentRow key={it.taskId} item={it} name={nameOf(it.assigneeId)} isFirst={i === 0} isStale={stale.has(it.taskId)} unread={unread[it.taskId] ?? 0} onOpen={open} />
      ))}
    </div>
  )
}
