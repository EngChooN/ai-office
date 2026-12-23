import { CheckIcon, MinusIcon, MonitorIcon, PlusIcon, SmartphoneIcon, TabletIcon } from 'lucide-react'
import { DEVICE_SIZE, nextZoom, ownDevice, type BrowserLook, type BrowserViewState, type ZoomStep } from '@shared/browserView'
import { t } from '@shared/i18n'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'

const DEVICES = { desktop: MonitorIcon, tablet: TabletIcon, mobile: SmartphoneIcon } as const

/** 화면 크기(데스크톱·태블릿·모바일)와 배율. 페이지가 다시 배치되므로 대표 차례에만 바꾼다 */
export function LookMenu({ staffId, state, isMine }: { staffId: string; state: BrowserViewState | undefined; isMine: boolean }) {
  const zoom = state?.zoom ?? 1
  const device = state?.device ?? ownDevice(state?.controller ?? null)
  const percent = `${Math.round(zoom * 100)}%`
  const Icon = DEVICES[device]
  const look = (l: BrowserLook) => void window.officeBrowser?.look(staffId, l)
  const zoomButton = (step: Exclude<ZoomStep, 'reset'>, label: string) => (
    <Button type="button" size="icon" variant="ghost" className="size-8 disabled:bg-transparent" disabled={nextZoom(zoom, step) === zoom} aria-label={label} title={label} onClick={() => look({ set: 'zoom', to: step })}>
      {step === 'in' ? <PlusIcon /> : <MinusIcon />}
    </Button>
  )
  return (
    <>
      {/* 배율이 100%가 아니면 보여 주고, 누르면 처음으로 */}
      {zoom !== 1 && (
        <Button type="button" size="sm" variant="ghost" className="h-8 px-1.5 text-[13px] disabled:bg-transparent" disabled={!isMine} aria-label={`${t('browserView.zoom.reset')} (${percent})`} title={t('browserView.zoom.reset')} onClick={() => look({ set: 'zoom', to: 'reset' })}>
          {percent}
        </Button>
      )}
      <PopMenu icon={<Icon />} label={t('browserView.look')} opens="down" menuWidth={240} buttonClassName="size-8 disabled:bg-transparent" isDisabled={!isMine}>
        {(close) => (
          <>
            {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map((d) => {
              const DeviceIcon = DEVICES[d]
              return (
                <PopMenuItem key={d} icon={<DeviceIcon />} onClick={() => (look({ set: 'device', to: d }), close())}>
                  <span className="flex-1">{t(`browserView.device.${d}`)}</span>
                  {d !== 'desktop' && <span className="text-muted-foreground text-xs">{`${DEVICE_SIZE[d].width}×${DEVICE_SIZE[d].height}`}</span>}
                  {d === device && <CheckIcon aria-label={t('browserView.look.on')} className="text-primary" />}
                </PopMenuItem>
              )
            })}
            <div className="mt-1 flex items-center gap-1 border-t border-(--line) pt-1 pl-2.5 text-sm">
              <span className="flex-1">{t('browserView.zoom')}</span>
              {zoomButton('out', t('browserView.zoom.out'))}
              <Button type="button" size="sm" variant="ghost" className="h-8 w-14 px-0 text-[13px]" aria-label={`${t('browserView.zoom.reset')} (${percent})`} title={t('browserView.zoom.reset')} onClick={() => look({ set: 'zoom', to: 'reset' })}>
                {percent}
              </Button>
              {zoomButton('in', t('browserView.zoom.in'))}
            </div>
          </>
        )}
      </PopMenu>
    </>
  )
}
