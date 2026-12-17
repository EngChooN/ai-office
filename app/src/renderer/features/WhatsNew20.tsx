// 새로워진 점 2.0 창 (시안 docs/design-refresh/renewal/whats-new-2.0/detail-mockup A안) — 일곱 줄 목록에서 하나를 누르면 같은 창이 자세한 설명으로 바뀐다.
// 머리와 버튼 줄은 고정되고 본문만 스크롤한다. 창 크기는 목록·자세히가 같다. 다른 창은 창 전체가 스크롤되므로(ui/dialog) 이 창에서만 틀을 바꾼다.
// 폰과 PC가 다른 곳(사진·이전다음 자리)은 둘 다 두고 CSS로 하나만 보인다 — 안 보이는 사진은 lazy라 읽지 않는다
import { useLayoutEffect, useRef, useState } from 'react'
import { AlertTriangleIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { revealScroll, WHATS_NEW_ITEMS, whatsNewPlace, type WhatsNewGo, type WhatsNewItem } from '@/lib/whatsNew20'
import { useOffice, useWorkMode } from '@/store'
import { t } from '@shared/i18n'
import { openExampleGallery } from './examples/exampleStore'

const TOTAL = WHATS_NEW_ITEMS.length

// 2.0 미리보기 화면을 언어별로 찍은 사진 — {번호}-{pc|phone|thumb}.{언어}.webp. 그 언어 사진이 없으면 한국어
const SHOTS = import.meta.glob<string>('./whatsNewShots/*.webp', { eager: true, query: '?url', import: 'default' })
const shotUrl = (index: number, size: 'pc' | 'phone' | 'thumb', lang: string) => SHOTS[`./whatsNewShots/${index + 1}-${size}.${lang}.webp`] ?? SHOTS[`./whatsNewShots/${index + 1}-${size}.ko.webp`]

export function WhatsNew20({ isReplay, onClose, onHistory }: { isReplay: boolean; onClose: () => void; onHistory: () => void }) {
  const lang = useLang()
  const setView = useOffice((s) => s.setView)
  const isWorkModeNow = useWorkMode()
  const [isWorkMode] = useState(isWorkModeNow)
  /** 자세히 보는 항목 (null이면 목록) */
  const [current, setCurrent] = useState<number | null>(null)
  /** 마지막에 본 줄 — 목록으로 돌아오면 표시하고 그 줄에 초점을 둔다 */
  const [last, setLast] = useState<number | null>(null)
  const [turn, setTurn] = useState<'next' | 'back' | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const listScroll = useRef(0)
  // 예시 창은 이 창이 다 닫힌 뒤에 연다 (두 창이 겹치지 않게)
  const afterClose = useRef<(() => void) | null>(null)

  const show = (index: number) => {
    if (current === null) listScroll.current = bodyRef.current?.scrollTop ?? 0
    setTurn(current !== null && index < current ? 'back' : 'next')
    setLast(index)
    setCurrent(index)
  }
  const backToList = () => {
    setTurn('back')
    setCurrent(null)
  }

  // 자세히로 가면 새 제목에, 목록으로 돌아오면 마지막에 본 줄에 초점. 본문은 항목마다 새로 그려져 맨 위에서 시작한다
  useLayoutEffect(() => {
    if (current !== null) {
      titleRef.current?.focus({ preventScroll: true })
      return
    }
    const body = bodyRef.current
    const row = last === null ? null : body?.querySelector<HTMLElement>(`[data-row="${last}"]`)
    if (!body || !row) return
    const rowTop = row.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop
    body.scrollTop = revealScroll({ from: listScroll.current, viewHeight: body.clientHeight, rowTop, rowHeight: row.offsetHeight })
    row.focus({ preventScroll: true })
    // 화면이 바뀔 때만 다시 본다 — last는 늘 current와 같이 바뀐다
  }, [current])

  const handleGo = (go: WhatsNewGo) => {
    if (go === 'examples') afterClose.current = () => openExampleGallery()
    onClose()
    if (go !== 'examples') setView(go)
  }

  const item = current === null ? null : WHATS_NEW_ITEMS[current]
  const place = item && whatsNewPlace(item, isWorkMode)
  return (
    <DialogContent
      isFloatOff
      data-own-scroll=""
      className={cn(
        'flex h-[min(calc(100dvh-32px),900px)] max-h-none max-w-[min(800px,calc(100vw-32px))] flex-col gap-0 overflow-hidden p-0 [--wn-px:1.5rem]',
        'mobile:max-h-none phone:h-[min(92dvh,calc(100dvh-env(safe-area-inset-top)-8px))] phone:max-h-none phone:p-0 short:max-h-none phone:[--wn-px:1rem]',
        // 시안 A안은 폰에서도 ✕가 보인다 (다른 폰 시트는 숨긴다 — index.css data-sheet)
        'phone:[--dlg-close-top:1.5rem] phone:[&>[data-dialog-close]]:right-3 phone:[&>[data-dialog-close]]:flex!',
        // 자세히 머리의 뒤로·이전·다음과 ✕ 높이를 맞춘다
        item && 'phone:[--dlg-close-top:1.75rem] [&>[data-dialog-close]]:top-6 phone:[&>[data-dialog-close]]:top-(--dlg-close-top)',
        (lang === 'ja' || lang === 'zh') && '[word-break:normal]',
      )}
      onOpenAutoFocus={(e) => {
        // 저절로 뜬 창이라 첫 줄이 아니라 창 자체에 초점 — Tab부터 테두리가 보인다
        e.preventDefault()
        ;(e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
      }}
      // Esc와 안드로이드 뒤로 가기(mobile/install handleBack이 Esc로 보낸다): 자세히에서는 목록으로, 목록에서는 닫기
      onEscapeKeyDown={(e) => {
        if (current === null) return
        e.preventDefault()
        backToList()
      }}
      onCloseAutoFocus={(e) => {
        if (!afterClose.current) return
        e.preventDefault()
        afterClose.current()
        afterClose.current = null
      }}
    >
      {item ? (
        <DetailHeader index={current!} onBack={backToList} onShow={show} />
      ) : (
        <DialogHeader className="phone:min-h-20 phone:gap-0 phone:pt-6 phone:pr-15 phone:pb-1.5 min-h-19 shrink-0 gap-0 px-(--wn-px) pt-3.5 pr-14 pb-2.5">
          <DialogTitle>{t('v3lvl.news.title', { version: '2.0' })}</DialogTitle>
          <DialogDescription className="phone:text-sm leading-5">{t('wn20.desc')}</DialogDescription>
        </DialogHeader>
      )}
      <div key={current ?? 'list'} ref={bodyRef} className={cn('relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--wn-px) pt-0.5 pb-4', turn === 'next' && 'mo-turn-next', turn === 'back' && 'mo-turn-back')}>
        {item && place ? <Detail item={item} index={current!} whereText={t(place.whereKey)} titleRef={titleRef} lang={lang} /> : <List last={last} onPick={show} lang={lang} />}
      </div>
      <div data-dlg-actions className="phone:[&>button]:flex-auto phone:pt-3 phone:pb-[max(0.75rem,env(safe-area-inset-bottom))] flex shrink-0 flex-wrap items-center gap-2 border-t border-(--line) px-(--wn-px) py-3">
        {item && place ? (
          <>
            <Button variant="secondary" className="phone:hidden" disabled={current === 0} onClick={() => show(current! - 1)}>
              <ChevronLeftIcon /> {t('wn20.prev')}
            </Button>
            <Button variant="secondary" className="phone:hidden" disabled={current === TOTAL - 1} onClick={() => show(current! + 1)}>
              {t('wn20.next')} <ChevronRightIcon />
            </Button>
            <span aria-hidden className="phone:hidden flex-1" />
            <Button className="min-w-38" onClick={() => handleGo(place.go)}>
              {t(place.goKey)}
            </Button>
          </>
        ) : (
          <>
            {!isReplay && (
              <Button variant="ghost" onClick={onHistory}>
                {t('whatsNew.history')}
              </Button>
            )}
            <span aria-hidden className="phone:hidden flex-1" />
            <Button onClick={onClose}>{t(isReplay ? 'common.close' : 'v3lvl.news.start')}</Button>
          </>
        )}
      </div>
    </DialogContent>
  )
}

/** 자세히 머리: 뒤로 · 몇 번째 · (폰) 이전·다음. 닫기는 창의 ✕가 오른쪽 끝에 뜬다 */
function DetailHeader({ index, onBack, onShow }: { index: number; onBack: () => void; onShow: (index: number) => void }) {
  return (
    <DialogHeader className="phone:flex phone:min-h-20 phone:gap-2 phone:pt-6 phone:pr-15 phone:pb-2 phone:pl-3 grid min-h-19 shrink-0 grid-cols-[1fr_auto_1fr] flex-row items-center px-4 pt-4 pb-3">
      <Button variant="secondary" className="phone:min-h-11 phone:h-11 gap-0.5 justify-self-start pr-3.5 pl-2" onClick={onBack}>
        <ChevronLeftIcon className="size-5" /> {t('wn20.back')}
      </Button>
      {/* 창 설명(aria-describedby)도 겸한다 — 화면 읽기 프로그램이 몇 번째인지 읽는다 */}
      <DialogDescription className="phone:flex-1 phone:text-sm text-center leading-5 font-semibold tabular-nums">{t('wn20.count', { n: index + 1, total: TOTAL })}</DialogDescription>
      <Button variant="secondary" size="icon" className="phone:inline-flex phone:size-11 phone:min-h-11 phone:min-w-11 hidden" aria-label={t('wn20.prev')} disabled={index === 0} onClick={() => onShow(index - 1)}>
        <ChevronLeftIcon className="size-5" />
      </Button>
      <Button variant="secondary" size="icon" className="phone:inline-flex phone:size-11 phone:min-h-11 phone:min-w-11 hidden" aria-label={t('wn20.next')} disabled={index === TOTAL - 1} onClick={() => onShow(index + 1)}>
        <ChevronRightIcon className="size-5" />
      </Button>
    </DialogHeader>
  )
}

function List({ last, onPick, lang }: { last: number | null; onPick: (index: number) => void; lang: string }) {
  return (
    <>
      <ul className="phone:gap-2 flex flex-col gap-2.5">
        {WHATS_NEW_ITEMS.map((item, i) => {
          const isLast = i === last
          const title = t(`wn20.${item.key}.title`)
          return (
            <li key={item.key}>
              <button
                type="button"
                data-row={i}
                aria-label={t('wn20.open', { title })}
                aria-current={isLast || undefined}
                onClick={() => onPick(i)}
                className={cn(
                  'phone:min-h-24 phone:grid-cols-[88px_minmax(0,1fr)_18px] phone:gap-2 phone:p-2 grid min-h-30 w-full grid-cols-[176px_minmax(0,1fr)_18px] items-center gap-4 rounded-(--r-in) p-3 text-left transition-colors duration-(--transition-fast) motion-reduce:transition-none',
                  'focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-(--focus) focus-visible:outline-solid',
                  isLast
                    ? 'bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] shadow-[inset_3px_0_0_var(--primary)] dark:bg-[color-mix(in_srgb,var(--primary)_16%,var(--card))]'
                    : 'bg-card hover:bg-[color-mix(in_srgb,var(--primary)_6%,var(--card))] active:bg-[color-mix(in_srgb,var(--primary)_12%,var(--card))] dark:hover:bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] dark:active:bg-[color-mix(in_srgb,var(--primary)_18%,var(--card))]',
                )}
              >
                {/* 작은 사진은 꾸밈 — 화면 읽기 프로그램은 줄 이름만 읽는다 */}
                <img src={shotUrl(i, 'thumb', lang)} alt="" width={352} height={192} loading="lazy" decoding="async" className="aspect-[11/6] h-auto w-full rounded-[12px] bg-(--surface-2) object-contain shadow-[0_0_0_1px_var(--line)]" />
                {/* 마지막 줄에 한 단어만 남지 않게 꺾는다. 일본어는 말뭉치 단위로 — auto-phrase는 lang="ja"가 있어야 듣는다(<html lang>은 늘 ko). 한국어 제목은 고르게 나누면 '사무실 / 그림'처럼 갈라져 그대로 둔다 */}
                <span lang={lang === 'ja' ? 'ja' : undefined} className={cn('min-w-0 [overflow-wrap:anywhere]', lang === 'ja' && '[word-break:auto-phrase]')}>
                  <span className="text-primary block text-xs leading-4 font-bold">{t(`wn20.kind.${item.kind}`)}</span>
                  <span className={cn('phone:text-base phone:leading-6 mt-0.5 block text-[17px] leading-6 font-semibold', lang !== 'ko' && 'text-balance')}>{title}</span>
                  <span className="text-muted-foreground mt-0.5 block text-sm leading-5 text-pretty">{t(`wn20.${item.key}.desc`)}</span>
                </span>
                {isLast ? <CheckIcon aria-hidden className="text-primary size-4.5" /> : <ChevronRightIcon aria-hidden className="text-muted-foreground size-4.5" />}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-muted-foreground mt-3 px-1 text-sm leading-5">
        <b className="text-foreground mr-1.5 font-semibold">{t('wn20.moreLabel')}</b>
        {t('wn20.more')}
      </p>
      <p className="mt-3 flex items-start gap-2.5 rounded-(--r-in) bg-(--wait-bg) px-3.5 py-3 text-sm leading-5 font-semibold text-(--wait)">
        <AlertTriangleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{t('wn20.warn')}</span>
      </p>
    </>
  )
}

const BIG_SHOT = 'mx-auto aspect-[11/6] h-auto w-full max-w-[660px] rounded-[16px] bg-(--surface-2) object-contain shadow-[0_0_0_1px_var(--line)]'

function Detail({ item, index, whereText, titleRef, lang }: { item: WhatsNewItem; index: number; whereText: string; titleRef: React.Ref<HTMLHeadingElement>; lang: string }) {
  return (
    <div className="phone:text-base phone:leading-6 @container text-[15px] leading-[22px] [overflow-wrap:anywhere]">
      <DialogTitle ref={titleRef} tabIndex={-1} className="phone:text-lg phone:leading-[26px] pt-1 pb-3 outline-none">
        {t(`wn20.${item.key}.title`)}
      </DialogTitle>
      <img src={shotUrl(index, 'pc', lang)} alt={t(`wn20.${item.key}.altPc`)} width={1320} height={720} loading="lazy" decoding="async" className={cn(BIG_SHOT, 'phone:hidden block')} />
      <img src={shotUrl(index, 'phone', lang)} alt={t(`wn20.${item.key}.altPhone`)} width={960} height={524} loading="lazy" decoding="async" className={cn(BIG_SHOT, 'phone:block hidden')} />
      <div className="mt-4 grid gap-2 @min-[520px]:grid-cols-2 @min-[520px]:gap-3">
        <section className="rounded-[12px] bg-(--surface-2) p-3">
          <h3 className="text-muted-foreground mb-1 text-sm leading-5 font-bold">{t('wn20.was')}</h3>
          <p>{t(`wn20.${item.key}.was`)}</p>
        </section>
        <section className="rounded-[12px] bg-[color-mix(in_srgb,var(--primary)_8%,var(--card))] p-3 dark:bg-[color-mix(in_srgb,var(--primary)_14%,var(--card))]">
          <h3 className="text-primary mb-1 text-sm leading-5 font-bold">{t('wn20.now')}</h3>
          <p>{t(`wn20.${item.key}.now`)}</p>
        </section>
      </div>
      <h3 className="mt-4 mb-2 text-base leading-6 font-semibold">{t('wn20.can')}</h3>
      <ul className="flex flex-col gap-1.5">
        {([1, 2, 3, 4] as const).map((n) => (
          <li key={n} className="relative pl-[18px] before:absolute before:top-[.6em] before:left-[5px] before:size-[5px] before:rounded-full before:bg-(--primary)">
            {t(`wn20.${item.key}.do${n}`)}
          </li>
        ))}
      </ul>
      <h3 className="mt-4 mb-2 text-base leading-6 font-semibold">{t('wn20.where')}</h3>
      <p>{whereText}</p>
    </div>
  )
}
