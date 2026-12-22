import { useState } from 'react'
import { MoonIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { isKeepAwakeActive } from '@shared/keepAwake'
import { keepAwakeView } from '@shared/keepAwakeUi'
import type { RemoteStatus } from '@shared/types'
import { Hint, SwitchRow, type RowIconDef } from '../settingsKit'

// 시안 2번: 설정 '휴대폰 연결' 줄 바로 아래 '연결 중 PC 잠들지 않게 하기'.
// 폰 연결이 꺼져 있으면 흐리게 + '폰 연결을 켜면 쓸 수 있어요'. 켜 두었는데 폰 연결이 안 열려 있으면 '지금은 막지 않아요'.
// 바꾸기 실패면 스위치는 원래대로 두고 '설정을 바꾸지 못했어요' [다시 시도]. PC에서만 그린다(쓰는 쪽에서 IS_REMOTE_SCREEN으로 막는다)

const ICON: RowIconDef = { Icon: MoonIcon, color: '#5E5CE6' }

export function KeepAwakeRow({ id, status }: { id?: string; status: RemoteStatus }) {
  const isOn = useOffice((s) => s.settings.isKeepAwakeOn === true)
  const [isBusy, setIsBusy] = useState(false)
  const [failedTo, setFailedTo] = useState<boolean | null>(null)
  const view = keepAwakeView(isOn, status, isKeepAwakeActive(isOn, status))
  const save = async (v: boolean) => {
    setIsBusy(true)
    setFailedTo(null)
    try {
      await window.office.updateSettings({ isKeepAwakeOn: v })
    } catch {
      setFailedTo(v)
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <SwitchRow
      id={id}
      rowKey="isKeepAwakeOn"
      icon={ICON}
      label={t('keepAwake.label')}
      desc={t(view.descKey)}
      checked={isOn}
      disabled={view.isLocked || isBusy}
      onChange={(v) => void save(v)}
      after={
        failedTo !== null ? (
          <div role="alert" className="flex flex-wrap items-center gap-2">
            <span className="phone:text-base text-[13px] font-semibold text-(--err)">{t(isOn ? 'keepAwake.failOn' : 'keepAwake.failOff')}</span>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => void save(failedTo)}>
              {t('keepAwake.retry')}
            </Button>
          </div>
        ) : view.noteKey ? (
          view.noteKey === 'keepAwake.battery' ? (
            <p className="m-0 rounded-xl bg-(--wait-bg) px-3 py-2 text-[14px] leading-5 text-(--wait)">{t('keepAwake.battery')}</p>
          ) : (
            <Hint>{t(view.noteKey)}</Hint>
          )
        ) : undefined
      }
    />
  )
}
