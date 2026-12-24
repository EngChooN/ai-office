import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2Icon, CircleAlertIcon, Loader2Icon, LogInIcon, RefreshCwIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { countsAsStaff } from '@shared/quickChat'
import type { AiProvider, ProvidersStatus, ProviderStatus } from '@shared/types'
import { t, type TKey } from '@shared/i18n'
import { ipcErrorText } from '@shared/ipcError'
import { isProviderStale, providerCardAction } from '@/lib/providerRecheck'
import { createLatestRequest } from '@/lib/latestRequest'
import { useOffice } from '@/store'
import { SetFoot, SetRow, useSaveSetting, type RowIconDef } from './settingsKit'
import { ErrorDetail } from './ErrorDetail'

// 공급자(Claude·Codex) 설치·로그인 상태 — 카드(ProviderCards)는 첫 실행 온보딩 로그인 단계, 줄(ProviderBadges·ProviderAccountRows·InternalAiRow)은 설정 화면이 쓴다

export const PROVIDERS: AiProvider[] = ['claude', 'codex']
/** 설정 화면 'AI 공급자' 칸 — 안내 띠가 여기로 스크롤한다 */
export const PROVIDER_SECTION_ID = 'settings-providers'
export const PROVIDER_NAME: Record<AiProvider, string> = { claude: 'Claude', codex: 'Codex' }
const STATE_KEY: Record<ProviderStatus['state'], TKey> = { missing: 'provider.state.missing', broken: 'provider.state.broken', loggedOut: 'provider.state.loggedOut', ready: 'provider.state.ready', unknown: 'provider.state.unknown' }
const DESC_KEY: Record<AiProvider, Record<ProviderStatus['state'], TKey>> = {
  claude: { missing: 'provider.claude.missing', broken: 'provider.claude.broken', loggedOut: 'provider.claude.loggedOut', ready: 'provider.claude.ready', unknown: 'provider.claude.unknown' },
  codex: { missing: 'provider.codex.missing', broken: 'provider.codex.broken', loggedOut: 'provider.codex.loggedOut', ready: 'provider.codex.ready', unknown: 'provider.codex.unknown' },
}

/** 두 공급자 상태를 함께 조회한다 (Codex는 잠깐 실행해 묻기 때문에 몇 초 걸릴 수 있다) */
// 마지막 조회 결과는 화면끼리 함께 쓴다 — 고용 창·프로필을 열 때마다 Codex를 다시 띄우지 않게 (30분 지나면 새로)
let cached: { status: ProvidersStatus; at: number } | null = null
// 한 화면에 여럿(설정의 '지금 상태'·AI 계정 배지·상세·비서 AI 고르기)이 있어도 묻기는 한 번, 새 결과는 모두에게
let inflight: Promise<ProvidersStatus> | null = null
const statusListeners = new Set<(s: ProvidersStatus) => void>()
const fetchShared = () => (inflight ??= window.office.providerStatus().finally(() => (inflight = null)))

