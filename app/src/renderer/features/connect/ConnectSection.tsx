import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Loader2Icon, MonitorIcon, MonitorSmartphoneIcon, SmartphoneIcon, WifiIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PcOnlyState } from '@/components/pc-only-state'
import { IS_REMOTE_SCREEN } from '@/shell'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'
import { ipcErrorText } from '@shared/ipcError'
import type { RemoteStatus } from '@shared/types'
import { devicesOf, isConnectFailShown, phoneName, seenAgo, type ConnectDevice } from '@shared/connectModel'
import { RecentAccess, RemoteGuide, timeText, upnpText } from '../RemoteSection'
import { FriendlyError } from '../ErrorDetail'
import { canAddWorkspace, canOpenWindow, cleanWorkspaceName, nextFreeColor, WORKSPACE_MAX, type WorkspaceView } from '@shared/workspace'
import { ColorPicker } from '../workspace/ColorPicker'
import { PairCodeDialog, peerErrorTexts } from '../workspace/PairParts'
import { Banner, EmptyCard } from '../today/parts'
import { SECTION_ID } from '../settingsSections'
import { askConfirm, ConfirmList, FoldRow, FullRow, Hint, SetFoot, SetGroup, SetRow, SwitchRow, useMarkSaved, type RowIconDef } from '../settingsKit'
import { MODES, ModePicker, useConnectActions } from './ConnectParts'
import { openConnectGuide, useConnectGuideUi } from './guideStore'
import { useConnectData } from './useConnectData'
import { KeepAwakeRow } from './KeepAwakeRow'

// 설정 › 연결 (시안 settings/mockup-e.html '연결' 묶음): 문제 띠 → 휴대폰 연결 스위치 → 접는 줄(연결한 휴대폰 · 여러 PC 연결 · 연결 방식) → 앱 밖 직원.
// 새 기기 연결(휴대폰·다른 PC)은 모두 연결 안내 창(ConnectGuideDialog)에서 한다 — 여기서는 openConnectGuide로 열기만 하고, 닫히면 목록을 다시 읽는다.
// 끊기·끄기·방식 바꾸기 확인은 앱 안 확인 창(askConfirm). 휴대폰 열쇠는 하나 — 새 휴대폰을 연결하면 지금 휴대폰이 끊긴다

const ON_TEXT = { lan: 'connect.on.lan', tailscale: 'connect.on.tailscale', router: 'connect.on.router' } as const

/** 줄 앞 색 아이콘 (시안 E 색) */
const PHONE_ICON: RowIconDef = { Icon: SmartphoneIcon, color: '#3478F6' }
const PCS_ICON: RowIconDef = { Icon: MonitorSmartphoneIcon, color: '#5E5CE6' }
const MODE_ICON: RowIconDef = { Icon: WifiIcon, color: '#30A9C9' }

/**
 * 휴대폰·PC 연결 줄 (설정 화면 목록 안에 그린다).
 * part 'simple' = '간단히'의 휴대폰 연결 스위치 한 줄(묶음 카드 안), 'all' = 문제 띠 + '연결' 묶음(스위치 · 연결한 휴대폰 · 여러 PC · 연결 방식 + outsideRows)
 */
