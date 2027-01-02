import { useEffect, useRef, useState } from 'react'
import { RefreshCwIcon, WifiIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { WorkDialog } from './work/WorkDialog'
import { openConnectGuide, useConnectGuideUi } from './connect/guideStore'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

// 0.9.0 업데이트 안내 (한 번만): 휴대폰 연결이 이제 PC 전체 조작이 됐다 — 이미 연결해 쓰던 사람의 휴대폰 권한이 커지므로 확인받는다
// 원격이 켜져 있고 휴대폰이 붙은 적이 있을 때만. 원격을 안 쓰던 사람은 띄우지 않고 본 것으로 둔다 (나중에 켜면 연결 가이드가 같은 내용을 알린다)

export function RemoteUpgradeNotice() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isSeen = useOffice((s) => s.settings.isFullAccessNoticeSeen)
  const [isOpen, setIsOpen] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const isChecked = useRef(false)

  useEffect(() => {
    if (!isLoaded || isChecked.current) return
    isChecked.current = true
    if (isSeen) return
    void window.office.remoteStatus().then((s) => {
      if (s.isEnabled && s.isTokenUsed) setIsOpen(true)
      else void window.office.updateSettings({ isFullAccessNoticeSeen: true })
    })
  }, [isLoaded, isSeen])

  const close = () => {
    setIsOpen(false)
    void window.office.updateSettings({ isFullAccessNoticeSeen: true })
  }
  const handleRegenerate = async () => {
    setIsBusy(true)
    await window.office.regenerateRemoteQr()
    setIsBusy(false)
    close()
    // 새 QR은 휴대폰 연결 안내 창의 마지막 단계에서 보여 준다
    openConnectGuide('phone')
  }

  // 시안 dlg-system · phone-changed 모양 (창 560 / 폰 아래 시트). 내용은 실제 바뀐 점 — 휴대폰이 PC를 모두 조작할 수 있게 됨 (dev-plan §1-5)
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(open) => !open && close()}
      isAppWide size="confirm"
      isVertical
      title={t('remoteUpgrade.title')}
      desc={t('remoteUpgrade.body')}
      left={
        <Button variant="secondary" disabled={isBusy} onClick={() => void handleRegenerate()}>
          <RefreshCwIcon /> {t('connect.qr.renew')}
        </Button>
      }
      actions={<Button onClick={close}>{t('v3dev.changed.mine')}</Button>}
    >
      <div className="flex flex-col gap-2">
        <b className="phone:text-base text-sm">{t('v3dev.changed.ifNot')}</b>
        <StepList items={[t('v3dev.changed.step1'), t('v3dev.changed.step2'), t('v3dev.changed.step3')]} />
        <p className="text-muted-foreground phone:text-base text-xs">{t('v3dev.changed.oldQr')}</p>
      </div>
    </WorkDialog>
  )
}

// 0.13.0 같은 네트워크 전용 모드 안내 (한 번만): 예전 사용자는 지금처럼 밖에서도 붙으므로 새 옵션을 알리고 켜기를 권한다
// 원격이 꺼져 있으면 띄우지 않고 본 것으로 둔다 (설정 › 휴대폰 연결의 토글 설명이 같은 내용을 알린다). 위 안내가 먼저 닫힌 뒤에 띄운다
export function RemoteLanNotice() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isUpgradeSeen = useOffice((s) => s.settings.isFullAccessNoticeSeen)
  // 연결 안내 창을 따라가는 동안에는 그 위에 겹쳐 띄우지 않고 닫힌 뒤에 확인한다
  const isGuideOpen = useConnectGuideUi((s) => s.start !== null)
  const [isOpen, setIsOpen] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const isChecked = useRef(false)

  useEffect(() => {
    if (!isLoaded || !isUpgradeSeen || isGuideOpen || isChecked.current) return
    isChecked.current = true
    void window.office.remoteStatus().then((s) => {
      if (!s.isLanNoticePending) return
      if (s.isEnabled) setIsOpen(true)
      else void window.office.dismissRemoteLanNotice()
    })
  }, [isLoaded, isUpgradeSeen, isGuideOpen])

  const close = () => {
    setIsOpen(false)
    void window.office.dismissRemoteLanNotice()
  }
  const handleTurnOn = async () => {
    setIsBusy(true)
    // 켜면 main이 안내도 본 것으로 저장한다
    await window.office.setRemoteLanOnly(true)
    setIsBusy(false)
    setIsOpen(false)
  }

  // 시안 dlg-system · phone-option 자리. 실제 내용은 '같은 네트워크에서만 접속'을 권하는 보안 안내라 제목·버튼을 그 뜻으로 (dev-reference §6-5 추천안)
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(open) => !open && close()}
      isAppWide size="confirm"
      isVertical
      title={t('v3dev.option.title')}
      desc={t('v3dev.option.desc')}
      left={
        <Button variant="secondary" disabled={isBusy} onClick={close}>
          {t('remoteLan.later')}
        </Button>
      }
      actions={
        <Button disabled={isBusy} onClick={() => void handleTurnOn()}>
          <WifiIcon /> {t('v3dev.option.turnOn')}
        </Button>
      }
    >
      <p className="text-muted-foreground phone:text-base text-[13px] leading-5">{t('v3dev.option.note')}</p>
    </WorkDialog>
  )
}

/** 번호 붙은 짧은 단계 목록 (시안 .dlg-system-list) */
function StepList({ items }: { items: string[] }) {
  return (
    <ol className="phone:text-base flex flex-col gap-2 text-sm leading-[22px]">
      {items.map((text, i) => (
        <li key={text} className="flex min-w-0 gap-2">
          <span aria-hidden className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-(--surface-2) text-xs font-bold">
            {i + 1}
          </span>
          <span className="min-w-0">{text}</span>
        </li>
      ))}
    </ol>
  )
}
