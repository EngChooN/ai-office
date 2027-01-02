// 새로워진 점 창 — 업데이트 뒤 처음 켜면 한 번 뜬다.
// 2.1보다 앞선 버전에서 올라온 사람은 새 사무실 안내(WhatsNew21), 그 밖의 업데이트는 그 버전의 소식 글 (시안 report/a/dlg-system.js whats-new)
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { APP_VERSION, releasesFor } from '@/lib/changelog'
import { isNewPhoneSession } from '@/lib/phoneIntro'
import { useLang } from '@/lib/i18n'
import { afterLater, isBefore22, SEEN_AFTER_21 } from '@/lib/newsTour'
import { cn } from '@/lib/utils'
import { isBefore21, whatsNewAction } from '@/lib/whatsNew'
import { useOffice } from '@/store'
import { fmtDate, t } from '@shared/i18n'
import { NewsTour } from './NewsTour'
import { ReleaseNotes } from './UpdatesPage'
import { useIsOfficeOnly } from './officeOnly'
import { WhatsNew20 } from './WhatsNew20'
import { WhatsNew21, WhatsNewIntro } from './WhatsNew21'
import { closeWhatsNew, endWhatsNewIntro, openNewsTour, openWhatsNew, showTourStep, useWhatsNewStore } from './whatsNewStore'

const SEEN_KEY = 'office:lastSeenVersion'
/** 2.2 안내에서 [나중에]를 누른 적이 있는지 */
const LATER_KEY = 'office:newsTourLater'

// 마지막으로 본 버전은 이 기기에서만 기억하면 충분하다 (못 읽으면 소식 창을 안 띄운다)
function readSeen() {
  try {
    return localStorage.getItem(SEEN_KEY)
  } catch {
    return APP_VERSION
  }
}

function writeSeen(version = APP_VERSION) {
  try {
    localStorage.setItem(SEEN_KEY, version)
  } catch {
    // 저장 못 해도 다음에 한 번 더 보일 뿐이다
  }
}

/** 다음에 켤 때 한 번 더 물을지 — 이번에 처음 미룬 것이면 참 (적어 두지 못하면 다시 묻지 않는다) */
function putOff() {
  try {
    const isAgain = afterLater(localStorage.getItem(LATER_KEY) !== null) === 'askAgain'
    localStorage.setItem(LATER_KEY, '1')
    return isAgain
  } catch {
    return false
  }
}

