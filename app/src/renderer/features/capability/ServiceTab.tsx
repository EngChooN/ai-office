// 능력 추가 ② 서비스 연결 (대표 결정: 처음부터 10곳 전부, 시안 f2a scene2). 카드 격자 → 카드를 고르면 같은 칸에서 자세히(할 수 있는 일·권한·쓸 직원·키) → 연결.
// 구글 3종·슬랙·Figma는 설정·관리자 승인이 먼저라 '준비 방법 보기'로 필요한 것만 보여 준다(연결 버튼 없음, 백엔드도 연결을 거절). 마이크로소프트 365는 준비 중.
// 연결·끊기는 PC에서만(폰은 안내), 점검은 폰에서도. 로그인 정보는 이 컴퓨터에만 저장
import { useEffect, useState } from 'react'
import { ArrowLeftIcon, CheckIcon, ChevronRightIcon, ExternalLinkIcon, LoaderIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { SwitchTrack } from '@/components/ui/switch'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { useBackButton } from '@/mobile/backStack'
import { t, tx } from '@shared/i18n'
import { friendlyError } from '@shared/ipcError'
import { countsAsStaff } from '@shared/quickChat'
import { ErrorDetail } from '../ErrorDetail'
import { askConfirm } from '../settingsKit'
import { clockLabel } from '../work/parts'

export type ServiceView = Awaited<ReturnType<typeof window.office.serviceList>>[number]
type Fault = NonNullable<ServiceView['lastFault']>

/** 카드 머리글자 색 (시안 f2a) */
const COLOR: Record<string, string> = {
  notion: '#1F1F1F',
  github: '#24292F',
  linear: '#5E6AD2',
  gmail: '#D9534F',
  'google-drive': '#1E8E3E',
  'google-calendar': '#4A86E8',
  slack: '#8E5E9E',
  figma: '#A259FF',
  atlassian: '#2F6FDB',
  canva: '#00A3BF',
  ms365: '#D35400',
}
/** 카드 머리글자 (시안 f2a — 언어와 관계없이 영문) */
const INITIAL: Record<string, string> = { notion: 'N', github: 'G', linear: 'L', gmail: 'M', 'google-drive': 'D', 'google-calendar': 'C', slack: 'S', figma: 'F', atlassian: 'A', canva: 'C', ms365: 'M' }
/** 바로 연결되는 곳 먼저, 설정·승인이 필요한 곳, 준비 중 순 */
const ORDER = ['ready', 'needs-setup', 'needs-admin', 'unsupported-yet']
const FAULT_KEY: Record<Fault, string> = {
  'login-expired': 'service.fault.loginExpired',
  permission: 'service.fault.permission',
  server: 'service.fault.server',
  network: 'service.fault.network',
  'bad-url': 'service.fault.badUrl',
  'bad-method': 'service.fault.badMethod',
  'rate-limit': 'service.fault.rateLimit',
}
const REQ_KEY: Record<string, string> = { 'google-cloud-setup': 'service.req.googleCloud', 'slack-app': 'service.req.slackApp', 'admin-approval': 'service.req.adminApproval' }
const STATUS_KEY: Record<string, string> = { 'needs-setup': 'service.status.needsSetup', 'needs-admin': 'service.status.needsAdmin', 'unsupported-yet': 'service.status.unsupportedYet' }

const nameOf = (v: ServiceView) => tx(v.def.nameKey, v.def.id)
const faultText = (v: ServiceView, f: Fault) => tx(FAULT_KEY[f], f, { service: nameOf(v) })
const isBroken = (v: ServiceView) => v.state === 'needs-login' || v.state === 'error'

/** 서비스 카드 목록 (매뉴얼·지식 › 서비스 탭). onAdvanced = '목록에 없는 서비스 직접 연결(고급)' — 서비스 탭이 연결 관리 창을 연다 */
export function ServiceTab({ focusId, onAdvanced }: { focusId?: string; onAdvanced?: () => void }) {
  const [list, setList] = useState<ServiceView[] | null>(null)
  const [isLoadFailed, setIsLoadFailed] = useState(false)
  const [openId, setOpenId] = useState<string | null>(focusId ?? null)
  const load = async () => {
    setIsLoadFailed(false)
    try {
      setList(await window.office.serviceList())
    } catch {
      setIsLoadFailed(true)
    }
  }
  useEffect(() => {
    void load()
  }, [])

  if (isLoadFailed)
    return (
      <div className="flex flex-col items-start gap-3 py-6">
        <p className="m-0 text-sm text-(--err) phone:text-base">{t('capa.svc.failed')}</p>
        <Button variant="secondary" onClick={() => void load()}>
          {t('capa.retry')}
        </Button>
      </div>
    )
  if (!list) return <LoaderIcon aria-label="…" className="text-muted-foreground mx-auto my-10 size-6 animate-spin" />
  const open = openId ? list.find((v) => v.def.id === openId) : undefined
  if (open) return <ServiceDetail view={open} onBack={() => setOpenId(null)} onList={setList} />

  const sorted = [...list].sort((a, b) => ORDER.indexOf(a.def.status) - ORDER.indexOf(b.def.status))
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground m-0 text-sm phone:text-base">{t('capa.svc.lead')}</p>
      <div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-2 phone:grid-cols-1">
        {sorted.map((v) => (
          <ServiceCard key={v.def.id} view={v} onOpen={() => setOpenId(v.def.id)} onList={setList} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
        {!IS_REMOTE_SCREEN && onAdvanced && (
          <button
            type="button"
            onClick={onAdvanced}
            className="focus-ring hit-44 relative inline-flex items-center gap-0.5 rounded-full text-sm font-semibold text-primary phone:text-base"
          >
            {t('capa.svc.advanced')}
            <ChevronRightIcon className="size-4" />
          </button>
        )}
        <span className="text-muted-foreground ml-auto text-[13px] phone:ml-0 phone:text-[15px]">{t('capa.svc.foot')}</span>
      </div>
    </div>
  )
}

function ServiceMark({ view, size = 44 }: { view: ServiceView; size?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center font-bold text-white" style={{ width: size, height: size, borderRadius: Math.round(size * 0.27), background: COLOR[view.def.id] ?? '#5C6678', fontSize: Math.round(size * 0.42) }}>
      {INITIAL[view.def.id] ?? view.def.id.slice(0, 1).toUpperCase()}
    </span>
  )
}

/** 상태 꼬리표: 연결됨(초록) · 다시 로그인·문제(빨강) · 설정 필요·승인 필요·준비 중·연결 안 됨(회색) */
function StateChip({ view }: { view: ServiceView }) {
  const base = 'inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-semibold phone:h-7 phone:text-[13px]'
  if (view.state === 'connected')
    return (
      <span className={cn(base, 'bg-(--ok-bg) text-(--ok)')}>
        <CheckIcon className="size-3.5" strokeWidth={3} />
        {t('service.state.connected')}
      </span>
    )
  if (isBroken(view)) return <span className={cn(base, 'bg-(--err-bg) text-(--err)')}>{t(view.state === 'needs-login' ? 'service.state.needsLogin' : 'service.state.error')}</span>
  return <span className={cn(base, 'text-muted-foreground bg-(--fill)')}>{view.def.status !== 'ready' ? tx(STATUS_KEY[view.def.status], '') : t('service.state.disconnected')}</span>
}

function ServiceCard({ view, onOpen, onList }: { view: ServiceView; onOpen: () => void; onList: (l: ServiceView[]) => void }) {
  const [note, setNote] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const isWaitingList = view.def.status !== 'ready'
  const check = async () => {
    setIsChecking(true)
    setNote('')
    try {
      const r = await window.office.serviceCheck(view.def.id)
      setNote(r.ok ? t('capa.svc.checkOk', { time: clockLabel(r.checkedAt) }) : faultText(view, r.fault as Fault))
      onList(await window.office.serviceList())
    } catch {
      setNote(t('capa.svc.failed'))
    } finally {
      setIsChecking(false)
    }
  }
  return (
    <div className={cn('flex min-w-0 flex-col gap-3 rounded-(--r-card) bg-(--surface-2) p-4', (isBroken(view) || view.manualToolBlocked) && 'shadow-[inset_0_0_0_1.5px_var(--err)]')}>
      <div className="flex min-w-0 items-center gap-3">
        <ServiceMark view={view} />
        <div className="flex min-w-0 flex-col items-start gap-1">
          <b className="text-base leading-6 font-semibold phone:text-[17px]">{nameOf(view)}</b>
          <StateChip view={view} />
        </div>
      </div>
      <p className={cn('m-0 text-sm leading-5 [word-break:keep-all] phone:text-[15px] phone:leading-[22px]', isWaitingList ? 'text-muted-foreground' : '')}>
        {view.def.capabilities.map((k) => tx(k, '')).join(' · ')}
      </p>
      {view.state === 'connected' && view.lastFault && <p className="m-0 text-[13px] font-semibold text-(--err) phone:text-[15px]">{faultText(view, view.lastFault)}</p>}
      {view.manualToolBlocked && <ManualBlockedNote view={view} />}
      {view.gptExcludedStaff.length > 0 && <GptExcludedNote ids={view.gptExcludedStaff} hasEditButton={view.state === 'connected'} />}
      {note && <p className="m-0 text-[13px] font-semibold phone:text-[15px]">{note}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {view.state === 'connected' ? (
          <>
            <Button variant="secondary" className="text-primary" disabled={isChecking} onClick={() => void check()}>
              {isChecking && <LoaderIcon className="animate-spin" />}
              {t('capa.svc.check')}
            </Button>
            <Button variant="ghost" className="text-primary" onClick={onOpen}>
              {t('capa.svc.edit')}
            </Button>
          </>
        ) : isBroken(view) ? (
          <Button onClick={onOpen}>{t('fault.btn.relogin')}</Button>
        ) : view.def.status === 'ready' ? (
          <Button onClick={onOpen}>{view.manualToolBlocked ? t('capa.svc.switchConnect') : view.def.auth === 'token' ? t('capa.svc.connect') : t('capa.svc.loginConnect')}</Button>
        ) : view.def.status !== 'unsupported-yet' ? (
          <Button variant="secondary" className="text-primary" onClick={onOpen}>
            {t('capa.svc.setupHow')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function ServiceDetail({ view, onBack, onList }: { view: ServiceView; onBack: () => void; onList: (l: ServiceView[]) => void }) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && countsAsStaff(x))))
  const name = nameOf(view)
  const isConnected = view.state === 'connected'
  const [scope, setScope] = useState<'all' | string[]>(view.scope)
  const [confirmBeforeWrite, setConfirmBeforeWrite] = useState(isConnected ? view.confirmBeforeWrite : true)
  const [readOnly, setReadOnly] = useState(view.readOnly)
  const [token, setToken] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [note, setNote] = useState<{ text: string; tone?: 'err' | 'ok'; raw?: string } | null>(null)
  const [loginUrl, setLoginUrl] = useState<string | null>(null)
  const [requires, setRequires] = useState<string[]>(view.def.requires ?? [])
  const needsToken = view.def.auth === 'token' && !view.tokenSaved
  // '항상 물어보기'가 켜진 서비스는 GPT 직원이 받지 못한다 — 고를 수 없게 막고 이유를 보여 준다 (백엔드 R4 gptExcludedStaff와 같은 규칙: confirmBeforeWrite && provider==='codex')
  const isCodexBlocked = view.def.writes && confirmBeforeWrite
  const codexStaff = staff.filter((x) => x.provider === 'codex')
  const [removedNames, setRemovedNames] = useState('')
  const isSetupNeeded = view.def.status !== 'ready'
  // 설정·승인이 먼저인 서비스는 백엔드가 연결을 거절한다 — 준비 안내만 보이고 쓸 직원·연결 버튼은 감춘다 (이미 연결된 것은 설정을 바꿀 수 있게 둔다)
  const canConnect = !isSetupNeeded || isConnected
  const picked = scope === 'all' ? [] : scope
  const missing = scope !== 'all' && picked.length === 0 ? t('capa.svc.pickStaff') : needsToken && !token.trim() ? t('capa.svc.keyNeeded') : ''

  const namesOf = (ids: string[]) => ids.map((id) => staff.find((x) => x.id === id)?.name ?? id).join(', ')
  const backRef = useBackButton(onBack)
  const connect = async () => {
    if (missing) return setNote({ text: missing, tone: 'err' })
    setIsBusy(true)
    setNote(null)
    try {
      const r = await window.office.serviceConnect({ id: view.def.id, ...(token.trim() ? { token: token.trim() } : {}), scope, confirmBeforeWrite, ...(view.def.readOnlyUrl ? { readOnly } : {}) })
      if (!r.ok) {
        setRequires(r.requires)
        setNote({ text: tx(STATUS_KEY[r.reason], ''), tone: 'err' })
      } else if ('needsBrowserLogin' in r && r.needsBrowserLogin) {
        setLoginUrl(r.url)
        if (r.gptExcludedStaff.length) setRemovedNames('')
        window.open(r.url)
        setNote({ text: t('capa.svc.browserLogin', { service: name }) })
      } else {
        showToast({ kind: 'ok', title: t('capa.svc.connected', { service: name }), ...(r.gptExcludedStaff.length ? { desc: t('capa.svc.gptExcluded', { names: namesOf(r.gptExcludedStaff) }) } : {}) })
        onList(await window.office.serviceList())
        onBack()
        return
      }
      onList(await window.office.serviceList())
    } catch (e) {
      // 보관함 오류 등은 백엔드가 쉬운 문장으로 보낸다
      const { text, raw } = friendlyError(e, t('capa.svc.failed'))
      setNote({ text, tone: 'err', raw })
    } finally {
      setIsBusy(false)
    }
  }
  const check = async () => {
    setIsBusy(true)
    try {
      const r = await window.office.serviceCheck(view.def.id)
      setNote(r.ok ? { text: t('capa.svc.checkOk', { time: clockLabel(r.checkedAt) }), tone: 'ok' } : { text: faultText(view, r.fault as Fault), tone: 'err' })
      onList(await window.office.serviceList())
    } catch {
      setNote({ text: t('capa.svc.failed'), tone: 'err' })
    } finally {
      setIsBusy(false)
    }
  }
  const disconnect = async () => {
    if (!(await askConfirm({ title: t('capa.svc.disconnectConfirm', { service: name }), desc: t('capa.svc.disconnectDesc'), confirmLabel: t('capa.svc.disconnect'), isDanger: true }))) return
    try {
      onList(await window.office.serviceDisconnect(view.def.id))
      showToast({ kind: 'ok', title: t('capa.svc.disconnected', { service: name }) })
      onBack()
    } catch {
      setNote({ text: t('capa.svc.failed'), tone: 'err' })
    }
  }

  // 물어보기를 켜면 이미 고른 GPT 직원은 빠지고, 빠진 이름을 알려 준다
  const toggleConfirm = () => {
    const next = !confirmBeforeWrite
    setConfirmBeforeWrite(next)
    if (!next || !view.def.writes) return setRemovedNames('')
    if (scope === 'all') return
    const removed = codexStaff.filter((x) => scope.includes(x.id))
    if (removed.length) setScope(scope.filter((id) => !removed.some((x) => x.id === id)))
    setRemovedNames(removed.map((x) => x.name).join(', '))
  }
  const label = 'text-sm leading-5 font-semibold phone:text-base phone:leading-6'
  const toggleStaff = (id: string) => setScope(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
  return (
    <div className="flex flex-col gap-5">
      <div className="flex min-w-0 items-center gap-3">
        <Button ref={backRef} variant="ghost" size="icon" aria-label={t('capa.back')} onClick={onBack} className="-ml-2 shrink-0">
          <ArrowLeftIcon />
        </Button>
        <ServiceMark view={view} size={48} />
        <div className="flex min-w-0 flex-col items-start gap-1">
          <b className="text-lg leading-6 font-semibold">{name}</b>
          <StateChip view={view} />
        </div>
      </div>
      <p className="m-0 text-sm leading-5 phone:text-base phone:leading-6">{tx(view.def.easyKey, '')}</p>
      {view.manualToolBlocked && <ManualBlockedNote view={view} />}

      <div className="flex flex-col gap-2">
        <span className={label}>{t('capa.svc.canDo')}</span>
        <div className="flex flex-wrap gap-2">
          {view.def.capabilities.map((k) => (
            <span key={k} className="inline-flex min-h-8 items-center rounded-full bg-(--fill) px-3 text-[13px] font-semibold phone:min-h-10 phone:text-[15px]">
              {tx(k, '')}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className={label}>
          {t('capa.svc.perm')} · <span className={view.def.writes ? 'text-(--wait-text,var(--err))' : 'text-(--ok)'}>{t(view.def.writes ? 'service.perm.write' : 'service.perm.read')}</span>
        </span>
        <p className="text-muted-foreground m-0 text-sm leading-5 phone:text-base phone:leading-6">{tx(view.def.permKey, '')}</p>
      </div>

      {(isSetupNeeded || requires.length > 0) && (
        <div className="flex flex-col gap-2 rounded-(--r-in) bg-(--fill) p-4">
          <span className={label}>{t('capa.svc.needs')}</span>
          {requires.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {requires.map((r) => (
                <span key={r} className="inline-flex h-7 items-center rounded-full bg-(--surface) px-3 text-[13px] font-semibold phone:text-[15px]">
                  {tx(REQ_KEY[r], r)}
                </span>
              ))}
            </div>
          )}
          {view.def.setupKey && <p className="m-0 text-sm leading-5 whitespace-pre-line phone:text-base phone:leading-6">{tx(view.def.setupKey, '')}</p>}
        </div>
      )}

      {canConnect && (
        <>
          <div className="flex flex-col gap-2">
            <span className={label}>{t('capa.svc.who')}</span>
            <div role="radiogroup" aria-label={t('capa.svc.who')} className="flex flex-wrap gap-2">
              <Chip role="radio" aria-checked={scope === 'all'} selected={scope === 'all'} onClick={() => setScope('all')}>
                {t('capa.svc.whoAll')}
              </Chip>
              <Chip role="radio" aria-checked={scope !== 'all'} selected={scope !== 'all'} onClick={() => setScope(picked)}>
                {t('capa.svc.whoPick')}
              </Chip>
            </div>
            {scope !== 'all' && (
              <div className="flex flex-wrap gap-2">
                {staff.map((s) => (
                  <Chip key={s.id} selected={picked.includes(s.id)} disabled={isCodexBlocked && s.provider === 'codex'} onClick={() => toggleStaff(s.id)} className="font-medium">
                    {picked.includes(s.id) && <CheckIcon />}
                    {s.name}
                    {isCodexBlocked && s.provider === 'codex' && <span className="text-xs font-semibold phone:text-[13px]">· {t('capa.svc.gptChip')}</span>}
                  </Chip>
                ))}
              </div>
            )}
            {isCodexBlocked && codexStaff.length > 0 && (
              <p className="text-muted-foreground m-0 text-[13px] leading-5 phone:text-[15px] phone:leading-[22px]">
                {scope === 'all' ? t('capa.svc.gptAllNote', { names: codexStaff.map((x) => x.name).join(', ') }) : t('capa.svc.gptExcluded', { names: codexStaff.map((x) => x.name).join(', ') })}
              </p>
            )}
            {removedNames && <p role="status" className="m-0 text-[13px] leading-5 font-semibold phone:text-[15px] phone:leading-[22px]">{t('capa.svc.gptRemoved', { names: removedNames })}</p>}
          </div>
          {(view.def.writes || view.def.readOnlyUrl) && (
            <div className="flex flex-col">
              {view.def.writes && <ToggleRow on={confirmBeforeWrite} onToggle={toggleConfirm} text={t('service.confirmWrite')} />}
              {view.def.readOnlyUrl && <ToggleRow on={readOnly} onToggle={() => setReadOnly(!readOnly)} text={t('capa.svc.readOnly')} />}
            </div>
          )}
          {view.def.auth === 'token' && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="svc-key" className={label}>
                {t('capa.svc.key')}
              </label>
              <div className="flex min-w-0 gap-2">
                <Input id="svc-key" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder={t('capa.svc.keyPh')} className="min-w-0 flex-1" />
                {view.def.keyHelpUrl && (
                  <Button variant="secondary" className="shrink-0 text-primary" onClick={() => window.open(view.def.keyHelpUrl)}>
                    <ExternalLinkIcon />
                    <span className="phone:sr-only">{t('capa.svc.keyHelp')}</span>
                  </Button>
                )}
              </div>
              {view.tokenSaved && <span className="text-muted-foreground text-[13px] phone:text-[15px]">{t('capa.svc.keySaved')}</span>}
            </div>
          )}
        </>
      )}

      {note && (
        <>
          <p role={note.tone === 'err' ? 'alert' : 'status'} className={cn('m-0 text-sm font-semibold phone:text-base', note.tone === 'err' && 'text-(--err)', note.tone === 'ok' && 'text-(--ok)')}>
            {note.text}
          </p>
          <ErrorDetail raw={note.raw} />
        </>
      )}
      {IS_REMOTE_SCREEN && <p className="text-muted-foreground m-0 text-sm phone:text-base">{t('capa.pcOnly')}</p>}

      {canConnect && (
        <div className="flex flex-wrap items-center gap-2 border-t border-(--line) pt-4">
          {isConnected && !IS_REMOTE_SCREEN && (
            <Button variant="ghost" className="text-(--err)" onClick={() => void disconnect()}>
              {t('capa.svc.disconnect')}
            </Button>
          )}
          <span className="flex-1" />
          {(isConnected || loginUrl) && (
            <Button variant="secondary" className="text-primary" disabled={isBusy} onClick={() => void check()}>
              {t('capa.svc.check')}
            </Button>
          )}
          {loginUrl && (
            <Button variant="secondary" className="text-primary" onClick={() => window.open(loginUrl)}>
              <ExternalLinkIcon />
              {t('capa.svc.openLogin')}
            </Button>
          )}
          {!loginUrl && (
            <Button disabled={isBusy || IS_REMOTE_SCREEN} aria-disabled={Boolean(missing)} className={cn(missing && 'opacity-50')} onClick={() => void connect()}>
              {isBusy && <LoaderIcon className="animate-spin" />}
              {isConnected ? t('capa.svc.save') : view.manualToolBlocked ? t('capa.svc.switchConnect') : isBroken(view) ? t('fault.btn.relogin') : view.def.auth === 'token' ? t('capa.svc.connect') : t('capa.svc.loginConnect')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function ToggleRow({ on, onToggle, text }: { on: boolean; onToggle: () => void; text: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="focus-ring flex min-h-11 items-center gap-3 rounded-(--r-in) text-left phone:min-h-12">
      <span className="min-w-0 flex-1 text-sm phone:text-base">{text}</span>
      <SwitchTrack checked={on} />
    </button>
  )
}

/** 백엔드가 알려 준 '이 서비스를 못 받는 GPT 직원' 안내 (카드) — [설정 바꾸기]가 보이면 거기서 끄라고 알려 준다 */
function GptExcludedNote({ ids, hasEditButton }: { ids: string[]; hasEditButton: boolean }) {
  const names = useOffice(useShallow((s) => ids.map((id) => s.staff.find((x) => x.id === id)?.name ?? id)))
  return <p className="text-muted-foreground m-0 text-[13px] leading-5 phone:text-[15px] phone:leading-[22px]">{t(hasEditButton ? 'capa.svc.gptExcludedCard' : 'capa.svc.gptExcluded', { names: names.join(', ') })}</p>
}

/** 같은 이름 도구를 직접 추가해 둔 채 서비스 연결 기록이 없으면 그 도구는 막혀 있다 (백엔드 R5 manualToolBlocked) — 서비스 연결로 바꾸면 사라진다 */
function ManualBlockedNote({ view }: { view: ServiceView }) {
  return (
    <p role="note" className="m-0 rounded-(--r-in) bg-(--err-bg) px-3 py-2 text-[13px] leading-5 font-semibold text-(--err) phone:text-[15px] phone:leading-[22px]">
      {t('capa.svc.manualBlocked', { service: nameOf(view) })}
    </p>
  )
}
