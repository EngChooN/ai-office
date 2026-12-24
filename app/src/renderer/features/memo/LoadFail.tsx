import { Button } from '@/components/ui/button'
import { t, type TKey } from '@shared/i18n'
import type { MemoLoadFailure } from './memoView'
import { useIsMemoOffline } from './phoneMemo'

const WHY: Partial<Record<MemoLoadFailure, TKey>> = { needsRestart: 'memo.loadFail.restart', oldPc: 'memo.loadFail.oldPc' }

/** 목록·본문을 못 불러왔을 때의 안내 (3-13). 앱을 껐다 켜야 풀리는 때는 눌러도 소용없는 [다시 시도]를 두지 않는다 */
export function LoadFail({ why, onRetry }: { why: MemoLoadFailure; onRetry(): void }) {
  const isOffline = useIsMemoOffline()
  const reason = WHY[why]
  return (
    <>
      <span role="alert">
        {isOffline ? (
          t('memo.offline.load')
        ) : (
          <>
            {t('memo.loadFail')}
            {reason && <b className="text-foreground block font-semibold">{t(reason)}</b>}
          </>
        )}
      </span>
      {why !== 'needsRestart' && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          {t('memo.retry')}
        </Button>
      )}
    </>
  )
}
