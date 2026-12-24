import { HeartIcon } from 'lucide-react'
import { t } from '@shared/i18n'

const DONATE_URL = 'https://fairy.hada.io/@ai-office'

/** 대표의 후원 페이지를 기본 브라우저로 연다 (PC·원격 창은 setWindowOpenHandler, 휴대폰 앱은 WebShell.kt shouldOverrideUrlLoading이 바깥으로 넘긴다).
 *  설정 › 앱 정보·왼쪽 메뉴 안내 카드·도움말 창·폰 더보기가 같이 쓴다 */
export const openDonate = () => void window.open(DONATE_URL)

/** 설정 › 앱 정보 '후원하기' 버튼 */
export function DonateButton() {
  return (
    <button
      type="button"
      onClick={openDonate}
      className="text-muted-foreground hover:bg-fill hover:text-foreground flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-left text-xs"
    >
      <HeartIcon className="size-3.5 shrink-0 text-rose-500" />
      <span className="min-w-0 flex-1 truncate whitespace-nowrap" title={t('sidebar.donate')}>
        {t('sidebar.donate')}
      </span>
    </button>
  )
}