export function useProviders(isEnabled = true) {
  const [status, setStatus] = useState<ProvidersStatus | null>(() => cached?.status ?? null)
  const [isChecking, setIsChecking] = useState(false)
  const lastCheckedAt = useRef(cached?.at ?? 0)
  // 겹친 조회는 마지막에 보낸 것의 응답만 쓴다 (먼저 보낸 느린 응답이 최신 결과를 덮지 않게)
  const requests = useRef(createLatestRequest()).current
  /** isSilent: 주기적으로 다시 볼 때 — 확인 중 표시·버튼 막기 없이, 이미 묻는 중이면 건너뛴다 */
  const check = useCallback(
    async ({ isSilent = false }: { isSilent?: boolean } = {}) => {
      if (isSilent && requests.isPending) return
      if (!isSilent) setIsChecking(true)
      try {
        const { value: s, isLatest } = await requests.run(fetchShared)
        if (!isLatest) return
        cached = { status: s, at: Date.now() }
        for (const fn of statusListeners) fn(s)
      } finally {
        // 다른 요청이 아직 묻는 중이면 확인 중 표시를 그대로 둔다
        if (!requests.isPending) setIsChecking(false)
      }
    },
    [requests],
  )
  useEffect(() => {
    const onStatus = (s: ProvidersStatus) => {
      lastCheckedAt.current = cached?.at ?? Date.now()
      setStatus(s)
    }
    statusListeners.add(onStatus)
    return () => void statusListeners.delete(onStatus)
  }, [])
  useEffect(() => {
    if (isEnabled && (!status || isProviderStale(lastCheckedAt.current, Date.now()))) void check()
  }, [isEnabled, status, check])
  // 창으로 돌아왔을 때 마지막 조회 후 30분이 지났으면 조용히 다시 본다
  useEffect(() => {
    if (!isEnabled) return
    const onFocus = () => {
      if (!requests.isPending && isProviderStale(lastCheckedAt.current, Date.now())) void check()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [isEnabled, check, requests])
  return { status, isChecking, check }
}

/** 계정 · 플랜 한 줄 (플랜을 모르면 계정만) */
function accountLine(s: ProviderStatus) {
  const plan = s.plan ? s.plan.charAt(0).toUpperCase() + s.plan.slice(1) : ''
  return [s.account, plan].filter(Boolean).join(' · ')
}

/** Codex 로그인: 브라우저가 열리고 인증이 끝나면 상태를 다시 조회한다 */
function CodexLogin({ disabled, onDone }: { disabled: boolean; onDone?: () => void }) {
  const [isWaiting, setIsWaiting] = useState(false)
  const [error, setError] = useState('')
  const start = async () => {
    setIsWaiting(true)
    setError('')
    try {
      setError(await window.office.openCodexLogin())
    } catch (e) {
      setError(ipcErrorText(e, String(e)))
    } finally {
      setIsWaiting(false)
      onDone?.()
    }
  }
  return (
    <div className="flex flex-col gap-1">
      <Button size="sm" variant="outline" className="w-fit" onClick={() => void start()} disabled={disabled || isWaiting}>
        {isWaiting ? <Loader2Icon className="animate-spin" /> : <LogInIcon />} {t(isWaiting ? 'provider.codex.loginWaiting' : 'provider.codex.login')}
      </Button>
      {error && <span className="text-status-waiting text-[11px]">{t('provider.codex.loginFailed')} <ErrorDetail raw={error} /></span>}
    </div>
  )
}

export function ProviderCard({ provider, status, isChecking, onRecheck, children }: { provider: AiProvider; status: ProviderStatus | null; isChecking: boolean; onRecheck?: () => void; children?: React.ReactNode }) {
  const state = status?.state
  const isReady = state === 'ready'
  const action = providerCardAction(provider, state)
  return (
    <div className={cn('bg-card flex min-w-0 flex-col gap-2 rounded-xl border p-4 text-sm', state && !isReady && 'border-status-waiting/60')}>
      <div className="flex items-center gap-2">
        <span className="font-semibold">{PROVIDER_NAME[provider]}</span>
        <span className={cn('ml-auto flex items-center gap-1 text-xs', isReady ? 'text-status-working' : state ? 'text-status-waiting' : 'text-muted-foreground')}>
          {!status ? <Loader2Icon className="size-3.5 animate-spin" /> : isReady ? <CheckCircle2Icon className="size-3.5" /> : <CircleAlertIcon className="size-3.5" />}
          {status ? t(STATE_KEY[status.state]) : t('provider.state.checking')}
        </span>
      </div>
      {status && (
        <>
          <span className="text-muted-foreground text-xs">{t(DESC_KEY[provider][status.state])}</span>
          {isReady && accountLine(status) && <span className="truncate text-xs">{accountLine(status)}</span>}
        </>
      )}
      {children}
      {action === 'claudeLogin' && (
        <Button size="sm" className="w-fit" onClick={() => void window.office.openClaudeLogin()} disabled={isChecking}>
          <LogInIcon /> {t('onboarding.login.open')}
        </Button>
      )}
      {/* 로그인이 끝나면(성공·실패 모두) 상태를 다시 본다 */}
      {action === 'codexLogin' && <CodexLogin disabled={isChecking} onDone={onRecheck} />}
      {action === 'recheck' && onRecheck && <RecheckButton isChecking={isChecking} onCheck={onRecheck} />}
    </div>
  )
}

/** 두 카드를 나란히 */
export function ProviderCards({ status, isChecking, onRecheck, claudeExtra }: { status: ProvidersStatus | null; isChecking: boolean; onRecheck?: () => void; claudeExtra?: React.ReactNode }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {PROVIDERS.map((p) => (
        <ProviderCard key={p} provider={p} status={status?.[p] ?? null} isChecking={isChecking} onRecheck={onRecheck}>
          {p === 'claude' && status?.claude.state === 'loggedOut' && claudeExtra}
        </ProviderCard>
      ))}
    </div>
  )
}

export function RecheckButton({ isChecking, onCheck }: { isChecking: boolean; onCheck: () => void }) {
  return (
    <Button size="sm" variant="outline" className="w-fit" onClick={onCheck} disabled={isChecking}>
      <RefreshCwIcon className={cn(isChecking && 'animate-spin')} /> {t('onboarding.login.recheck')}
    </Button>
  )
}

/** 화면에 보이는 쉬운 이름 — Codex는 'GPT'로 (시안 settings · AI 계정) */
const PLAIN_NAME: Record<AiProvider, string> = { claude: 'Claude', codex: 'GPT' }
const BADGE: Record<ProviderStatus['state'], { tone: 'ok' | 'err' | 'neutral'; key: TKey }> = {
  ready: { tone: 'ok', key: 'v3set.ai.badge.ready' },
  loggedOut: { tone: 'err', key: 'v3set.ai.badge.loggedOut' },
  missing: { tone: 'err', key: 'v3set.ai.badge.missing' },
  broken: { tone: 'err', key: 'v3set.ai.badge.broken' },
  unknown: { tone: 'neutral', key: 'v3set.ai.badge.unknown' },
}

/** AI 계정 한 줄: 이름 · 상태(사용 중인 직원 수 또는 할 일) · 배지 · 로그인/다시 확인 */
function ProviderRow({ provider, status, isChecking, onRecheck }: { provider: AiProvider; status: ProviderStatus | null; isChecking: boolean; onRecheck: () => void }) {
  const used = useOffice((s) => s.staff.filter((m) => m.provider === provider && m.kind === 'hired' && countsAsStaff(m)).length)
  const state = status?.state
  const action = providerCardAction(provider, state)
  const desc = !status
    ? t('v3set.ai.checkingDesc')
    : state === 'ready'
      ? [used > 0 ? t('v3set.ai.usedBy', { n: used }) : t(DESC_KEY[provider].ready), accountLine(status)].filter(Boolean).join(' · ')
      : t(DESC_KEY[provider][status.state])
  const badge = state ? BADGE[state] : null
  return (
    <SetRow label={PLAIN_NAME[provider]} desc={desc}>
      {badge ? (
        <Badge variant={badge.tone} className="phone:h-auto phone:min-h-7 phone:text-base phone:whitespace-normal">
          {t(badge.key)}
        </Badge>
      ) : (
        <Badge variant="info" className="phone:h-auto phone:min-h-7 phone:text-base">
          <Loader2Icon className="animate-spin motion-reduce:animate-none" /> {t('v3set.ai.badge.checking')}
        </Badge>
      )}
      {action === 'claudeLogin' && (
        <Button size="sm" onClick={() => void window.office.openClaudeLogin()} disabled={isChecking}>
          <LogInIcon /> {t('onboarding.login.open')}
        </Button>
      )}
      {action === 'codexLogin' && <CodexLogin disabled={isChecking} onDone={onRecheck} />}
      {action === 'recheck' && <RecheckButton isChecking={isChecking} onCheck={onRecheck} />}
    </SetRow>
  )
}

/** 설정 'AI 계정' 줄 오른쪽 배지: 준비된 쪽은 '✓ Claude', 아니면 'GPT 확인 필요' (시안 E) */
export function ProviderBadges() {
  const { status } = useProviders()
  if (!status) return <Loader2Icon aria-label={t('v3set.ai.badge.checking')} className="size-4 animate-spin motion-reduce:animate-none" />
  return (
    <>
      {PROVIDERS.map((p) => {
        const isReady = status[p].state === 'ready'
        return (
          <Badge key={p} variant={isReady ? 'ok' : status[p].state === 'unknown' ? 'neutral' : 'err'} className="phone:h-auto phone:min-h-7 phone:text-[13px]">
            {t(isReady ? 'v3set.e.aiReady' : 'v3set.e.aiNeedsCheck', { name: PLAIN_NAME[p] })}
          </Badge>
        )
      })}
    </>
  )
}

/** 설정 'AI 계정' 줄을 펼친 상세: 공급자 줄 + 다시 확인 (로그인 창을 연 뒤엔 창으로 돌아올 때마다 다시 본다) */
export function ProviderAccountRows() {
  const { status, isChecking, check } = useProviders()
  const isLoginWaiting = status?.claude.state === 'loggedOut' || status?.codex.state === 'loggedOut'
  useEffect(() => {
    if (!isLoginWaiting) return
    const onFocus = () => void check()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [isLoginWaiting, check])
  return (
    <>
      {PROVIDERS.map((p) => (
        <ProviderRow key={p} provider={p} status={status?.[p] ?? null} isChecking={isChecking} onRecheck={() => void check()} />
      ))}
      <SetFoot>
        <RecheckButton isChecking={isChecking} onCheck={() => void check()} />
      </SetFoot>
    </>
  )
}

/** 고급 › 비서·요약에 쓸 AI — 준비 안 된 쪽은 못 누른다 ('auto'는 Claude로 보인다. main도 Claude 우선) */
export function InternalAiRow({ id, icon }: { id?: string; icon?: RowIconDef }) {
  const internalAi = useOffice((s) => s.settings.internalAi)
  const { status } = useProviders()
  const save = useSaveSetting()
  const selected: AiProvider = internalAi === 'codex' ? 'codex' : 'claude'
  // main(aiSelect)과 같은 기준: Claude는 '확인 못 함'도 쓸 수 있는 것으로 본다
  const isUsable = (p: AiProvider) => (status ? status[p].state === 'ready' || (p === 'claude' && status[p].state === 'unknown') : p === 'claude')
  return (
    <SetRow id={id} rowKey="internalAi" icon={icon} label={t('v3set.internalAi.label')} desc={t('v3set.internalAi.hint')}>
      {/* 시안 settings cat-ai: 펼침 상자(.settings-sel). 준비 안 된 쪽은 고를 수 없게 */}
      <NativeSelect aria-label={t('v3set.internalAi.label')} value={selected} onChange={(e) => save('internalAi', { internalAi: e.target.value as AiProvider })} className="min-w-[180px]">
        {PROVIDERS.map((p) => (
          <option key={p} value={p} disabled={selected !== p && !isUsable(p)}>
            {p === 'claude' ? t('v3set.internalAi.recommended', { name: PLAIN_NAME[p] }) : PLAIN_NAME[p]}
          </option>
        ))}
      </NativeSelect>
    </SetRow>
  )
}
