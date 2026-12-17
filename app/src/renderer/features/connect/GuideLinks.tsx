import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ClockIcon, CopyIcon, MonitorIcon, RefreshCwIcon, SmartphoneIcon, TriangleAlertIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'
import { friendlyError, friendlyToastText } from '@shared/ipcError'
import { isViewRefused, phonePortToShow } from '@shared/connectFlow'
import { clockLeft, QR_LIFE_MS } from '@shared/connectModel'
import { formatPairCode, normalizePairCode, parsePeerInvite, type PairWindowView, type PeerSlotView } from '@shared/peerProtocol'
import type { RemoteMode, RemoteStatus } from '@shared/types'
import { nextFreeColor, WORKSPACE_MAX, WORKSPACE_NAME_MAX, type WorkspaceColor, type WorkspaceView } from '@shared/workspace'
import { ColorPicker } from '../workspace/ColorPicker'
import { peerErrorTexts } from '../workspace/PairParts'
import { copyText, GuideFrame, Help, LinkButton, P, Pic, PicAsk, PicPhoneScan, PrimaryButton, Note, Rich, Status, Tag, type GuideScene, type GuideShell } from './GuideParts'
import { useConnectGuideUi } from './guideStore'
import { createPairLease } from './pairLease'

// 연결 안내 창의 마지막 단계(5단계) 세 가지: 휴대폰 QR(PhoneLink) · 이 PC를 다른 PC에서(PcShare) · 다른 PC를 여기서(PcView).
// 들어오면 연결을 저절로 켠다. 허락·거절은 이 창 안에서 하고, 연결되면 onDone으로 완료 화면에 간다

const DEFAULT_PORT = 47900 // main/remote/service.ts DEFAULT_REMOTE_PORT와 같아야 함
const SLOT_POLL_MS = 1500
/** 허락한 뒤 휴대폰이 이만큼 안 들어오면 다시 해 보라고 알린다 */
const JOIN_LATE_MS = 20_000

interface LinkProps {
  shell: GuideShell
  status: RemoteStatus
  setStatus: (s: RemoteStatus) => void
  now: number
  method: RemoteMode
  onDone: () => void
}

/** 들어오면 연결을 켠다. problem = 켜지 못한 이유 (해결되면 저절로 사라진다) */
function useTurnOn(status: RemoteStatus, setStatus: (s: RemoteStatus) => void) {
  const [isBusy, setIsBusy] = useState(false)
  const hasAsked = useRef(false)
  const turnOn = useCallback(async () => {
    setIsBusy(true)
    try {
      const next = await window.office.setRemoteEnabled(true, status.port)
      setStatus(next)
      // 안전 안내를 시작 화면에서 읽고 왔으므로 따로 뜨는 안내 창은 띄우지 않는다
      if (next.isEnabled) void window.office.updateSettings({ isFullAccessNoticeSeen: true })
    } catch (e) {
      showToast({ kind: 'err', title: t('cg.problem.title'), desc: friendlyToastText(e, t('cg.problem.other'), 'ConnectGuide') })
    } finally {
      setIsBusy(false)
    }
  }, [status.port, setStatus])
  useEffect(() => {
    if (hasAsked.current) return
    hasAsked.current = true
    if (!status.isEnabled) void turnOn()
  }, [status.isEnabled, turnOn])
  const fix = async () => {
    setIsBusy(true)
    try {
      if (status.error !== 'port_in_use') return await turnOn()
      const r = await window.office.remoteAutoFixPort()
      setStatus(r.status)
      if (!r.ok) showToast({ kind: 'err', title: t('cg.problem.title'), desc: t('cg.problem.other') })
    } finally {
      setIsBusy(false)
    }
  }
  return { problem: isBusy ? null : status.error, isBusy, fix }
}

