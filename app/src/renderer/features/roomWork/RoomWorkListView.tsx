import { ChevronRightIcon, FileTextIcon, MessageSquareIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { RoomWorkItem, RoomWorkList } from '@shared/roomWork'
import { t } from '@shared/i18n'
import { dayText } from '../results/parts'
import { topStateText } from './controls'
import { StateMark, UnresolvedChip } from './parts'

// '이 방의 업무' 목록 (49절 A안, 시안 room-history/a.html listHTML): 지금 하는 일(줄마다 종류 칸·상태·하위 진행·추가/수정 수) →
// 지난 업무(끝난 날별, 30일) → [지난 업무 더 보기]. 줄을 누르면 onOpen — 옆 칸·폰 시트가 상세로 바꾼다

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

/** 지금 하는 일 한 줄 (시안 .trow) */
function CurrentRow({ item, name, isFirst, onOpen }: { item: RoomWorkItem; name: string; isFirst: boolean; onOpen: () => void }) {
  const { add, change, unresolved } = item.requests
  // 완료 보고가 올라온 업무는 '반영 안 된 요청' 노란 알약, 아니면 추가·수정 수 (반영 전이면 파랑)
  const isReported = item.state === 'review' || item.state === 'done'
  const hasExtra = !!item.sub || add > 0 || change > 0
  return (
    <button type="button" onClick={onOpen} className={cn('hover:bg-fill relative flex w-full min-w-0 items-start gap-3 py-2.5 pr-3 pl-4 text-left', !isFirst && "before:border-line before:absolute before:top-0 before:right-0 before:left-[60px] before:border-t before:content-['']")}>
      <span title={kindLabel(item.kind)} className="bg-fill text-muted-foreground mt-px grid size-8 shrink-0 place-items-center rounded-[10px] max-md:size-9">
        <KindIcon kind={item.kind} className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="line-clamp-2 text-sm leading-[1.38] font-semibold break-keep [overflow-wrap:anywhere] max-md:text-base">{item.title}</b>
        <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs leading-[1.3] max-md:text-sm">
          <StateMark state={item.state} size={14} className="max-md:size-4" />
          <span className="min-w-0 truncate">{[name, topStateText(item.state)].join(' · ')}</span>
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
      <ChevronRightIcon aria-hidden className="text-muted-foreground mt-2 size-4 shrink-0 opacity-70" />
    </button>
  )
}

/** 지난 업무 한 줄 (시안 .prow): 상태 동그라미 · 제목 한 줄 · 종류 · › */
function PastRow({ item, isFirst, onOpen }: { item: RoomWorkItem; isFirst: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={cn('hover:bg-fill relative flex min-h-10 w-full min-w-0 items-center gap-2.5 pr-3 pl-4 text-left max-md:min-h-12', !isFirst && "before:border-line before:absolute before:top-0 before:right-0 before:left-11 before:border-t before:content-['']")}>
      <StateMark state={item.state} size={16} className="max-md:size-[18px]" />
      <span className="min-w-0 flex-1 truncate text-sm max-md:text-base">{item.title}</span>
      <UnresolvedChip count={item.requests.unresolved} />
      <span title={kindLabel(item.kind)} className="text-muted-foreground shrink-0 opacity-70">
        <KindIcon kind={item.kind} className="size-[15px]" />
      </span>
      <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0 opacity-70" />
    </button>
  )
}

function SectionHead({ title, count, className }: { title: string; count?: number; className?: string }) {
  return (
    <h3 className={cn('text-muted-foreground m-0 flex items-center px-4 pt-3 pb-1.5 text-xs font-bold max-md:text-sm', className)}>
      {title}
      {count !== undefined && <b className="text-primary ml-1">{count}</b>}
    </h3>
  )
}

/** 목록 본문 (머리 제목은 쓰는 곳이 단다). onMore: 지난 업무 더 보기/접기 */
export function RoomWorkListView({ list, pastAll, onOpen, onMore }: { list: RoomWorkList; pastAll: boolean; onOpen: (taskId: string) => void; onMore: () => void }) {
  const staff = useOffice((s) => s.staff)
  const nameOf = (id: string | null) => (id ? (staff.find((x) => x.id === id)?.name ?? t('talk.work.noOne')) : t('talk.work.noOne'))
  const now = Date.now()
  const { current, past, olderCount } = list
  if (current.length === 0 && past.length === 0 && olderCount === 0) return <p className="text-muted-foreground m-0 px-4 pt-2 pb-4 text-sm break-keep max-md:text-base">{t('rh.aside.empty')}</p>
  return (
    <div className="flex min-w-0 flex-col pb-2">
      <SectionHead title={t('rh.aside.now')} count={current.length} className="pt-1" />
      {current.length === 0 && <p className="text-muted-foreground m-0 px-4 pb-2 text-sm max-md:text-base">{t('rh.aside.nowEmpty')}</p>}
      {current.map((it, i) => (
        <CurrentRow key={it.taskId} item={it} name={nameOf(it.assigneeId)} isFirst={i === 0} onOpen={() => onOpen(it.taskId)} />
      ))}
      {(past.length > 0 || olderCount > 0) && <SectionHead title={t('rh.aside.past')} className="mt-2" />}
      {past.map((g) => (
        <div key={g.day} className="flex min-w-0 flex-col">
          <div className="text-muted-foreground px-4 pt-2.5 pb-0.5 text-xs font-semibold max-md:text-sm">{dayText(g.dayStart, now)}</div>
          {g.items.map((it, i) => (
            <PastRow key={it.taskId} item={it} isFirst={i === 0} onOpen={() => onOpen(it.taskId)} />
          ))}
        </div>
      ))}
      {(olderCount > 0 || pastAll) && (
        <button type="button" onClick={onMore} className="bg-fill text-primary hover:bg-fill-hover mx-4 mt-2 mb-1 inline-flex h-8 w-fit items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold max-md:h-11 max-md:text-[15px]">
          {pastAll ? t('rh.aside.less') : t('rh.aside.more', { count: olderCount })}
        </button>
      )}
    </div>
  )
}
