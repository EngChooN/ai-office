import { ChevronLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { t } from '@shared/i18n'
import { openNote } from './memoStore'

/** 폰: 글에서 목록으로 */
export function BackButton() {
  return (
    <Button size="icon" variant="ghost" onClick={() => void openNote(null)} aria-label={t('memo.back')} className="glass glass-btn text-foreground size-11 phone:min-h-11 phone:min-w-11">
      <ChevronLeftIcon className="size-5" />
    </Button>
  )
}
