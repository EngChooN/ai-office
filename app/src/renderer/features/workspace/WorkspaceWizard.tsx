import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { CheckIcon, GlobeIcon, MonitorIcon, RouterIcon, ShareIcon, SmartphoneIcon, WifiIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { EXIT_MS, useExit } from '@/lib/motion'
import { fmtDate, t, type TKey } from '@shared/i18n'
import type { PeerView } from '@shared/peerProtocol'
import type { RemoteMode } from '@shared/types'
import { canAddWorkspace, leastRecentlyUsed, nextFreeColor, WORKSPACE_COLORS, WORKSPACE_MAX, type WorkspaceColor, type WorkspaceView } from '@shared/workspace'
import { ClientPart } from './PairParts'
import { canFinish, canGoNext, initialWizard, WIZARD_STEPS, wizardReducer, type WizardWhat } from './wizard'
import { useConnectData } from '../connect/useConnectData'
import { HostConnect, isThisPcReady, MODES, PhoneConnect, TailscaleGuide, useConnectActions } from '../connect/ConnectParts'
import { Banner } from '../today/parts'

// 새 기기 연결 창 4장 (시안 dlg-system · device-step1~3 · device-wizard): 무엇을 → 어디서 → 준비할 것 → 연결.
// 세 갈래(휴대폰 · 다른 PC 보기 · 이 PC 보여 주기)가 같은 장을 쓰고, 고르기는 큰 카드. 준비할 것은 '준비했어요'를 체크해야 넘어간다.
// 다른 PC 보기는 짝짓기(PairParts) 뒤 PC 목록에 이름·색을 더하고, 꽉 찼으면(3대) 1장에서 띠로 알려 '목록에서 하나 빼고 계속'으로 고른다.
// 휴대폰·이 PC 보여 주기는 이 PC의 연결 방식·Tailscale·켜기를 거친다 (이미 켜져 준비됐으면 바로 연결 장)

const WHAT_ICON: Record<WizardWhat, ReactNode> = { phone: <SmartphoneIcon />, pc: <MonitorIcon />, host: <ShareIcon /> }
const MODE_ICON: Record<RemoteMode, ReactNode> = { tailscale: <GlobeIcon />, lan: <WifiIcon />, router: <RouterIcon /> }

export function WorkspaceWizard({ list, onClose, initialWhat }: { list: WorkspaceView[]; onClose: () => void; initialWhat?: WizardWhat }) {
  // 부모가 {열림 && <WorkspaceWizard/>}로 그려서, 닫으면 먼저 닫힘 움직임을 보인 뒤 onClose로 알린다 (29절)
  const [isOpen, setIsOpen] = useState(true)
  const { isMounted } = useExit(isOpen, EXIT_MS.dialog)
  useEffect(() => {
    if (!isMounted) onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMounted])
  const close = () => setIsOpen(false)
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent className="phone:px-0 phone:pt-0 phone:pb-0 phone:pr-0 phone:pl-0 flex max-w-[min(560px,calc(100vw-32px))] flex-col gap-0 overflow-hidden p-0">
        <WizardBody list={list} onClose={close} initialWhat={initialWhat} />
      </DialogContent>
    </Dialog>
  )
}

