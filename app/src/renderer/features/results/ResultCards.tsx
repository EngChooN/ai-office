// 결과물 탭 (시안 results-2026 A안): 화면·문서를 한 개씩 큰 카드로, 오늘·어제 / 지난 7일 / 그 전으로 묶는다
import { ChevronRightIcon } from 'lucide-react'
import { LoadMore } from '@/components/load-more'
import { Button } from '@/components/ui/button'
import type { GalleryEntry } from '@shared/gallery'
import type { DayGroup, DayKey, ResultItem } from '@shared/resultsView'
import { fmtNumber, t } from '@shared/i18n'
import { Face, Pane, Skeleton, whenText } from './parts'
import { ResultPreview } from './ResultPreview'

const GRID = 'grid grid-cols-1 gap-5 phone:gap-4 @min-[560px]/page:grid-cols-2 @min-[900px]/page:grid-cols-3 @min-[1500px]/page:grid-cols-4'
/** 제목은 한 줄이어도 두 줄 자리, 아래 줄은 늘 한 줄 — 제목 길이와 상관없이 카드 높이가 같다 */
const TITLE_H = 'h-11 phone:h-12'
const CARD = 'bg-card rounded-card min-w-0 overflow-hidden shadow-(--shadow-card)'

/** 카드·크게 보기에 붙는 종류 글자: '화면' · '화면 1/3' · '문서 · 버전 3개' */
export function itemKindText(i: ResultItem): string {
  if (i.page) return t('v2results.item.page', { n: i.page[0], total: i.page[1] })
  const kind = t(`v2results.kind.${i.kind}`)
  return i.versions > 1 ? `${kind} · ${t('v2results.item.versions', { n: i.versions })}` : kind
}

function spanLabel(key: DayKey): string {
  return key.kind === 'recent' || key.kind === 'last7' || key.kind === 'before' ? t(`v2results.day.${key.kind}`) : ''
}

export function ResultCards({ groups, left, now, onOpen, onMore }: { groups: DayGroup<ResultItem>[]; left: number; now: number; onOpen: (item: ResultItem) => void; onMore: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g.key.kind} aria-label={spanLabel(g.key)}>
          <h2 className="mt-0 mb-2.5 px-1 text-[15px] leading-[22px] font-bold phone:text-base phone:leading-6">
            {spanLabel(g.key)} <span className="text-muted-foreground font-medium tabular-nums">{fmtNumber(g.total)}</span>
          </h2>
          <ul className={`m-0 list-none p-0 ${GRID}`}>
            {g.items.map((i) => (
              <li key={i.key} className="min-w-0">
                <ItemCard item={i} now={now} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <LoadMore left={left} onMore={onMore} />
    </div>
  )
}

function ItemCard({ item: i, now, onOpen }: { item: ResultItem; now: number; onOpen: (item: ResultItem) => void }) {
  const e: GalleryEntry = i.entry
  const when = whenText(i.finishedAt, now)
  return (
    <div className={`${CARD} relative transition-transform hover:-translate-y-0.5 motion-reduce:transform-none`}>
      <ResultPreview item={i} className="aspect-[16/10] border-b border-(--line)" />
      <div className="px-5 pt-3.5 pb-4">
        <b className={`${TITLE_H} line-clamp-2 text-[15px] leading-[22px] font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6`}>{i.title}</b>
        <div className="text-muted-foreground mt-1.5 flex h-6 min-w-0 items-center gap-2 text-xs leading-[18px] phone:text-sm">
          <Face staffId={e.staffId} name={e.staffName} size={20} />
          <span className="min-w-0 flex-1 truncate">
            {e.staffName} · {when}
          </span>
          <span className="text-foreground inline-flex h-6 shrink-0 items-center rounded-full bg-(--surface-2) px-2.5 text-xs font-semibold whitespace-nowrap">{itemKindText(i)}</span>
        </div>
      </div>
      {/* 카드 전체가 단추 하나 — 미리보기 틀(iframe)을 단추 안에 넣지 않으려고 위에 덮는다 */}
      <button
        type="button"
        onClick={() => onOpen(i)}
        aria-label={t('v2results.item.aria', { title: i.title, kind: itemKindText(i), staff: e.staffName, time: when })}
        className="rounded-card focus-visible:outline-solid absolute inset-0 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-(--focus)"
      />
    </div>
  )
}

/** 결과물은 없고 보고만 있을 때 */
export function NoItemsCard({ onReports }: { onReports: () => void }) {
  return (
    <div className="bg-card rounded-card flex flex-col items-center p-8 text-center">
      <h4 className="mt-0 mb-1 text-lg leading-[26px] font-bold">{t('v2results.noItems.title')}</h4>
      <p className="text-muted-foreground m-0 text-sm leading-[22px] phone:text-base phone:leading-6">{t('v2results.noItems.desc')}</p>
      <Button variant="secondary" className="mt-4" onClick={onReports}>
        {t('v2results.noItems.reports')}
        <ChevronRightIcon />
      </Button>
    </div>
  )
}

/** 불러오는 중 카드 뼈대 */
export function CardsSkeleton() {
  return (
    <div aria-hidden className={GRID}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Pane key={i}>
          <div className="aspect-[16/10] bg-(--surface-2)" />
          <div className="px-5 pt-3.5 pb-4">
            <div className={TITLE_H}>
              <Skeleton className="w-4/5" />
            </div>
            <div className="mt-1.5 flex h-6 items-center">
              <Skeleton className="w-[45%]" />
            </div>
          </div>
        </Pane>
      ))}
    </div>
  )
}
