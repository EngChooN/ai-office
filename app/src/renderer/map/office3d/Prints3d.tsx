// 본뜬 방 — 꾸미기 서랍의 카드와, 자리를 누르면 뜨는 '값과 모자란 가구' 창
import { useMemo, useRef, type RefObject } from 'react'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { coinText } from '@/features/shop/coin'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { quoteTotal, STARTER_PRINTS, STARTERS, type Print3d } from '@shared/office3dPrints'
import { catOf, modelRefOf } from './catalog3d'
import { deletePrint, holdThing, laySpot, printName, quoteFor, useDecor3d } from './decor3d'
import type { Plan3d } from './plan3d'
import type { Office3dScene } from './scene3d'

type SceneRef = RefObject<Office3dScene | null>
const TONE: Partial<Record<string, string>> = { plant: 'var(--ok)', light: 'var(--wait)', rest: 'var(--primary)' }

/** 위에서 내려다본 가구 자리 */
function MiniPlan({ print, sceneRef, className }: { print: Print3d; sceneRef: SceneRef; className?: string }) {
  const [w, d] = print.size
  const { wall, floor } = print.finish
  return (
    <span aria-hidden className={cn('block', className)}>
      <svg viewBox={`-0.2 -0.2 ${w + 0.4} ${d + 0.4}`} className="size-full">
        <rect width={w} height={d} rx={0.3} className={cn('stroke-foreground/30', wall || floor ? 'fill-primary/10' : 'fill-(--surface-2)')} strokeWidth={0.12} />
        {print.items.map(({ itemId, x, z, rot }, i) => {
          const ref = modelRefOf(itemId)
          const [a, b] = (ref && sceneRef.current?.sizeOf(ref)) ?? [0.8, 0.8]
          return <rect key={i} x={x - a / 2} y={z - b / 2} width={a} height={b} rx={0.15} transform={`rotate(${-90 * rot} ${x} ${z})`} fill={TONE[catOf(itemId)] ?? 'var(--muted-foreground)'} opacity={0.7} />
        })}
      </svg>
    </span>
  )
}

export function PrintCards({ sceneRef, card }: { sceneRef: SceneRef; card: string }) {
  const prints = useOffice((s) => s.office3d?.prints)
  const hold = useDecor3d((s) => s.hold)
  return [...(prints ?? []), ...STARTER_PRINTS].map((p) => {
    const isHeld = hold?.kind === 'print' && hold.print.id === p.id
    const isMine = !(STARTERS as readonly string[]).includes(p.id)
    return (
      <div key={p.id} className="relative shrink-0">
        <Button variant="ghost" aria-pressed={isHeld} title={printName(p)} onClick={() => holdThing(isHeld ? null : { kind: 'print', print: p })} className={cn(card, 'w-36', isHeld && 'ring-primary ring-2')}>
          <MiniPlan print={p} sceneRef={sceneRef} className="h-16 w-full" />
          <span className="truncate font-semibold">{printName(p)}</span>
          <span className="text-muted-foreground truncate tabular-nums">{t('d3.print.size', { w: p.size[0], d: p.size[1], n: p.items.length })}</span>
        </Button>
        {isMine && (
          <Button variant="secondary" size="icon" className="absolute top-1 right-1 size-7 [&_svg]:size-3.5" aria-label={t('d3.print.delete')} title={t('d3.print.delete')} onClick={() => deletePrint(p.id)}>
            <XIcon />
          </Button>
        )}
      </div>
    )
  })
}

/** 놓기 전에 값과 모자란 가구를 보고 정한다 */
export function PrintWindow({ plan, tier, sceneRef }: { plan: Plan3d; tier: number; sceneRef: SceneRef }) {
  const spot = useDecor3d((s) => s.spot)
  const doc = useOffice((s) => s.office3d)
  const shop = useOffice((s) => s.shop)
  const level = useOffice((s) => s.company.level)
  const funds = useOffice((s) => s.funds)
  const quote = useMemo(() => (spot && doc ? quoteFor(spot, doc, shop, plan, level, tier) : null), [spot, doc, shop, plan, level, tier])
  // 닫히는 동안에도 내용을 남겨 둔다
  const last = useRef({ spot, quote })
  if (spot && quote) last.current = { spot, quote }
  const { spot: at, quote: q } = last.current
  const close = () => useDecor3d.setState({ spot: null })
  if (!at || !q) return null
  const total = quoteTotal(q)
  const short = total - funds
  const roomShort = q.room - funds
  const isWhole = total === q.room
  const row = (label: string, value: string) => (
    <li className="flex items-baseline justify-between gap-3 py-2">
      <span>{label}</span>
      <span className="text-muted-foreground shrink-0 tabular-nums">{value}</span>
    </li>
  )
  const go = (amount: number) => (amount > 0 ? t('d3.print.go', { amount: coinText(amount) }) : t('d3.print.goFree'))
  return (
    <Dialog open={!!spot} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="max-w-[420px]" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('d3.print.place', { name: printName(at.print) })}</DialogTitle>
        </DialogHeader>
        <MiniPlan print={at.print} sceneRef={sceneRef} className="h-36 w-full" />
        <ul className="divide-border divide-y text-sm phone:text-base">
          {row(t('d3.print.room', { w: at.print.size[0], d: at.print.size[1] }), q.room ? coinText(q.room) : t('d3.start.passUse'))}
          {q.have.length > 0 && row(t('d3.print.have', { n: q.have.length }), t('d3.print.haveNote'))}
          {q.need.length > 0 && row(t('d3.print.need', { n: q.need.length }), coinText(q.needCost))}
          {q.finishes.length > 0 && row(t('d3.print.finish'), coinText(q.finishCost))}
          {q.locked.length > 0 && row(t('d3.print.locked', { n: q.locked.length }), t('d3.print.lockedNote'))}
          {at.out.length > 0 && row(t('d3.print.door', { n: at.out.length }), t('d3.print.lockedNote'))}
        </ul>
        {short > 0 && <p className="text-(--err) text-sm font-semibold">{t('d3.short', { amount: coinText(short) })}</p>}
        <div className="flex flex-wrap justify-end gap-2 phone:flex-col">
          {!isWhole && (
            <Button variant="secondary" disabled={roomShort > 0} onClick={() => void laySpot(plan, tier, true)}>
              {t('d3.print.ownOnly')}
            </Button>
          )}
          <Button disabled={short > 0} onClick={() => void laySpot(plan, tier, false)}>
            {go(total)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
