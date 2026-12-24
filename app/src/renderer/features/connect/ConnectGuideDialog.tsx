import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronRightIcon, ExternalLinkIcon, MonitorIcon, RefreshCwIcon, SmartphoneIcon, TriangleAlertIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useHeld } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { isToastPress } from '@/lib/toastHost'
import { useOffice } from '@/store'
import { getLang, t } from '@shared/i18n'
import { finishStep, markConnected, resumableDraft, resumeStep, startDraft, type ConnectDirection, type ConnectDraft, type ConnectTarget } from '@shared/connectGuide'
import { doneBefore, linkOf, needsModeChange, otherDevices, pageOfStep, pagesOf, shownStep, stepOfPage, totalSteps, type GuidePage } from '@shared/connectFlow'
import { devicesOf } from '@shared/connectModel'
import { RELEASES_PAGE_URL } from '@shared/updateCheck'
import type { RemoteMode } from '@shared/types'
import { WORKSPACE_MAX } from '@shared/workspace'
import { askConfirm } from '../settingsKit'
import { requestSettingsSection } from '../SettingsPage'
import { SECTION_ID } from '../settingsSections'
import { ModePicker, TAILSCALE_LINKS } from './ConnectParts'
import { draftText, linkText } from './ConnectEntry'
import { PcShare, PcView, PhoneLink } from './GuideLinks'
import { AccountRow, copyText, Dash, Device, GuideFrame, Help, LinkButton, OfficeScreen, P, PicAddress, PicConnect, PicDownload, PicLogin, PicPair, PicPhoneDone, PicPhoneLogin, PicPhoneSwitch, PicScan, PowerStatus, PrimaryButton, Rich, Status, Steps, Tag, type GuideScene, type GuideShell } from './GuideParts'
import { closeConnectGuide, readConnectGuide, saveConnectGuide, useConnectGuideUi, type GuideStart } from './guideStore'
import { useConnectData } from './useConnectData'

// 휴대폰·다른 PC 연결 안내 창 — docs/design-refresh/connect-2026 (plan.md §13 → §12 → §11 → §9).
// 한 화면에 한 가지씩. PC가 스스로 확인한 단계는 저절로 넘어가고, 끝낸 단계는 저장해 다음에 이어서 한다. App이 PC 화면에 하나만 그린다

const APK_URL = `${RELEASES_PAGE_URL}/latest/download/AI-Office-android.apk`
const SITE_URL = 'https://engchoon.github.io/ai-office/'
const POLL_MS = 3000
/** 상대 기기가 이만큼 안 보이면 직접 넘어가는 버튼을 켠다 */
const LATE_MS = 15_000
/** 설치 페이지를 연 뒤 이만큼 지나면 도움말을 펼친다 */
const INSTALL_HELP_MS = 60_000
/** 이 PC의 Tailscale이 이만큼 이어서 꺼져 보이면 '켜기'로 보낸다 (잠깐 읽지 못한 것과 구분) */
const OFF_READS = 2

type HelpKey = 'install' | 'company' | 'loginwin' | 'nodev' | 'apk' | 'noti'

export function ConnectGuideDialog() {
  const { held, isOpen } = useHeld(useConnectGuideUi((s) => s.start))
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeConnectGuide()}>
      {held && <GuideWindow key={held} start={held} />}
    </Dialog>
  )
}

/** 어디서 열었는지에 따른 첫 화면. 하던 안내가 없는데 '이어서'로 열면 기기 고르기 */
function firstPage(start: GuideStart) {
  const draft = resumableDraft(readConnectGuide())
  if (start === 'resume' && draft) return { page: pageOfStep(resumeStep(draft)), target: draft.target, direction: draft.direction ?? 'out', method: draft.method } as const
  const page: GuidePage = start === 'phone' ? 'phoneStart' : start === 'pc' ? 'pcStart' : 'pick'
  return { page, target: start === 'pc' ? 'pc' : 'phone', direction: 'out', method: 'tailscale' } as const
}

/** 1초마다 바뀌는 시각 (남은 시간·15초 기다림) */
function useSecond() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

