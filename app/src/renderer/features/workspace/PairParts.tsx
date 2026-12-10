import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckIcon, CopyIcon, Loader2Icon, RefreshCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Banner } from '../today/parts'
import { WorkDialog } from '../work/WorkDialog'
import { t } from '@shared/i18n'
import { friendlyError } from '@shared/ipcError'
import { formatPairCode, parsePeerInvite, type PairWindowView } from '@shared/peerProtocol'

// 짝짓기 조각: 이 PC 보여 주기(연결 정보 만들기·복사) / 다른 PC 보기(붙여넣기 한 번으로 연결) — 새 기기 연결 창(WorkspaceWizard)과
// '연결 코드로 PC 연결' 창(PairCodeDialog, 시안 dlg-system · pair-receive)이 함께 쓴다. PC 전용 — 휴대폰 화면에서는 그리지 않는다

const DEFAULT_PORT = 47900 // main/remote/service.ts DEFAULT_REMOTE_PORT와 같아야 함
const COPIED_MS = 1500
// main이 번역해 보내는 연결 오류 문장(main/peer/peerErrors) — 영어 화면에서도 원문으로 접지 않고 그대로 보인다
const PEER_ERRORS = ['bad_host', 'bad_code', 'unreachable', 'closed', 'spki_mismatch', 'server_proof_mismatch', 'wrong_code', 'full', 'failed', 'offline', 'pair_off', 'unknown_peer'] as const
export const peerErrorTexts = () => PEER_ERRORS.map((k) => t(`peer.error.${k}`))
/** 실패 띠 글: 앱 문장은 그대로, 프로그램 원문은 쉬운 문장 + [자세히]에 접을 원문 */
const errText = (e: unknown) => friendlyError(e, t('peer.error.failed'), peerErrorTexts())
/** 보내는 PC: 들어오면 연결 코드를 보여 준다(없으면 만들고, 있으면 그대로 — 시간 제한 없이 '코드 끄기'를 누를 때까지 유지, 연결돼도 그대로). 새 연결이 생기면 알린다 */
export function HostPart({ onSlotsChanged }: { onSlotsChanged: () => void }) {
  const [win, setWin] = useState<PairWindowView | null>(null)
  const [isClosed, setIsClosed] = useState(false)
  const [isRotated, setIsRotated] = useState(false)
  const [error, setError] = useState<{ text: string; raw: string } | null>(null)
  const [isCopied, setIsCopied] = useState(false)
  const [newName, setNewName] = useState('')
  // 코드를 만들기 직전에 받아 둔 연결 목록 — 이것과 비교해야 기존 연결을 새 연결로 착각하지 않는다
  const knownIds = useRef<Set<string>>(new Set())
  // 늦게 끝난 이전 요청이 화면을 바꾸거나, 떠난 뒤에 연결 창을 다시 열지 못하게 한다
  const openSeq = useRef(0)
  const isMounted = useRef(false)
  // 마지막으로 본 '코드가 바뀐 시각' — 달라지면 새 코드를 다시 읽는다
  const lastRotatedAt = useRef<number | null | undefined>(undefined)

  const open = useCallback(async () => {
    const seq = ++openSeq.current
    const isStale = () => seq !== openSeq.current
    setError(null)
    setIsClosed(false)
    setIsRotated(false)
    setNewName('')
    try {
      const base = await window.office.peerSlots()
      if (isStale()) return
      knownIds.current = new Set(base.map((x) => x.id))
      const opened = await window.office.peerPairStart('view')
      // 화면을 떠나도 코드는 닫지 않는다 (사용자가 '코드 끄기'를 눌러야 닫힌다)
      if (isStale()) return
      setWin(opened)
    } catch (e) {
      if (!isStale()) setError(errText(e))
    }
  }, [])
  useEffect(() => {
    isMounted.current = true
    void open()
    return () => {
      isMounted.current = false
      openSeq.current++
    }
  }, [open])
  // 코드를 끈다 (저장된 코드도 지워진다)
  const turnOff = async () => {
    try {
      await window.office.peerPairClose()
      setWin(null)
      setIsRotated(false)
      setIsClosed(true)
    } catch (e) {
      setError(errText(e))
    }
  }
  // 창이 열린 동안 3초마다 새 연결과 창 상태를 본다 (시간 제한은 없다).
  // 새 PC가 붙으면 "연결됐어요"만 알리고 코드는 그대로 둔다 (같은 코드로 다른 PC도 연결할 수 있다).
  // 코드가 3번 틀려 새 코드로 바뀌었으면 새 코드를 다시 읽어 와 알리고, 다른 곳에서 코드가 꺼졌으면 닫혔다고 알린다
  useEffect(() => {
    if (!win) return
    let isActive = true
    let isReading = false
    // 새 코드 읽기: 성공한 뒤에만 바뀐 시각을 적는다 — 실패하면 실패 띠를 보이고 다음 확인 때 다시 읽는다
    const readRotated = (rotatedAt: number | null) => {
      isReading = true
      void window.office
        .peerPairStart('view')
        .then((v) => {
          if (!isActive) return
          lastRotatedAt.current = rotatedAt
          setError(null)
          setWin(v)
          setIsRotated(true)
        })
        .catch((e) => isActive && setError(errText(e)))
        .finally(() => (isReading = false))
    }
    const poll = setInterval(() => {
      // 상태 확인이 한 번 실패해도(잠깐 끊김 등) 3초 뒤 다시 보므로 띠를 띄우지 않는다
      void Promise.all([window.office.peerSlots(), window.office.remoteStatus()]).then(([list, status]) => {
        if (!isActive) return
        onSlotsChanged()
        if (lastRotatedAt.current === undefined) lastRotatedAt.current = status.pairRotatedAt ?? null
        const added = list.find((x) => !knownIds.current.has(x.id))
        if (added) {
          setNewName(added.label)
          knownIds.current = new Set(list.map((x) => x.id))
        }
        if (status.pairOpen !== 'view') {
          setWin(null)
          setIsClosed(true)
        } else if ((status.pairRotatedAt ?? null) !== lastRotatedAt.current && !isReading) readRotated(status.pairRotatedAt ?? null)
      }, () => {})
    }, 3000)
    return () => {
      isActive = false
      clearInterval(poll)
    }
  }, [win, onSlotsChanged])

  // 새 코드 만들기: 지금 코드를 끄고 새로 연다 (꺼진 코드는 더 이상 쓸 수 없다)
  const renew = async () => {
    try {
      await window.office.peerPairClose()
    } catch (e) {
      return setError(errText(e))
    }
    await open()
  }
  const copy = async () => {
    if (!win) return
    await navigator.clipboard.writeText(win.copyText)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), COPIED_MS)
  }

  // 시안 dlg-system · pair-receive 왼쪽 칸: 이름표 · 큰 코드 · 코드 복사(→ 복사했어요) · 새 코드 만들기 · 코드 끄기.
  // 남은 시간은 그리지 않는다 — 코드는 끌 때까지 유지된다 (PairWindowView.until은 늘 null)
  return (
    <div className="phone:text-base flex flex-col gap-2 text-[13px] leading-5">
      <h3 className="text-muted-foreground phone:text-sm text-xs font-semibold">{t('v3dev.pair.sendLabel')}</h3>
      <p className="text-muted-foreground">{t('peer.host.sendDesc')}</p>
      {error && <Banner tone="err" title={error.text} detail={error.raw} actions={<Button size="sm" variant="secondary" onClick={() => void open()}>{t('peer.host.retry')}</Button>} />}
      {newName && <Banner tone="ok" title={t('peer.host.newSlot', { name: newName })} />}
      {isRotated && win && <Banner tone="info" title={t('peer.host.rotated')} />}
      {win && (
        <div className="flex flex-wrap items-start gap-4">
          {win.qr && <img src={win.qr} alt={t('peer.host.qrAlt')} className="size-28 rounded-(--r-in) bg-white p-1" />}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="selectable text-[28px] leading-9 font-extrabold tracking-[4px] tabular-nums" aria-label={`${t('peer.host.code')} ${formatPairCode(win.code)}`}>
              {formatPairCode(win.code)}
            </span>
            <span className="text-muted-foreground">{t('peer.host.untilUsed')}</span>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => void copy()}>
                <CopyIcon /> {t('v3dev.pair.copy')}
              </Button>
              {isCopied && (
                <span role="status" className="text-(--ok) font-semibold">
                  <CheckIcon className="inline size-4 align-[-3px]" /> {t('peer.host.copied')}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => void renew()}>
                <RefreshCwIcon /> {t('v3dev.pair.renew')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void turnOff()}>
                {t('peer.host.off')}
              </Button>
            </div>
            <details className="text-muted-foreground">
              <summary className="phone:min-h-12 flex min-h-10 w-fit cursor-pointer items-center">{t('peer.host.address')} · {t('peer.host.fingerprint')}</summary>
              <p className="selectable font-mono">
                {win.host}:{win.port}
              </p>
              <p className="mt-1">{t('peer.host.fingerprintDesc')}</p>
              <p className="selectable font-mono">{win.fingerprint}</p>
            </details>
          </div>
        </div>
      )}
      {!win && !error && (isClosed || newName) && (
        <div className="flex flex-wrap items-center gap-2">
          {isClosed && <p className="text-muted-foreground">{t('peer.host.closed')}</p>}
          <Button size="sm" variant="secondary" onClick={() => void open()}>
            {newName ? t('peer.host.another') : isClosed ? t('peer.host.on') : t('peer.host.renew')}
          </Button>
        </div>
      )}
    </div>
  )
}