/** 창 안 틀: 단계 막대 · 제목 · 설명 / 스크롤 본문 / 아래 고정 버튼 줄 (업무 창 WorkDialog와 같은 여백) */
function Frame({ stepNo, title, desc, left, actions, children }: { stepNo?: number; title: string; desc?: string; left?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="phone:px-4 phone:pt-[25px] phone:pr-14 flex shrink-0 flex-col gap-1 px-6 pt-6 pr-14">
        {stepNo && (
          <div className="text-muted-foreground phone:text-base mb-2 flex flex-wrap items-center gap-1.5 text-xs leading-[18px]">
            {WIZARD_STEPS.map((s, i) => (
              <i key={s} aria-hidden className={cn('inline-block h-1.5 w-6 rounded-full', i < stepNo ? 'bg-primary' : 'bg-(--fill)')} />
            ))}
            <span className="ml-1">{t('workspace.wizard.step', { n: stepNo, total: WIZARD_STEPS.length })}</span>
          </div>
        )}
        <DialogTitle className="[word-break:keep-all]">{title}</DialogTitle>
        {desc ? <DialogDescription>{desc}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="phone:px-4 flex min-h-48 flex-col gap-3 px-6 pt-4 pb-5 text-sm">{children}</div>
      </div>
      <div className="phone:px-4 phone:pt-2 phone:pb-[max(1rem,env(safe-area-inset-bottom))] phone:[&_button]:flex-auto flex shrink-0 flex-wrap items-center gap-2 border-t border-(--line) bg-(--surface) px-6 py-4">
        {left}
        <span className="phone:hidden flex-1" />
        {actions}
      </div>
    </>
  )
}

/** 꽉 참: 해제할 PC 고르기 (가장 오래 안 쓴 PC 표시). 해제는 목록에서만 — 그 PC 사무실은 그대로 */
function FullPick({ list, onFreed, onBack }: { list: WorkspaceView[]; onFreed: () => void; onBack: () => void }) {
  const oldest = leastRecentlyUsed(list)
  const [picked, setPicked] = useState(oldest?.id ?? '')
  const [isBusy, setIsBusy] = useState(false)
  const free = async () => {
    if (!picked) return
    setIsBusy(true)
    const ok = await window.officeWorkspaces?.remove?.(picked)
    setIsBusy(false)
    if (ok) onFreed()
  }
  return (
    <Frame
      title={t('workspace.full.title', { n: WORKSPACE_MAX })}
      desc={t('workspace.full.desc')}
      left={
        <Button variant="ghost" onClick={onBack}>
          ‹ {t('workspace.wizard.back')}
        </Button>
      }
      actions={
        <Button disabled={!picked || isBusy} onClick={() => void free()}>
          {t('workspace.full.free')}
        </Button>
      }
    >
      <div role="radiogroup" aria-label={t('workspace.full.title', { n: WORKSPACE_MAX })} className="flex flex-col gap-2">
        {list.map((w) => (
          <PickCard
            key={w.id}
            isOn={picked === w.id}
            icon={<MonitorIcon style={{ color: `var(--ws-${w.color})` }} />}
            title={w.name}
            desc={`${w.id === oldest?.id ? `${t('workspace.full.oldest')} · ` : ''}${t('workspace.lastUsed', { when: fmtDate(w.lastUsedAt, { month: 'short', day: 'numeric' }) })}`}
            onClick={() => setPicked(w.id)}
          />
        ))}
      </div>
    </Frame>
  )
}

/** 큰 고르기 카드 (시안 .dlg-system-opt): 아이콘 24 · 제목 · 설명 · 고르면 파란 안쪽 테두리 + ✓ */
function PickCard({ isOn, icon, title, desc, onClick }: { isOn: boolean; icon?: ReactNode; title: string; desc?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isOn}
      onClick={onClick}
      className={cn(
        'flex min-h-12 min-w-0 items-start gap-3 rounded-(--r-in) px-4 py-3.5 text-left transition-colors [&>svg]:mt-0.5 [&>svg]:size-6 [&>svg]:shrink-0',
        isOn ? 'bg-(--sel) shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-(--surface-2) hover:bg-(--fill)',
      )}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <b className="phone:text-base block text-[15px] leading-[22px]">{title}</b>
        {desc && <span className="text-muted-foreground phone:text-base text-[13px] leading-5">{desc}</span>}
      </span>
      <span aria-hidden className="flex w-5 shrink-0 justify-center text-primary">
        {isOn && <CheckIcon className="size-5" strokeWidth={3} />}
      </span>
    </button>
  )
}

