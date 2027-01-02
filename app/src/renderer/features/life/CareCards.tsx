// 비서가 먼저 묻는 카드와 '오늘 비서가 해 둔 일' (01-02 대표, 시안 feedback-0102/alive 1·2번)
import { useEffect, useRef, useState } from 'react'
import { ChevronRightIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOfficeWindow } from '@/features/officeWindow'
import { useIsOfficeOnly } from '@/features/officeOnly'
import { useIsWhatsNewOpen } from '@/features/whatsNewStore'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import type { CareAsk, CareDone } from '@shared/officeLife'
import { isTutorialRunning } from '@shared/tutorial'
import { SecretaryFace } from '../secretary/SecretaryFace'
import { answerAsk, askText, doneText, openStory, undoDone, useLife } from './lifeUi'

function AskButtons({ ask }: { ask: CareAsk }) {
  // 누른 카드만 잠근다 — 늦게 온 새 물음까지 잠그지 않게
  const [pressed, setPressed] = useState('')
  const press = (isYes: boolean) => {
    setPressed(ask.id)
    void answerAsk(ask, isYes).finally(() => setPressed(''))
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={pressed === ask.id} onClick={() => press(true)}>
        {t(ask.kind === 'story' ? 'life.ask.hear' : 'life.ask.yes')}
      </Button>
      <Button size="sm" variant="secondary" disabled={pressed === ask.id} onClick={() => press(false)}>
        {t('life.ask.no')}
      </Button>
    </div>
  )
}

/** 화면 안에 놓는 물음 (비서·오늘 화면) */
export function CareAskCard({ className }: { className?: string }) {
  const { ask } = useLife()
  if (!ask) return null
  return (
    <section aria-label={t('life.ask.label')} className={cn('bg-card flex min-w-0 items-start gap-3 rounded-(--r-card) p-4 shadow-(--shadow-card)', className)}>
      <SecretaryFace className="size-10 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="phone:text-base m-0 text-sm leading-[22px] [overflow-wrap:anywhere]">{askText(ask)}</p>
        <AskButtons ask={ask} />
      </div>
    </section>
  )
}

const EDGE_GAP = 16
/** 아래 메뉴에 마우스를 올리면 뜨는 이름표가 카드 단추를 가리지 않게 */
const DOCK_GAP = 48
/** 사무실 위: 아래 메뉴의 비서 단추 위에 떠서 묻는다. 창이 열려 있으면 가리지 않게 알림 한 번으로 대신한다 */
export function CareFloat() {
  const { ask } = useLife()
  const isOffice = useIsOfficeOnly()
  const hasWindow = useOfficeWindow((s) => s.order.length > 0 || s.stage === null)
  const isDecorating = useOffice((s) => s.isDecorating)
  const isTutorial = useOffice((s) => isTutorialRunning(s.tutorial))
  const isNewsOpen = useIsWhatsNewOpen()
  const isBlocked = isTutorial || isNewsOpen || isDecorating
  const isFloating = Boolean(ask) && isOffice && !hasWindow && !isBlocked
  const box = useRef<HTMLElement>(null)
  const [at, setAt] = useState<{ x: number; bottom: number } | null>(null)
  useEffect(() => {
    if (!isFloating) return
    const place = () => {
      const r = document.querySelector('[data-tour="nav-secretary"]')?.getBoundingClientRect()
      const w = box.current?.offsetWidth ?? 360
      const x = r?.width ? r.left + r.width / 2 : window.innerWidth / 2
      setAt({ x: Math.max(EDGE_GAP + w / 2, Math.min(window.innerWidth - EDGE_GAP - w / 2, x)), bottom: (r?.width ? window.innerHeight - r.top : 96) + DOCK_GAP })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [isFloating, ask?.id])

  // 뜬 카드로 보이지 않을 때: 새 물음마다 한 번만 알림으로
  const told = useRef('')
  useEffect(() => {
    if (!ask || isBlocked || told.current === ask.id) return
    told.current = ask.id
    if (isFloating) return
    showToast({
      title: askText(ask),
      ms: 15_000,
      actions: [
        { label: t(ask.kind === 'story' ? 'life.ask.hear' : 'life.ask.yes'), onClick: () => void answerAsk(ask, true) },
        { label: t('life.ask.no'), onClick: () => void answerAsk(ask, false) },
      ],
    })
  }, [ask, isFloating, isBlocked])

  if (!isFloating || !ask) return null
  return (
    <section
      ref={box}
      role="status"
      aria-label={t('life.ask.label')}
      data-hud
      className="glass-panel panel-opaque border-line text-foreground motion-safe:animate-[mo-zoom-in_200ms_ease-out] fixed z-40 flex w-[min(380px,calc(100vw-32px))] -translate-x-1/2 items-start gap-3 rounded-(--r-card) border p-4 shadow-(--shadow-dialog)"
      style={at ? { left: at.x, bottom: at.bottom } : { visibility: 'hidden' }}
    >
      <SecretaryFace className="size-10 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="phone:text-base m-0 text-sm leading-[22px] [overflow-wrap:anywhere]">{askText(ask)}</p>
        <AskButtons ask={ask} />
      </div>
    </section>
  )
}

/** 비서가 스스로 해 둔 일은 한 번 알린다 (대표가 방금 누른 것은 그 자리에서 이미 알렸다) */
export function CareDoneNotice() {
  const { done } = useLife()
  const isLoaded = useOffice((s) => s.isLoaded)
  const seen = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!isLoaded) return
    const before = seen.current
    seen.current = new Set(done.map((x) => x.id))
    if (!before) return
    const fresh = done.findLast((x) => !before.has(x.id) && x.state === 'can' && (x.kind === 'restart' || x.kind === 'manual' || x.isNoticed))
    if (!fresh) return
    const { title, why } = doneText(fresh)
    showToast({ kind: 'ok', title, desc: why, ms: 9000, actions: fresh.kind === 'manual' && IS_REMOTE_SCREEN ? [] : [{ label: t('life.done.undo'), onClick: () => void undoDone(fresh) }] })
  }, [done, isLoaded])
  return null
}

