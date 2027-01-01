// 2.1 새 사무실 안내 (시안 확정 12-31) — 첫 장면: 사무실 밖에서 새 건물의 천이 걷히는 동안 아래에 카드 한 장(WhatsNewIntro).
// 그다음 창: 달라진 점 목록 ↔ 자세히 · 소소한 재미 모두 보기. 업무 모드는 첫 장면 없이 창부터 연다
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { FUN_21, FUN_PICKS_21, ITEMS_21, shotName } from '@/lib/whatsNew21'
import { useIsOffice3d, setOffice3d } from '@/map/office3d/office3dMode'
import { useBackLayer } from '@/mobile/backStack'
import { useOffice, useWorkMode } from '@/store'
import { t } from '@shared/i18n'
import { enterOffice, goItem21 } from './whatsNew21Go'

const SHOTS = import.meta.glob<string>('./whatsNew21Shots/*.webp', { eager: true, query: '?url', import: 'default' })
const useShot = () => {
  const lang = useLang()
  return (key: string) => SHOTS[`./whatsNew21Shots/${shotName(key, lang)}.webp`]
}
const isCjk = (lang: string) => lang === 'ja' || lang === 'zh'
/** 저절로 뜬 창이라 첫 단추가 아니라 창 자체에 초점을 둔다 */
const focusItself = (e: Event) => {
  e.preventDefault()
  ;(e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
}

/** 첫 장면 카드. 뒤의 사무실이 보이게 덮개를 깔지 않는다 */
export function WhatsNewIntro({ onSee, onClose }: { onSee: () => void; onClose: () => void }) {
  const lang = useLang()
  useBackLayer(true, onClose)
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50" />
      <DialogPrimitive.Content
        onOpenAutoFocus={focusItself}
        onInteractOutside={(e) => e.preventDefault()}
        className={cn(
          'glass-panel text-foreground fixed bottom-28 left-8 z-50 w-[440px] max-w-[calc(100vw-64px)] rounded-[32px] p-6 shadow-(--shadow-dialog) outline-none',
          'phone:inset-x-2.5 phone:bottom-[max(12px,env(safe-area-inset-bottom))] phone:w-auto phone:max-w-md phone:mx-auto phone:p-5 short:p-4',
          isCjk(lang) && '[word-break:normal]',
        )}
      >
        <p className="text-primary text-sm leading-5 font-semibold">{t('wn21.tag')}</p>
        <DialogPrimitive.Title className="mt-1 text-[26px] leading-[34px] font-bold tracking-tight">{t('wn21.intro.title')}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="text-muted-foreground mt-2 text-[15px] leading-[23px] text-pretty">{t('wn21.why')}</DialogPrimitive.Description>
        <p className="mt-1 text-[15px] leading-[23px] font-semibold">{t('wn21.intro.big')}</p>
        <div className="mt-4 flex flex-wrap gap-2 *:flex-auto">
          <Button size="lg" onClick={() => { onClose(); void enterOffice() }}>
            {t('wn21.enter')}
          </Button>
          <Button size="lg" variant="secondary" onClick={onSee}>
            {t('wn21.see')}
          </Button>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

const CARD = 'rounded-[18px] bg-card'
type Page = { kind: 'list' } | { kind: 'item'; index: number } | { kind: 'fun' }

export function WhatsNew21({ isReplay, onClose, onHistory }: { isReplay: boolean; onClose: () => void; onHistory: () => void }) {
  const lang = useLang()
  const shot = useShot()
  // 닫히는 동안 설정이 바뀌어도 단추가 달라지지 않게 연 때의 값을 쓴다
  const isWorkNow = useWorkMode()
  const [isWork] = useState(isWorkNow)
  const isOffice3dNow = useIsOffice3d()
  const [isOffice3d] = useState(isOffice3dNow)
  const setView = useOffice((s) => s.setView)
  const [page, setPage] = useState<Page>({ kind: 'list' })
  const bodyRef = useRef<HTMLDivElement>(null)
  const listScroll = useRef(0)
  const isList = page.kind === 'list'
  const go = (to: Page) => {
    if (isList) listScroll.current = bodyRef.current?.scrollTop ?? 0
    setPage(to)
  }
  const back = () => setPage({ kind: 'list' })
  // 목록으로 돌아오면 보던 자리에서 잇는다
  useLayoutEffect(() => {
    if (isList && bodyRef.current) bodyRef.current.scrollTop = listScroll.current
  }, [isList])

  const enter = () => {
    onClose()
    void enterOffice()
  }
  const handleOld = () => {
    onClose()
    setOffice3d(false)
    setView('map')
  }
  const item = page.kind === 'item' ? ITEMS_21[page.index] : null
  const tiles = (keys: readonly (typeof FUN_21)[number][], className: string) => (
    <ul className={cn('grid grid-cols-2 gap-2 @min-[760px]:grid-cols-4 @min-[760px]:gap-2.5', className)}>
      {keys.map((key) => (
        <li key={key} className={cn(CARD, 'min-w-0 p-[7px] pb-3')}>
          <img src={shot(key)} alt="" width={660} height={360} decoding="async" className="aspect-[11/6] h-auto w-full rounded-[12px] object-cover" />
          <b className="mx-1 mt-2 block text-sm leading-[19px] font-semibold">{t(`wn21.${key}`)}</b>
          <span className="text-muted-foreground mx-1 mt-0.5 block text-[13px] leading-[18px]">{t(`wn21.${key}.d`)}</span>
        </li>
      ))}
    </ul>
  )
  const enterButton = <Button onClick={enter}>{t(isWork ? 'wn21.enterFromWork' : 'wn21.enter')}</Button>

  let body: ReactNode
  let actions: ReactNode
  if (item) {
    const { index } = page as { index: number }
    body = (
      <div className="mx-auto max-w-[660px]">
        <img src={shot(item.key)} alt="" width={1320} height={720} decoding="async" className="aspect-[11/6] h-auto w-full rounded-[20px] object-cover" />
        <p className="text-primary mt-4 px-1 text-sm leading-5 font-semibold">{t(`wn21.${item.key}.tag`)}</p>
        <DialogTitle className="px-1 text-[22px] leading-[30px] font-bold">{t(`wn21.${item.key}.title`)}</DialogTitle>
        <ul className="mt-3 flex flex-col gap-1.5 px-1 text-[15px] leading-[23px]">
          {item.points.map((n) => (
            <li key={n} className="relative pl-[18px] before:absolute before:top-[.6em] before:left-[5px] before:size-[5px] before:rounded-full before:bg-(--primary)">
              {t(`wn21.${item.key}.${n}` as 'wn21.goal.do1')}
            </li>
          ))}
        </ul>
      </div>
    )
    actions = (
      <>
        <Button variant="secondary" disabled={index === 0} onClick={() => go({ kind: 'item', index: index - 1 })}>
          {t('wn20.prev')}
        </Button>
        <Button variant="secondary" disabled={index === ITEMS_21.length - 1} onClick={() => go({ kind: 'item', index: index + 1 })}>
          {t('wn20.next')}
        </Button>
        <span aria-hidden className="phone:hidden flex-1" />
        <Button onClick={() => { onClose(); void goItem21(item.key) }}>{t(`wn21.${item.key}.go`)}</Button>
      </>
    )
  } else if (page.kind === 'fun') {
    body = (
      <>
        <DialogTitle className="px-1 text-[22px] leading-[30px] font-bold">{t('wn21.fun.title')}</DialogTitle>
        <p className="text-muted-foreground mt-1 mb-3 px-1 text-[15px] leading-[22px]">{t('wn21.fun.desc')}</p>
        {tiles(FUN_21, '')}
        <section className={cn(CARD, 'mt-2.5 px-4 py-3.5')}>
          <h3 className="text-[15px] leading-6 font-semibold">{t('wn21.fun.more')}</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {t('wn21.fun.chips')
              .split('|')
              .map((x) => (
                <li key={x} className="rounded-full bg-(--fill) px-3 py-1 text-[13px] leading-5">
                  {x}
                </li>
              ))}
          </ul>
        </section>
      </>
    )
    actions = (
      <>
        <span aria-hidden className="phone:hidden flex-1" />
        {enterButton}
      </>
    )
  } else {
    body = (
      <div className="flex flex-col gap-2.5">
        <div className="grid gap-2.5 @min-[760px]:grid-cols-[1fr_1.12fr] @min-[760px]:gap-5">
          {/* 좁으면 한 줄로: 전후 사진 → 달라진 점 → 예전 사무실·그대로인 것 */}
          <div className="contents min-w-0 flex-col gap-2.5 @min-[760px]:flex">
            <div className="px-1">
              <DialogTitle className="text-[26px] leading-[34px] font-bold tracking-tight text-balance">{t('wn21.title')}</DialogTitle>
              <p className="text-muted-foreground mt-2 text-[15px] leading-[23px] text-pretty">{t('wn21.why')}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['before', 'after'] as const).map((key) => (
                <figure key={key} className="relative">
                  <img src={shot(key)} alt="" width={880} height={550} decoding="async" className="aspect-[8/5] h-auto w-full rounded-[16px] object-cover" />
                  <figcaption className={cn('absolute bottom-2 left-2 rounded-full px-2.5 py-0.5 text-xs leading-5 font-semibold', key === 'after' ? 'bg-primary text-primary-foreground' : 'bg-(--surface) text-foreground')}>{t(`wn21.${key}`)}</figcaption>
                </figure>
              ))}
            </div>
            {!isWork && (
              <section className={cn(CARD, 'order-2 px-4 py-3.5')}>
                <h3 className="text-[15px] leading-6 font-semibold">{t('wn21.old.title')}</h3>
                <p className="text-muted-foreground text-sm leading-[21px]">{t('wn21.old.desc')}</p>
                {isOffice3d && (
                  <Button variant="secondary" className="phone:w-full mt-2.5" onClick={handleOld}>
                    {t('v3office.d3.old')}
                  </Button>
                )}
              </section>
            )}
            <section className={cn(CARD, 'order-2 px-4 py-3.5')}>
              <h3 className="text-[15px] leading-6 font-semibold">{t('wn21.same.title')}</h3>
              <p className="text-muted-foreground text-sm leading-[21px]">{t('wn21.same.desc')}</p>
            </section>
          </div>
          <ul className="order-1 flex min-w-0 flex-col gap-2 @min-[760px]:pt-[42px]">
            {ITEMS_21.map(({ key }, index) => (
              <li key={key} className="flex-1">
                <button
                  type="button"
                  onClick={() => go({ kind: 'item', index })}
                  className={cn(
                    CARD,
                    'grid h-full w-full grid-cols-[104px_minmax(0,1fr)_18px] items-center gap-3 p-[9px] pr-3 text-left transition-colors duration-(--transition-fast) hover:bg-[color-mix(in_srgb,var(--primary)_6%,var(--card))] active:bg-[color-mix(in_srgb,var(--primary)_12%,var(--card))] motion-reduce:transition-none',
                    'focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-(--focus) focus-visible:outline-solid',
                  )}
                >
                  <img src={shot(key)} alt="" width={1320} height={720} decoding="async" className="aspect-[11/6] h-auto w-full rounded-[12px] object-cover" />
                  <span className="min-w-0">
                    <span className="text-primary block text-xs leading-4 font-semibold">{t(`wn21.${key}.tag`)}</span>
                    <b className="block text-[15px] leading-[21px] font-semibold">{t(`wn21.${key}.title`)}</b>
                    <span className="text-muted-foreground block text-[13px] leading-[19px]">{t(`wn21.${key}.desc`)}</span>
                  </span>
                  <ChevronRightIcon aria-hidden className="text-muted-foreground size-[18px]" />
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 pl-1">
          <h3 className="text-lg leading-7 font-bold">{t('wn21.fun.title')}</h3>
          <Button variant="ghost" className="shrink-0 gap-0.5 pr-1.5 pl-3" onClick={() => go({ kind: 'fun' })}>
            {t('wn21.fun.all')} <ChevronRightIcon />
          </Button>
        </div>
        {tiles(FUN_PICKS_21, '')}
      </div>
    )
    actions = (
      <>
        {!isReplay && (
          <Button variant="ghost" className="phone:hidden" onClick={onHistory}>
            {t('whatsNew.history')}
          </Button>
        )}
        <span aria-hidden className="phone:hidden flex-1" />
        {isWork && (
          <Button variant="secondary" onClick={onClose}>
            {t('wn21.stayWork')}
          </Button>
        )}
        {enterButton}
      </>
    )
  }

  return (
    <DialogContent
      isFloatOff
      data-own-scroll=""
      className={cn(
        'flex h-[min(calc(100dvh-32px),860px)] max-h-none max-w-[min(1020px,calc(100vw-32px))] flex-col gap-0 overflow-hidden p-0 panel-opaque [--panel-bg:var(--surface-2)] [--panel-solid:var(--surface-2)] [--wn-px:1.5rem]',
        'mobile:max-h-none phone:h-[min(92dvh,calc(100dvh-env(safe-area-inset-top)-8px))] phone:max-h-none phone:p-0 short:max-h-none phone:[--wn-px:.875rem]',
        'phone:[--dlg-close-top:1.5rem] phone:[&>[data-dialog-close]]:right-3 phone:[&>[data-dialog-close]]:flex!',
        isCjk(lang) && '[word-break:normal]',
      )}
      onOpenAutoFocus={focusItself}
      // Esc와 휴대폰 뒤로 가기: 자세히에서는 목록으로, 목록에서는 닫기
      onEscapeKeyDown={(e) => {
        if (isList) return
        e.preventDefault()
        back()
      }}
    >
      <div data-sheet-drag className="phone:min-h-17 phone:pt-6 flex min-h-16 shrink-0 items-center gap-3 px-(--wn-px) pt-3 pr-15 pb-1">
        {isList ? (
          <DialogDescription className="text-primary px-1 text-sm leading-5 font-semibold">{t('wn21.tag')}</DialogDescription>
        ) : (
          <>
            <Button variant="secondary" className="gap-0.5 pr-3.5 pl-2" onClick={back}>
              <ChevronLeftIcon className="size-5" /> {t('wn21.list')}
            </Button>
            <DialogDescription className={cn('text-sm leading-5 font-semibold tabular-nums', !item && 'sr-only')}>{item ? t('wn20.count', { n: (page as { index: number }).index + 1, total: ITEMS_21.length }) : t('wn21.tag')}</DialogDescription>
          </>
        )}
      </div>
      <div key={page.kind === 'item' ? page.index : page.kind} ref={bodyRef} className="@container relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--wn-px) pt-1 pb-4">
        {body}
      </div>
      <div data-dlg-actions className="phone:[&>button]:flex-auto phone:pt-3 phone:pb-[max(0.75rem,env(safe-area-inset-bottom))] flex shrink-0 flex-wrap items-center gap-2 border-t border-(--line) px-(--wn-px) py-3">
        {actions}
      </div>
    </DialogContent>
  )
}