/** 불러오는 PC: 받은 연결 정보를 한 칸에 붙여 넣어 연결. 따로 입력하는 칸은 접어 둔다 */
export function ClientPart({ onConnected }: { onConnected: (peerId: string) => void }) {
  const [pasted, setPasted] = useState('')
  const [host, setHost] = useState('')
  const [code, setCode] = useState('')
  const [isManual, setIsManual] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [message, setMessage] = useState<{ isError: boolean; text: string; sub?: string; raw?: string } | null>(null)

  // 붙여넣기 칸이 우선. 직접 입력을 펼쳤으면 두 칸을 합쳐 같은 해석기로 읽는다
  const raw = isManual ? `${host} ${code}` : pasted
  const invite = parsePeerInvite(raw, DEFAULT_PORT)
  const hasInput = raw.trim() !== ''
  const handleConnect = async () => {
    if (!invite.host) return setMessage({ isError: true, text: isManual ? t('peer.client.badHost') : t('peer.client.needHost') })
    if (!invite.port) return setMessage({ isError: true, text: t('peer.client.badHost') })
    if (!invite.code) return setMessage({ isError: true, text: isManual ? t('peer.error.bad_code') : t('peer.client.needCode') })
    setIsBusy(true)
    setMessage(null)
    try {
      const r = await window.office.peerPairConnect(invite.host, invite.port, invite.code)
      setMessage({ isError: false, text: t('peer.client.done', { name: r.name }), sub: t('peer.client.doneFp', { fingerprint: r.fingerprint }) })
      setPasted('')
      setHost('')
      setCode('')
      onConnected(r.id)
    } catch (e) {
      const { text, raw } = errText(e)
      setMessage({ isError: true, text, raw })
    } finally {
      setIsBusy(false)
    }
  }

  // 시안 pair-receive 오른쪽 칸: 넣는 칸 + [연결하기], 끝나면 성공 띠(+ 다른 PC도 연결하기) 또는 실패 띠(+ 다시 시도)
  return (
    <div className="phone:text-base flex flex-col gap-2 text-[13px] leading-5">
      <h3 className="text-muted-foreground phone:text-sm text-xs font-semibold">{t('v3dev.pair.receiveLabel')}</h3>
      <p className="text-muted-foreground">{t('peer.client.pasteDesc')}</p>
      {!isManual && (
        <Input
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          // 한 줄 칸은 붙여 넣은 줄바꿈을 지워 주소와 코드가 붙어 버리므로, 줄바꿈을 띄어쓰기로 바꿔 넣는다
          onPaste={(e) => {
            e.preventDefault()
            setPasted(e.clipboardData.getData('text').replace(/\s+/g, ' ').trim())
          }}
          onKeyDown={(e) => e.key === 'Enter' && hasInput && !isBusy && void handleConnect()}
          placeholder={t('peer.client.paste')}
          aria-label={t('peer.client.paste')}
          className="font-mono"
          autoComplete="off"
          spellCheck={false}
        />
      )}
      <details open={isManual} onToggle={(e) => setIsManual(e.currentTarget.open)}>
        <summary className="text-muted-foreground phone:min-h-12 flex min-h-10 w-fit cursor-pointer items-center">{t('peer.client.manual')}</summary>
        <p className="text-muted-foreground mt-1">{t('peer.client.manualDesc')}</p>
        <div className="mt-2 flex flex-col gap-2">
          <Input value={host} onChange={(e) => setHost(e.target.value)} placeholder={t('peer.client.host')} aria-label={t('peer.client.host')} />
          {/* 하이픈·공백·소문자는 normalizePairCode가 무시한다. 입력 중엔 보기 좋게 XXXX-XXXX-XXXX로 */}
          <Input value={code} onChange={(e) => setCode(autoFormat(e.target.value))} placeholder={t('peer.client.code')} aria-label={t('peer.client.code')} className="font-mono" autoComplete="off" spellCheck={false} />
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-2">
        <Button className="w-fit" disabled={isBusy || !hasInput} onClick={() => void handleConnect()}>
          {isBusy && <Loader2Icon className="animate-spin" />} {isBusy ? t('peer.client.connecting') : t('peer.client.connect')}
        </Button>
        {!hasInput && !message && <span className="text-muted-foreground">{t('peer.client.pasteHint')}</span>}
      </div>
      {message &&
        (message.isError ? (
          <Banner
            tone="err"
            title={t('v3dev.pair.failTitle')}
            desc={message.text}
            detail={message.raw}
            actions={
              <Button size="sm" variant="secondary" disabled={isBusy || !hasInput} onClick={() => void handleConnect()}>
                <RefreshCwIcon /> {t('peer.host.retry')}
              </Button>
            }
          />
        ) : (
          <Banner
            tone="ok"
            title={message.text}
            desc={message.sub}
            actions={
              <Button size="sm" variant="secondary" onClick={() => setMessage(null)}>
                {t('peer.host.another')}
              </Button>
            }
          />
        ))}
    </div>
  )
}

