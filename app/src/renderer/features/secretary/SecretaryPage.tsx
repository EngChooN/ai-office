import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronRightIcon, HelpCircleIcon, MoreHorizontalIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useFloatingFoot } from '@/components/floating-foot'
import { COMPOSER_FOOT } from '@/components/composer-field'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ConfirmActions, ConfirmDesc, ConfirmDialogContent, ConfirmTitle } from '@/components/ui/confirm-dialog'
import { Page } from '@/components/ui/page'
import { modKey } from '@/lib/platform'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { useMobileUi } from '@/mobile/ui'
import { goPrevView } from '@/mobile/viewHistory'
import { EMPTY_SECRETARY, type SecretaryCard } from '@shared/types'
import { failedStepNo, usageLevel } from '@shared/secretaryShelf'
import { t, tr } from '@shared/i18n'
import { ExampleChips, SecretaryComposer, SecretaryMessages, SecretarySearch, type SecretaryFocus } from './SecretaryChat'
import { useFindShortcut } from '../ChatExtras'
import { RoomBackButton, RoomTitlePill } from '../talkKit'
import { useIsPhonePane } from '@/layout/pane'
import { PhoneFinds } from './HitRows'
import { SecretaryFace } from './SecretaryFace'
import { CareAskCard } from '../life/CareCards'
import { requestSecretaryDraft } from './draft'
import { CanHelpCard, CardShelf, useShelf } from './CardShelf'
import { NOT_REPEATABLE } from './cardView'
import { resultViewOf } from './ConfirmCard'
import { Banner, BubbleSkeleton, LoadingNote, StateBadge } from '../staffPanel/parts'

// 비서 화면 (시안 report/a/secretary.js): 대화 | 카드 모음(태블릿 280 · PC 320 · 넓은 PC 360). 폰은 대화 한 칸 + 위 접힌 줄이고,
// 단체방처럼 위 막대·아래 탭 없이 뒤로 ○ · 제목 알약 · ⋯ 만 떠 있다 (12-22 대표).
// 대화 칸은 대화방 틀(흰 판, 입력줄 맨 아래). 확인 카드는 대화에 그대로 두고, 오른쪽에 기다리는 것·끝난 것을 모아 보여 준다

/** 빈 대화: 얼굴 48 + 무엇을 도와드릴까요? + 설명 + 칩 4개 */
function Empty() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-12 text-center">
      <SecretaryFace className="size-12" />
      <h4 className="mt-3 mb-1 text-lg leading-[26px] font-bold">{t('secretary.empty.title')}</h4>
      <p className="text-muted-foreground text-sm leading-[22px] phone:text-base phone:leading-6">{t('v2sec.empty.desc')}</p>
      <ExampleChips className="mt-4 items-center justify-center" onPick={requestSecretaryDraft} />
    </div>
  )
}

/** 확인 카드가 끝나는 순간(실행 중 → 끝남·멈춤) 알림 — 결과 보기 / 이어서 하기 (시안 done·error 토스트) */
function useCardToasts(onGo: (msgId: number) => void) {
  const messages = useOffice((s) => (s.secretary ?? EMPTY_SECRETARY).messages)
  const setView = useOffice((s) => s.setView)
  const prev = useRef<Map<string, SecretaryCard['status']> | null>(null)
  useEffect(() => {
    const now = new Map(messages.flatMap((m) => (m.card ? [[m.card.id, m.card.status] as const] : [])))
    const before = prev.current
    prev.current = now
    if (!before) return
    for (const m of messages) {
      const card = m.card
      if (!card || card.kind === 'edit' || before.get(card.id) !== 'running') continue
      if (card.status === 'done') {
        const view = resultViewOf(card)
        showToast({
          title: t('v2sec.toast.done'),
          desc: t('v2sec.toast.doneDesc', { title: card.title, n: card.steps.length }),
          actions: [{ label: t('v2sec.card.see'), onClick: () => (view ? setView(view) : onGo(m.id)) }],
        })
      } else if (card.status === 'failed') {
        const no = failedStepNo(card)
        const step = card.steps[no - 1]
        // 다시 하면 하나 더 생기는 단계는 카드에서 경고를 읽고 이어 하게 한다
        const canResume = no > 0 && step && !NOT_REPEATABLE.has(step.method)
        showToast({
          kind: 'err',
          title: t('v2sec.toast.fail', { n: Math.max(no, 1) }),
          desc: step ? (step.labelI18n ? tr(step.labelI18n) : step.label) : card.title,
          actions: [canResume ? { label: t('v2sec.toast.resume'), onClick: () => void window.office.secretaryRun(card.id, { fromStep: no }) } : { label: t('v2sec.toast.see'), onClick: () => onGo(m.id) }],
        })
      }
    }
  }, [messages, setView, onGo])
}

