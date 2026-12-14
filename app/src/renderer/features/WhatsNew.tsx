// 새로워진 점 창 (시안 report/a/dlg-system.js whats-new, dev-plan §3 dlg-system ①): 제목 옆 닫기, 날짜·한 번만 뜬다는 안내, [전체 업데이트 이력] … [시작하기]
// 1.x에서 2.x로 올라온 사람은 업데이트 소식 글 대신 그림 줄 8개 (시안 renewal/whats-new-2.0 A안)
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { APP_VERSION, releasesFor } from '@/lib/changelog'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { isFromV1, whatsNewAction } from '@/lib/whatsNew'
import { useOffice } from '@/store'
import { fmtDate, t } from '@shared/i18n'
import { ReleaseNotes } from './UpdatesPage'
import { WhatsNewHighlights } from './WhatsNewHighlights'

const SEEN_KEY = 'office:lastSeenVersion'

// 마지막으로 본 버전은 이 기기에서만 기억하면 충분하다 (못 읽으면 소식 창을 안 띄운다)
function readSeen() {
  try {
    return localStorage.getItem(SEEN_KEY)
  } catch {
    return APP_VERSION
  }
}

function writeSeen() {
  try {
    localStorage.setItem(SEEN_KEY, APP_VERSION)
  } catch {
    // 저장 못 해도 다음에 한 번 더 보일 뿐이다
  }
}

// 열림 여부를 밖에서도 본다 — 새 버전 안내 창이 이 창과 겹쳐 뜨지 않고 닫힌 뒤에 뜨도록
const useWhatsNewStore = create<{ isOpen: boolean }>(() => ({ isOpen: false }))
const setIsOpen = (isOpen: boolean) => useWhatsNewStore.setState({ isOpen })

/** 업데이트 소식 창이 지금 열려 있는지 */
export const useIsWhatsNewOpen = () => useWhatsNewStore((s) => s.isOpen)

/**
 * 업데이트 뒤 처음 켜면 이번 버전의 새로워진 점을 한 번 보여 준다 (처음 설치한 사람은 첫 실행 안내가 대신한다).
 * isBusy: 코치마크·튜토리얼 선택이 떠 있으면 닫힌 뒤로 미룬다 (튜토리얼 진행 중인지는 여기서 본다)
 */
export function WhatsNew({ isBusy }: { isBusy: boolean }) {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const isTutorialOn = useOffice((s) => Boolean(s.tutorial?.scenario))
  const setView = useOffice((s) => s.setView)
  const isOpen = useIsWhatsNewOpen()
  const lang = useLang()
  const release = releasesFor(lang).find((r) => r.version === APP_VERSION)
  // 켤 때 본 버전 — 닫으면 바로 지금 버전으로 적히므로, 닫히는 동안 내용이 바뀌지 않게 처음 값을 쓴다
  const [seenAtStart] = useState(readSeen)

  useEffect(() => {
    if (isOpen) return
    const action = whatsNewAction({ isLoaded, isOnboarded, isBusy: isBusy || isTutorialOn, seen: readSeen(), version: APP_VERSION, hasRelease: Boolean(release) })
    if (action === 'open') setIsOpen(true)
    else if (action === 'markSeen') writeSeen()
  }, [isOpen, isLoaded, isOnboarded, isBusy, isTutorialOn, release])

  const close = () => {
    writeSeen()
    setIsOpen(false)
  }
  const handleHistory = () => {
    close()
    setView('updates')
  }

  if (!release) return null
  // CHANGELOG 날짜는 'YYYY-MM-DD' — 읽히면 '12월 3일 업데이트 · …', 못 읽으면 안내만
  const day = /^\d{4}-\d{2}-\d{2}$/.test(release.date) ? new Date(`${release.date}T00:00:00`) : null
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      {/* 긴 글 창: PC 800 (시안 R.win wide) / 폰은 아래 시트 */}
      {/* 처음 열릴 때 첫 버튼('바뀐 점 n가지 모두 보기')에 초점을 주면 마우스로 쓰는 사람에게도 포커스 테두리가 보인다 → 창 자체에 초점을 두고,
          Tab을 누르면 그때부터 버튼에 테두리가 보이게 (키보드 사용자는 그대로 첫 버튼부터 차례로 간다) */}
      {/* 앱 전체는 한국어에 맞춘 keep-all — 띄어쓰기 없는 일본어·중국어는 칸 끝에서 '。'만 넘어가는 등 억지로 꺾이니 그 언어 규칙대로 */}
      <DialogContent
        className={cn('max-w-[min(800px,calc(100vw-32px))]', (lang === 'ja' || lang === 'zh') && '[word-break:normal]')}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
        }}
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{t('v3lvl.news.title', { version: APP_VERSION })}</DialogTitle>
          <DialogDescription>{day ? t('v3lvl.news.descDate', { date: fmtDate(day, { month: 'long', day: 'numeric' }) }) : t('v3lvl.news.desc')}</DialogDescription>
        </DialogHeader>
        {/* 길면 창 전체가 스크롤되고 버튼 줄은 아래에 붙어 있다 (DialogFooter) */}
        {isFromV1(seenAtStart, release.version) ? (
          <WhatsNewHighlights />
        ) : (
          <div className="phone:[&_li]:text-base phone:[&_li]:leading-6 flex min-w-0 flex-col gap-3">
            <ReleaseNotes release={release} />
          </div>
        )}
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