/** 입력 중 코드 보기 좋게: 허용 글자만 남기고 4자마다 하이픈 (O→0, I·L→1은 연결할 때 normalizePairCode가 한다) */
function autoFormat(raw: string) {
  const c = raw.replace(/[^0-9a-zA-Z]/g, '').toUpperCase().slice(0, 12)
  return c.replace(/(.{4})(?=.)/g, '$1-')
}

/**
 * 연결 코드로 PC 연결 (시안 dlg-system · pair-receive): 보내는 쪽(이 PC의 연결 코드)과 받는 쪽(다른 PC의 코드 넣기)을 한 창에.
 * PC는 좌우, 좁은 폭은 위아래. 열려 있는 동안 보내는 쪽 코드가 켜진다 (닫아도 코드는 '코드 끄기'를 누를 때까지 유지)
 */
export function PairCodeDialog({ open, onOpenChange, onSlotsChanged, onConnected }: { open: boolean; onOpenChange: (open: boolean) => void; onSlotsChanged?: () => void; onConnected?: (peerId: string) => void }) {
  return (
    <WorkDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('v3dev.pair.title')}
      desc={t('v3dev.pair.desc')}
      left={
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          {t('common.close')}
        </Button>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <section className="min-w-0 rounded-(--r-card) bg-(--surface-2) p-4">
          <HostPart onSlotsChanged={onSlotsChanged ?? noop} />
        </section>
        <section className="min-w-0 rounded-(--r-card) bg-(--surface-2) p-4">
          <ClientPart onConnected={onConnected ?? noop} />
        </section>
      </div>
    </WorkDialog>
  )
}
const noop = () => {}
