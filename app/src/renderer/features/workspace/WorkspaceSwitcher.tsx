import { useEffect, useState } from 'react'
import { CheckIcon, ChevronDownIcon, MonitorIcon, PlusIcon, Settings2Icon } from 'lucide-react'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { canOpenWindow, type WorkspaceView } from '@shared/workspace'
import { requestSettingsSection } from '../SettingsPage'
import { SECTION_ID } from '../settingsSections'
import { canManageWorkspaces, currentWorkspace, useWorkspaces } from './useWorkspaces'
import { WorkspaceWizard } from './WorkspaceWizard'

// 상단 이름 칸 = PC 전환 드롭다운 (시안 dlg-system · pc-switch). 연결 PC가 없으면 지금과 같은 'AI Office' 글자만 — 이 PC 화면이 바뀌지 않는다
// PC마다 '처리 대기 n' 글자 배지와 끊김 표시. 이 PC의 처리 대기 수와 끊긴 시각은 이 목록에 없어 적지 않는다
// ⌘1~3(윈도우 Ctrl)으로 연결 PC, ⌘0으로 이 PC

const MOD_KEY = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl+'

/** isCompact: 좁은 메뉴판(아이콘 줄 72)용 — 연결 PC가 없으면 아무것도 그리지 않고(로고가 대신), 있으면 이름 없이 색 점·▾만 */
export function WorkspaceSwitcher({ isCompact = false }: { isCompact?: boolean }) {
  const state = useWorkspaces()
  const [isWizardOpen, setIsWizardOpen] = useState(false)
  const list = state?.list ?? []
  const current = currentWorkspace(state)
  useSwitchKeys(list, state !== null)
  if (!state || (list.length === 0 && !current)) return isCompact ? null : <span className="truncate font-semibold">AI Office</span>
  const pendingElsewhere = list.filter((w) => w.id !== state.current).reduce((n, w) => n + w.pending, 0)
  const switchTo = (target: string) => void window.officeWorkspaces?.switchTo(target)
  return (
    <>
      <PopMenu
        opens="down"
        label={t('workspace.switcher.label')}
        hasDot={pendingElsewhere > 0}
        className="max-w-full min-w-0 shrink [-webkit-app-region:no-drag]"
        buttonClassName={cn('h-7 w-auto max-w-full gap-1.5 px-2 font-semibold', current && '-ml-1 gap-[7px] px-1 text-[15px] font-bold text-foreground')}
        icon={
          <>
            {/* 다른 PC 창(52절 A안): PC 색 점 + 이름(흰·검 글자) + ▾. 끊기면 점이 빈 동그라미(index.css .ws-brand-dot) */}
            <span className={cn('size-2 shrink-0 rounded-full', !current && 'bg-primary', current && 'ws-brand-dot')} style={current ? { background: `var(--ws-${current.color})` } : undefined} />
            {!isCompact && (
              <span title={current?.name} className="max-w-24 min-w-0 truncate min-[1400px]:max-w-32">
                {current ? current.name : t('workspace.self')}
              </span>
            )}
            <ChevronDownIcon className="size-3.5 shrink-0 opacity-60" />
          </>
        }
      >
        {(close) => (
          <>
            {/* 시안 dlg-system · pc-switch: 묻는 말 + PC마다 두 줄(이름 / 상태·처리 대기) + 새 PC 연결·관리 */}
            <span className="text-muted-foreground px-2.5 pt-1 pb-0.5 text-xs font-semibold">{t('v3dev.switch.title')}</span>
            <PopMenuItem onClick={() => (close(), switchTo('self'))} className={cn('min-h-12', state.current === 'self' && 'bg-(--fill) font-semibold')}>
              <MonitorIcon className="text-primary" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{t('workspace.self')}</span>
                {state.current === 'self' && <span className="text-muted-foreground truncate text-xs font-normal"><CheckIcon className="inline size-3 align-[-1px]" /> {t('v3dev.switch.viewing')}</span>}
              </span>
              <span className="text-muted-foreground text-[11px]">{MOD_KEY}0</span>
            </PopMenuItem>
            {list.map((w, i) => (
              <WorkspaceRow key={w.id} w={w} index={i} isCurrent={state.current === w.id} onPick={() => (close(), switchTo(w.id))} />
            ))}
            {canManageWorkspaces() && (
              <>
                <div className="my-1 h-px bg-(--line)" />
                <PopMenuItem icon={<PlusIcon />} className="text-primary min-h-11 font-semibold" onClick={() => (close(), setIsWizardOpen(true))}>
                  {t('v3dev.switch.add')}
                </PopMenuItem>
                <PopMenuItem
                  icon={<Settings2Icon />}
                  className="text-primary min-h-11 font-semibold"
                  onClick={() => {
                    close()
                    useOffice.getState().setView('settings')
                    requestSettingsSection(SECTION_ID.pcs)
                  }}
                >
                  {t('workspace.manage')}
                </PopMenuItem>
              </>
            )}
          </>
        )}
      </PopMenu>
      {isWizardOpen && <WorkspaceWizard list={list} initialWhat="pc" onClose={() => setIsWizardOpen(false)} />}
    </>
  )
}

function WorkspaceRow({ w, index, isCurrent, onPick }: { w: WorkspaceView; index: number; isCurrent: boolean; onPick: () => void }) {
  const canOpen = canOpenWindow(w.status)
  const isOffline = w.status === 'offline'
  // 아랫줄: 지금 보는 중 / 끊김(빨강) / 그 밖의 상태. 끊긴 시각은 화면에 오지 않아 적지 않는다
  const line = isCurrent ? t('v3dev.switch.viewing') : isOffline ? `! ${t('v3dev.switch.offline')}` : t(`workspace.status.${w.status}`)
  return (
    <PopMenuItem onClick={() => canOpen && onPick()} className={cn('min-h-12', isCurrent && 'bg-(--fill) font-semibold', !canOpen && 'cursor-default opacity-60')}>
      <MonitorIcon style={{ color: `var(--ws-${w.color})` }} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{w.name}</span>
        <span className={cn('truncate text-xs font-normal', isOffline && !isCurrent ? 'text-(--err)' : 'text-muted-foreground')}>
          {isCurrent && <CheckIcon className="inline size-3 align-[-1px]" />} {line}
        </span>
      </span>
      {w.pending > 0 && <span className="shrink-0 rounded-full bg-(--wait-bg) px-2 py-0.5 text-[11px] font-semibold text-(--wait) tabular-nums">{t('v3dev.switch.pending', { n: w.pending })}</span>}
      {index < 3 && <span className="text-muted-foreground text-[11px]">{MOD_KEY}{index + 1}</span>}
    </PopMenuItem>
  )
}

/** ⌘0 = 이 PC, ⌘1~3 = 연결 PC 순서 */
function useSwitchKeys(list: WorkspaceView[], isOn: boolean) {
  useEffect(() => {
    if (!isOn || list.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || !/^Digit[0-3]$/.test(e.code)) return
      const n = Number(e.code.slice(5))
      const target = n === 0 ? 'self' : list[n - 1]
      if (!target) return
      if (target !== 'self' && !canOpenWindow(target.status)) return
      e.preventDefault()
      void window.officeWorkspaces?.switchTo(target === 'self' ? 'self' : target.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [list, isOn])
}

