// '이런 방법도 있어요' 소개 한 장 (기획 docs/plans/onboarding-guide-2.0.md 12절, 글 13-4·13-5) — 연습 '끝' 창의 [다음] 뒤, 도움말(?) '더 알아보기'에서 다시 보기.
// PC 카드 6장(3칸 × 2줄, 업무 모드는 사무실 카드를 뺀 5장), 휴대폰 3장. 카드마다 [지금 해 보기] → 그 화면으로 (규칙 lib/waysIntro.ts)
import { useRef } from 'react'
import { ClipboardListIcon, CompassIcon, PresentationIcon, SmartphoneIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { IconText } from '@/components/duo-icon'
import { useLang } from '@/lib/i18n'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { otherPractice, PHONE_WAYS, PRACTICE_MINUTES, wayAction, waysFor, type PhoneWayKey, type WayKey } from '@/lib/waysIntro'
import { useOffice, useWorkMode } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import { countsAsStaff } from '@shared/quickChat'
import { t, type TKey } from '@shared/i18n'
import { moreTourCount } from './CoachTour'
import { openConnectGuide } from './connect/guideStore'
import { closeWays, useWaysStore } from './waysStore'

const PC_CARD: Record<WayKey, { icon: string; title: TKey; body: TKey }> = {
  chat: { icon: '💬', title: 'ways.chat.title', body: 'ways.chat.body' },
  memo: { icon: '📝', title: 'ways.memo.title', body: 'ways.memo.body' },
  ai: { icon: '🧠', title: 'ways.ai.title', body: 'ways.ai.body' },
  tools: { icon: '🧰', title: 'ways.tools.title', body: 'ways.tools.body' },
  secretary: { icon: '✨', title: 'ways.secretary.title', body: 'ways.secretary.body' },
  office: { icon: '🏢', title: 'ways.office.title', body: 'ways.office.body' },
}
const PHONE_CARD: Record<PhoneWayKey, { icon: string; title: TKey; body: TKey }> = {
  chat: { icon: '💬', title: 'phoneIntro.way.chat.title', body: 'phoneIntro.way.chat.body' },
  memo: { icon: '📝', title: 'phoneIntro.way.memo.title', body: 'phoneIntro.way.memo.body' },
  results: { icon: '📑', title: 'phoneIntro.way.results.title', body: 'phoneIntro.way.results.body' },
}

/** 창이 저절로 뜰 때 첫 버튼 대신 창에 초점 (마우스로 쓰는 사람에게 포커스 테두리가 보이지 않게 — WhatsNew와 같음) */
function focusDialogItself(e: Event) {
  e.preventDefault()
  ;(e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
}

/** 소개 한 장. App이 한 번만 그리고, openWays(mode)로 연다 */
export function WaysIntro() {
  const { isOpen, mode } = useWaysStore()
  const lang = useLang()
  const isWorkMode = useWorkMode()
  const completed = useOffice((s) => s.tutorial?.completed)
  // 창이 다 닫힌 뒤에 할 일 (직원 추가 창·연결 안내 창이 이 창과 겹치지 않게)
  const afterClose = useRef<(() => void) | null>(null)
  const isOnboarding = mode === 'onboarding'

  /** 닫고 오늘의 업무로 — [건너뛰기]·Esc·바깥 누르기 (도움말에서 연 것은 그 자리 그대로) */
  const skip = () => {
    closeWays()
    if (!isOnboarding) return
    useOffice.getState().setView('today')
    showToast(t('ways.skipToast'))
  }
  const closeThen = (fn: () => void) => {
    afterClose.current = fn
    closeWays()
  }
  const hire = () =>
    closeThen(() => {
      const s = useOffice.getState()
      s.setView('today')
      s.setHireOpen(true)
    })
  const tryWay = (key: WayKey | PhoneWayKey) => {
    const s = useOffice.getState()
    const first = s.staff.find((x) => x.kind === 'hired' && countsAsStaff(x))
    const action = wayAction(key, first?.id ?? null)
    closeThen(() => {
      const st = useOffice.getState()
      if (action.kind === 'hire') {
        st.setView('today')
        st.setHireOpen(true)
        showToast(t('ways.needStaff'))
      } else if (action.kind === 'staffSettings') {
        st.setView('dashboard')
        st.openStaffSettings(action.staffId, action.section)
      } else st.setView(action.view)
    })
  }
  const other = otherPractice(completed ?? [])

  // 폰 배치(폭 840 미만)는 3장, 그 밖은 PC 카드 — 둘 다 그려 두고 phone: 변형으로 하나만 보인다 (feature 화면은 useLayout을 쓰지 않는다)
  const pcCards = waysFor(isWorkMode).map((key) => ({ key, ...PC_CARD[key] }))
  const phoneCards = PHONE_WAYS.map((key) => ({ key, ...PHONE_CARD[key] }))
  const cardList = (cards: { key: WayKey | PhoneWayKey; icon: string; title: TKey; body: TKey }[], className: string) => (
    <ul className={cn('min-w-0 grid-cols-1 gap-3', className)}>
      {cards.map((c) => (
        <li key={c.key} data-way={c.key} className="flex min-w-0 flex-col gap-2 rounded-(--r-card) bg-(--surface) p-4 shadow-(--shadow-card)">
          <b className="phone:text-base flex items-start gap-2 text-[15px] leading-[22px]">
            <IconText text={c.icon} size={18} />
            <span className="min-w-0">{t(c.title)}</span>
          </b>
          <p className="text-muted-foreground phone:text-base m-0 flex-1 text-[13px] leading-5">{t(c.body)}</p>
          <Button size="sm" variant="secondary" className="w-fit" onClick={() => tryWay(c.key)}>
            {t('ways.try')}
          </Button>
        </li>
      ))}
    </ul>
  )

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && skip()}>
      <DialogContent
        data-ways-intro=""
        className={cn('max-w-[min(880px,calc(100vw-32px))]', (lang === 'ja' || lang === 'zh') && '[word-break:normal]')}
        onOpenAutoFocus={focusDialogItself}
        onCloseAutoFocus={(e) => {
          if (!afterClose.current) return
          e.preventDefault()
          afterClose.current()
          afterClose.current = null
        }}
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{t('ways.title')}</DialogTitle>
          <DialogDescription>{t('ways.desc')}</DialogDescription>
        </DialogHeader>
        {cardList(pcCards, 'phone:hidden grid sm:grid-cols-2 md:grid-cols-3')}
        {cardList(phoneCards, 'hidden phone:grid')}
        <p className="text-muted-foreground phone:block m-0 hidden text-base leading-6">{t('phoneIntro.pcEasier')}</p>
        {/* 원하면 더 해 보기 (끝 창에서 옮겨 옴, 12-4): 다른 연습 · 화면 둘러보기 · 휴대폰 연결 — 연습·연결은 PC에서만 */}
        {!IS_REMOTE_SCREEN && (
          <div className="phone:hidden flex min-w-0 flex-col gap-2">
            <span className="text-muted-foreground text-xs font-semibold">{t('onboarding.finish.more')}</span>
            <div className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-3">
              {other === 'meeting' ? (
                <MoreRow icon={<PresentationIcon />} title={t('v3onb.done.meeting')} desc={t('v3onb.done.practiceDesc', { n: PRACTICE_MINUTES.meeting })} onClick={() => closeThen(() => void window.office.tutorialStart('meeting'))} />
              ) : (
                <MoreRow icon={<ClipboardListIcon />} title={t('v3onb.done.task')} desc={t('v3onb.done.practiceDesc', { n: PRACTICE_MINUTES.task })} onClick={() => closeThen(() => void window.office.tutorialStart('task'))} />
              )}
              <MoreRow icon={<CompassIcon />} title={t('v3onb.done.tour')} desc={t('v3onb.done.tourDesc', { n: moreTourCount(isWorkMode) })} onClick={() => closeThen(() => useOffice.getState().requestTour())} />
              <MoreRow icon={<SmartphoneIcon />} title={t('ways.more.phone')} desc={t('ways.more.phoneDesc')} onClick={() => closeThen(() => openConnectGuide('pick'))} />
            </div>
          </div>
        )}
        <DialogFooter className="items-center">
          {isOnboarding ? (
            <>
              <Button variant="ghost" onClick={skip}>
                {t('ways.skip')}
              </Button>
              <span aria-hidden className="phone:hidden flex-1" />
              <Button onClick={hire}>{t('ways.hire')}</Button>
            </>
          ) : (
            <>
              <span aria-hidden className="phone:hidden flex-1" />
              <Button onClick={closeWays}>{t('helpMenu.close')}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 작은 줄 하나 — 끝 창에 있던 줄과 같은 모양 (아이콘 · 제목·설명 · [시작]) */
function MoreRow({ icon, title, desc, onClick }: { icon: React.ReactNode; title: string; desc: string; onClick: () => void }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 [&>svg]:size-5 [&>svg]:shrink-0">
      {icon}
      <span className="min-w-0 flex-1">
        <b className="block text-sm leading-5">{title}</b>
        <span className="text-muted-foreground text-xs">{desc}</span>
      </span>
      <Button variant="secondary" size="sm" onClick={onClick}>
        {t('v3onb.done.start')}
      </Button>
    </div>
  )
}