export function ConnectCards({ part, outsideRows }: { part: 'simple' | 'all'; outsideRows?: ReactNode }) {
  const data = useConnectData({ isTsPolling: false, isLite: part === 'simple' })
  const { status, setStatus } = data
  const actions = useConnectActions(status, setStatus)
  const markSaved = useMarkSaved()
  // 공유기 안내 창(켜기 → 번호 → 공유기 → 주소 → QR). 번호를 바꿀 때는 번호 단계(1)부터
  const [guideStep, setGuideStep] = useState(1)
  const [isGuideOpen, setIsGuideOpen] = useState(false)
  const [isPairOpen, setIsPairOpen] = useState(false)
  // 연결 안내 창이 닫히면(열림 → 닫힘) 새로 연결된 기기가 보이게 목록을 한 번 다시 읽는다
  const isConnectGuideOpen = useConnectGuideUi((s) => s.start !== null)
  const wasConnectGuideOpen = useRef(isConnectGuideOpen)
  useEffect(() => {
    // '간단히'의 스위치 한 줄은 짝 목록을 쓰지 않는다
    if (part === 'all' && wasConnectGuideOpen.current && !isConnectGuideOpen) {
      data.loadPeers()
      data.loadSlots()
    }
    wasConnectGuideOpen.current = isConnectGuideOpen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnectGuideOpen])
  // 상태를 읽기 전: 빈 카드 대신 '보는 중' 한 줄 (앱 밖 직원 줄은 연결 상태와 상관없이 보인다)
  if (!status) {
    const waiting = <SetRow id={part === 'simple' ? SECTION_ID.phone : undefined} icon={PHONE_ICON} label={t('v3set.link.phone.label')} desc={t('v3set.ai.checkingDesc')} />
    return part === 'simple' ? (
      waiting
    ) : (
      <SetGroup id={SECTION_ID.remote} title={t('v3set.e.group.connect')}>
        {waiting}
        {outsideRows}
      </SetGroup>
    )
  }

  // 휴대폰에서 PC 설정을 볼 때: 상태 한 줄만 (바꾸기는 PC에서)
  if (IS_REMOTE_SCREEN) {
    const row = (
      <SetRow id={part === 'simple' ? SECTION_ID.phone : undefined} icon={PHONE_ICON} label={t('v3set.link.phone.label')} desc={statusText(status)}>
        <PcOnlyState />
      </SetRow>
    )
    return part === 'simple' ? (
      row
    ) : (
      <SetGroup id={SECTION_ID.remote} title={t('v3set.e.group.connect')}>
        {row}
        {outsideRows}
      </SetGroup>
    )
  }

  const devices = devicesOf({ status, slots: data.slots, peers: data.peers, workspaces: data.workspaces, now: data.now })
  const phones = devices.filter((d): d is Extract<ConnectDevice, { kind: 'phone' }> => d.kind === 'phone')
  const pcs = devices.filter((d) => d.kind !== 'phone')
  const openGuide = (step: number) => {
    setGuideStep(step)
    setIsGuideOpen(true)
  }

  const handleSwitch = async (isOn: boolean) => {
    if (isOn) {
      // 공유기 방식은 안내 창이 번호를 열고 켠다
      if (status.mode === 'router') return openGuide(1)
      return void markSaved('remoteEnabled', actions.turnOn)
    }
    const ok = await askConfirm({ title: t('v3set.link.offConfirm.title'), desc: t('connect.offConfirm'), confirmLabel: t('connect.off'), isDanger: true })
    if (ok) await markSaved('remoteEnabled', async () => setStatus(await window.office.setRemoteEnabled(false)))
  }
  const handleDropPhone = async (d: Extract<ConnectDevice, { kind: 'phone' }>, name: string) => {
    const ok = await askConfirm({
      title: phones.length > 1 ? t('v3set.link.phoneOff.name', { name }) : t('v3set.link.phoneOff.title'),
      desc: t('v3set.link.phoneOff.desc'),
      body: (
        <>
          <ConfirmList title={t('v3set.link.phoneOff.lose')} items={[t('v3set.link.phoneOff.lose1'), t('v3set.link.phoneOff.lose2')]} />
          <ConfirmList title={t('v3set.link.phoneOff.again')} items={[t('v3set.link.phoneOff.again1')]} />
        </>
      ),
      confirmLabel: t('connect.unpair'),
      isDanger: true,
    })
    if (!ok) return
    // 슬롯이 없는 옛 휴대폰('phone')은 예전처럼 새 QR로 끊는다
    setStatus(d.id === 'phone' ? await window.office.regenerateRemoteQr() : await window.office.revokeRemotePhone(d.id))
  }

  const phoneSwitch = (
    <SwitchRow
      id={part === 'simple' ? SECTION_ID.phone : undefined}
      rowKey="remoteEnabled"
      icon={PHONE_ICON}
      label={t('v3set.link.phone.label')}
      desc={statusText(status)}
      checked={status.isEnabled}
      disabled={actions.isBusy}
      onChange={(v) => void handleSwitch(v)}
      extra={phones.length ? <span className="text-muted-foreground phone:text-base text-sm">{phones.length === 1 ? t('v3set.e.phoneOne') : t('v3set.e.phoneMany', { n: phones.length })}</span> : undefined}
      // '간단히'는 한 줄로 — 켜는 중일 때만 아래 글 (안전 안내는 '모두 보기'에서)
      after={actions.isBusy ? <Hint className="flex items-center gap-1.5"><Loader2Icon className="size-3.5 animate-spin motion-reduce:animate-none" />{t('v3set.link.turningOn')}</Hint> : part === 'simple' ? undefined : status.isEnabled ? <Hint>{t('connect.on.hint')}</Hint> : <Hint>{t('connect.safety')}</Hint>}
    />
  )

  const phoneFold = (
    <FoldRow id="settings-phones" icon={PHONE_ICON} label={t('v3set.e.phones')} desc={t('v3set.e.phonesDesc')} value={phones.length ? t('v3set.e.count', { n: phones.length }) : t('v3set.e.none')}>
      {phones.length ? (
        <>
          {phones.map((phone, i) => {
            const name = phoneName(phone.label, i, t('connect.device.phone'))
            return (
              <SetRow key={phone.id} label={<span className="inline-flex items-center gap-1.5"><SmartphoneIcon aria-hidden className="size-4 shrink-0" />{name}</span>} desc={<SeenText isOnline={phone.isOnline} at={phone.seenAt} now={data.now} />}>
                <Button size="sm" variant="ghost" className="text-(--err)" onClick={() => void handleDropPhone(phone, name)}>
                  {t('connect.unpair')}
                </Button>
              </SetRow>
            )
          })}
          <SetFoot>
            <Button size="sm" variant="outline" onClick={() => openConnectGuide('phone')}>
              {t('v3set.link.addPhone')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => openConnectGuide('pick')}>
              {t('connect.addDevice')}
            </Button>
          </SetFoot>
        </>
      ) : (
        <>
          <div className="border-t border-(--line)">
            <EmptyCard
              className="px-4 py-6"
              title={t('v3set.link.empty.title')}
              desc={t('v3set.link.empty.desc')}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => openConnectGuide('phone')}>{t('v3set.link.addPhone')}</Button>
                  <Button variant="outline" onClick={() => openConnectGuide('pick')}>
                    {t('connect.addDevice')}
                  </Button>
                </div>
              }
            />
          </div>
          <SetFoot>
            <Hint>{t('v3set.link.empty.addHint')}</Hint>
          </SetFoot>
        </>
      )}
    </FoldRow>
  )

  const pcsFold = (
    <FoldRow id={SECTION_ID.pcs} icon={PCS_ICON} label={t('v3set.link.pcsCard')} desc={t('v3set.e.pcsDesc')} value={t('v3set.e.count', { n: pcs.length })}>
      <PcRows devices={pcs} workspaces={data.workspaces} now={data.now} onSlotsChanged={data.loadSlots} onPeersChanged={data.loadPeers} />
      <SetFoot>
        <Button size="sm" variant="outline" onClick={() => openConnectGuide('pc')}>
          {t('v3set.link.addPc')}
        </Button>
        {/* 시안 dlg-system pair-receive: 코드 보내기·받기를 한 창에서 */}
        <Button size="sm" variant="ghost" onClick={() => setIsPairOpen(true)}>
          {t('v3set.link.pairCode')}
        </Button>
      </SetFoot>
    </FoldRow>
  )

  const modeFold = (
    <FoldRow id={SECTION_ID.connectMode} icon={MODE_ICON} label={t('v3set.link.modeCard')} desc={t('v3set.e.modeDesc')} value={t(MODE_VALUE[status.mode])}>
      <ModeRows status={status} onMode={(m) => void markSaved('remoteMode', () => actions.changeMode(m))} onGuide={openGuide} />
    </FoldRow>
  )

  const dialogs = (
    <>
      <RemoteGuide status={status} setStatus={setStatus} isOpen={isGuideOpen} onOpenChange={setIsGuideOpen} step={guideStep} setStep={setGuideStep} />
      <PairCodeDialog
        open={isPairOpen}
        onOpenChange={setIsPairOpen}
        onSlotsChanged={data.loadSlots}
        onConnected={() => {
          data.loadPeers()
          data.loadSlots()
        }}
      />
    </>
  )

  if (part === 'simple')
    return (
      <>
        {phoneSwitch}
        <KeepAwakeRow id={SECTION_ID.keepAwake} status={status} />
        {dialogs}
      </>
    )
  return (
    <>
      <Problems status={status} setStatus={setStatus} isModeChanged={actions.isModeChanged} onChangePort={() => openGuide(1)} />
      {status.isTsNoticePending && status.mode !== 'tailscale' && (
        <FullRow>
          <Banner
            tone="info"
            title={t('v3set.link.tsNotice.title')}
            desc={t('remote.ts.notice')}
            actions={
              <>
                <Button size="sm" variant="ghost" onClick={() => void window.office.dismissRemoteTsNotice().then(setStatus)}>
                  {t('remote.ts.notice.keep')}
                </Button>
                <Button
                  size="sm"
                  onClick={async () => {
                    await actions.changeMode('tailscale')
                    setStatus(await window.office.dismissRemoteTsNotice())
                  }}
                >
                  {t('remote.ts.notice.switch')}
                </Button>
              </>
            }
          />
        </FullRow>
      )}
      <SetGroup id={SECTION_ID.remote} title={t('v3set.e.group.connect')}>
        {phoneSwitch}
        <KeepAwakeRow id={SECTION_ID.keepAwake} status={status} />
        {phoneFold}
        {pcsFold}
        {modeFold}
        {outsideRows}
      </SetGroup>
      {dialogs}
    </>
  )
}