function DoneRow({ x }: { x: CareDone }) {
  const { title, why } = doneText(x)
  const [isBusy, setIsBusy] = useState(false)
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-(--r-in) bg-(--surface-2) px-3.5 py-2.5">
      <span className="min-w-0 flex-1">
        <b className="phone:text-base block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{title}</b>
        <span className="text-muted-foreground phone:text-base block text-xs leading-[18px]">{why}</span>
      </span>
      {x.state === 'undone' ? (
        <span className="text-muted-foreground phone:text-base shrink-0 text-xs">{t('life.done.undone')}</span>
      ) : x.kind === 'manual' && IS_REMOTE_SCREEN ? null : (
        // 매뉴얼은 PC에서만 지울 수 있다
        <Button
          size="sm"
          variant="secondary"
          disabled={isBusy}
          onClick={() => {
            setIsBusy(true)
            void undoDone(x).finally(() => setIsBusy(false))
          }}
        >
          <Undo2Icon /> {t('life.done.undo')}
        </Button>
      )}
    </li>
  )
}

/** '오늘 비서가 해 둔 일'과 '오늘 사무실 이야기' 길. 없으면 그리지 않는다 */
export function CareDoneList({ className }: { className?: string }) {
  const { done, talks } = useLife()
  const hasStory = talks.some((x) => x.toldAt !== null && new Date(x.toldAt).toDateString() === new Date().toDateString())
  if (!done.length && !hasStory) return null
  return (
    <section aria-label={t('life.done.title')} className={cn('bg-card flex min-w-0 flex-col gap-2.5 rounded-(--r-card) p-4 shadow-(--shadow-card)', className)}>
      {done.length > 0 && (
        <>
          <h2 className="phone:text-base m-0 text-sm leading-5 font-bold">{t('life.done.title')}</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {done.toReversed().map((x) => (
              <DoneRow key={x.id} x={x} />
            ))}
          </ul>
        </>
      )}
      {hasStory && (
        <button type="button" onClick={openStory} className="focus-ring phone:text-base phone:min-h-10 flex items-center gap-1 self-start rounded-(--r-in) text-sm font-semibold text-(--primary)">
          {t('life.story.open')} <ChevronRightIcon aria-hidden className="size-4" />
        </button>
      )}
    </section>
  )
}
