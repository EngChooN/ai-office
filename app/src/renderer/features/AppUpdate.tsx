import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CheckIcon, ChevronDownIcon, DownloadIcon, Loader2Icon, RefreshCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { APP_VERSION } from '@/lib/changelog'
import { notifiableVersion, updateActions, useUpdateStore } from '@/lib/update'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import { fmtDate, t } from '@shared/i18n'
import { isShownWorking } from '@shared/delegation'
import type { InstallStatus } from '@shared/updateCheck'
import { useIsWhatsNewOpen } from './WhatsNew'
import { FailBox } from './today/parts'
import { SetRow, type RowIconDef } from './settingsKit'

// 앱 업데이트 창·조각 (시안 dlg-system · new-version / update-confirm, updates · progress / error):
// 새 버전 창(UpdateNotice) · 설치 확인 창(InstallConfirm) · 내려받는 중 막대 + [취소](DownloadProgress) · 실패 상자(InstallError) · 설정 '앱 정보' 버전 줄(AppVersionRow)
// 창은 components/ui/dialog — PC 가운데 560, 폰 아래 시트

/** 바이트 → 'n MB' 숫자 (10MB 아래는 소수 한 자리) */
export function fmtMb(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  return mb < 10 ? mb.toFixed(1) : String(Math.round(mb))
}

/** 남은 시간(초) — 이번 내려받기를 시작한 뒤 받은 속도로 어림한다 (전체 크기·속도를 모르면 null) */
function useSecondsLeft(install: InstallStatus | undefined): number | null {
  const start = useRef<{ at: number; bytes: number } | null>(null)
  const received = install?.phase === 'downloading' ? install.receivedBytes : null
  const total = install?.totalBytes ?? null
  if (received === null) start.current = null
  else if (!start.current || received < start.current.bytes) start.current = { at: Date.now(), bytes: received }
  if (received === null || !total || !start.current) return null
  const elapsed = (Date.now() - start.current.at) / 1000
  const got = received - start.current.bytes
  if (elapsed < 2 || got <= 0) return null
  return Math.max(1, Math.round((total - received) / (got / elapsed)))
}

const leftText = (sec: number) => (sec < 60 ? t('v3upd.dl.leftSec', { n: sec }) : t('v3upd.dl.leftMin', { n: Math.ceil(sec / 60) }))

/** 진행 막대 (시안 .progress) */
function Bar({ pct, tone = 'primary' }: { pct: number | null; tone?: 'primary' | 'ok' }) {
  return (
    <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-(--fill)">
      <i className={`block h-full rounded-full transition-[width] motion-reduce:transition-none ${tone === 'ok' ? 'bg-(--ok)' : 'bg-primary'} ${pct === null ? 'w-1/3 animate-pulse' : ''}`} style={pct === null ? undefined : { width: `${pct}%` }} />
    </div>
  )
}

