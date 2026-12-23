import type { KeyboardEvent, MouseEvent } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import type { BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { LayerProvider } from '@/components/ui/layer'
import { Segmented } from '@/components/ui/segmented'
import { tabName } from './browserStore'

/** 도구 줄 아래 탭 줄. 다른 탭 보기는 언제나, 새로 열고 닫기는 앱 안에 있을 때만. 탭이 하나여도 보인다 (새 탭 자리, 12-23 대표) */
export function TabBar({ staffId, state, isUsable }: { staffId: string; state: BrowserViewState; isUsable: boolean }) {
  const close = (id: string) => void window.officeBrowser?.tab(staffId, { do: 'close', id })
  const handleClose = (e: MouseEvent, id: string) => {
    // 닫으려던 탭으로 먼저 옮겨 가지 않게
    e.stopPropagation()
    close(id)
  }
  const handleKey = (e: KeyboardEvent) => {
    if (e.key !== 'Delete' || !isUsable || !state.activeId || !(e.target as HTMLElement).matches('[role=tab][aria-selected=true]')) return
    e.preventDefault()
    close(state.activeId)
  }
  return (
    <div className="flex min-h-11.5 shrink-0 items-center gap-1 px-2.5 pb-2" onKeyDown={handleKey}>
      {state.tabs.length > 0 && (
        <LayerProvider value="plate">
          <Segmented
            role="tablist"
            size="sm"
            aria-label={t('browserView.tabs')}
            value={state.activeId ?? ''}
            onValueChange={(id) => void window.officeBrowser?.tab(staffId, { do: 'show', id })}
            options={state.tabs.map((tab) => ({
              value: tab.id,
              ariaLabel: tabName(tab),
              label: (
                <>
                  <span title={tab.url} className="max-w-32 truncate">
                    {tabName(tab)}
                  </span>
                  {/* 버튼 안에 버튼을 둘 수 없어 누르는 표시만 둔다 — 키보드는 Delete, 화면 읽기는 더보기의 탭 닫기 */}
                  {isUsable && (
                    <span aria-hidden title={t('browserView.closeTab', { title: tabName(tab) })} onClick={(e) => handleClose(e, tab.id)} className="hover:bg-(--fill-hover) grid size-5 place-items-center rounded-full phone:size-8 [&_svg]:size-3.5">
                      <XIcon />
                    </span>
                  )}
                </>
              ),
            }))}
          />
        </LayerProvider>
      )}
      <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0 disabled:bg-transparent" disabled={!isUsable} aria-label={t('browserView.newTab')} title={t('browserView.newTab')} onClick={() => void window.officeBrowser?.tab(staffId, { do: 'new' })}>
        <PlusIcon />
      </Button>
    </div>
  )
}
