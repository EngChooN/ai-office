import { useEffect, useState } from 'react'
import type { BrowserPageEntry } from '@shared/browserView'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { isBlank } from './browserStore'

/** 이 탭이 지나온 페이지. 바깥 창으로 꺼냈으면 보기만 */
export function TabHistory({ staffId, canGo, onDone }: { staffId: string; canGo: boolean; onDone: () => void }) {
  const [entries, setEntries] = useState<BrowserPageEntry[]>([])
  useEffect(() => void window.officeBrowser?.history(staffId).then(setEntries), [staffId])
  return (
    <div className="mt-1 border-t border-(--line) pt-1">
      <p className="text-muted-foreground px-2.5 py-1 text-xs">{t('browserView.history')}</p>
      {!entries.length && <p className="text-muted-foreground px-2.5 py-1 text-sm">{t('browserView.history.empty')}</p>}
      <ul className="max-h-60 overflow-y-auto">
        {entries.map((e) => (
          <li key={e.id}>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!canGo || e.isCurrent}
              title={e.url}
              onClick={() => {
                void window.officeBrowser?.nav(staffId, { to: 'entry', id: e.id })
                onDone()
              }}
              className={cn('text-foreground disabled:text-foreground block h-auto w-full truncate rounded-(--r-menu-item) px-2.5 py-1.5 text-left font-normal disabled:bg-transparent', e.isCurrent && 'font-semibold')}
            >
              {isBlank(e.url) ? t('browserView.newTab') : e.title || e.url}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
