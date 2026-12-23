import { CheckIcon, MinusIcon, MonitorIcon, PlusIcon, SmartphoneIcon, TabletIcon } from 'lucide-react'
import { DEVICE_SIZE, nextZoom, ownDevice, type BrowserLook, type BrowserViewState, type ZoomStep } from '@shared/browserView'
import { t } from '@shared/i18n'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'

const DEVICES = { desktop: MonitorIcon, tablet: TabletIcon, mobile: SmartphoneIcon } as const

function lookOf(state: BrowserViewState | undefined) {
  const zoom = state?.zoom ?? 1
  return { zoom, percent: `${Math.round(zoom * 100)}%`, device: state?.device ?? ownDevice(state?.controller ?? null) }
}

const setLook = (staffId: string, look: BrowserLook) => void window.officeBrowser?.look(staffId, look)

/** 화면 크기(데스크톱·태블릿·모바일)와 배율. 페이지가 다시 배치된다 */
export function LookMenu({ staffId, state, isUsable }: { staffId: string; state: BrowserViewState | undefined; isUsable: boolean }) {
  const { zoom, percent, device } = lookOf(state)
  const Icon = DEVICES[device]
  return (
    <>
      {/* 배율이 100%가 아니면 보여 주고, 누르면 처음으로 */}
      {zoom !== 1 && (
        <Button type="button" size="sm" variant="ghost" className="h-8 px-1.5 text-[13px] disabled:bg-transparent" disabled={!isUsable} aria-label={`${t('browserView.zoom.reset')} (${percent})`} title={t('browserView.zoom.reset')} onClick={() => setLook(staffId, { set: 'zoom', to: 'reset' })}>
          {percent}
        </Button>
      )}
      <PopMenu icon={<Icon />} label={t('browserView.look')} opens="down" menuWidth={240} buttonClassName="size-8 disabled:bg-transparent" isDisabled={!isUsable}>
        {(close) => <LookItems staffId={staffId} state={state} onDone={close} />}
      </PopMenu>
    </>
  )
}

/** 메뉴판 안의 크기 세 줄과 배율 한 줄 */
export function LookItems({ staffId, state, onDone, itemClassName }: { staffId: string; state: BrowserViewState | undefined; onDone: () => void; itemClassName?: string }) {
  const { zoom, percent, device } = lookOf(state)
  const zoomButton = (step: Exclude<ZoomStep, 'reset'>, label: string) => (
    <Button type="button" size="icon" variant="ghost" className="size-8 disabled:bg-transparent" disabled={nextZoom(zoom, step) === zoom} aria-label={label} title={label} onClick={() => setLook(staffId, { set: 'zoom', to: step })}>
      {step === 'in' ? <PlusIcon /> : <MinusIcon />}
    </Button>
  )
  return (
    <>
      {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map((d) => {
        const DeviceIcon = DEVICES[d]
        return (
          <PopMenuItem key={d} icon={<DeviceIcon />} className={itemClassName} onClick={() => (setLook(staffId, { set: 'device', to: d }), onDone())}>
            <span className="flex-1">{t(`browserView.device.${d}`)}</span>
            {d !== 'desktop' && <span className="text-muted-foreground text-xs">{`${DEVICE_SIZE[d].width}×${DEVICE_SIZE[d].height}`}</span>}
            {d === device && <CheckIcon aria-label={t('browserView.look.on')} className="text-primary" />}
          </PopMenuItem>
        )
      })}
      <div className="mt-1 flex items-center gap-1 border-t border-(--line) pt-1 pl-2.5 text-sm">
        <span className="flex-1">{t('browserView.zoom')}</span>
        {zoomButton('out', t('browserView.zoom.out'))}
        <Button type="button" size="sm" variant="ghost" className="h-8 w-14 px-0 text-[13px]" aria-label={`${t('browserView.zoom.reset')} (${percent})`} title={t('browserView.zoom.reset')} onClick={() => setLook(staffId, { set: 'zoom', to: 'reset' })}>
          {percent}
        </Button>
        {zoomButton('in', t('browserView.zoom.in'))}
      </div>
    </>
  )
}