/** 내려받는 중·검사 중: "내려받는 중 62%" · "48MB / 77MB · 약 30초 남음" · 막대 · 직원은 하던 일 계속 · [취소]. 진행 중이 아니면 그리지 않는다 */
export function DownloadProgress() {
  const install = useUpdateStore((s) => s.status?.install)
  const secondsLeft = useSecondsLeft(install)
  const [isCanceling, setIsCanceling] = useState(false)
  const phase = install?.phase
  if (phase !== 'downloading' && phase !== 'preparing') return null
  const pct = phase === 'preparing' ? 100 : install!.progress
  const received = install!.receivedBytes
  const total = install!.totalBytes
  const amount = received === null ? '' : total ? t('v3upd.dl.bytes', { got: fmtMb(received), total: fmtMb(total) }) : t('v3upd.dl.got', { got: fmtMb(received) })
  const side = phase === 'preparing' ? '' : [amount, secondsLeft !== null ? leftText(secondsLeft) : ''].filter(Boolean).join(' · ')
  const cancel = async () => {
    setIsCanceling(true)
    try {
      await window.officeUpdate?.cancelInstall()
    } finally {
      setIsCanceling(false)
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <div role="status" className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <b className="phone:text-base text-sm">{phase === 'preparing' ? t('update.install.preparing') : pct === null ? t('update.install.downloadingNoPct') : t('update.install.downloading', { pct })}</b>
          {side && <span className="text-muted-foreground phone:text-base text-xs tabular-nums">{side}</span>}
        </div>
        <Bar pct={pct} />
        <span className="text-muted-foreground phone:text-base text-xs leading-[18px]">{t('v3upd.dl.note')}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled aria-busy>
          <Loader2Icon className="animate-spin motion-reduce:animate-none" /> {phase === 'preparing' ? t('update.install.preparing') : t('update.install.downloadingNoPct')}
        </Button>
        <Button variant="ghost" disabled={isCanceling} onClick={() => void cancel()}>
          {t('update.install.cancel')}
        </Button>
      </div>
    </div>
  )
}

/** 실패 상자: 어디서 멈췄는지 · 지금 앱은 그대로 · [다시 시도] · [설치 파일 직접 받기]. 실패가 아니면 그리지 않는다 */
export function InstallError({ onRetry }: { onRetry: () => void }) {
  const install = useUpdateStore((s) => s.status?.install)
  const current = useUpdateStore((s) => s.status?.current) ?? APP_VERSION
  if (install?.phase !== 'failed') return null
  const code = install.installError ?? 'prepare'
  const desc =
    code === 'download'
      ? install.receivedBytes
        ? t('v3upd.fail.downloadAt', { got: fmtMb(install.receivedBytes), current })
        : t('v3upd.fail.download', { current })
      : code === 'verify'
        ? t('v3upd.fail.verify', { current })
        : t('v3upd.fail.prepare', { current })
  return (
    <div className="flex flex-col gap-3">
      <FailBox title={t(`v3upd.fail.${code}Title`)}>{desc}</FailBox>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetry}>
          <RefreshCwIcon /> {t('v3set.retry')}
        </Button>
        <Button variant="outline" onClick={updateActions.download}>
          <DownloadIcon /> {t('update.download')}
        </Button>
      </div>
    </div>
  )
}

/** 내려받기를 [취소]로 멈췄을 때 한 줄 */
export function CanceledNote() {
  const isCanceled = useUpdateStore((s) => s.status?.install.phase === 'idle' && s.status.install.isCanceled)
  if (!isCanceled) return null
  return <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('v3upd.dl.canceled')}</p>
}

/** 설치 확인 창 (시안 update-confirm): 다시 열면 무엇이 멈추는지 먼저 알린다 */
function OkLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden className="flex h-[22px] w-5 shrink-0 items-center justify-center text-(--ok)">
        <CheckIcon strokeWidth={3} className="size-4" />
      </span>
      <span>{children}</span>
    </li>
  )
}

/** 휴대폰 연결을 켜 두었는지 — 창이 열릴 때 한 번 읽는다 (원격 화면·못 읽으면 false) */
function useIsRemoteOn(isOpen: boolean) {
  const [isOn, setIsOn] = useState(false)
  useEffect(() => {
    if (!isOpen) return
    let isLive = true
    window.office
      .remoteStatus()
      .then((s) => isLive && setIsOn(s.isEnabled))
      .catch(() => {})
    return () => {
      isLive = false
    }
  }, [isOpen])
  return isOn
}

