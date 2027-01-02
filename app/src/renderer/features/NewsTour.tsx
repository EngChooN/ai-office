// 2.2 새 기능 안내: 비서가 '보여 드릴까요?' 묻고, 하나씩 짧게 보여 주며 [해 보기]로 그 자리를 바로 연다 (시안 feedback-0102/whats-new 1안).
// 언제 뜨고 무엇을 본 것으로 적는지는 WhatsNew.tsx, 항목은 lib/newsTour.ts
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TOUR_SPOT, tourItems, type TourItem } from '@/lib/newsTour'
import { useBackLayer } from '@/mobile/backStack'
import { useOffice, useWorkMode } from '@/store'
import { t } from '@shared/i18n'
import { useTourTarget } from './CoachTour'
import { openDemoDay } from './DemoStageHost'
import { useHasNoStaff } from './life/CompanyCard'
import { openCompany, openTalk, openTeamAsk } from './life/lifeUi'
import { SecretaryFace } from './secretary/SecretaryFace'
import { useSecretarySeat } from './secretary/useSecretarySeat'
import { enterOffice } from './whatsNew21Go'
import { showTourStep, useWhatsNewStore } from './whatsNewStore'
import talkShot from './whatsNew21Shots/talk.webp'
import stageShot from './whatsNew22Shots/stage.webp'

const SHOTS: Partial<Record<TourItem, string>> = { mood: talkShot, stage: stageShot }
/** 창이 그려질 틈을 준 뒤, 닫혔는지 살핀다 */
const OPEN_MS = 1000
/** 창 없이 화면을 보여 줄 때 카드를 비켜 두는 시간 */
const LOOK_MS = 8000
const TRY_CHECK_MS = 400
const RING_GAP = 5

/** 창이나 발표장을 보고 있는 중인지. 내려 둔 창은 남아 있어도 보이지 않는다 */
const isCovered = () => useOffice.getState().demoStageId !== null || [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].some((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))

/** 그 기능을 연다. 돌려주는 값은 안내를 적어도 얼마나 비켜 둘지 (창이 떠 있으면 닫힐 때까지 더 기다린다) */
function tryItem(item: TourItem, hasNoStaff: boolean): number {
  if (item === 'say') {
    if (hasNoStaff) openCompany()
    else openTeamAsk()
    return OPEN_MS
  }
  if (item === 'stage') {
    openDemoDay()
    return OPEN_MS
  }
  if (item === 'care') {
    useOffice.getState().setView('secretary')
    return LOOK_MS
  }
  const talk = useOffice.getState().life?.talks.findLast((x) => x.toldAt !== null)
  if (!talk) {
    void enterOffice()
    return LOOK_MS
  }
  openTalk(talk.id)
  return OPEN_MS
}

export function NewsTour({ onShow, onLater, onClose }: { onShow: () => void; onLater: () => void; onClose: () => void }) {
  const step = useWhatsNewStore((s) => s.step)
  const isWorkMode = useWorkMode()
  // 보는 동안 모드가 바뀌어도 세던 가짓수는 그대로 둔다
  const [items] = useState(() => tourItems(isWorkMode))
  const hasNoStaff = useHasNoStaff()
  /** 해 보는 중이면 그동안 비켜 둘 최소 시간, 아니면 0 */
  const [awayMs, setAwayMs] = useState(0)
  const isTrying = awayMs > 0
  const item = step === null ? null : items[step]
  const isLast = step === items.length - 1
  const { box, style } = useSecretarySeat(!isTrying)
  const spot = useTourTarget(item && !isTrying ? TOUR_SPOT[item] : null)
  const stop = item ? onClose : onLater
  const next = () => (isLast || step === null ? onClose() : showTourStep(step + 1))
  useBackLayer(!isTrying, stop)

  // 해 보고 창을 닫으면 다음 것으로 이어 간다
  useEffect(() => {
    if (!isTrying) return
    const from = Date.now()
    const timer = window.setInterval(() => {
      if (Date.now() - from < awayMs || isCovered()) return
      window.clearInterval(timer)
      setAwayMs(0)
      next()
    }, TRY_CHECK_MS)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 해 보는 동안 차례는 바뀌지 않는다
  }, [awayMs])

  if (isTrying) return null
  const shot = item && SHOTS[item]
  // 사무실 창·아래 메뉴(45)보다 위, 보통 창(50)보다 아래
  return createPortal(
    <>
      {spot && <span aria-hidden data-tour-ring className="pointer-events-none fixed z-46 rounded-[17px] border-[3px] border-[#ffd76a] shadow-[0_0_0_5px_rgb(255_215_106/0.35),0_0_24px_rgb(255_215_106/0.9)] motion-safe:animate-pulse" style={{ left: spot.x - RING_GAP, top: spot.y - RING_GAP, width: spot.width + RING_GAP * 2, height: spot.height + RING_GAP * 2 }} />}
      <section
        ref={box}
        key={step}
        role="status"
        aria-label={t('wn22.label')}
        data-hud
        data-news-tour={item ?? 'ask'}
        className="glass-panel panel-opaque border-line text-foreground motion-safe:animate-[mo-zoom-in_200ms_ease-out] fixed z-46 flex max-h-[calc(100dvh-32px)] w-[min(420px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-3.5 overflow-y-auto rounded-(--r-card) border p-4 shadow-(--shadow-dialog)"
        style={style}
      >
        {shot && <img src={shot} alt="" width={660} height={360} decoding="async" className="short:hidden aspect-[11/6] h-auto w-full shrink-0 rounded-(--r-in) object-cover" />}
        <div className="flex min-w-0 items-start gap-3">
          <SecretaryFace className="size-10 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {item ? (
              <>
                <b className="phone:text-[17px] text-base leading-6 font-bold">{t(`wn22.${item}.title`)}</b>
                <p className="text-muted-foreground phone:text-base phone:leading-6 m-0 text-sm leading-[21px]">
                  {t(`wn22.${item}.desc`)} {isLast && t('wn22.rest')}
                </p>
              </>
            ) : (
              <p className="phone:text-base phone:leading-6 m-0 text-[15px] leading-[23px] font-medium">{t('wn22.ask', { n: items.length })}</p>
            )}
          </div>
          {item && !isLast && (
            <Button size="icon" variant="ghost" aria-label={t('wn22.stop')} title={t('wn22.stop')} onClick={onClose} className="-mt-1.5 -mr-1.5 size-8">
              <XIcon />
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 pl-[52px]">
          {item ? (
            <>
              <Button size="sm" onClick={() => setAwayMs(tryItem(item, hasNoStaff))}>
                {t(`wn22.${item}.go`)}
              </Button>
              <Button size="sm" variant="secondary" onClick={next}>
                {t(isLast ? 'wn22.end' : 'wn22.next')}
              </Button>
              <span className="text-muted-foreground phone:text-base ml-auto text-xs tabular-nums">
                {(step ?? 0) + 1} / {items.length}
              </span>
            </>
          ) : (
            <>
              <Button size="sm" onClick={onShow}>
                {t('wn22.show')}
              </Button>
              <Button size="sm" variant="secondary" onClick={onLater}>
                {t('wn22.later')}
              </Button>
            </>
          )}
        </div>
      </section>
    </>,
    document.body,
  )
}