function GuideWindow({ start }: { start: GuideStart }) {
  const [first] = useState(() => firstPage(start))
  const [page, setPage] = useState<GuidePage>(first.page)
  const [target, setTarget] = useState<ConnectTarget>(first.target)
  const [direction, setDirection] = useState<ConnectDirection>(first.direction)
  const [method, setMethod] = useState<RemoteMode>(first.method)
  const isFromPick = start === 'pick'
  // 화면마다 새로 시작하는 것: 들어온 시각 · 페이지를 연 시각 · 방금 끝낸 일 한 줄 · 펼친 도움말
  const [view, setView] = useState<{ enteredAt: number; openedAt: number | null; flash: string; help: HelpKey | null }>(() => ({ enteredAt: Date.now(), openedAt: null, flash: '', help: null }))
  const [returnTo, setReturnTo] = useState<GuidePage | null>(null)
  const [isQuitting, setIsQuitting] = useState(false)
  const [isAccountShown, setIsAccountShown] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  // 휴대폰 첫 장 (시안 5번): 고른 장소(아직 안 골랐으면 null) · 이미 연결된 폰이 있을 때 [새 폰 연결]을 눌렀는지
  const [place, setPlace] = useState<RemoteMode | null>(null)
  const [isAddingPhone, setIsAddingPhone] = useState(false)
  // '이어서 하기'로 바로 열었는데 그사이 설정에서 연결 방식을 바꿨을 수 있다 — 상태를 읽은 뒤 한 번 확인한다
  const [isModeUnchecked, setIsModeUnchecked] = useState(start === 'resume' && first.page !== 'pick')
  const now = useSecond()

  const { status, setStatus, slots, peers, workspaces, loadSlots } = useConnectData({ isTsPolling: false })
  const isWifi = method === 'lan'
  // 창이 열려 있는 동안 3초마다 이 PC의 상태를 읽는다. 첫 읽기가 끝나기 전에는 저장된 옛 값으로 넘기지 않는다
  const [reads, setReads] = useState({ count: 0, off: 0 })
  const refresh = useCallback(async () => {
    const s = await (isWifi ? window.office.remoteStatus() : window.office.refreshRemoteTailscale())
    setStatus(s)
    setReads((r) => ({ count: r.count + 1, off: s.tsState === 'running' ? 0 : r.off + 1 }))
  }, [isWifi, setStatus])
  useEffect(() => {
    const read = () => void refresh().catch(() => {})
    read()
    const timer = setInterval(read, POLL_MS)
    return () => clearInterval(timer)
  }, [refresh])
  const tsState = status && reads.count > 0 ? status.tsState : null

  const show = useCallback((next: GuidePage, flash = '') => {
    setPage(next)
    setView({ enteredAt: Date.now(), openedAt: null, flash, help: null })
    setIsAccountShown(false)
  }, [])
  /** 화면을 옮기고, 거기까지 끝낸 단계를 저장한다 */
  const go = useCallback(
    (next: GuidePage, flash = '') => {
      show(next, flash)
      if (stepOfPage(next) > 0) saveConnectGuide((g) => finishStep(g, doneBefore(next, method), Date.now()))
    },
    [show, method],
  )
  const pages = useMemo(() => pagesOf({ target, method, isFromPick, tsState: tsState ?? 'notInstalled' }), [target, method, isFromPick, tsState])
  // 지금 화면이 순서에서 빠졌으면(이미 끝난 1·2단계) 단계 번호로 앞뒤를 찾는다
  const at = pages.indexOf(page)
  const nextPage = at >= 0 ? pages[at + 1] : pages.find((p) => stepOfPage(p) > stepOfPage(page))
  const prevPage = at >= 0 ? pages[at - 1] : pages.filter((p) => stepOfPage(p) < stepOfPage(page)).at(-1)
  const next = () => nextPage && go(nextPage)

  // PC가 확인한 것은 저절로 넘어간다
  const step = stepOfPage(page)
  useEffect(() => {
    if (!tsState || isWifi) return
    if (page === 'tsInstall' && tsState !== 'notInstalled') return go(tsState === 'running' ? (returnTo ?? 'otherInstall') : 'tsLogin', t('cg.install.done'))
    if (page === 'tsLogin') {
      if (tsState === 'notInstalled') return show('tsInstall')
      if (tsState !== 'running') return
      setReturnTo(null)
      return go(returnTo ?? 'otherInstall', t(returnTo ? 'cg.off.done' : 'cg.login.done'))
    }
    // 하는 도중에 이 PC의 Tailscale이 꺼지면 '켜기'로 보냈다가, 켜지면 하던 화면으로 돌아온다
    if (step >= 3 && step <= 5 && tsState !== 'running' && reads.off >= OFF_READS) {
      setReturnTo(page)
      show('tsLogin')
    }
  }, [tsState, isWifi, page, step, reads.off, returnTo, go, show])

  // 설치 페이지를 연 뒤 오래 걸리면 도움말을 먼저 펼쳐 준다
  const isInstallSlow = page === 'tsInstall' && view.openedAt !== null && now - view.openedAt > INSTALL_HELP_MS
  useEffect(() => {
    if (isInstallSlow) setView((v) => ({ ...v, help: v.help ?? 'install' }))
  }, [isInstallSlow])

  const guide = readConnectGuide()
  const draft = resumableDraft(guide)
  const canResume = step > 0 && step < 6 && draft !== null
  const requestClose = () => (canResume && !isQuitting ? setIsQuitting(true) : closeConnectGuide())

  /** 안내에 맞게 이 PC의 연결 방식을 바꾼다 — 바꾸면 열린 연결이 끊겨 먼저 물어본다. 그만두면 false.
   *  [시작하기]·방향 고르기·이어서 하기가 모두 여기를 거친다 (다른 곳에서는 방식을 바꾸지 않는다) */
  const matchMode = async (d: Pick<ConnectDraft, 'target' | 'direction' | 'method'>) => {
    if (!status) return false
    if (!needsModeChange(d, status.mode)) return true
    // 창을 막 열었으면 화면의 PC 목록이 아직 비어 있을 수 있다 — 물어볼지는 새로 읽어 정한다
    const hasDevices = status.isEnabled && (status.phones.length > 0 || status.isTokenUsed || (await window.office.peerSlots()).length > 0)
    if (hasDevices && !(await askConfirm({ title: t('cg.modeAsk.title'), desc: t('cg.modeAsk.desc'), confirmLabel: t('cg.modeAsk.ok') }))) return false
    setStatus(await window.office.setRemoteMode(d.method))
    return true
  }
  const isCheckingMode = useRef(false)
  useEffect(() => {
    if (!isModeUnchecked || !status || isCheckingMode.current) return
    isCheckingMode.current = true
    void matchMode(first)
      .catch(() => false)
      .then((isOk) => {
        // 바꾸지 않겠다고 하면 시작 화면으로 — 하던 안내는 남아 있다
        if (!isOk) show(first.target === 'phone' ? 'phoneStart' : 'pcStart')
        setIsModeUnchecked(false)
      })
    // matchMode는 그릴 때마다 새로 만들어진다 — 상태를 처음 읽었을 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModeUnchecked, status])
  const isModeWaiting = isModeUnchecked && (page === 'link' || (!!status && needsModeChange(first, status.mode)))

  const begin = async (d: { target: ConnectTarget; direction: ConnectDirection; method: RemoteMode }) => {
    if (!status || isStarting) return
    setIsStarting(true)
    try {
      if (!(await matchMode(d))) return
      saveConnectGuide((g) => startDraft(g, d, Date.now()))
      setTarget(d.target)
      setDirection(d.direction)
      setMethod(d.method)
      const path = pagesOf({ target: d.target, method: d.method, isFromPick: false, tsState: tsState ?? 'notInstalled' })
      const to = path[1]
      show(to)
      if (stepOfPage(to) > 1) saveConnectGuide((g) => finishStep(g, doneBefore(to, d.method), Date.now()))
    } finally {
      setIsStarting(false)
    }
  }
  const pickTarget = async (picked: ConnectTarget) => {
    if (draft?.target === picked) {
      if (isStarting) return
      setIsStarting(true)
      try {
        if (!(await matchMode(draft))) return
      } finally {
        setIsStarting(false)
      }
      setTarget(picked)
      setDirection(draft.direction ?? 'out')
      setMethod(draft.method)
      return show(pageOfStep(resumeStep(draft)))
    }
    setTarget(picked)
    setMethod('tailscale')
    show(picked === 'phone' ? 'phoneStart' : 'pcStart')
  }
  const finish = () => {
    saveConnectGuide((g) => markConnected(g, target))
    loadSlots()
    show('done')
  }

  const openPage = (url: string) => {
    window.open(url, '_blank', 'noreferrer')
    setView((v) => ({ ...v, openedAt: Date.now() }))
  }
  const [isOpenFailed, setIsOpenFailed] = useState(false)
  const openTailscale = async () => {
    const r = await window.office.openTailscaleApp().catch(() => ({ ok: false }) as const)
    setIsOpenFailed(!r.ok)
    if (r.ok) setView((v) => ({ ...v, openedAt: Date.now() }))
  }

  const shell: GuideShell = {
    name: page === 'pick' ? t('cg.entry') : t(`cg.name.${target}`),
    progress: step === 0 ? null : step === 6 ? 'done' : { n: shownStep(step, method), total: totalSteps(method) },
    leave: step === 6 ? null : { label: t(canResume ? 'cg.quit' : 'common.close'), onClick: requestClose },
    onPrev: step === 6 || !prevPage ? null : () => show(prevPage),
  }

  // ── 막혔을 때 ──
  const help = (key: HelpKey, title: string, body: React.ReactNode) => (
    <Help key={key} title={title} isOpen={view.help === key} onToggle={() => setView((v) => ({ ...v, help: v.help === key ? null : key }))}>
      {body}
    </Help>
  )
  const companyHelp = () => {
    const mail = t(`cg.help.company.mail.${target}`)
    const items = [...(page !== 'tsInstall' && target === 'phone' ? [t('cg.help.company.data')] : []), t('cg.help.company.ask'), t(draft ? 'cg.help.company.homeSaved' : 'cg.help.company.home')]
    return help(
      'company',
      t('cg.help.company'),
      <>
        <Steps items={items} />
        <p className="selectable rounded-2xl bg-(--fill) px-3.5 py-2.5">{mail}</p>
        <Button variant="secondary" className="justify-self-start" onClick={() => void copyText(mail)}>
          {t('cg.help.company.copy')}
        </Button>
      </>,
    )
  }
  const account = status?.tsAccount?.loginName
  const accountRow = account ? <AccountRow loginName={account} isShown={isAccountShown} onToggle={() => setIsAccountShown((v) => !v)} /> : null

  const scene = (): GuideScene => {
    switch (page) {
      case 'pick':
        return pickScene()
      case 'phoneStart':
        return placeScene()
      case 'pcStart':
        return directionScene()
      case 'tsInstall':
        return {
          sceneKey: page,
          where: 'thisPc',
          title: t('cg.install.title'),
          text: (
            <>
              <P text={t('cg.install.desc')} />
              <P text={t('cg.install.auto')} isSoft />
            </>
          ),
          status: view.openedAt !== null && <Status isBusy text={t('cg.install.checking')} />,
          pic: <PicDownload />,
          help: (
            <>
              {help(
                'install',
                t('cg.help.install'),
                <>
                  <Steps items={[t('cg.help.install.1'), t('cg.help.install.2'), t('cg.help.install.3'), t('cg.help.install.4')]} />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => openPage(TAILSCALE_LINKS.pc)}>{t('cg.help.install.again')}</Button>
                    <Button variant="secondary" onClick={() => void refresh()}>
                      <RefreshCwIcon /> {t('cg.help.recheck')}
                    </Button>
                  </div>
                </>,
              )}
              {companyHelp()}
            </>
          ),
          primary: (
            <PrimaryButton onClick={() => openPage(TAILSCALE_LINKS.pc)}>
              {t('cg.install.open')} <ExternalLinkIcon />
            </PrimaryButton>
          ),
        }
      case 'tsLogin': {
        const isOff = tsState === 'stopped'
        const openFail = isOpenFailed ? <Status tone="err" text={t('cg.login.openFail')} /> : null
        return {
          sceneKey: `${page}-${isOff}`,
          where: 'thisPc',
          title: t(isOff ? 'cg.off.title' : 'cg.login.title'),
          flash: view.flash,
          text: isOff ? (
            <P text={t('cg.off.desc')} />
          ) : (
            <>
              <P text={t('cg.login.desc')} />
              <P text={t(`cg.login.which.${target}`)} />
              <P text={t(`cg.login.same.${target}`)} isSoft />
            </>
          ),
          status: openFail ?? (isOff ? <PowerStatus text={t('cg.off.wait')} /> : view.openedAt !== null && <Status isBusy text={t('cg.login.checking')} />),
          pic: isOff ? <PicConnect /> : <PicLogin title={t('cg.pic.login')} mark={t(target === 'pc' ? 'cg.pic.sameBoth' : 'cg.pic.sameAsPhone')} />,
          help: !isOff && help('loginwin', t('cg.help.loginwin'), <Steps items={[t('cg.help.loginwin.1'), t('cg.help.loginwin.2'), t('cg.help.loginwin.3')]} />),
          primary: <PrimaryButton onClick={() => void openTailscale()}>{t('cg.login.open')}</PrimaryButton>,
        }
      }
      case 'otherInstall':
      case 'otherLogin':
        return otherScene(page)
      case 'appGet':
        return {
          sceneKey: page,
          where: target === 'phone' ? 'phone' : 'otherPc',
          title: t(`cg.app.title.${target}`),
          sub: target === 'phone' && <Rich text={t('cg.app.subGet')} />,
          flash: view.flash,
          text: (
            <>
              <P text={t(`cg.app.desc.${target}`)} />
              {target === 'phone' && <P text={t('cg.app.noStore')} isSoft />}
              {isWifi && <P text={t(`cg.app.wifi.${target}`)} isSoft />}
            </>
          ),
          pic: target === 'phone' ? <PicScan url={APK_URL} note={t('cg.pic.qrApk')} /> : <PicAddress shown="engchoon.github.io/ai-office" url={SITE_URL} note={t('cg.pic.sitePage')} />,
          primary: <PrimaryButton onClick={next}>{t(target === 'phone' ? 'cg.app.got' : 'cg.other.installed')}</PrimaryButton>,
        }
      case 'appAllow':
        return {
          sceneKey: page,
          where: 'phone',
          title: t('cg.allow.title'),
          sub: <Rich text={t('cg.app.subAllow')} />,
          text: (
            <>
              <P text={t('cg.allow.desc')} />
              <P text={t('cg.allow.open')} />
            </>
          ),
          pic: <PicPhoneSwitch kind="allow" />,
          help: help(
            'apk',
            t('cg.help.apk'),
            <>
              <Steps items={[t('cg.help.apk.1'), t('cg.help.apk.2'), t('cg.help.apk.3')]} />
              <P text={t('cg.help.apk.iphone')} isSoft />
            </>,
          ),
          primary: <PrimaryButton onClick={next}>{t('cg.allow.done')}</PrimaryButton>,
        }
      case 'link':
        // 상태를 아직 읽지 못한 잠깐 (읽히면 아래 5단계 화면이 대신 그려진다)
        return { sceneKey: 'loading', title: t('cg.loading') }
      case 'done':
        return {
          sceneKey: page,
          title: t('cg.done.title'),
          sub: <Tag tone="ok">{t('cg.done.now')}</Tag>,
          text:
            target === 'phone' ? (
              <>
                <P text={t('cg.done.phone')} />
                <P text={t('cg.done.keepPhone')} />
              </>
            ) : (
              <>
                <P text={t(direction === 'out' ? 'cg.done.out' : 'cg.done.in')} />
                <P text={t('cg.done.keepPc')} />
              </>
            ),
          pic: target === 'phone' ? <PicPhoneDone /> : <PicPair left={t('cg.pic.thisPc')} right={t('cg.pic.otherPc')} isDone />,
          help: target === 'phone' && help('noti', t('cg.help.noti'), <Steps items={[t('cg.help.noti.1'), t('cg.help.noti.2')]} />),
          primary: <PrimaryButton onClick={closeConnectGuide}>{t('cg.finish')}</PrimaryButton>,
        }
    }
  }

  function pickScene(): GuideScene {
    const devices = status ? devicesOf({ status, slots, peers, workspaces, now }) : []
    const links = { phone: linkOf(devices, 'phone', !!status?.isEnabled, now), pc: linkOf(devices, 'pc', !!status?.isEnabled, now) }
    const hasDevice = links.phone.kind !== 'none' || links.pc.kind !== 'none'
    const card = (kind: ConnectTarget) => (
      <OptionCard
        title={t(`cg.name.${kind}`)}
        desc={t(kind === 'phone' ? 'cg.pick.phoneDesc' : 'cg.pick.pcDesc')}
        onClick={() => void pickTarget(kind)}
        pic={
          <span className="flex min-h-[84px] w-full items-center justify-center gap-1.5">
            <Device icon={MonitorIcon} isSmall />
            <Dash />
            <Device icon={kind === 'phone' ? SmartphoneIcon : MonitorIcon} isSmall />
          </span>
        }
        tag={
          draft?.target === kind ? (
            <Tag tone="primary">{t('cg.pick.cont', { n: shownStep(draft.doneStep, draft.method), total: totalSteps(draft.method) })}</Tag>
          ) : links[kind].kind === 'none' ? null : (
            <Tag tone={links[kind].kind === 'on' ? 'ok' : 'plain'}>{linkText(links[kind])}</Tag>
          )
        }
      />
    )
    return {
      sceneKey: 'pick',
      title: t('cg.pick.title'),
      text: <P text={t(hasDevice ? 'cg.pick.descHas' : 'cg.pick.desc')} />,
      full: (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3.5 max-[719px]:grid-cols-1">
            {card('phone')}
            {card('pc')}
          </div>
          {hasDevice && (
            <LinkButton className="mt-2" onClick={() => openSettings(SECTION_ID.remote)}>
              {t('cg.manage')}
            </LinkButton>
          )}
        </>
      ),
    }
  }

  /**
   * 휴대폰 첫 장 (시안 5번): 이미 연결된 폰이 있으면 '연결된 폰 n대' + [새 폰 연결], 없으면 '연결된 폰이 없어요' 한 줄.
   * '어디에서 쓰실 건가요?' — 같은 와이파이 / 밖에서도 / 공유기(설정 ModePicker 재사용). 고르면 아래에 준비할 일이 나오고 [다음]으로 시작.
   * 공유기는 이 창에 길이 없어 설정 › 연결 방식의 공유기 안내로 보낸다. 고른 뒤 PC 허락 단계는 그대로
   */
  function placeScene(): GuideScene {
    const devices = status ? devicesOf({ status, slots, peers, workspaces, now }) : []
    const phoneCount = devices.filter((d) => d.kind === 'phone').length
    const phoneLink = linkOf(devices, 'phone', !!status?.isEnabled, now)
    const isConnectedView = phoneCount > 0 && !isAddingPhone && start !== 'phone'
    if (isConnectedView)
      return {
        sceneKey: 'phoneStart-connected',
        title: t('cg.phone0.title'),
        full: (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-(--surface) px-4 py-3.5 shadow-(--shadow-card)">
              <SmartphoneIcon aria-hidden className={cn('size-5 shrink-0', phoneLink.kind === 'on' ? 'text-(--ok)' : 'text-(--text-2)')} />
              <span className="min-w-0 flex-[1_1_200px]">
                <b className="block text-[16px] leading-6">{t('place.connected', { n: phoneCount })}</b>
                <span className="block text-[14px] leading-5 text-(--text-2)">{linkText(phoneLink)}</span>
              </span>
              <Button className="min-h-10" onClick={() => setIsAddingPhone(true)}>
                {t('place.addPhone')}
              </Button>
            </div>
            <P text={t('place.addNote')} isSoft />
          </>
        ),
        help: (
          <div className="flex flex-wrap gap-x-6">
            <LinkButton onClick={() => openSettings(SECTION_ID.remote)}>{t('cg.manage')}</LinkButton>
            <LinkButton onClick={() => void pickTarget('pc')}>{t('cg.phone0.toPc')}</LinkButton>
          </div>
        ),
      }
    const steps = place === 'lan' ? [t('place.wifi.1'), t('place.allow'), t('place.check')] : place === 'tailscale' ? [t('place.outside.1'), t('place.outside.2'), t('place.outside.3'), t('place.allow')] : []
    return {
      sceneKey: 'phoneStart',
      title: t('place.title'),
      text: (
        <>
          {phoneCount === 0 && <P text={t('place.none')} isSoft />}
          <P text={t('place.desc')} />
        </>
      ),
      full: (
        <div className="mt-4 grid gap-3">
          {status && <ModePicker variant="place" status={status} value={place} onPick={setPlace} />}
          {place === 'tailscale' && <P text={t('place.outsideTool')} />}
          {steps.length > 0 && <Steps items={steps} />}
          {place === 'router' && <P text={t('place.routerDesc')} />}
          {place && place !== 'router' && <P text={t(place === 'lan' ? 'place.wifiNote' : 'place.outsideNote')} isSoft />}
          {place && <P text={t('cg.phone0.android')} isSoft />}
          {place && place !== 'router' && <P text={t('cg.phone0.safety')} isSoft />}
        </div>
      ),
      help: (
        <div className="flex flex-wrap gap-x-6">
          <LinkButton onClick={() => void pickTarget('pc')}>{t('cg.phone0.toPc')}</LinkButton>
        </div>
      ),
      primary:
        place === 'router' ? (
          <PrimaryButton onClick={() => openSettings('settings-connect-mode')}>{t('place.routerGo')}</PrimaryButton>
        ) : (
          <PrimaryButton disabled={!place || !status || isStarting || (place === 'tailscale' && !tsState)} onClick={() => place && void begin({ target: 'phone', direction: 'out', method: place })}>
            {t('cg.next')}
          </PrimaryButton>
        ),
    }
  }

  function directionScene(): GuideScene {
    const isFull = workspaces.length >= WORKSPACE_MAX
    const isReady = !!tsState && !isStarting
    return {
      sceneKey: 'pcStart',
      title: t('cg.pc0.title'),
      text: (
        <>
          <P text={t('cg.pc0.desc', { max: WORKSPACE_MAX })} />
          <P text={t('cg.pc0.safety')} isSoft />
        </>
      ),
      full: (
        <>
          {isFull && (
            <div className="flex flex-wrap items-center gap-x-3">
              <div className="min-w-0 flex-1">
                <Status tone="wait" icon={TriangleAlertIcon} text={t('cg.pc0.full', { max: WORKSPACE_MAX })} />
              </div>
              <Button variant="secondary" className="mt-3" onClick={() => openSettings(SECTION_ID.pcs)}>
                {t('cg.pc0.free')}
              </Button>
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3.5 max-[719px]:grid-cols-1">
            <OptionCard
              title={t('cg.pc0.out')}
              desc={t('cg.pc0.outDesc')}
              isDisabled={!isReady}
              onClick={() => void begin({ target: 'pc', direction: 'out', method })}
              pic={
                <span className="flex w-full items-start justify-center gap-1.5 [&>span[aria-hidden]]:mt-[38px]">
                  <OfficeScreen label={t('cg.pic.thisPc')} hasOffice />
                  <Dash arrow="right" />
                  <OfficeScreen label={t('cg.pic.otherPc')} hasOffice={false} />
                </span>
              }
            />
            <OptionCard
              title={t('cg.pc0.in')}
              desc={t('cg.pc0.inDesc')}
              isDisabled={!isReady || isFull}
              onClick={() => void begin({ target: 'pc', direction: 'in', method })}
              pic={
                <span className="flex w-full items-start justify-center gap-1.5 [&>span[aria-hidden]]:mt-[38px]">
                  <OfficeScreen label={t('cg.pic.thisPc')} hasOffice={false} />
                  <Dash arrow="left" />
                  <OfficeScreen label={t('cg.pic.otherPc')} hasOffice />
                </span>
              }
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <LinkButton aria-pressed={isWifi} onClick={() => setMethod(isWifi ? 'tailscale' : 'lan')}>
              {t(isWifi ? 'cg.pc0.wifiOn' : 'cg.pc0.wifi')}
            </LinkButton>
            <LinkButton onClick={() => void pickTarget('phone')}>{t('cg.pc0.toPhone')}</LinkButton>
          </div>
        </>
      ),
    }
  }

  /** 3단계: 상대 기기에 설치(1/2)·같은 계정으로 로그인(2/2). 같은 계정 기기 목록에 보이면 ✓ */
  function otherScene(current: 'otherInstall' | 'otherLogin'): GuideScene {
    const others = otherDevices(status?.tsDevices, target)
    const isSeen = others.online.length > 0
    const where = target === 'phone' ? 'phone' : 'otherPc'
    const seen = isSeen && <Status tone="ok" text={t('cg.other.seen', { names: others.online.filter(Boolean).join(', ') || t(target === 'phone' ? 'cg.pic.myPhone' : 'cg.pic.otherPc') })} />
    const nextButton = <PrimaryButton onClick={() => go('appGet')}>{t('cg.next')}</PrimaryButton>
    if (current === 'otherInstall')
      return {
        sceneKey: current,
        where,
        title: t(`cg.other.installTitle.${target}`),
        sub: <Rich text={t('cg.other.subInstall')} />,
        flash: view.flash,
        text: <P text={t(`cg.other.installDesc.${target}`)} />,
        status: seen,
        pic: target === 'phone' ? <PicScan url={TAILSCALE_LINKS.android} note={t('cg.pic.qrTs')} /> : <PicAddress shown="tailscale.com/download" url={TAILSCALE_LINKS.pc} note={t('cg.pic.tsPage')} />,
        primary: isSeen ? nextButton : <PrimaryButton onClick={next}>{t('cg.other.installed')}</PrimaryButton>,
      }
    const isLate = now - view.enteredAt > LATE_MS
    const isOff = !isSeen && others.isOff && isLate
    const canSkip = others.isUnknown || isLate
    return {
      sceneKey: `${current}-${isOff}`,
      where,
      title: t(isOff ? `cg.other.offTitle.${target}` : `cg.other.loginTitle.${target}`),
      sub: !isOff && <Rich text={t('cg.other.subLogin')} />,
      flash: view.flash,
      text: isOff ? (
        <P text={t(`cg.other.offDesc.${target}`)} />
      ) : (
        <>
          <P text={t(`${accountRow ? 'cg.other.loginDesc' : 'cg.other.loginNoAcct'}.${target}`)} />
          {accountRow}
        </>
      ),
      status: seen || (isOff ? <PowerStatus text={t(`cg.other.offWait.${target}`)} /> : others.isUnknown ? <Status tone="wait" text={t(`cg.other.unknown.${target}`)} /> : isLate ? <Status tone="wait" text={t(`cg.other.late.${target}`)} /> : <Status isBusy text={t(`cg.other.find.${target}`)} />),
      pic: target === 'pc' ? isOff ? <PicConnect /> : <PicLogin title={t('cg.pic.thatLogin')} mark={t('cg.pic.sameAsThisPc')} /> : isOff ? <PicPhoneSwitch kind="tailscale" /> : <PicPhoneLogin />,
      help: (
        <>
          {help(
            'nodev',
            t(`cg.help.nodev.${target}`),
            <>
              <P text={t(`cg.help.nodev.why.${target}`)} />
              <Steps items={[t(`cg.help.nodev.${target}.1`), t(`cg.help.nodev.${target}.2`), t(`cg.help.nodev.${target}.3`)]} />
            </>,
          )}
          {companyHelp()}
        </>
      ),
      primary: isSeen ? (
        nextButton
      ) : canSkip ? (
        <PrimaryButton onClick={() => go('appGet')}>{t(`cg.other.manual.${target}`)}</PrimaryButton>
      ) : (
        <PrimaryButton disabled>{t('cg.next')}</PrimaryButton>
      ),
    }
  }

  const link = { shell, status: status!, setStatus, now, method, onDone: finish }
  return (
    <DialogContent
      aria-describedby={undefined}
      data-connect-guide={isQuitting ? 'quit' : page}
      isConfirm={isQuitting}
      // 바탕은 공용 창 유리 그대로 (따로 칠하지 않는다). 높이만 화면 − 32까지 (공용 창 기본 85%면 1024×680에서 QR 화면이 스크롤된다)
      style={{ maxHeight: 'calc(100dvh - 32px)' }}
      className={cn('flex flex-col [overflow-wrap:anywhere] gap-0 overflow-hidden p-0 [&>[data-dialog-close]]:hidden', ['ja', 'zh'].includes(getLang()) && 'break-normal', isQuitting ? 'max-w-[460px]' : 'max-w-[min(760px,calc(100vw-32px))]')}
      onOpenAutoFocus={(e) => e.preventDefault()}
      onEscapeKeyDown={(e) => {
        e.preventDefault()
        requestClose()
      }}
      onPointerDownOutside={(e) => {
        e.preventDefault()
        // 알림 판을 누른 것은 창을 닫으려는 것이 아니다
        if (!isToastPress(e.target)) requestClose()
      }}
      onFocusOutside={(e) => e.preventDefault()}
    >
      {isQuitting && draft ? (
        <QuitConfirm state={draftText(draft)} name={t(`cg.name.${draft.target}`)} onKeep={() => setIsQuitting(false)} />
      ) : isModeWaiting ? (
        <GuideFrame shell={shell} scene={{ sceneKey: 'loading', title: t('cg.loading') }} />
      ) : page === 'link' && status && (target === 'phone' || direction === 'out') ? (
        target === 'phone' ? (
          <PhoneLink {...link} onGetApp={() => show('appGet')} onUpdatePc={() => openSettings(SECTION_ID.version)} />
        ) : (
          <PcShare {...link} />
        )
      ) : page === 'link' && status ? (
        <PcView shell={shell} method={method} workspaces={workspaces} onDone={finish} />
      ) : (
        <GuideFrame shell={shell} scene={scene()} />
      )}
    </DialogContent>
  )
}

function openSettings(sectionId: string) {
  closeConnectGuide()
  useOffice.getState().setView('settings')
  requestSettingsSection(sectionId)
}

/** 큰 고르기 카드: 그림 + 이름 › + 한 줄 */
function OptionCard({ pic, title, desc, tag, isDisabled, onClick }: { pic: React.ReactNode; title: string; desc: string; tag?: React.ReactNode; isDisabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={isDisabled} onClick={onClick} className="focus-ring grid content-start gap-3 rounded-[20px] border-2 border-(--line) bg-(--surface-2) p-4 text-left hover:border-primary hover:bg-(--fill-hover) disabled:pointer-events-none disabled:opacity-50">
      {pic}
      <b className="flex items-center justify-between gap-2.5 text-[17px] leading-snug">
        {title}
        <ChevronRightIcon aria-hidden className="size-[22px] shrink-0 text-primary" />
      </b>
      <span className="text-pretty">{desc}</span>
      {tag}
    </button>
  )
}

function QuitConfirm({ state, name, onKeep }: { state: string; name: string; onKeep: () => void }) {
  return (
    <>
      <div className="grid gap-2.5 px-6 pt-7 pb-5 text-base leading-[1.55]">
        <DialogPrimitive.Title className="text-2xl leading-[1.3] font-bold tracking-[-0.5px] text-balance">{t('cg.quit.title')}</DialogPrimitive.Title>
        <P text={t('cg.quit.desc', { state })} />
        <P text={t('cg.quit.how', { name })} />
      </div>
      <div className="flex min-h-16 items-center justify-between gap-2.5 border-t border-(--line) px-6 py-[7px]">
        <Button variant="ghost" size="lg" className="text-base" onClick={onKeep}>
          {t('cg.quit.keep')}
        </Button>
        <PrimaryButton onClick={closeConnectGuide}>{t('cg.quit.close')}</PrimaryButton>
      </div>
    </>
  )
}