export function InstallConfirm({ version, open, onOpenChange }: { version: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const isWinZip = useUpdateStore((s) => s.status?.isWinZip)
  const working = useOffice((s) => s.staff.filter(isShownWorking).length)
  const isRemoteOn = useIsRemoteOn(open)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent isConfirm>
        <DialogHeader>
          <DialogTitle>{t('v3upd.confirm.title')}</DialogTitle>
          <DialogDescription>{t('v3upd.confirm.desc', { version })}</DialogDescription>
        </DialogHeader>
        <div className="min-w-0">
          <h3 className="text-muted-foreground phone:text-base mb-2 text-[13px] leading-5 font-bold">{t('v3upd.confirm.listTitle')}</h3>
          <ul className="phone:text-base m-0 flex list-none flex-col gap-2 p-0 text-sm leading-[22px]">
            <li className="flex gap-2">
              <span aria-hidden className="text-primary w-5 shrink-0 text-center font-bold">▶</span>
              <span>{working > 0 ? t('v3upd.confirm.working', { n: working }) : t('v3upd.confirm.noWorking')}</span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden className="flex h-[22px] w-5 shrink-0 items-center justify-center text-(--ok)">
                <CheckIcon strokeWidth={3} className="size-4" />
              </span>
              <span>{t('v3upd.confirm.whileDownload')}</span>
            </li>
            {/* 다시 열 때 남는 것 (시안 update-confirm): 글 임시 저장(lib/drafts, 이 기기에 저장)·폰 연결(켜 둔 경우만) */}
            <OkLine>{t('v3upd.confirm.drafts')}</OkLine>
            {isRemoteOn && <OkLine>{t('v3upd.confirm.phone')}</OkLine>}
          </ul>
        </div>
        {isWinZip && <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('update.install.zipNotice')}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('update.later')}
          </Button>
          <Button
            onClick={() => {
              onOpenChange(false)
              updateActions.install()
            }}
          >
            {t('update.install.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 첫 안내 단계 사이(예: 둘러보기를 마치고 연습 튜토리얼이 시작되기까지)의 짧은 빈틈에 끼어들지 않게, 안내가 끝나고 이만큼 뒤에 띄운다 */
const GUIDE_SETTLE_MS = 1000

/**
 * 첫 안내(환영·준비 점검·둘러보기·연습 고르기·연습 튜토리얼)와 거기서 이어진 고용 창이 떠 있는 동안 true.
 * isBusy: 둘러보기·연습 고르기가 떠 있는지 (App이 가진 상태)
 */
function useIsGuideOn(isBusy: boolean) {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const isTutorialOn = useOffice((s) => Boolean(s.tutorial?.scenario))
  // 둘러보기 마지막 '직원 고용하기'·완료 화면의 직원 마켓처럼 안내가 고용 창으로 이어지면 그 창을 닫을 때까지
  const isHireOpen = useOffice((s) => s.hireOpen)
  const isOn = !isLoaded || !isOnboarded || isBusy || isTutorialOn || isHireOpen
  const [isHeld, setIsHeld] = useState(isOn)
  useEffect(() => {
    if (isOn) return setIsHeld(true)
    const timer = setTimeout(() => setIsHeld(false), GUIDE_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [isOn])
  return isOn || isHeld
}

/**
 * 새 버전 창 (시안 dlg-system · new-version) — 새 버전을 처음 받으면 한 번 뜨고, 사이드바 배지로 다시 연다.
 * 업데이트 소식 창이나 첫 안내가 떠 있으면 그것이 끝난 뒤에 (배지는 그동안에도 보인다).
 * 왼쪽 [이 버전 건너뛰기](예전 '나중에' — 실제로 그 버전 알림을 끈다), '설치 파일 직접 받기'는 접기 안
 */
export function UpdateNotice({ isBusy }: { isBusy: boolean }) {
  const status = useUpdateStore((s) => s.status)
  const isNoticeOpen = useUpdateStore((s) => s.isNoticeOpen)
  const isWhatsNewOpen = useIsWhatsNewOpen()
  const isGuideOn = useIsGuideOn(isBusy)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const isOpen = isNoticeOpen && !isWhatsNewOpen && !isGuideOn
  // [건너뛰기]로 버전이 빠져도 닫힘 움직임 동안 마지막 버전으로 그려 둔다 (29절)
  const { held: version } = useHeld(notifiableVersion(status))
  if (!status?.latest || !version) return null
  const phase = status.install.phase
  const isBusyInstall = phase === 'downloading' || phase === 'preparing'

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && updateActions.closeNotice()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('update.notice.title', { version })}</DialogTitle>
          <DialogDescription>{t('v3upd.notice.desc', { current: status.current })}</DialogDescription>
        </DialogHeader>
        {status.latest.notes && (
          <div className="min-w-0">
            <h3 className="text-muted-foreground phone:text-base mb-2 text-[13px] leading-5 font-bold">{t('v3upd.notice.whatChanges')}</h3>
            <p className="phone:text-base m-0 max-h-56 overflow-y-auto rounded-(--r-in) bg-(--surface-2) p-3 text-sm leading-[22px] whitespace-pre-wrap">{status.latest.notes}</p>
          </div>
        )}
        {isBusyInstall ? (
          <DownloadProgress />
        ) : phase === 'failed' ? (
          <InstallError onRetry={() => setIsConfirmOpen(true)} />
        ) : (
          <>
            <p className="phone:text-base m-0 rounded-(--r-in) bg-(--sel) px-3 py-2.5 text-[13px] leading-5">{t('v3upd.notice.hint')}</p>
            {status.canInstall && (
              <details className="group min-w-0 rounded-(--r-in) bg-(--surface-2)">
                <summary className="text-muted-foreground phone:min-h-12 phone:text-base flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-[13px] font-[650] [&::-webkit-details-marker]:hidden">
                  {t('update.download')}
                  <ChevronDownIcon aria-hidden className="ml-auto size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="flex flex-col gap-2 px-3 pb-3">
                  <p className="phone:text-base m-0 text-xs">{t('v3upd.notice.manualDesc')}</p>
                  <Button variant="outline" className="w-fit" onClick={updateActions.download}>
                    <DownloadIcon /> {t('update.download')}
                  </Button>
                </div>
              </details>
            )}
            <CanceledNote />
          </>
        )}
        {!isBusyInstall && phase !== 'failed' && (
          <DialogFooter className="items-center">
            <Button variant="ghost" className="phone:order-last mr-auto" onClick={() => updateActions.skip(version)}>
              {t('v3upd.skip')}
            </Button>
            {status.canInstall ? (
              <Button onClick={() => setIsConfirmOpen(true)}>{t('update.install')}</Button>
            ) : (
              <Button
                onClick={() => {
                  updateActions.download()
                  updateActions.closeNotice()
                }}
              >
                <DownloadIcon /> {t('update.download')}
              </Button>
            )}
          </DialogFooter>
        )}
        <InstallConfirm version={version} open={isConfirmOpen} onOpenChange={setIsConfirmOpen} />
      </DialogContent>
    </Dialog>
  )
}

/** 사이드바 '업데이트 소식' 옆 배지 — 알릴 새 버전이 있을 때만 */
export function useUpdateBadge(): string | null {
  return notifiableVersion(useUpdateStore((s) => s.status))
}

/** 설정 › 앱 정보의 버전 줄: 버전 · 마지막 확인 · [새 버전 확인] · 결과 (새 버전이면 배지 + [업데이트 보기]) */
export function AppVersionRow({ id, icon }: { id?: string; icon?: RowIconDef }) {
  const status = useUpdateStore((s) => s.status)
  const setView = useOffice((s) => s.setView)
  const [isChecking, setIsChecking] = useState(false)
  const isBusy = isChecking || status?.state === 'checking'
  const handleCheck = async () => {
    setIsChecking(true)
    try {
      await updateActions.check()
    } finally {
      setIsChecking(false)
    }
  }
  const checked = status?.checkedAt ? t('update.section.checkedAt', { time: fmtDate(status.checkedAt, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) }) : ''
  const isNew = status?.state === 'available' && status.latest
  const isUpToDate = status?.state === 'upToDate'
  return (
    <SetRow
      id={id}
      icon={icon}
      label={t('v3set.version', { version: status?.current ?? APP_VERSION })}
      desc={[isUpToDate && !isBusy ? t('update.section.upToDate') : '', checked].filter(Boolean).join(' · ') || undefined}
      after={
        status?.state === 'failed' && !isBusy ? (
          <p role="alert" className="phone:text-base m-0 text-xs font-semibold text-(--err)">
            ! {t('update.section.failed')}
          </p>
        ) : undefined
      }
    >
      {isNew && (
        <>
          <Badge variant="info" className="phone:h-7 phone:text-sm">
            ▲ {t('update.badge', { version: status!.latest!.version })}
          </Badge>
          <Button size="sm" onClick={() => setView('updates')}>
            {t('v3set.update.see')}
          </Button>
        </>
      )}
      {updateActions.isAvailable && (
        <Button size="sm" variant="outline" onClick={() => void handleCheck()} disabled={isBusy}>
          <RefreshCwIcon className={isBusy ? 'animate-spin motion-reduce:animate-none' : undefined} /> {isBusy ? t('update.section.checking') : t('v3set.checkUpdate')}
        </Button>
      )}
    </SetRow>
  )
}
