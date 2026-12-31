// 이달의 직원 — 시상대 화면. 순위와 끝낸 일은 메인이 실제 기록으로 센 값이고, 박수는 사무실의 그 직원을 기쁘게 하는 몸짓일 뿐이다
import { useRef, useState, type CSSProperties } from 'react'
import { AwardIcon, MessageCircleIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { fmtDate, fmtNumber, t } from '@shared/i18n'
import type { Best3d } from '@shared/office3d'
import type { Bond3d } from '@shared/office3dBonds'
import type { Staff, Task } from '@shared/types'
import { usePortrait3d } from './usePortrait3d'

const DAY_MS = 86_400_000
/** 보여 주는 끝낸 업무 수 */
const DONE_SHOWN = 3
const PAPERS = ['#f5c04a', '#f08a6c', '#62bd90', '#5b9bef', '#9685e3', '#f4a0b8']
const PAPER_COUNT = 26

/** 시상대에 선 모습. place = 1~3등 */
function Stand({ staff, n, place }: { staff: Staff; n: number; place: 1 | 2 | 3 }) {
  const picture = usePortrait3d(staff.avatar, false)
  const isFirst = place === 1
  return (
    <li className={cn('star-stand flex min-w-0 flex-col items-center', isFirst ? 'order-2 w-[42%]' : place === 2 ? 'order-1 w-[27%]' : 'order-3 w-[27%]')} style={{ '--at': `${(3 - place) * 0.16}s` } as CSSProperties}>
      {picture && picture !== 'pixel' ? <img src={picture} alt="" className={cn('star-person', isFirst ? 'h-44 phone:h-36' : 'h-24 phone:h-20')} /> : <span className={isFirst ? 'h-44 phone:h-36' : 'h-24 phone:h-20'} />}
      <div className={cn('star-block flex w-full flex-col items-center rounded-t-(--r-in) px-1 pt-2', isFirst ? 'h-[92px]' : place === 2 ? 'h-[70px]' : 'h-[60px]')} data-place={place}>
        <b className={cn('leading-none tabular-nums', isFirst ? 'text-2xl' : 'text-base')}>{place}</b>
        {!isFirst && (
          <span className="mt-1 max-w-full truncate text-xs" title={`${staff.name} · ${t('d3.biz.bestCount', { n })}`}>
            {staff.name}
          </span>
        )}
        {isFirst && <AwardIcon aria-hidden className="mt-1.5 size-5" />}
      </div>
    </li>
  )
}

export function Star3d({ best, runners, staff, tasks, bonds, onClap, onTalk, onClose }: { best: Best3d; runners: readonly Best3d[]; staff: readonly Staff[]; tasks: readonly Task[]; bonds: readonly Bond3d[]; onClap(): void; onTalk(): void; onClose(): void }) {
  const [claps, setClaps] = useState(0)
  const talkRef = useRef(false)
  const of = (id: string) => staff.find((s) => s.id === id)
  const star = of(best.staffId)
  if (!star) return null
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const done = tasks.filter((x) => x.assigneeId === star.id && x.status === 'done' && x.updatedAt >= from).sort((a, b) => b.updatedAt - a.updatedAt)
  const pal = bonds.find((b) => b.a === star.id || b.b === star.id)
  const palName = pal && of(pal.a === star.id ? pal.b : pal.a)?.name
  const facts = [
    { label: t('d3.star.done'), value: t('d3.star.count', { n: fmtNumber(best.n) }) },
    { label: t('d3.star.days'), value: t('d3.star.day', { n: fmtNumber(Math.floor((now.getTime() - star.hiredAt) / DAY_MS) + 1) }) },
    { label: t('d3.star.pal'), value: palName ?? t('d3.star.noPal') },
  ]
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="max-w-[460px] gap-0 overflow-x-hidden p-0! phone:p-0!"
        onCloseAutoFocus={(e) => talkRef.current && e.preventDefault()}
      >
        <div className="star-stage relative isolate overflow-hidden rounded-t-[inherit] px-5 pt-7">
          <i aria-hidden className="star-rays" />
          <div key={claps} aria-hidden className="pointer-events-none absolute inset-0 -z-1 overflow-hidden">
            {Array.from({ length: PAPER_COUNT }, (_, i) => (
              <i key={i} className="star-paper" style={{ left: `${(i * 37) % 100}%`, background: PAPERS[i % PAPERS.length], '--at': `${((i * 7) % 12) * 0.09}s`, '--turn': `${(i % 2 ? 1 : -1) * (260 + (i % 5) * 80)}deg` } as CSSProperties} />
            ))}
          </div>
          <p className="text-center text-sm font-semibold text-(--star-ink)">{fmtDate(now.getTime(), { year: 'numeric', month: 'long' })}</p>
          <DialogTitle className="mt-0.5 text-center text-2xl font-extrabold text-(--star-ink)">{t('d3.biz.best')}</DialogTitle>
          <ol className="mt-3 flex items-end justify-center gap-1.5">
            <Stand staff={star} n={best.n} place={1} />
            {runners.slice(0, 2).map((r, i) => {
              const s = of(r.staffId)
              return s && <Stand key={s.id} staff={s} n={r.n} place={i === 0 ? 2 : 3} />
            })}
          </ol>
        </div>
        <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="text-center">
            <p className="text-xl font-bold">{star.name}</p>
            <DialogDescription className="text-muted-foreground mt-0.5 truncate text-sm">{star.role}</DialogDescription>
          </div>
          <dl className="grid grid-cols-3 gap-2">
            {facts.map((f) => (
              <div key={f.label} className="flex min-w-0 flex-col-reverse items-center rounded-(--r-in) bg-(--fill) px-2 py-3">
                <dt className="text-muted-foreground mt-0.5 text-center text-xs">{f.label}</dt>
                <dd className="max-w-full truncate text-base font-bold tabular-nums" title={f.value}>
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
          {done.length > 0 && (
            <div>
              <h3 className="text-muted-foreground text-xs">{t('d3.star.works')}</h3>
              <ul className="mt-1.5 flex flex-col gap-1.5 text-sm">
                {done.slice(0, DONE_SHOWN).map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3">
                    <span className="truncate" title={x.title}>
                      {x.title}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{fmtDate(x.updatedAt, { month: 'short', day: 'numeric' })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                talkRef.current = true
                onTalk()
              }}
            >
              <MessageCircleIcon /> {t('d3.star.talk')}
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setClaps((n) => n + 1)
                onClap()
              }}
            >
              <span aria-hidden key={claps} className={claps ? 'star-clap' : undefined}>
                👏
              </span>
              {t('d3.star.clap')}
            </Button>
          </div>
          <p aria-live="polite" className="sr-only">
            {claps > 0 && t('d3.star.clapped', { name: star.name })}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
