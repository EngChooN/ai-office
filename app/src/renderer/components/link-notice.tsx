import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckIcon, CopyIcon, InfoIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { copyText } from '@/lib/copyText'
import { closeLinkNotice, useLinkNotice, type LinkNotice } from '@/lib/linkNotice'
import { markToastPress } from '@/lib/toastHost'
import { t } from '@shared/i18n'

const SHOW_MS = 8000

/**
 * 글 속 링크를 열지 못한 이유 + 주소 복사. 아일랜드 알림(lib/toast)을 쓰지 않는 까닭:
 * 바탕화면 비서 창에는 아일랜드가 없고, 링크는 창(Dialog) 안에서도 누르는데 아일랜드는 창 뒤에 깔리며, 긴 경로가 한 줄로 잘린다
 */
export function LinkNoticeHost() {
  const notice = useLinkNotice((s) => s.notice)
  return notice && createPortal(<NoticeCard key={notice.id} notice={notice} />, document.body)
}

function NoticeCard({ notice }: { notice: LinkNotice }) {
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null)
  // 읽거나 복사하는 동안(마우스·초점이 안에 있으면) 사라지지 않게 멈춘다
  const [isHeld, setIsHeld] = useState(false)
  useEffect(() => {
    if (isHeld) return
    const timer = setTimeout(closeLinkNotice, SHOW_MS)
    return () => clearTimeout(timer)
  }, [isHeld])
  const { address } = notice
  return (
    // data-toast-host: 눌러도 뒤에 열린 창이 '바깥 누름'으로 닫히지 않게 (components/ui/dialog)
    <div
      role="alert"
      data-toast-host
      onPointerDownCapture={(e) => markToastPress(e.target)}
      onMouseEnter={() => setIsHeld(true)}
      onMouseLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
      className="glass-panel dialog-surface text-foreground pointer-events-auto fixed top-[calc(env(safe-area-inset-top,0px)+3.75rem)] left-1/2 z-[120] flex w-max max-w-[min(480px,calc(100vw-1.5rem))] -translate-x-1/2 items-start gap-2 rounded-(--r-card) p-3 [-webkit-app-region:no-drag]"
    >
      <InfoIcon aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p className="phone:text-base text-sm font-medium [word-break:keep-all]">{notice.text}</p>
        {address && (
          <>
            <p className="selectable text-muted-foreground phone:text-sm line-clamp-3 text-xs [overflow-wrap:anywhere]">{address}</p>
            <Button size="sm" variant="secondary" className="mt-1" onClick={() => void copyText(address).then((ok) => setCopied(ok ? 'ok' : 'fail'))}>
              {copied === 'ok' ? <CheckIcon /> : <CopyIcon />}
              {t(copied === 'ok' ? 'link.copied' : 'link.copy')}
            </Button>
            {copied === 'fail' && <p className="text-xs text-(--err)">{t('link.copyFailed')}</p>}
          </>
        )}
      </div>
      <button type="button" onClick={closeLinkNotice} aria-label={t('common.close')} className="hit-44 focus-ring text-muted-foreground hover:text-foreground relative flex size-6 shrink-0 items-center justify-center rounded-full">
        <XIcon className="size-4" />
      </button>
    </div>
  )
}