/** 폰·좁은 본문(680 미만, 오른쪽 카드 칸을 접었을 때): 대화 위 접힌 줄 "확인 기다리는 카드 n건 · 누르면 카드 모음이 열려요" → 아래 시트 (시안 phonePending) */
function PendingFold({ onGo, selectedId }: { onGo: (msgId: number) => void; selectedId: number | null }) {
  const { waiting } = useShelf()
  const [isOpen, setIsOpen] = useState(false)
  if (waiting.length === 0) return null
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className="bg-card flex min-h-14 w-full shrink-0 items-center gap-2.5 rounded-(--r-card) px-4 py-2 text-left shadow-(--shadow-card) @min-[680px]/page:hidden">
        <StateBadge tone="wait">{waiting.length}</StateBadge>
        <span className="min-w-0 flex-1">
          <b className="block text-sm leading-5 font-semibold phone:text-base phone:leading-6">{t('v2sec.phone.pending', { n: waiting.length })}</b>
          <span className="text-muted-foreground text-xs phone:text-base">{t('v2sec.phone.pendingHint')}</span>
        </span>
        <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen} win={{ w: 560 }}>
        <DialogContent className="gap-3">
          <DialogTitle>{t('v2sec.side.label')}</DialogTitle>
          <DialogDescription className="sr-only">{t('v2sec.phone.pendingHint')}</DialogDescription>
          <CardShelf
            className="shadow-none"
            selectedId={selectedId}
            onGo={(id) => {
              setIsOpen(false)
              onGo(id)
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

export function SecretaryPage() {
  const isPane = useIsPhonePane('secretary')
  const foot = useFloatingFoot()
  // 쓰는 값만 꺼낸다 — 스냅샷마다 비서 상태가 새 객체로 와도 값이 같으면 화면 틀을 다시 그리지 않는다 (대화 목록은 SecretaryMessages가 따로)
  const { usageTodayTokens, isLimited, hasMessages } = useOffice(
    useShallow((s) => {
      const sec = s.secretary ?? EMPTY_SECRETARY
      return { usageTodayTokens: sec.usageTodayTokens, isLimited: sec.isLimited, hasMessages: sec.messages.length > 0 }
    }),
  )
  // 첫 스냅샷 전: 대화를 불러오는 중 (빈 대화와 구분)
  const isLoading = !useOffice((s) => s.isLoaded)
  useEffect(() => {
    void window.office.secretaryOpened()
  }, [])
  // 대화 찾기 (#18): 위 [대화 찾기] 또는 ⌘F·Ctrl+F — 단체방 찾기 줄과 같은 키
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [focus, setFocus] = useState<SecretaryFocus | null>(null)
  const [isClearOpen, setIsClearOpen] = useState(false)
  useFindShortcut(() => setIsSearchOpen(true))
  // 폰: 떠 있는 머리(뒤로·제목·⋯ + 접힌 줄·찾기 줄) 높이 → --head-h (대화 위 여백·위 흐림). PC는 이 틀이 없어(contents) 0
  const colRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const head = headRef.current
    if (!head) return
    const set = () => colRef.current?.style.setProperty('--head-h', `${head.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(head, { box: 'border-box' })
    return () => ro.disconnect()
  }, [])
  const goTo = useCallback((id: number) => setFocus((f) => ({ id, seq: (f?.seq ?? 0) + 1 })), [])
  useCardToasts(goTo)
  const level = usageLevel(usageTodayTokens)
  return (
    <Page
      title={t('secretary.name')}
      description={t('v2sec.page.desc')}
      fill
      isPhoneHeadHidden
      isFootUnder
      className="flex min-h-0 flex-col pb-6 phone:bg-card phone:p-0 phone:pb-0"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-xs phone:hidden">{t('v2sec.usage', { level: t(`v2sec.usage.${level}`) })}</span>
          <Button variant="secondary" className="phone:hidden" onClick={() => setIsSearchOpen((v) => !v)} disabled={!hasMessages}>
            <SearchIcon /> {t('v2sec.find')}
          </Button>
          <Button variant="ghost" className="phone:hidden" onClick={() => setIsClearOpen(true)} disabled={!hasMessages}>
            <Trash2Icon /> {t('v2sec.clear')}
          </Button>
        </div>
      }
    >
      {/* 오른쪽 카드 칸은 창 폭이 아니라 본문 폭(@container/page)으로 — 직원 패널을 넓혀 본문이 680 아래로 줄면 접고 대화 위 '확인 대기' 줄(PendingFold)로 */}
      <div className="grid h-full min-h-0 grid-cols-1 items-stretch gap-4 @min-[680px]/page:grid-cols-[minmax(0,1fr)_280px] @min-[832px]/page:grid-cols-[minmax(0,1fr)_320px] @min-[832px]/page:gap-6 @min-[1180px]/page:grid-cols-[minmax(0,1fr)_360px]">
        <div ref={colRef} data-room-float className="flex min-h-0 min-w-0 flex-col gap-3 phone:relative">
          <span data-phone-full hidden />
          <div aria-hidden className="room-fade-t hidden phone:block" />
          {/* 폰: 단체방 머리와 같은 자리·부품으로 대화 위에 떠 있다. PC: 틀 없이 대화 위 줄 그대로 */}
          <div ref={headRef} className="contents phone:pointer-events-none phone:absolute phone:inset-x-0 phone:top-0 phone:z-20 phone:flex phone:flex-col phone:gap-2 phone:px-3 phone:pt-[calc(var(--phone-head,0px)+6px)] phone:[&>*]:pointer-events-auto">
            <div className="hidden min-w-0 items-center gap-2 phone:flex">
              {/* 사무실 기능 칸에서는 칸의 이름 줄과 ✕가 대신한다 */}
              {!isPane && <RoomBackButton onClick={goPrevView} />}
              {isPane ? <span className="flex-1" /> : <RoomTitlePill name={t('secretary.name')} isLoaded icon={<SecretaryFace />} className="flex-1" />}
              <PopMenu opens="down" icon={<MoreHorizontalIcon className="size-5" />} label={t('shell.more')} buttonClassName="glass glass-btn size-[46px] rounded-full">
                {(close) => (
                  <>
                    {hasMessages && (
                      <PopMenuItem icon={<SearchIcon />} onClick={() => (close(), setIsSearchOpen(true))}>
                        {t('v2sec.find')}
                      </PopMenuItem>
                    )}
                    <PopMenuItem icon={<HelpCircleIcon />} onClick={() => (close(), useMobileUi.getState().setHelpOpen(true))}>
                      {t('helpMenu.open')}
                    </PopMenuItem>
                    {hasMessages && (
                      <PopMenuItem icon={<Trash2Icon />} className="text-err" onClick={() => (close(), setIsClearOpen(true))}>
                        {t('v2sec.clear')}
                      </PopMenuItem>
                    )}
                  </>
                )}
              </PopMenu>
            </div>
            {isLoading && <LoadingNote>{t('v2sec.loading')}</LoadingNote>}
            <CareAskCard />
            <div className="phone:empty:hidden">
              <PendingFold onGo={goTo} selectedId={focus?.id ?? null} />
            </div>
            {isSearchOpen && (
              <div>
                <SecretarySearch onClose={() => setIsSearchOpen(false)} onQuery={setSearchQuery} onGo={goTo} />
              </div>
            )}
          </div>
          {/* 대화 칸 (대화방 틀): 대화 위에 띠·입력줄이 유리로 떠 있다 (12-06 대표: 단체방처럼, 입력줄 뒤 바탕 없이) */}
          <section ref={foot.boxRef} className="bg-card relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-(--r-card) shadow-(--shadow-card) phone:rounded-none phone:shadow-none">
            {/* 맨 끝 빈 칸 = 입력줄 높이, 끝으로 내릴 때(scrollIntoView)도 입력줄 위까지만 — 마지막 글이 입력줄 뒤에 깔리지 않게 */}
            <div data-secretary-scroll data-foot-scroll className="min-h-0 flex-1 overflow-y-auto" style={{ scrollPaddingTop: 'var(--head-h, 0px)', scrollPaddingBottom: 'calc(var(--foot-h, 0px) + var(--phone-foot, 0px) + 16px)' }}>
              <div aria-hidden className="h-(--head-h) hidden phone:block" />
              {isLoading ? (
                <div className="p-4">
                  <BubbleSkeleton tall={88} />
                </div>
              ) : (
                <SecretaryMessages className="p-4" empty={<Empty />} searchQuery={isSearchOpen ? searchQuery : ''} focus={focus} />
              )}
              <div aria-hidden style={{ height: 'calc(var(--foot-h, 0px) + var(--phone-foot, 0px))' }} />
            </div>
            <div aria-hidden className="room-fade-b is-thin hidden phone:block" />
            <div ref={foot.footRef} style={{ bottom: 'var(--phone-foot, 0px)' }} className={cn(COMPOSER_FOOT, 'md:px-4 md:py-3')}>
              {/* 한도 안내도 보내기 거절과 같은 띠 모양 (시안 error ③) */}
              {isLimited && <Banner tone="wait" title={t('v2sec.band.limited')} desc={t('secretary.limited')} />}
              <PhoneFinds draftKey="secretary:draft" />
              <SecretaryComposer draftKey="secretary:draft" disabled={isLoading} />
            </div>
          </section>
          {!hasMessages && !isLoading && (
            <p className="bg-(--surface-2) text-muted-foreground rounded-(--r-in) px-3 py-2.5 text-[13px] leading-5 phone:hidden">
              {t('v2sec.hintK', { key: `${modKey()}K` })}
            </p>
          )}
        </div>
        <aside className="phone:pt-[calc(var(--phone-head,0px)+8px)] phone:pr-3 phone:pb-3 hidden min-h-0 flex-col gap-4 overflow-y-auto @min-[680px]/page:flex">
          <CardShelf onGo={goTo} selectedId={focus?.id ?? null} isLoading={isLoading} />
          {!isLoading && <CanHelpCard />}
        </aside>
      </div>
      <Dialog open={isClearOpen} onOpenChange={setIsClearOpen} win="ask">
        <ConfirmDialogContent>
          <ConfirmTitle>{t('v2sec.clear.title')}</ConfirmTitle>
          <ConfirmDesc>{t('secretary.clearConfirm')}</ConfirmDesc>
          <ConfirmActions
            isDanger
            confirmLabel={t('v2sec.clear')}
            cancelLabel={t('v2sec.clear.cancel')}
            onConfirm={() => {
              setIsClearOpen(false)
              void window.office.secretaryClear()
            }}
            onCancel={() => setIsClearOpen(false)}
          />
        </ConfirmDialogContent>
      </Dialog>
    </Page>
  )
}