/** 창이 저절로 뜰 때 첫 버튼에 초점을 주면 마우스로 쓰는 사람에게도 포커스 테두리가 보인다 → 창 자체에 초점을 두고, Tab부터 버튼에 테두리가 보이게 */
function focusDialogItself(e: Event) {
  e.preventDefault()
  ;(e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
}

/**
 * 업데이트 뒤 처음 켜면 이번 버전의 새로워진 점을 한 번 보여 준다 (처음 설치한 사람은 첫 실행 안내가 대신한다).
 * '업데이트 소식'의 다시 보기(openWhatsNewAgain)로도 열린다 — 그때는 본 버전 기록을 쓰지 않는다.
 * isBusy: 코치마크·튜토리얼 선택이 떠 있으면 닫힌 뒤로 미룬다 (튜토리얼 진행 중인지는 여기서 본다)
 */
export function WhatsNew({ isBusy }: { isBusy: boolean }) {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const isTutorialOn = useOffice((s) => Boolean(s.tutorial?.scenario))
  const setView = useOffice((s) => s.setView)
  const { isOpen, isReplay, openSeq, edition, isIntro } = useWhatsNewStore()
  const isOfficeOnly = useIsOfficeOnly()
  // 3D를 모르는 예전 버전 PC에 이어 보는 중이면 새 사무실이 없다
  const hasOffice3d = useOffice((s) => s.office3d !== undefined)
  const lang = useLang()
  const release = releasesFor(lang).find((r) => r.version === APP_VERSION)
  // 켤 때 본 버전 — 닫으면 바로 지금 버전으로 적히므로, 닫히는 동안 내용이 바뀌지 않게 처음 값을 쓴다
  const [seenAtStart] = useState(readSeen)
  const isFor21 = hasOffice3d && isBefore21(seenAtStart, APP_VERSION)
  // 직원 대화와 비서 챙김을 모르는 예전 버전 PC에 이어 보는 중이면 해 볼 것이 없다 → 소식 글로
  const isFor22 = useOffice((s) => s.life !== undefined) && isBefore22(seenAtStart, APP_VERSION)
  /** 이번에 켠 동안은 더 묻지 않는다 */
  const isDone = useRef(false)

  useEffect(() => {
    if (isOpen || isDone.current) return
    const action = whatsNewAction({ isLoaded, isOnboarded, isBusy: isBusy || isTutorialOn, seen: readSeen(), version: APP_VERSION, hasRelease: Boolean(release), isNewPhone: isNewPhoneSession() })
    if (action === 'open' && isFor22) openNewsTour()
    else if (action === 'open') {
      const hasIntro = isFor21 && isOfficeOnly
      // 첫 장면은 사무실 밖에서 시작한다
      if (hasIntro) {
        setView('map')
        useOffice.getState().setInside(false)
      }
      openWhatsNew(hasIntro)
    } else if (action === 'markSeen') writeSeen()
  }, [isOpen, isLoaded, isOnboarded, isBusy, isTutorialOn, release, isFor21, isFor22, isOfficeOnly, setView])

  const close = () => {
    // 새 사무실 안내를 본 사람에게는 2.2 새 기능을 다음에 켤 때 보여 준다 — 안내 둘이 이어 뜨지 않게
    if (!isReplay) writeSeen(isFor21 ? SEEN_AFTER_21 : APP_VERSION)
    isDone.current = true
    closeWhatsNew()
  }
  const handleHistory = () => {
    close()
    setView('updates')
  }

  const handleLater = () => {
    isDone.current = true
    if (!putOff()) writeSeen()
    closeWhatsNew()
  }
  // 보겠다고 한 순간 본 것으로 적는다 — 보다가 앱을 꺼도 다음에 또 묻지 않게 (다시 보기는 '업데이트 소식'에)
  const handleShow = () => {
    writeSeen()
    showTourStep(0)
  }

  if (edition === '2.2') return isOpen ? <NewsTour key={openSeq} onShow={handleShow} onLater={handleLater} onClose={close} /> : null
  const handleOpenChange = (open: boolean) => !open && close()
  if (isReplay && edition === '2.0') {
    return (
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <WhatsNew20 key={openSeq} isReplay={isReplay} onClose={close} onHistory={handleHistory} />
      </Dialog>
    )
  }
  if (isReplay || isFor21) {
    return (
      <Dialog key={isIntro ? 'intro' : 'list'} open={isOpen} onOpenChange={handleOpenChange}>
        {isIntro ? <WhatsNewIntro onSee={endWhatsNewIntro} onClose={close} /> : <WhatsNew21 key={openSeq} isReplay={isReplay} onClose={close} onHistory={handleHistory} />}
      </Dialog>
    )
  }
  if (!release) return null
  // CHANGELOG 날짜는 'YYYY-MM-DD' — 읽히면 '12월 3일 업데이트 · …', 못 읽으면 안내만
  const day = /^\d{4}-\d{2}-\d{2}$/.test(release.date) ? new Date(`${release.date}T00:00:00`) : null
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      {/* 긴 글 창: PC 800 (시안 R.win wide) / 폰은 아래 시트 */}
      {/* 앱 전체는 한국어에 맞춘 keep-all — 띄어쓰기 없는 일본어·중국어는 칸 끝에서 '。'만 넘어가는 등 억지로 꺾이니 그 언어 규칙대로 */}
      <DialogContent className={cn('max-w-[min(800px,calc(100vw-32px))]', (lang === 'ja' || lang === 'zh') && '[word-break:normal]')} onOpenAutoFocus={focusDialogItself}>
        <DialogHeader className="pr-8">
          <DialogTitle>{t('v3lvl.news.title', { version: APP_VERSION })}</DialogTitle>
          <DialogDescription>{day ? t('v3lvl.news.descDate', { date: fmtDate(day, { month: 'long', day: 'numeric' }) }) : t('v3lvl.news.desc')}</DialogDescription>
        </DialogHeader>
        {/* 길면 창 전체가 스크롤되고 버튼 줄은 아래에 붙어 있다 (DialogFooter) */}
        <div className="phone:[&_li]:text-base phone:[&_li]:leading-6 flex min-w-0 flex-col gap-3">
          <ReleaseNotes release={release} />
        </div>
        <DialogFooter className="items-center">
          <Button variant="ghost" onClick={handleHistory}>
            {t('whatsNew.history')}
          </Button>
          <span aria-hidden className="phone:hidden flex-1" />
          <Button onClick={close}>{t('v3lvl.news.start')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