function problemScene(problem: NonNullable<RemoteStatus['error']>, fix: () => Promise<unknown>): GuideScene {
  const text = { port_in_use: t('cg.problem.port'), no_network: t('cg.problem.network'), start_failed: t('cg.problem.other') }[problem]
  return {
    sceneKey: `problem-${problem}`,
    where: 'thisPc',
    title: t('cg.problem.title'),
    text: <P text={text} />,
    pic: (
      <PicAsk icon={TriangleAlertIcon} title={t('cg.problem.title')}>
        <PrimaryButton onClick={() => void fix()}>{t(problem === 'port_in_use' ? 'cg.problem.fix' : 'cg.problem.retry')}</PrimaryButton>
      </PicAsk>
    ),
  }
}

/** 연결 코드 창을 열고, 3번 틀려 바뀌면 새 코드를 다시 읽는다. isKept: 화면을 떠나도 코드를 남긴다 (다른 PC에 옮겨 적는 중일 수 있다) */
function usePairCode(kind: 'phone' | 'peer', isOn: boolean, rotatedAt: number | null, isKept = false) {
  const [lease] = useState(() => createPairLease({ start: window.office.peerPairStart, close: window.office.peerPairClose }))
  useEffect(() => (isKept ? undefined : () => lease.release()), [lease, isKept])
  const [win, setWin] = useState<PairWindowView | null>(null)
  const [isRotated, setIsRotated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const firstCode = useRef<string | null>(null)
  useEffect(() => {
    if (!isOn) return
    let isActive = true
    lease.open(kind).then(
      (v) => {
        if (!isActive) return
        setError(null)
        setWin(v)
        setIsRotated(firstCode.current !== null && firstCode.current !== v.code)
        firstCode.current ??= v.code
      },
      (e) => isActive && setError(friendlyError(e, t('peer.error.failed'), peerErrorTexts()).text),
    )
    return () => {
      isActive = false
    }
  }, [lease, kind, isOn, rotatedAt, retryCount])
  return { win, isRotated, error, retry: () => setRetryCount((n) => n + 1) }
}

// ── 휴대폰 ──

export function PhoneLink({ shell, status, setStatus, now, method, onDone, onGetApp, onUpdatePc }: LinkProps & { onGetApp: () => void; onUpdatePc: () => void }) {
  const { problem, isBusy, fix } = useTurnOn(status, setStatus)
  // 이 화면이 떠 있는 동안은 공용 허락 창 대신 여기서 묻는다 (그려지기 전에 바꿔 두 창이 번쩍이지 않게)
  useLayoutEffect(() => {
    useConnectGuideUi.setState({ isAskingPhone: true })
    return () => useConnectGuideUi.setState({ isAskingPhone: false })
  }, [])
  // 들어올 때 있던 휴대폰·실패는 이번 연결 것이 아니다
  const [before] = useState(() => ({ at: Date.now(), phones: new Set(status.phones.map((p) => p.id)) }))
  const [ignoredFailAt, setIgnoredFailAt] = useState(0)
  const [joinAt, setJoinAt] = useState<number | null>(null)
  const [isDeciding, setIsDeciding] = useState(false)
  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const [isHelpOpen, setIsHelpOpen] = useState(false)

  const isNewPhone = status.phones.some((p) => !before.phones.has(p.id))
  useEffect(() => {
    if (isNewPhone) onDone()
    // onDone은 창이 그릴 때마다 새로 만들어진다 — 새 휴대폰이 들어온 순간 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNewPhone])

  const isExpired = !!status.qrExpiresAt && now >= status.qrExpiresAt
  const renewQr = async () => {
    setJoinAt(null)
    setIgnoredFailAt(Date.now())
    setStatus(await window.office.regenerateRemoteQr())
  }
  // 연결이 켜졌는데 보여 줄 QR이 없거나(앞 휴대폰이 썼음) 이미 지난 것이면 한 번만 새로 만든다 — 그 뒤의 만료는 사용자가 누른다
  const hasMadeQr = useRef(false)
  useEffect(() => {
    if (!status.isListening || hasMadeQr.current) return
    hasMadeQr.current = true
    if (!status.isQrReady || (status.qrExpiresAt && Date.now() >= status.qrExpiresAt)) void window.office.regenerateRemoteQr().then(setStatus)
  }, [status.isListening, status.isQrReady, status.qrExpiresAt, setStatus])
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    if (!status.isQrReady || !status.isListening) return setQr(null)
    let isActive = true
    void window.office.remoteQr().then((r) => isActive && setQr(r?.image ?? null))
    return () => {
      isActive = false
    }
  }, [status.isQrReady, status.isListening, status.qrExpiresAt, status.connectHost])

  // 코드로 연결하기: 도움말을 펼칠 때만 코드를 열고, 이 화면을 떠나면 닫는다
  const pair = usePairCode('phone', isHelpOpen && status.isListening, status.pairRotatedAt)
  const pairPort = pair.win && phonePortToShow(pair.win.port)

  const req = status.deviceRequest ?? null
  const decide = async (isAllowed: boolean) => {
    if (!req) return
    setIsDeciding(true)
    try {
      const isOk = await window.office.remoteDecideDevice(req.id, isAllowed)
      if (!isOk) showToast({ title: t('connect.device.ended'), desc: t('connect.device.endedDesc') })
      else if (isAllowed) setJoinAt(Date.now())
    } catch (e) {
      showToast({ kind: 'err', title: t('connect.fail.title'), desc: friendlyToastText(e, t('common.errorTryAgain'), 'ConnectGuide') })
    } finally {
      setIsDeciding(false)
    }
  }

  const fail = status.lastConnectFail && status.lastConnectFail.at > Math.max(before.at, ignoredFailAt) ? status.lastConnectFail.reason : null
  const renewButton = (
    <PrimaryButton onClick={() => void renewQr()}>
      <RefreshCwIcon /> {t('cg.qr.renew')}
    </PrimaryButton>
  )

  const scene = (): GuideScene => {
    if (req)
      return {
        sceneKey: `ask-${req.id}`,
        where: 'thisPc',
        title: t('cg.ask.title'),
        isWidePic: true,
        text: (
          <>
            <P text={t('cg.ask.only')} />
            <P text={t('cg.ask.ifNot')} isSoft />
          </>
        ),
        pic: (
          <PicAsk icon={SmartphoneIcon} title={t('cg.ask.box')}>
            <b role="timer" aria-live="off" className="tabular-nums">
              {t('cg.ask.left', { time: clockLeft(req.expiresAt - now, req.expiresAt - req.requestedAt) })}
            </b>
            <Decide isBusy={isDeciding} onDecide={(v) => void decide(v)} />
            <LinkButton aria-expanded={isMoreOpen} onClick={() => setIsMoreOpen((v) => !v)}>
              {t(isMoreOpen ? 'cg.ask.less' : 'cg.ask.more')}
            </LinkButton>
            {isMoreOpen && (
              <p className="text-sm text-(--text-2)">
                {t('cg.ask.ip', { ip: req.ip })}
                <br />
                {req.label ? t('cg.ask.name', { name: req.label }) : t('cg.ask.noName')}
              </p>
            )}
          </PicAsk>
        ),
      }
    if (joinAt !== null) {
      const isLate = now - joinAt > JOIN_LATE_MS
      return {
        sceneKey: 'join',
        where: 'phone',
        title: t('cg.join.title'),
        isWidePic: true,
        text: <P text={t('cg.join.desc')} />,
        status: isLate ? <Status tone="wait" text={t('cg.join.late')} /> : undefined,
        pic: (
          <PicAsk icon={SmartphoneIcon} title={t('cg.join.title')}>
            {isLate ? renewButton : <Status isBusy text={t('cg.loading')} />}
          </PicAsk>
        ),
      }
    }
    if (problem) return problemScene(problem, fix)
    if (fail === 'denied') return { sceneKey: 'denied', where: 'thisPc', title: t('cg.denied.head'), isWidePic: true, text: <P text={t('cg.denied.why')} />, pic: <PicAsk icon={XIcon} title={t('cg.denied.title')}><p>{t('cg.denied.desc')}</p>{renewButton}</PicAsk> }
    if (fail === 'approval_timeout') return { sceneKey: 'timeout', where: 'thisPc', title: t('cg.expired.head'), isWidePic: true, text: <P text={t('cg.timeout.why')} />, pic: <PicAsk icon={ClockIcon} title={t('cg.timeout.title')}><p>{t('cg.timeout.desc')}</p>{renewButton}</PicAsk> }
    if (isExpired || fail === 'qr_expired') return { sceneKey: 'expired', where: 'thisPc', title: t('cg.expired.head'), isWidePic: true, text: <P text={t('cg.expired.why')} />, pic: <PicAsk icon={ClockIcon} title={t('cg.expired.title')}><p>{t('cg.expired.desc')}</p>{renewButton}</PicAsk> }
    return {
      sceneKey: 'qr',
      where: 'phone',
      title: t('cg.qr.title'),
      isWidePic: true,
      text: (
        <>
          <P text={t('cg.qr.desc')} />
          {method === 'lan' && <P text={t('cg.qr.wifi')} />}
          <P text={t('cg.qr.then')} isSoft />
        </>
      ),
      status: fail === 'wrong_code' ? <Status tone="err" text={t('cg.wrongCode')} /> : undefined,
      pic: (
        <Pic className="py-5">
          <Tag tone="primary" className="justify-self-center text-[15px]">
            <SmartphoneIcon aria-hidden className="size-4" /> {t('cg.qr.withApp')}
          </Tag>
          <div className="flex items-start justify-center gap-4">
            <div className="grid justify-items-center gap-2">
              <div className="grid size-[240px] place-items-center overflow-hidden rounded-[14px] border border-(--line) bg-white">
                {qr && !isBusy ? <img data-guide-qr="connect" src={qr} alt={t('cg.qr.alt')} className="block size-full" /> : <span className="px-5 text-center text-[15px] text-[#1C1C1E]">{t('cg.qr.turningOn')}</span>}
              </div>
              {status.qrExpiresAt && qr && (
                <b role="timer" aria-live="off" data-guide-left className="tabular-nums">
                  {t('connect.qr.left', { time: clockLeft(status.qrExpiresAt - now, QR_LIFE_MS) })}
                </b>
              )}
            </div>
            <PicPhoneScan />
          </div>
        </Pic>
      ),
      help: (
        <Help title={t('cg.help.qr')} isOpen={isHelpOpen} onToggle={() => setIsHelpOpen((v) => !v)}>
          <h4 className="font-bold">{t('cg.help.qr.camera')}</h4>
          <P text={t('cg.help.qr.cameraDesc')} />
          <h4 className="mt-1 font-bold">{t('cg.help.qr.code')}</h4>
          <P text={t('cg.help.qr.codeDesc')} />
          {pair.error ? (
            <Status tone="err" text={pair.error} />
          ) : (
            <div className="selectable grid gap-0.5 rounded-2xl bg-(--fill) px-3.5 py-3">
              {pair.win ? (
                <>
                  <span><Rich text={t('cg.help.qr.address', { address: pair.win.host })} /></span>
                  {pairPort && <span><Rich text={t('cg.help.qr.port', { port: pairPort })} /></span>}
                  <span><Rich text={t('cg.help.qr.codeIs', { code: formatPairCode(pair.win.code) })} /></span>
                </>
              ) : (
                t('cg.out.making')
              )}
            </div>
          )}
          <h4 className="mt-1 font-bold">{t('cg.help.qr.old')}</h4>
          <P text={t('cg.help.qr.oldDesc')} />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={onGetApp}>{t('cg.help.qr.getPhone')}</Button>
            <Button variant="secondary" onClick={onUpdatePc}>{t('cg.help.qr.getPc')}</Button>
          </div>
        </Help>
      ),
    }
  }
  // 묻는 중에는 [이전]을 빼서 요청을 못 보고 지나치지 않게 한다 (창을 닫으면 공용 요청 창이 이어서 묻는다)
  return <GuideFrame shell={req || joinAt !== null ? { ...shell, onPrev: null } : shell} scene={scene()} />
}

/** [거절] [허락] — 모르는 기기를 Enter 한 번으로 들이지 않게 초점은 제목에 둔다 */
const Decide = ({ isBusy, onDecide }: { isBusy: boolean; onDecide: (isAllowed: boolean) => void }) => (
  <div data-dlg-actions className="flex gap-4">
    <Button variant="secondary" size="lg" className="px-6 text-base" disabled={isBusy} onClick={() => onDecide(false)}>
      {t('connect.device.deny')}
    </Button>
    <PrimaryButton data-guide-allow disabled={isBusy} onClick={() => onDecide(true)}>
      {t('connect.device.allow')}
    </PrimaryButton>
  </div>
)

/** 반대편 PC에서 이 화면까지 가는 길 */
const OtherPath = ({ method, last }: { method: RemoteMode; last: string }) => (
  <>
    <P text={t('cg.path.intro')} />
    <P text={`${t('cg.path.start')} ${method === 'lan' ? `${t('cg.path.wifi')} ` : ''}${t('cg.path.last', { last })}`} />
  </>
)

// ── 이 PC를 다른 PC에서 ──

export function PcShare({ shell, status, setStatus, method, onDone }: LinkProps) {
  const { problem, fix } = useTurnOn(status, setStatus)
  // 'view' 종류 코드는 묻지 않고 바로 열린다 — 이 창 안에서 [허락]을 받으려고 'peer' 코드를 쓴다
  const { win, isRotated, error, retry } = usePairCode('peer', status.isListening, status.pairRotatedAt, true)
  const [slots, setSlots] = useState<PeerSlotView[] | null>(null)
  const known = useRef<Set<string> | null>(null)
  const [isDenied, setIsDenied] = useState(false)
  const [isDeciding, setIsDeciding] = useState(false)

  // 이 화면이 떠 있는 동안은 따로 뜨는 확인 상자 대신 여기서 묻는다. 이미 떠 있던 상자(isAskedInBox)는 그대로 두고 그쪽으로 안내한다
  useEffect(() => {
    void window.office.peerHoldViewAsk(true)
    return () => void window.office.peerHoldViewAsk(false)
  }, [])
  const waitingId = useRef<string | null>(null)
  const load = useCallback(
    () =>
      window.office.peerSlots().then(
        (list) => {
          known.current ??= new Set(list.filter((s) => s.view).map((s) => s.id))
          setSlots(list)
          const waiting = list.find((s) => s.viewPending)
          if (waiting) setIsDenied(false)
          else if (isViewRefused(waitingId.current, list)) setIsDenied(true)
          waitingId.current = waiting?.id ?? null
        },
        () => {},
      ),
    [],
  )
  useEffect(() => {
    void load()
    const timer = setInterval(() => void load(), SLOT_POLL_MS)
    return () => clearInterval(timer)
  }, [load])

  const isConnected = !!slots?.some((s) => s.view && !known.current?.has(s.id))
  useEffect(() => {
    if (!isConnected) return
    // 연결이 끝났으니 코드는 거둔다 — 그만두면 다른 PC에 옮겨 적은 코드가 살아 있게 그대로 둔다
    void window.office.peerPairClose()
    onDone()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected])

  const asking = slots?.find((s) => s.viewPending) ?? null
  const decide = async (isAllowed: boolean) => {
    if (!asking) return
    setIsDeciding(true)
    try {
      const isOk = await window.office.peerDecideView(asking.id, isAllowed)
      if (!isOk) showToast({ title: t('connect.device.ended') })
      await load()
    } finally {
      setIsDeciding(false)
    }
  }

  const scene = (): GuideScene => {
    if (asking?.isAskedInBox)
      return {
        sceneKey: `peer-box-${asking.id}`,
        where: 'thisPc',
        title: t('cg.out.boxTitle'),
        text: (
          <>
            <P text={t('cg.out.boxDesc')} />
            <P text={t('cg.out.boxHidden')} isSoft />
          </>
        ),
        pic: (
          <PicAsk icon={MonitorIcon} title={t('cg.out.askBox', { name: asking.label })}>
            <p>{t('cg.out.askDesc')}</p>
          </PicAsk>
        ),
      }
    if (asking)
      return {
        sceneKey: `peer-ask-${asking.id}`,
        where: 'thisPc',
        title: t('cg.out.askTitle'),
        text: (
          <>
            <P text={t('cg.out.askOnly')} />
            <P text={t('cg.ask.ifNot')} isSoft />
          </>
        ),
        pic: (
          <PicAsk icon={MonitorIcon} title={t('cg.out.askBox', { name: asking.label })}>
            <p>{t('cg.out.askDesc')}</p>
            <Decide isBusy={isDeciding} onDecide={(v) => void decide(v)} />
          </PicAsk>
        ),
      }
    if (problem) return problemScene(problem, fix)
    return {
      sceneKey: 'peer-code',
      where: 'thisPc',
      title: t('cg.out.title'),
      text: (
        <>
          <OtherPath method={method} last={t('cg.pc0.in')} />
          <P text={t('cg.out.then')} />
        </>
      ),
      status: isDenied ? <Status tone="wait" text={t('cg.out.denied')} /> : isRotated ? <Status tone="wait" text={t('cg.out.rotated')} /> : undefined,
      pic: (
        <Pic className="px-5 py-7 text-center">
          {error ? (
            <>
              <Status tone="err" text={error} />
              <PrimaryButton onClick={retry}>{t('cg.problem.retry')}</PrimaryButton>
            </>
          ) : win ? (
            <>
              <span className="grid gap-1.5 text-[15px] font-semibold">
                {t('cg.out.address')}
                <b className="selectable text-lg font-bold tracking-[0.5px]">{`${win.host}:${win.port}`}</b>
              </span>
              <span className="grid gap-1.5 text-[15px] font-semibold">
                {t('cg.out.code')}
                <b data-guide-code className="selectable text-2xl font-bold tracking-[0.5px] whitespace-nowrap">{formatPairCode(win.code)}</b>
              </span>
              <PrimaryButton onClick={() => void copyText(win.copyText)}>
                <CopyIcon /> {t('cg.out.copy')}
              </PrimaryButton>
              <Note>{t('cg.out.note')}</Note>
            </>
          ) : (
            <Status isBusy text={t('cg.out.making')} />
          )}
        </Pic>
      ),
    }
  }
  return <GuideFrame shell={asking ? { ...shell, onPrev: null } : shell} scene={scene()} />
}

// ── 다른 PC를 여기서 ──

type ViewPhase = { kind: 'idle' } | { kind: 'connecting' } | { kind: 'asked'; workspaceId: string }

export function PcView({ shell, method, workspaces, onDone }: { shell: GuideShell; method: RemoteMode; workspaces: WorkspaceView[]; onDone: () => void }) {
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [color, setColor] = useState<WorkspaceColor>(() => nextFreeColor(workspaces))
  const [phase, setPhase] = useState<ViewPhase>({ kind: 'idle' })
  const [error, setError] = useState<{ field: 'address' | 'code' | null; text: string } | null>(null)

  const asked = phase.kind === 'asked' ? (workspaces.find((w) => w.id === phase.workspaceId) ?? null) : null
  const isReady = asked?.status === 'ready'
  useEffect(() => {
    if (isReady) onDone()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady])

  // '주소와 코드 복사'로 받은 한 줄은 어느 칸에 붙여도 두 칸에 나눠 채운다
  const handlePaste = (e: React.ClipboardEvent) => {
    const r = parsePeerInvite(e.clipboardData.getData('text'), DEFAULT_PORT)
    if (!r.host || !r.port || !r.code) return
    e.preventDefault()
    setAddress(`${r.host}:${r.port}`)
    setCode(formatPairCode(r.code))
    setError(null)
  }

  const connect = async () => {
    const invite = parsePeerInvite(address, DEFAULT_PORT)
    if (!invite.host || !invite.port) return setError({ field: 'address', text: t('cg.in.badAddress') })
    const cleanCode = normalizePairCode(code)
    if (!cleanCode) return setError({ field: 'code', text: t('cg.in.badCode') })
    setError(null)
    setPhase({ kind: 'connecting' })
    try {
      const peer = await window.office.peerPairConnect(invite.host, invite.port, cleanCode)
      const api = window.officeWorkspaces
      // 목록에 넣으면 main이 저쪽 PC에 허락을 요청한다. 이미 목록에 있으면 다시 요청만 한다
      const added = await api?.add?.({ peerId: peer.id, name: name.trim() || peer.name, color })
      if (added?.ok) return setPhase({ kind: 'asked', workspaceId: added.workspace.id })
      const same = added?.code === 'duplicate' ? (await api!.state()).list.find((w) => w.peerId === peer.id) : undefined
      if (same) {
        if (same.status !== 'ready') await api?.requestGrant?.(same.id)
        return setPhase({ kind: 'asked', workspaceId: same.id })
      }
      setPhase({ kind: 'idle' })
      setError({ field: null, text: added?.code === 'full' ? t('cg.pc0.full', { max: WORKSPACE_MAX }) : t('peer.error.failed') })
    } catch (e) {
      const { text } = friendlyError(e, t('peer.error.failed'), peerErrorTexts())
      setPhase({ kind: 'idle' })
      setError(text === t('peer.error.wrong_code') ? { field: 'code', text: t('cg.in.wrongCode') } : { field: null, text })
    }
  }
  const askAgain = async () => {
    if (!asked) return
    await window.officeWorkspaces?.requestGrant?.(asked.id)
    showToast({ kind: 'ok', title: t('cg.in.askedAgain') })
  }

  const isRefused = asked?.status === 'grantDenied'
  const isLocked = phase.kind !== 'idle'
  const status = error ? (
    <Status tone="err" text={error.text} />
  ) : phase.kind === 'connecting' ? (
    <Status isBusy text={t('cg.in.connecting')} />
  ) : isRefused ? (
    <Status tone="err" text={t('cg.in.refused')} />
  ) : phase.kind === 'asked' ? (
    <Status isBusy text={t('cg.in.asked')} />
  ) : undefined
  const field = 'grid w-full gap-1.5 text-left text-[15px] font-semibold'
  const input = 'h-12 rounded-[14px] border-[1.5px] border-(--input) bg-(--surface) px-3.5 text-base font-semibold placeholder:font-normal placeholder:text-(--text-3)'
  const scene: GuideScene = {
    sceneKey: `peer-enter`,
    where: 'thisPc',
    title: t('cg.in.title'),
    text: (
      <>
        <OtherPath method={method} last={t('cg.pc0.out')} />
        <P text={t('cg.in.then')} />
        <P text={t('cg.in.allow')} isSoft />
      </>
    ),
    status,
    pic: (
      <Pic>
        <label className={field}>
          {t('cg.in.address')}
          <Input className={input} value={address} disabled={isLocked} aria-invalid={error?.field === 'address'} placeholder={method === 'lan' ? '192.168.0.12:47900' : '100.101.102.103:47900'} spellCheck={false} onPaste={handlePaste} onChange={(e) => setAddress(e.target.value)} />
        </label>
        <label className={field}>
          {t('cg.in.code')}
          <Input className={input} value={code} disabled={isLocked} aria-invalid={error?.field === 'code'} placeholder="XXXX-XXXX-XXXX" spellCheck={false} autoCapitalize="characters" onPaste={handlePaste} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && void connect()} />
        </label>
        <label className={field}>
          {t('cg.in.name')}
          <Input className={input} value={name} disabled={isLocked} maxLength={WORKSPACE_NAME_MAX} placeholder={t('cg.in.nameEx')} onChange={(e) => setName(e.target.value)} />
        </label>
        <div inert={isLocked} className="w-full [&_legend]:text-[15px]">
          <ColorPicker value={color} onChange={setColor} />
        </div>
      </Pic>
    ),
    primary:
      phase.kind === 'asked' ? (
        isRefused ? (
          <PrimaryButton onClick={() => void askAgain()}>{t('cg.in.askAgain')}</PrimaryButton>
        ) : (
          <PrimaryButton variant="secondary" onClick={() => void askAgain()}>{t('cg.in.askAgain')}</PrimaryButton>
        )
      ) : (
        <PrimaryButton disabled={phase.kind === 'connecting'} onClick={() => void connect()}>
          {t(error ? 'cg.in.again' : 'cg.in.connect')}
        </PrimaryButton>
      ),
  }
  return <GuideFrame shell={shell} scene={scene} />
}