/** '켜짐 · 밖에서도 쓸 수 있어요' / '꺼짐 · …' / 켰는데 안 열림 */
function statusText(status: RemoteStatus) {
  if (!status.isEnabled) return t('connect.offLineDesc')
  if (!status.isListening) return t('remote.notOpen')
  return t(ON_TEXT[status.mode])
}

function SeenText({ isOnline, at, now }: { isOnline: boolean; at: number | null; now: number }) {
  if (isOnline) return <span className="text-(--ok)">{t('connect.seen.online')}</span>
  const s = seenAgo(at, now)
  return <>{t(s.key, { n: s.n ?? 0, month: s.month ?? 0, day: s.day ?? 0 })}</>
}

/** 문제 띠 (시안 cat-link 맨 위): 통로 충돌은 [자동으로 고치기] + [직접 바꾸기], 못 열면 [다시 시도], 휴대폰 연결 실패는 [닫기] (새 실패가 오면 다시 보임) */
function Problems({ status, setStatus, isModeChanged, onChangePort }: { status: RemoteStatus; setStatus: (s: RemoteStatus) => void; isModeChanged: boolean; onChangePort: () => void }) {
  const [isFixing, setIsFixing] = useState(false)
  const [fixError, setFixError] = useState<string | null>(null)
  const [failDismissedAt, setFailDismissedAt] = useState<number | null>(null)
  const fail = status.lastConnectFail
  const autoFix = async () => {
    setIsFixing(true)
    setFixError(null)
    try {
      const r = await window.office.remoteAutoFixPort()
      setStatus(r.status)
      if (r.ok) showToast({ kind: 'ok', title: t('v3set.link.fix.done', { port: r.port }), desc: t('v3set.link.fix.doneDesc') })
      else setFixError(t(`v3set.link.fix.${r.reason}`))
    } catch (e) {
      setFixError(ipcErrorText(e, t('v3set.link.fix.start_failed')))
    } finally {
      setIsFixing(false)
    }
  }
  const retry = async () => setStatus(await window.office.setRemoteEnabled(true, status.port))
  return (
    <>
      {isModeChanged && (
        <FullRow>
          <Banner tone="wait" title={t('remote.mode.changed')} />
        </FullRow>
      )}
      {status.error === 'port_in_use' && (
        <FullRow>
          <Banner
            tone="err"
            title={t('v3set.link.portInUse.title')}
            desc={fixError ?? t('v3set.link.portInUse.desc', { port: status.port })}
            actions={
              <>
                <Button size="sm" variant="outline" onClick={onChangePort}>
                  {t('v3set.link.portInUse.manual')}
                </Button>
                <Button size="sm" disabled={isFixing} onClick={() => void autoFix()}>
                  {isFixing && <Loader2Icon className="animate-spin motion-reduce:animate-none" />} {t('v3set.link.portInUse.fix')}
                </Button>
              </>
            }
          />
        </FullRow>
      )}
      {status.error === 'start_failed' && (
        <FullRow>
          <Banner
            tone="err"
            title={t('v3set.link.startFailed.title')}
            desc={t('remote.error.startFailed')}
            actions={
              <Button size="sm" onClick={() => void retry()}>
                {t('v3set.retry')}
              </Button>
            }
          />
        </FullRow>
      )}
      {status.error === 'no_network' && (
        <FullRow>
          <Banner tone="wait" title={status.mode === 'tailscale' ? t('remote.ts.error.waiting') : t('remote.error.noNetwork')} />
        </FullRow>
      )}
      {status.isKeyRegenerated && (
        <FullRow>
          <Banner tone="wait" title={t('remote.keyRegenerated')} />
        </FullRow>
      )}
      {status.lockedUntil && (
        <FullRow>
          <Banner tone="err" title={t('v3set.link.locked.title')} desc={t('remote.locked', { time: timeText(status.lockedUntil) })} />
        </FullRow>
      )}
      {fail && isConnectFailShown(fail, failDismissedAt) && (
        <FullRow>
          <Banner
            tone={fail.reason === 'denied' ? 'wait' : 'err'}
            title={t('connect.fail.title')}
            desc={[
              t(`connect.fail.${fail.reason}`),
              fail.reason === 'wrong_code' && fail.remaining !== undefined ? t('connect.fail.remaining', { n: fail.remaining }) : '',
              fail.ip ? t('connect.fail.at', { time: timeText(fail.at), ip: fail.ip }) : timeText(fail.at),
            ]
              .filter(Boolean)
              .join(' ')}
            actions={
              <Button size="sm" variant="ghost" onClick={() => setFailDismissedAt(fail.at)}>
                {t('common.close')}
              </Button>
            }
          />
        </FullRow>
      )}
    </>
  )
}

