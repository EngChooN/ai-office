import { useEffect, useState } from 'react'
import { ArrowRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MOD_KEY } from '@/lib/platform'
import { useOffice } from '@/store'
import { ExampleChips, SecretaryComposer, SecretaryMessages } from './SecretaryChat'
import { EMPTY_SECRETARY } from '@shared/types'
import { SecretaryFace } from './SecretaryFace'
import { t } from '@shared/i18n'

// ⌘K 빠른 창 (secretary-ui.md 4-6): 어느 화면에서나 묻는다. 조회·사용법은 여기서 끝나고,
// 바꾸는 일(확인 카드)은 작은 창에서 실행하지 않고 비서 화면으로 넘긴다 — 대화는 비서 화면과 같은 대화

export function QuickSecretary() {
  const isOpen = useOffice((s) => s.isQuickSecretaryOpen)
  const setOpen = useOffice((s) => s.setQuickSecretaryOpen)
  const setView = useOffice((s) => s.setView)
  const [since, setSince] = useState(0)
  useEffect(() => {
    if (!isOpen) return
    setSince(Date.now())
    void window.office.secretaryOpened()
  }, [isOpen])
  // 참·거짓만 꺼낸다 (스냅샷마다 빠른 창 전체를 다시 그리지 않게)
  const hasCard = useOffice((s) => (s.secretary ?? EMPTY_SECRETARY).messages.some((m) => m.ts >= since && m.card))
  const goSecretary = () => {
    setOpen(false)
    setView('secretary')
  }
  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {/* 휴대폰 앱(태블릿 배치): 기본 대화창의 mobile:top(키보드 위 영역의 가운데)에 translate-y-0이 겹치면 창이 가운데부터 아래로 내려가
          키보드에 잘린다 → 키보드 위 영역의 위쪽에 붙이고, 높이를 그 영역 안으로 묶는다. 넘치면 아래 목록·자주 묻는 것만 안에서 스크롤 (입력창은 늘 보인다) */}
      <DialogContent className="mobile:top-[calc((100dvh-var(--ime,0px))*0.06+env(safe-area-inset-top))] mobile:max-h-[calc((100dvh-var(--ime,0px))*0.94-env(safe-area-inset-top)-1rem)] mobile:flex mobile:flex-col top-[18%] max-w-xl translate-y-0 gap-3">
        <DialogTitle className="flex items-center gap-2 text-base">
          <SecretaryFace className="size-7" /> {t('secretary.name')}
          <kbd className="text-muted-foreground ml-1 rounded border px-1 text-[10px] font-normal">{MOD_KEY}K</kbd>
        </DialogTitle>
        <DialogDescription className="sr-only">{t('secretary.askOrTell')}</DialogDescription>
        <SecretaryComposer autoFocus />
        {hasCard ? (
          <div className="bg-card flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
            <span className="flex-1">{t('secretary.quick.cardMade')}</span>
            <Button size="sm" variant="outline" onClick={goSecretary}>
              {t('secretary.quick.continue')} <ArrowRightIcon />
            </Button>
          </div>
        ) : (
          <div className="mobile:min-h-0 max-h-[50vh] overflow-y-auto">
            <SecretaryMessages
              since={since}
              empty={
                <div className="flex flex-col gap-2">
                  <span className="text-muted-foreground text-xs">{t('secretary.quick.faq')}</span>
                  <ExampleChips className="flex-wrap" />
                </div>
              }
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
