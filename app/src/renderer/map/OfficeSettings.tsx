import { SettingsIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { PopMenu } from '@/components/pop-menu'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { useSceneExport } from '@/features/sceneExport/useSceneExport'
import { setSimpleView, useSimpleView } from '@/features/simpleView'
import type { DayNight, Settings } from '@shared/types'
import { t, type TKey } from '@shared/i18n'
import { setOfficeSettingsOpen, useOfficeSettingsOpen } from './officeSettingsOpen'
import { setOffice3d, useIsOffice3d } from './office3d/office3dMode'

const DAY_NIGHT: { value: DayNight; labelKey: TKey }[] = [
  { value: 'auto', labelKey: 'settingsPage.dayNight.auto' },
  { value: 'day', labelKey: 'settingsPage.dayNight.day' },
  { value: 'evening', labelKey: 'settingsPage.dayNight.evening' },
  { value: 'night', labelKey: 'settingsPage.dayNight.night' },
  { value: 'off', labelKey: 'settingsPage.dayNight.off' },
]

const save = (patch: Partial<Settings>) => void window.office.updateSettings(patch).catch(() => showToast(t('v3office.settings.saveFail')))

/** 사무실 그림에만 쓰이는 설정 (낮·밤 · 근무시간 속 출퇴근) — 설정 페이지에서 옮겨 왔다 (12-06 대표 지시) */
function OfficeSettingsBody() {
  const dayNight = useOffice((s) => s.settings.dayNight)
  const workHours = useOffice((s) => s.settings.workHours)
  const setWorkHours = (patch: Partial<typeof workHours>) => save({ workHours: { ...workHours, ...patch } })
  const is3d = useIsOffice3d()
  const isSimple = useSimpleView()
  // 3D를 모르는 예전 버전 PC에 이어 보는 중에는 고를 것이 없다
  const hasDoc = useOffice((s) => s.office3d !== undefined)
  return (
    <div className="phone:text-base flex flex-col gap-4 text-sm">
      <div className={cn('flex flex-col gap-1.5', !hasDoc && 'hidden')}>
        <div className="flex items-center justify-between gap-3">
          <b id="office-old" className="font-semibold">
            {t('v3office.d3.old')}
          </b>
          <Switch aria-labelledby="office-old" checked={!is3d} onCheckedChange={(isOld) => setOffice3d(!isOld)} />
        </div>
        <p className="text-muted-foreground m-0 text-[13px] leading-5">{t('v3office.d3.oldDesc')}</p>
      </div>
      {is3d && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <b id="office-simple" className="font-semibold">
              {t('simple.title')}
            </b>
            <Switch aria-labelledby="office-simple" checked={isSimple} onCheckedChange={setSimpleView} />
          </div>
          <p className="text-muted-foreground phone:text-[15px] m-0 text-[13px] leading-5">{t('simple.desc')}</p>
        </div>
      )}
      <label className="flex flex-col gap-1.5">
        <b className="font-semibold">{t('settingsPage.dayNight.title')}</b>
        <NativeSelect value={dayNight} onChange={(e) => save({ dayNight: e.target.value as DayNight })} className="w-full">
          {DAY_NIGHT.map((d) => (
            <option key={d.value} value={d.value}>
              {t(d.labelKey)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <b id="office-work-hours" className="font-semibold">
            {t('settingsPage.workHours.title')}
          </b>
          <Switch aria-labelledby="office-work-hours" checked={workHours.isEnabled} onCheckedChange={(v) => setWorkHours({ isEnabled: v })} />
        </div>
        <p className="text-muted-foreground phone:text-[15px] m-0 text-[13px] leading-5">{t('v3office.settings.workHoursDesc')}</p>
        <div className="mt-1 flex items-center gap-2">
          <Input type="time" value={workHours.start} onChange={(e) => e.target.value && setWorkHours({ start: e.target.value })} className="min-w-0 flex-1" disabled={!workHours.isEnabled} aria-label={t('v3set.workHours.start')} />
          <span className="text-muted-foreground">~</span>
          <Input type="time" value={workHours.end} onChange={(e) => e.target.value && setWorkHours({ end: e.target.value })} className="min-w-0 flex-1" disabled={!workHours.isEnabled} aria-label={t('v3set.workHours.end')} />
        </div>
      </div>
    </div>
  )
}

/** 층 막대 '꾸미기' 옆 '사무실 설정'(톱니): PC는 버튼 아래 작은 창, 폰은 아래에서 올라오는 시트. 층 막대가 좁으면 톱니만 보인다 */
export function OfficeSettingsButton() {
  const open = useOfficeSettingsOpen((s) => s.open)
  // 장면 녹화 중엔 꾸미기처럼 막는다 (낮·밤이 바뀌면 영상 그림이 바뀐다)
  const isRecording = useSceneExport((s) => s.phase === 'recording')
  const label = t('v3office.settings')
  const face = (
    <>
      <SettingsIcon /> <span className="@max-[879px]/floorbar:sr-only">{label}</span>
    </>
  )
  return (
    <>
      <PopMenu
        opens="down"
        label={label}
        menuWidth={320}
        className="phone:hidden"
        buttonVariant="secondary"
        buttonClassName="size-auto h-10 gap-1.5 px-4 @max-[879px]/floorbar:w-10 @max-[879px]/floorbar:px-0"
        isDisabled={isRecording}
        isOpen={open === 'pop'}
        onOpenChange={(v) => setOfficeSettingsOpen(v ? 'pop' : null)}
        icon={face}
      >
        {() => (
          <div className="flex flex-col gap-3 p-2.5">
            <div className="flex flex-col gap-0.5">
              <b className="text-[15px] font-semibold">{label}</b>
              <span className="text-muted-foreground text-[13px] leading-5">{t('v3office.settings.desc')}</span>
            </div>
            <OfficeSettingsBody />
          </div>
        )}
      </PopMenu>
      <Button variant="secondary" size="icon" className="phone:inline-flex hidden shrink-0" disabled={isRecording} aria-label={label} title={label} onClick={() => setOfficeSettingsOpen('sheet')}>
        <SettingsIcon />
      </Button>
      <Dialog open={open === 'sheet'} onOpenChange={(v) => setOfficeSettingsOpen(v ? 'sheet' : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>{t('v3office.settings.desc')}</DialogDescription>
          </DialogHeader>
          <OfficeSettingsBody />
        </DialogContent>
      </Dialog>
    </>
  )
}