/** 앞 장에서 고른 것 요약 (시안 dl.kv '연결할 것 · 위치') */
function Summary({ rows }: { rows: [string, string][] }) {
  if (rows.length === 0) return null
  return (
    <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-[13px] leading-5 phone:text-base">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground font-semibold">{k}</dt>
          <dd className="m-0 min-w-0 [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

const Question = ({ children }: { children: ReactNode }) => <h3 className="text-base leading-6 font-bold">{children}</h3>
const Why = ({ children }: { children: ReactNode }) => <p className="text-muted-foreground phone:text-base text-xs">{children}</p>

const WHAT_TITLE: Record<WizardWhat, TKey> = { phone: 'workspace.wizard.what.phone', pc: 'workspace.wizard.what.pc', host: 'workspace.wizard.what.host' }

function WizardBody({ list, onClose, initialWhat }: { list: WorkspaceView[]; onClose: () => void; initialWhat?: WizardWhat }) {
  const [s, dispatch] = useReducer(wizardReducer, nextFreeColor(list), (c) => (initialWhat ? wizardReducer(initialWizard(c), { type: 'pickWhat', what: initialWhat }) : initialWizard(c)))
  const [isBusy, setIsBusy] = useState(false)
  const [isFullPick, setIsFullPick] = useState(false)
  /** 준비할 것 장의 '준비했어요' 체크 (갈래를 바꾸면 다시) */
  const [isPrepChecked, setIsPrepChecked] = useState(false)
  useEffect(() => setIsPrepChecked(false), [s.what])
  const { status, setStatus } = useConnectData({ isTsPolling: true })
  const actions = useConnectActions(status, setStatus)
  const stepNo = WIZARD_STEPS.indexOf(s.step) + 1
  const isReady = isThisPcReady(status)
  const isFull = s.what === 'pc' && !canAddWorkspace(list)
  // 준비물 장: '준비했어요'를 체크한 뒤 보는 동안 Tailscale이 준비되면 저절로 다음 장으로 (휴대폰·이 PC 보여 주기). 처음부터 준비돼 있었으면 그대로 둔다(뒤로 오기 가능)
  const wasReady = useRef(isReady)
  useEffect(() => {
    if (s.step === 'prep' && s.what !== 'pc' && isPrepChecked && status?.mode === 'tailscale' && isReady && !wasReady.current) dispatch({ type: 'next', isThisPcReady: true })
    wasReady.current = isReady
  }, [s.step, s.what, status?.mode, isReady, isPrepChecked])

  if (isFullPick)
    return (
      <FullPick
        list={list}
        onBack={() => setIsFullPick(false)}
        onFreed={() => {
          setIsFullPick(false)
          dispatch({ type: 'next' })
        }}
      />
    )

  const finish = async () => {
    if (!s.peerId) return
    setIsBusy(true)
    const r = await window.officeWorkspaces?.add?.({ peerId: s.peerId, name: s.name, color: s.color })
    setIsBusy(false)
    if (r?.ok) return onClose()
    dispatch({ type: 'fail', error: t(`workspace.error.${r?.code ?? 'unknown_peer'}`) })
  }
  const next = () => {
    if (s.step === 'what' && isFull) return
    // 이미 켜져 준비가 끝난 PC는 휴대폰·이 PC 보여 주기에서 방식·준비물을 건너뛴다
    if (s.step === 'what' && s.what !== 'pc' && status?.isEnabled && status.isListening && isReady) return dispatch({ type: 'skipToConnect' })
    dispatch({ type: 'next', isThisPcReady: isReady })
  }

  // 앞 장에서 고른 것 요약 (2장부터)
  const summary: [string, string][] = []
  if (s.what && stepNo >= 2) summary.push([t('v3dev.kv.what'), t(WHAT_TITLE[s.what])])
  if (stepNo >= 3) {
    if (s.what === 'pc' && s.where) summary.push([t('v3dev.kv.where'), t(`workspace.wizard.where.${s.where}`)])
    if (s.what !== 'pc' && status) summary.push([t('v3dev.kv.mode'), t(MODES.find((m) => m.mode === status.mode)?.short ?? 'connect.mode.lanShort')])
  }

  return (
    <Frame
      stepNo={stepNo}
      title={t('v3dev.wizard.title')}
      left={
        <Button variant="ghost" onClick={onClose}>
          {t('dialog.cancel')}
        </Button>
      }
      actions={
        <>
          {stepNo > 1 && (
            <Button variant="secondary" onClick={() => dispatch({ type: 'back' })}>
              ‹ {t('workspace.wizard.back')}
            </Button>
          )}
          {s.step !== 'connect' ? (
            <Button disabled={!canGoNext(s, isReady, isPrepChecked) || (s.step === 'what' && isFull)} onClick={next}>
              {t('workspace.wizard.next')} ›
            </Button>
          ) : s.what === 'pc' ? (
            <Button disabled={!canFinish(s) || isBusy} onClick={() => void finish()}>
              {t('v3dev.wizard.finish')}
            </Button>
          ) : (
            <Button onClick={onClose}>{t('workspace.wizard.done')}</Button>
          )}
        </>
      }
    >
      {s.step !== 'what' && <Summary rows={summary} />}

      {s.step === 'what' && (
        <>
          <Question>{t('v3dev.q.what')}</Question>
          <div role="radiogroup" aria-label={t('v3dev.q.what')} className="grid gap-2">
            {(['phone', 'pc', 'host'] as const).map((w) => (
              <PickCard key={w} isOn={s.what === w} icon={WHAT_ICON[w]} title={t(WHAT_TITLE[w])} desc={t(`workspace.wizard.what.${w}Desc`)} onClick={() => dispatch({ type: 'pickWhat', what: w })} />
            ))}
          </div>
          {isFull ? (
            <>
              <Banner
                tone="wait"
                title={t('v3dev.full.band', { max: WORKSPACE_MAX, n: list.length })}
                actions={
                  <Button size="sm" variant="secondary" onClick={() => setIsFullPick(true)}>
                    {t('v3dev.full.free')}
                  </Button>
                }
              />
              <Why>{t('v3dev.full.why')}</Why>
            </>
          ) : (
            <Why>{t('workspace.wizard.what.note')}</Why>
          )}
        </>
      )}

      {s.step === 'where' &&
        (s.what === 'pc' ? (
          <>
            <Question>{t('v3dev.q.wherePc')}</Question>
            <div role="radiogroup" aria-label={t('v3dev.q.wherePc')} className="grid gap-2 sm:grid-cols-2">
              {(['same', 'away'] as const).map((where) => (
                <PickCard key={where} isOn={s.where === where} icon={where === 'same' ? <WifiIcon /> : <GlobeIcon />} title={t(`workspace.wizard.where.${where}`)} desc={t(`workspace.wizard.where.${where}Desc`)} onClick={() => dispatch({ type: 'pickWhere', where })} />
              ))}
            </div>
            <Why>{t('workspace.wizard.where.unsure')}</Why>
          </>
        ) : (
          status && (
            <>
              <Question>{t('connect.step1')}</Question>
              <div role="radiogroup" aria-label={t('connect.step1')} className="grid gap-2">
                {MODES.map((m) => (
                  <PickCard key={m.mode} isOn={status.mode === m.mode} icon={MODE_ICON[m.mode]} title={t(m.label)} desc={t(m.desc)} onClick={() => void actions.changeMode(m.mode)} />
                ))}
              </div>
              <Why>{t('connect.mode.unsure')}</Why>
            </>
          )
        ))}

      {s.step === 'prep' && status && (
        <>
          <Question>{t('v3dev.q.prep')}</Question>
          <ul className="phone:text-base flex flex-col gap-1 text-sm leading-[22px]">
            <li className="flex gap-2">
              <span aria-hidden>•</span>
              {t(s.what === 'phone' ? 'v3dev.prep.phoneApp' : 'v3dev.prep.pcApp')}
            </li>
          </ul>
          {s.what !== 'pc' && status.mode === 'router' ? (
            <p className="text-muted-foreground">{t('connect.ready.routerDone', { port: status.port })}</p>
          ) : (
            <TailscaleGuide status={status} setStatus={setStatus} other={s.what === 'phone' ? 'phone' : s.what === 'host' ? 'viewer' : 'pc'} isTailscale={s.what === 'pc' ? s.where !== 'same' : status.mode === 'tailscale'} />
          )}
          <label className="phone:text-base flex min-h-12 cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input type="checkbox" className="size-5 shrink-0 accent-(--primary)" checked={isPrepChecked} onChange={(e) => setIsPrepChecked(e.target.checked)} />
            {t('v3dev.prep.ready')}
          </label>
          <Why>{!isPrepChecked ? t('v3dev.prep.why') : s.what !== 'pc' && !isReady ? t('v3dev.prep.waitPc') : ''}</Why>
        </>
      )}

      {s.step === 'connect' && s.what === 'pc' && <ConnectStep peerId={s.peerId} name={s.name} color={s.color} list={list} dispatch={dispatch} />}
      {s.step === 'connect' && s.what === 'phone' && status && <PhoneConnect status={status} setStatus={setStatus} isBusy={actions.isBusy} onTurnOn={() => void actions.turnOn()} />}
      {s.step === 'connect' && s.what === 'host' && status && <HostConnect status={status} setStatus={setStatus} isBusy={actions.isBusy} onTurnOn={() => void actions.turnOn()} />}
      {s.error && <p className="text-(--err) phone:text-base text-xs">{s.error}</p>}
    </Frame>
  )
}

/** 진행 한 줄 (시안 device-wizard '진행'): ✓ 끝 · ▶ 지금 · ○ 남음 */
function Progress({ items }: { items: { text: string; state: 'ok' | 'now' | 'todo' }[] }) {
  return (
    <ul className="phone:text-base flex flex-col gap-1.5 text-sm leading-[22px]">
      {items.map((x) => (
        <li key={x.text} className={cn('flex min-w-0 gap-2', x.state === 'todo' && 'text-muted-foreground')}>
          <span aria-hidden className={cn('w-4 shrink-0 text-center font-bold', x.state === 'ok' && 'text-(--ok)', x.state === 'now' && 'text-primary')}>
            {x.state === 'ok' ? <CheckIcon className="inline size-4" strokeWidth={3} /> : x.state === 'now' ? '▶' : '○'}
          </span>
          <span className="min-w-0">{x.text}</span>
        </li>
      ))}
    </ul>
  )
}

/** 4장: 이미 짝지은 PC에서 고르거나 코드로 새로 짝짓고, 이름·색을 정한다 */
function ConnectStep({ peerId, name, color, list, dispatch }: { peerId: string | null; name: string; color: WorkspaceColor; list: WorkspaceView[]; dispatch: React.Dispatch<Parameters<typeof wizardReducer>[1]> }) {
  const [peers, setPeers] = useState<PeerView[]>([])
  useEffect(() => void window.office.peerList().then(setPeers), [])
  const taken = new Set(list.map((w) => w.peerId))
  const choices = peers.filter((p) => !taken.has(p.id) && p.state !== 'unpaired')
  const pick = (p: PeerView) => dispatch({ type: 'paired', peerId: p.id, name: p.name })
  const handleConnected = async (id: string) => {
    const fresh = await window.office.peerList()
    setPeers(fresh)
    const p = fresh.find((x) => x.id === id)
    if (p) pick(p)
  }
  const progress = (
    <Progress
      items={[
        { text: t('v3dev.connect.step1'), state: peerId ? 'ok' : 'now' },
        { text: t('v3dev.connect.step2'), state: peerId ? 'now' : 'todo' },
      ]}
    />
  )
  if (peerId) {
    return (
      <div className="flex flex-col gap-3">
        {progress}
        <p className="text-(--ok) phone:text-base text-[13px]">{t('workspace.wizard.connect.paired')}</p>
        <label className="flex flex-col gap-1">
          <span className="phone:text-base text-xs font-semibold">{t('workspace.field.name')}</span>
          <Input value={name} onChange={(e) => dispatch({ type: 'setName', name: e.target.value })} className="max-w-xs" />
        </label>
        <ColorPicker value={color} onChange={(c) => dispatch({ type: 'setColor', color: c })} />
        <Why>{t('v3dev.connect.slots', { n: list.length + 1, max: WORKSPACE_MAX })}</Why>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {progress}
      {choices.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="phone:text-base text-xs font-semibold">{t('workspace.wizard.connect.existing')}</span>
          <div className="flex flex-wrap gap-2">
            {choices.map((p) => (
              <Button key={p.id} size="sm" variant="secondary" onClick={() => pick(p)}>
                <MonitorIcon /> {p.name}
              </Button>
            ))}
          </div>
        </div>
      )}
      <ClientPart onConnected={(id) => void handleConnected(id)} />
      <Why>{t('v3dev.connect.why')}</Why>
    </div>
  )
}

export function ColorPicker({ value, onChange }: { value: WorkspaceColor; onChange: (c: WorkspaceColor) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="phone:text-base mb-1 text-xs font-semibold">{t('workspace.field.color')}</legend>
      <div className="flex gap-2">
        {WORKSPACE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={value === c}
            aria-label={t(`workspace.color.${c}`)}
            title={t(`workspace.color.${c}`)}
            onClick={() => onChange(c)}
            className={cn('phone:size-12 flex size-10 items-center justify-center rounded-full')}
          >
            <span className={cn('block size-7 rounded-full', value === c && 'ring-2 ring-(--primary) ring-offset-2 ring-offset-(--surface)')} style={{ background: `var(--ws-${c})` }} />
          </button>
        ))}
      </div>
    </fieldset>
  )
}
