import { useState } from 'react'
import { MessageSquareIcon, SendIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { openFeedbackIssue, recentErrors } from '@/lib/feedback'
import { useHeld } from '@/lib/motion'
import type { ErrorEntry } from '@shared/errorReport'
import { t } from '@shared/i18n'
import { fmtWhen } from './today/parts'

/** 보낼 오류 목록에 보여 줄 줄 수 (나머지는 '외 n건') */
const ERROR_ROWS = 5

/** 설정 › 앱 정보 '피드백 보내기' 버튼 */
export function FeedbackButton() {
  const feedback = useFeedback()
  return (
    <>
      <button
        type="button"
        onClick={feedback.start}
        className="text-muted-foreground hover:bg-fill hover:text-foreground flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-left text-xs"
      >
        <MessageSquareIcon className="size-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate whitespace-nowrap" title={t('settingsPage.guide.feedback')}>{t('settingsPage.guide.feedback')}</span>
      </button>
      {feedback.dialog}
    </>
  )
}

/** '피드백 보내기' 동작 — 최근 오류가 있으면 보낼 오류 목록을 보여 주고 함께 보낼지 고르게 한다 (없으면 바로 연다).
 * 설정 › 앱 정보·왼쪽 메뉴 안내 카드·도움말 창·폰 더보기가 같이 쓴다. 휴대폰·원격 화면은 PC 오류 기록을 못 읽어(빈 목록) 확인 창 없이 바로 연다. dialog는 누른 곳이 닫혀도 남는 자리에 그린다.
 * 시안 dlg-system · feedback: 제목 '피드백 보내기' · 설명 · '오류 기록 함께 보내기 · n건' 체크 · 오류 목록(시각 · 오류 글 · ! 오류) · 안내 · [닫기] [피드백 쓰러 가기] */
export function useFeedback() {
  const [errors, setErrors] = useState<ErrorEntry[] | null>(null)
  const [isAttached, setIsAttached] = useState(true)

  const start = async () => {
    const list = await recentErrors()
    if (!list.length) return void openFeedbackIssue()
    setIsAttached(true)
    setErrors(list)
  }
  const send = () => {
    void openFeedbackIssue(isAttached ? (errors ?? []) : [])
    setErrors(null)
  }
  // 닫힘 움직임 동안 마지막 오류 목록으로 그려 둔다 (29절)
  const { held: shownErrors, isOpen } = useHeld(errors)
  const n = shownErrors?.length ?? 0
  const now = Date.now()

  const dialog = (
    <Dialog open={isOpen} onOpenChange={(o) => !o && setErrors(null)} win={{ w: 520 }}>
      <DialogContent className="max-w-[min(520px,calc(100vw-32px))]">
        <DialogHeader>
          <DialogTitle>{t('settingsPage.guide.feedback')}</DialogTitle>
          <DialogDescription>{t('v3demo.fb.desc', { n })}</DialogDescription>
        </DialogHeader>
        <label className="phone:min-h-10 flex min-w-0 cursor-pointer items-start gap-3">
          <input type="checkbox" checked={isAttached} onChange={(e) => setIsAttached(e.target.checked)} className="accent-primary mt-0.5 size-5 shrink-0" />
          <span className="min-w-0">
            <b className="phone:text-base block text-sm leading-5">{t('v3demo.fb.include', { n })}</b>
            <span className="text-muted-foreground phone:text-base block text-[13px] leading-5">{t('v3demo.fb.includeHint')}</span>
          </span>
        </label>
        {/* 보낼 오류 목록: 끄면 흐리게 (보내지 않는다는 뜻) */}
        <ul aria-label={t('feedback.errors.preview')} className={`m-0 flex list-none flex-col rounded-(--r-in) bg-(--surface-2) px-4 py-1 ${isAttached ? '' : 'opacity-50'}`}>
          {(shownErrors ?? []).slice(0, ERROR_ROWS).map((e, i) => (
            <li key={`${e.at}-${i}`} className={`phone:text-base flex min-w-0 items-center gap-2.5 py-2 text-[13px] leading-5 ${i > 0 ? 'border-t border-(--line)' : ''}`}>
              <time className="text-muted-foreground w-[84px] shrink-0 tabular-nums phone:w-24">{fmtWhen(e.at, now)}</time>
              <b className="min-w-0 flex-1 truncate font-semibold" title={e.message}>
                {firstLine(e.message)}
                {e.count > 1 && <span className="text-muted-foreground font-normal"> ×{e.count}</span>}
              </b>
              <Badge variant="err" className="phone:h-7 phone:text-sm">! {t('v3demo.fb.err')}</Badge>
            </li>
          ))}
          {n > ERROR_ROWS && <li className="text-muted-foreground phone:text-base border-t border-(--line) py-2 text-[13px]">{t('v3demo.fb.more', { n: n - ERROR_ROWS })}</li>}
        </ul>
        <p className="text-muted-foreground phone:text-base m-0 text-[13px] leading-5">{t('v3demo.fb.hint')}</p>
        <DialogFooter>
          <Button variant="outline" onClick={() => setErrors(null)}>
            {t('common.close')}
          </Button>
          <Button onClick={send}>
            <SendIcon /> {t('feedback.errors.continue')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
  return { start: () => void start(), dialog }
}

/** 오류 글 첫 줄 (긴 기록은 줄여 보이고 전체는 마우스를 올리면) */
const firstLine = (s: string) => s.split('\n').find((l) => l.trim())?.trim() ?? s