/** 여러 PC 연결: 이 PC가 보는 PC · 이 PC를 보는 PC 줄. 끊기는 앱 안 확인 창 */
function PcRows({ devices, workspaces, now, onSlotsChanged, onPeersChanged }: { devices: ConnectDevice[]; workspaces: WorkspaceView[]; now: number; onSlotsChanged: () => void; onPeersChanged: () => void }) {
  const [editId, setEditId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const revoke = async (d: Extract<ConnectDevice, { kind: 'to' }>) => {
    const ok = await askConfirm({ title: t('v3set.link.pcOff.title', { name: d.name }), desc: t('v3set.link.revoke.desc'), confirmLabel: t('connect.unpair'), isDanger: true })
    if (!ok) return
    setError(null)
    setBusyId(d.id)
    try {
      await window.office.peerRevokeSlot(d.id)
    } catch (e) {
      setError(ipcErrorText(e, t('peer.error.failed')))
    } finally {
      setBusyId(null)
    }
    onSlotsChanged()
  }
  // 해제는 한 가지 뜻: 짝을 끊고(저쪽에도 알림) PC 목록에서도 뺀다. 짝이 이미 없으면 목록에서만
  const disconnect = async (d: Extract<ConnectDevice, { kind: 'pc' }>) => {
    const ok = await askConfirm({ title: t('v3set.link.pcOff.title', { name: d.name }), desc: t('v3set.link.unpair.desc'), confirmLabel: t('connect.unpair'), isDanger: true })
    if (!ok) return
    setError(null)
    setBusyId(d.id)
    try {
      const peerId = d.peer?.id
      if (peerId)
        await window.office.peerUnpair(peerId).catch(async (e: unknown) => {
          if ((await window.office.peerList()).some((p) => p.id === peerId)) throw e
        })
      if (d.workspace) await window.officeWorkspaces?.remove?.(d.workspace.id)
    } catch (e) {
      setError(ipcErrorText(e, t('peer.error.failed')))
    } finally {
      setBusyId(null)
    }
    onPeersChanged()
  }
  // 1.3.1까지 짝만 지어 둔 PC: 이름·색을 붙여 PC 목록에 올린다
  const addToList = async (d: Extract<ConnectDevice, { kind: 'pc' }>) => {
    setError(null)
    const r = await window.officeWorkspaces?.add?.({ peerId: d.id, name: cleanWorkspaceName(d.name, d.name), color: nextFreeColor(workspaces) })
    if (r && !r.ok) setError(t(`workspace.error.${r.code}`))
    onPeersChanged()
  }
  return (
    <>
      <SetRow label={t('v3set.link.thisPc')} desc={t('v3set.link.thisPcDesc')} />
      {devices.length === 0 && (
        <SetFoot>
          <Hint>{t('v3set.link.pcsEmpty')}</Hint>
        </SetFoot>
      )}
      {devices.map((d) => {
        if (d.kind === 'phone') return null
        const label = (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MonitorIcon aria-hidden className="size-4 shrink-0" style={d.kind === 'pc' && d.workspace ? { color: `var(--ws-${d.workspace.color})` } : undefined} />
            <span className="min-w-0 [overflow-wrap:anywhere]">{d.name}</span>
          </span>
        )
        if (d.kind === 'to')
          return (
            <SetRow key={`to:${d.id}`} label={label} desc={<>{t('connect.device.to')} · <SeenText isOnline={d.isOnline} at={d.seenAt} now={now} /></>}>
              <Button size="sm" variant="ghost" className="text-(--err)" disabled={busyId === d.id} onClick={() => void revoke(d)}>
                {t('connect.unpair')}
              </Button>
            </SetRow>
          )
        const isListFull = !d.workspace && d.peer && d.peer.state !== 'unpaired' && !canAddWorkspace(workspaces)
        return (
          <SetRow
            key={`pc:${d.id}`}
            label={label}
            desc={<span className={d.isOnline ? 'text-(--ok)' : undefined}>{t('connect.device.from')} · {pcStateText(d)}</span>}
            after={
              <>
                {isListFull && <Hint>{t('connect.device.listFull', { n: WORKSPACE_MAX })}</Hint>}
                {d.workspace && editId === d.id && <PcEdit w={d.workspace} onDone={() => setEditId(null)} />}
              </>
            }
          >
            {d.workspace && (
              <Button size="sm" variant="outline" disabled={!canOpenWindow(d.workspace.status)} onClick={() => void window.officeWorkspaces?.switchTo(d.workspace!.id)}>
                {t('workspace.manage.open')}
              </Button>
            )}
            {(d.workspace?.status === 'grantNone' || d.workspace?.status === 'grantDenied' || d.workspace?.status === 'grantPending') && (
              <Button size="sm" variant="ghost" onClick={() => void window.officeWorkspaces?.requestGrant?.(d.workspace!.id)}>
                {t(d.workspace.status === 'grantNone' ? 'workspace.grant.ask' : 'workspace.grant.retry')}
              </Button>
            )}
            {d.workspace && (
              <Button size="sm" variant="ghost" onClick={() => setEditId(editId === d.id ? null : d.id)}>
                {t('workspace.manage.edit')}
              </Button>
            )}
            {!d.workspace && d.peer && d.peer.state !== 'unpaired' && (
              <Button size="sm" variant="outline" disabled={!canAddWorkspace(workspaces)} onClick={() => void addToList(d)}>
                {t('connect.device.addToList')}
              </Button>
            )}
            {d.peer?.state === 'offline' && (
              <Button size="sm" variant="ghost" onClick={() => void window.office.peerReconnect(d.peer!.id).then(onPeersChanged)}>
                {t('peer.client.reconnect')}
              </Button>
            )}
            <Button size="sm" variant="ghost" className="text-(--err)" disabled={busyId === d.id} onClick={() => void disconnect(d)}>
              {t('connect.unpair')}
            </Button>
          </SetRow>
        )
      })}
      {error && (
        <SetFoot>
          <div role="alert" className="phone:text-base m-0 text-xs font-semibold text-(--err)">
            <FriendlyError error={error} fallback={t('peer.error.failed')} known={[...peerErrorTexts(), t('workspace.error.full'), t('workspace.error.duplicate'), t('workspace.error.unknown_peer')]} />
          </div>
        </SetFoot>
      )}
    </>
  )
}

/** 이 PC가 보는 PC의 상태 한 줄: PC 목록에 있으면 화면 보기 상태, 짝만 있으면 연결 상태 + '목록에 없음' */
function pcStateText(d: Extract<ConnectDevice, { kind: 'pc' }>) {
  if (d.workspace) return t(`workspace.status.${d.workspace.status}`)
  if (!d.peer) return t('workspace.status.unpaired')
  return `${t(`peer.state.${d.peer.state}`)} · ${t('connect.device.notListed')}`
}

/** PC 목록 항목의 이름·색 바꾸기 (줄 안에서 펼침) */
function PcEdit({ w, onDone }: { w: WorkspaceView; onDone: () => void }) {
  const [name, setName] = useState(w.name)
  const [color, setColor] = useState(w.color)
  const save = async () => {
    await window.officeWorkspaces?.update?.(w.id, { name, color })
    onDone()
  }
  return (
    <div className="flex flex-col gap-2 pt-1">
      <label className="flex flex-col gap-1">
        <span className="phone:text-base text-xs font-semibold">{t('workspace.field.name')}</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} className="max-w-xs" />
      </label>
      <ColorPicker value={color} onChange={setColor} />
      <div className="flex gap-2">
        <Button size="sm" onClick={() => void save()} disabled={!name.trim()}>
          {t('workspace.manage.save')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          {t('dialog.cancel')}
        </Button>
      </div>
    </div>
  )
}

/** 연결 방식 줄의 지금 값 (짧게) */
const MODE_VALUE = { lan: 'v3set.e.mode.lan', tailscale: 'v3set.e.mode.tailscale', router: 'v3set.e.mode.router' } as const

/** 연결 방식 상세: 방식 · 연결 통로 번호 · 자세히(주소·공유기 결과·확인 표시·최근 접속·공유기 안내) */
function ModeRows({ status, onMode, onGuide }: { status: RemoteStatus; onMode: (m: RemoteStatus['mode']) => void; onGuide: (step: number) => void }) {
  const [isModeOpen, setIsModeOpen] = useState(false)
  const mode = MODES.find((m) => m.mode === status.mode) ?? MODES[0]
  return (
    <>
      <SetRow
        rowKey="remoteMode"
        label={t('v3set.link.mode.label')}
        desc={t(mode.short)}
        after={
          isModeOpen && (
            <ModePicker
              status={status}
              onPick={(m) => {
                onMode(m)
                setIsModeOpen(false)
              }}
            />
          )
        }
      >
        <Button size="sm" variant="outline" aria-expanded={isModeOpen} onClick={() => setIsModeOpen(!isModeOpen)}>
          {t('connect.change')}
        </Button>
      </SetRow>
      <SetRow label={t('v3set.link.port.label')} desc={t('v3set.link.port.desc', { port: status.port })}>
        <Button size="sm" variant="outline" onClick={() => onGuide(1)}>
          {t('connect.change')}
        </Button>
      </SetRow>
      <SetFoot>
        <details className="group min-w-0 flex-1">
          <summary className="text-primary phone:min-h-12 phone:text-base flex min-h-10 cursor-pointer list-none items-center text-[13px] font-semibold [&::-webkit-details-marker]:hidden">{t('v3set.more')}</summary>
          <div className="phone:text-base mt-2 flex flex-col gap-2 text-xs leading-[18px]">
            {status.connectHost && (
              <p className="m-0">
                {status.mode === 'tailscale' ? t('remote.tsAddress') : status.isLanOnly ? t('remote.lanAddress') : t('remote.externalAddress')} <span className="selectable font-mono">{status.connectHost}:{status.port}</span>
              </p>
            )}
            {upnpText(status) && <p className={status.upnp.state === 'failed' ? 'm-0 text-(--wait)' : 'text-muted-foreground m-0'}>{upnpText(status)}</p>}
            {status.fingerprint && (
              <p className="text-muted-foreground m-0">
                {t('remote.fingerprint')} <span className="selectable font-mono break-all">{status.fingerprint}</span>
              </p>
            )}
            {status.recentAccess.length > 0 && <RecentAccess entries={status.recentAccess} />}
            <Button size="sm" variant="outline" className="w-fit" onClick={() => onGuide(status.mode === 'router' && status.isEnabled ? 1 : 0)}>
              {t('connect.advanced.router')}
            </Button>
          </div>
        </details>
      </SetFoot>
    </>
  )
}
