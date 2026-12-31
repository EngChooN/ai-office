import { useMemo } from 'react'
import { CircleMinusIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { openWorkCard } from '@/features/work/workUi'
import { useDraft } from '@/lib/drafts'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { findHits, type QuickHit as Hit } from '@shared/secretaryShelf'
import { isQuitTask } from '@shared/taskQuit'
import type { TaskStatus } from '@shared/types'
import { Avatar } from '../StaffCard'
import { StateBadge, type Tone } from '../staffPanel/parts'

// 그만둔 카드(status 'done')는 줄에서 회색 '그만둠'으로 따로 보인다 (isQuitTask)
const TASK_BADGE: Record<TaskStatus, { tone: Tone; key: TKey }> = {
  doing: { tone: 'info', key: 'v2sec.task.doing' },
  review: { tone: 'wait', key: 'v2sec.task.review' },
  todo: { tone: 'neutral', key: 'v2sec.task.todo' },
  done: { tone: 'ok', key: 'v2sec.task.done' },
}

/** 찾은 말 표시 (색만이 아니라 굵게도) */
function Marked({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query.trim().toLowerCase())
  if (!query.trim() || i < 0) return <>{text}</>
  const n = query.trim().length
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-(--wait-bg) text-foreground rounded-sm font-bold">{text.slice(i, i + n)}</mark>
      {text.slice(i + n)}
    </>
  )
}

/** 찾은 업무·직원 줄 — 누르면 그 업무 카드·직원이 열린다. isOption: 목록 상자(listbox) 안 */
export function HitRows({ hits, query, onOpen, isOption = false }: { hits: Hit[]; query: string; onOpen?: () => void; isOption?: boolean }) {
  const setView = useOffice((s) => s.setView)
  const select = useOffice((s) => s.select)
  const openHit = (h: Hit) => {
    onOpen?.()
    if (h.kind === 'staff') select(h.staff.id)
    else {
      setView('board')
      openWorkCard(h.task.id)
    }
  }
  return (
    <>
      {hits.map((h) => (
        <button
          key={h.kind === 'task' ? `t:${h.task.id}` : `s:${h.staff.id}`}
          type="button"
          role={isOption ? 'option' : undefined}
          aria-selected={isOption ? false : undefined}
          onClick={() => openHit(h)}
          className="hover:bg-(--fill) flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left not-first:border-t"
        >
          {h.kind === 'staff' ? (
            <Avatar avatar={h.staff.avatar} name={h.staff.name} teamId={h.staff.teamId} className="size-8 shrink-0" />
          ) : h.who ? (
            <Avatar avatar={h.who.avatar} name={h.who.name} teamId={h.who.teamId} className="size-8 shrink-0" />
          ) : (
            <span className="bg-(--fill) size-8 shrink-0 rounded-full" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm leading-5 [overflow-wrap:anywhere] phone:text-base phone:leading-6">
              <b className="font-semibold">
                <Marked text={h.kind === 'task' ? h.task.title : h.staff.name} query={query} />
              </b>
              <span className="text-muted-foreground"> · {t(h.kind === 'task' ? 'v2sec.quick.kindTask' : 'v2sec.quick.kindStaff')}</span>
            </span>
            <span className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs phone:text-base">
              {h.kind === 'task' ? (
                <>
                  {isQuitTask(h.task) ? (
                    <Badge variant="neutral" className="phone:h-auto phone:min-h-6 phone:text-base">
                      <CircleMinusIcon aria-hidden className="size-3 shrink-0" />
                      {t('common.quit')}
                    </Badge>
                  ) : (
                    <StateBadge tone={TASK_BADGE[h.task.status].tone}>{t(TASK_BADGE[h.task.status].key)}</StateBadge>
                  )}
                  <span>{h.who ? t('v2sec.quick.taskMeta', { name: h.who.name }) : t('v2sec.quick.noAssignee')}</span>
                </>
              ) : (
                <span>
                  <Marked text={roleLabel(h.staff.role)} query={query} />
                </span>
              )}
            </span>
          </span>
        </button>
      ))}
    </>
  )
}

/** 이보다 짧으면 찾지 않는다 — 한 글자는 너무 많이 걸린다 */
const MIN_FIND = 2
/** 휴대폰·비서 창의 비서 입력칸 위: 쓰는 말과 맞는 업무·직원 (빠른 비서를 없애고 비서 하나로 — 12-30 대표) */
export function PhoneFinds({ draftKey }: { draftKey: string }) {
  const [draft] = useDraft(draftKey, '')
  const tasks = useOffice((s) => s.tasks)
  const staff = useOffice((s) => s.staff)
  const query = draft.trim()
  const hits = useMemo(() => (query.length < MIN_FIND ? [] : findHits(query, tasks, staff)), [query, tasks, staff])
  if (!hits.length) return null
  return (
    <div role="group" aria-label={t('v2sec.quick.hits', { n: hits.length })} className="hidden max-h-[40dvh] overflow-y-auto rounded-(--r-in) bg-(--surface-2) shadow-(--shadow-card) phone:block">
      <HitRows hits={hits} query={query} />
    </div>
  )
}
