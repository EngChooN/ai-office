import { useEffect, useState } from 'react'
import { SmartphoneIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'
import { friendlyToastText } from '@shared/ipcError'
import { popupAskOf } from '@shared/connectFlow'
import { clockLeft } from '@shared/connectModel'
import { useHeld } from '@/lib/motion'
import type { RemoteDeviceRequest, RemoteStatus } from '@shared/types'
import { WorkDialog } from '../work/WorkDialog'
import { useConnectGuideUi } from './guideStore'

// 새 휴대폰 PC 승인 창 (dev-reference §9-⑨): RemoteStatus.deviceRequest가 오면 앱 어디에 있든 뜬다. PC 주인에게만 (App.tsx).
// [허락]·[거절] → remoteDecideDevice. false면 그 사이 시간이 지났거나 휴대폰이 멈춘 것 — '이미 끝난 요청' 안내로 바꾼다.
// 연결 안내 창의 휴대폰 마지막 단계가 직접 묻는 동안만 비킨다. 안내의 다른 화면(기기 고르기·설치·그만두기 확인 등)에서는 그 위에 겹쳐 뜨고, 답하면 안내로 돌아간다.
// 고르지 않고 닫으면 이 요청은 다시 띄우지 않는다 (2분이 지나면 main이 거절로 끝내고 설정 › 연결에 실패 띠가 뜬다)

export function DeviceRequestDialog() {
  const [req, setReq] = useState<RemoteDeviceRequest | null>(null)
  const [hiddenId, setHiddenId] = useState<string | null>(null)
  // 결정이 늦어 끝난 요청 — 상태에서 요청이 사라져도 안내를 닫을 때까지 보여 준다
  const [ended, setEnded] = useState<RemoteDeviceRequest | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  useEffect(() => {
    const apply = (s: RemoteStatus) => setReq(s.deviceRequest ?? null)
    void window.office.remoteStatus().then(apply)
    return window.office.onRemoteStatus(apply)
  }, [])
  const isGuideAsking = useConnectGuideUi((s) => s.isAskingPhone)
  const shown = popupAskOf({ req, ended, hiddenId, isGuideAsking })
  // 남은 시간은 창이 떠 있는 동안만 1초마다
  const [now, setNow] = useState(() => Date.now())
  const isCounting = Boolean(shown) && !ended
  useEffect(() => {
    if (!isCounting) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [isCounting])

  const close = () => {
    if (shown) setHiddenId(shown.id)
    setEnded(null)
  }
  const decide = async (isApproved: boolean) => {
    if (!shown) return
    setIsBusy(true)
    try {
      if (!(await window.office.remoteDecideDevice(shown.id, isApproved))) return setEnded(shown)
      setHiddenId(shown.id)
      if (isApproved) showToast({ kind: 'ok', title: t('connect.device.allowed') })
    } catch (e) {
      showToast({ kind: 'err', title: t('connect.fail.title'), desc: friendlyToastText(e, t('common.errorTryAgain'), 'DeviceRequestDialog') })
    } finally {
      setIsBusy(false)
    }
  }

  // 닫힘 움직임 동안 마지막 요청·안내로 그려 둔다 (29절)
  const { held, isOpen } = useHeld(shown)
  const { held: heldEnded } = useHeld(ended)
  if (heldEnded && held === heldEnded)
    return (
      <WorkDialog open={isOpen} onOpenChange={(open) => !open && close()} isAppWide size="confirm" isVertical title={t('connect.device.ended')} desc={t('connect.device.endedDesc')} actions={<Button onClick={close}>{t('common.close')}</Button>}>
        <DeviceRows req={heldEnded} />
      </WorkDialog>
    )
  // 기본 초점은 먼저 놓인 [거절] — 모르는 기기를 Enter 한 번으로 들이지 않게
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(open) => !open && close()}
      // 닫으면 이 요청을 다시 물을 수 없어, 글 속 화면 링크로는 닫지 않는다
      leave={{ isStuck: true }}
      isAppWide size="confirm"
      isVertical
      title={t('connect.device.askTitle')}
      desc={t('connect.device.askDesc')}
      left={
        <Button variant="secondary" disabled={isBusy} onClick={() => void decide(false)}>
          {t('connect.device.deny')}
        </Button>
      }
      actions={
        <Button disabled={isBusy} onClick={() => void decide(true)}>
          {t('connect.device.allow')}
        </Button>
      }
    >
      {held && (
        <>
          <DeviceRows req={held} />
          <p role="timer" aria-live="off" className="phone:text-base text-[13px] leading-5 font-semibold text-(--wait) tabular-nums">
            {t('connect.device.left', { time: clockLeft(held.expiresAt - now, held.expiresAt - held.requestedAt) })}
          </p>
        </>
      )}
    </WorkDialog>
  )
}

/** 어떤 기기(이름이 없으면 주소)가 어떻게(QR·연결 코드) 요청했는지 */
function DeviceRows({ req }: { req: RemoteDeviceRequest }) {
  return (
    <dl className="phone:text-base grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-(--r-in) bg-(--surface-2) px-4 py-3 text-sm leading-[22px]">
      <dt className="text-muted-foreground">{t('connect.device.who')}</dt>
      <dd className="flex min-w-0 items-center gap-1.5 font-semibold [overflow-wrap:anywhere]">
        <SmartphoneIcon aria-hidden className="size-4 shrink-0" />
        {req.label ? `${req.label} · ${req.ip}` : req.ip}
      </dd>
      <dt className="text-muted-foreground">{t('connect.device.how')}</dt>
      <dd className="min-w-0">{t(req.via === 'qr' ? 'connect.device.viaQr' : 'connect.device.viaCode')}</dd>
    </dl>
  )
}
