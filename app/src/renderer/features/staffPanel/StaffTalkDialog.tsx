// 직원 설정을 말로 바꾸기: 적기 → 바뀌는 것(지금 → 바뀐 뒤, 조심할 점) 확인 → 바꾸기. 바꾸는 일은 기존 updateStaff·changeEngine이 한다
import { useEffect, useRef, useState } from 'react'
import { Loader2Icon, RotateCwIcon, SparklesIcon, TriangleAlertIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { ENGINE_NAME } from '@shared/engineModel'
import { t, type TKey } from '@shared/i18n'
import { claudeModelLabel, codexModelName } from '@shared/modelNames'
import { withRefineTimeout } from '@shared/refineFilePlanUi'
import { roleLabel } from '@shared/roleLabel'
import type { StaffCant, StaffNow } from '@shared/staffTalk'
import { TEAM_REQUEST_MAX } from '@shared/teamDraft'
import { EFFORT_LEVELS, type Staff } from '@shared/types'
import { ErrorDetail } from '../ErrorDetail'
import { BeforeAfter } from '../GuideAi'
import { errorText } from '../orgGroup'
import { FailBox, LoadingNote } from '../today/parts'
import { WorkDialog } from '../work/WorkDialog'

const TIMEOUT_MS = 120_000
const EXAMPLES: TKey[] = ['staffTalk.ex.1', 'staffTalk.ex.2', 'staffTalk.ex.3']
type Field = keyof StaffNow
/** 보이는 차례 — 조심할 것부터, 긴 지침은 맨 아래 (안내가 화면 밖으로 밀리지 않게) */
const FIELDS: readonly Field[] = ['isAutonomous', 'provider', 'name', 'role', 'model', 'effort', 'memory', 'fast', 'teamId', 'guide']
const LABEL: Record<Field, TKey> = {
  name: 'staffPanel.profile.name',
  role: 'staffPanel.profile.role',
  guide: 'staffPanel.profile.card.instructions',
  isAutonomous: 'v3tools.ws.auto',
  provider: 'staffPanel.profile.engine',
  model: 'staffPanel.engineModel.model',
  effort: 'tuning.effort.label',
  memory: 'memory.label',
  fast: 'v3tools.ws.fast',
  teamId: 'staffPanel.profile.team',
}
/** 직원 설정 화면과 같은 이름 (보통·깊게·아주 깊게) */
const EFFORT_KEY: Partial<Record<StaffNow['effort'], TKey>> = { default: 'v3tools.effort.normal', high: 'v3tools.effort.deep', max: 'v3tools.effort.deepest' }
const MEMORY_ORDER = ['short', 'normal', 'long', 'full']
// 'default'는 모델에 맡기는 값 — 보통(medium)쯤으로 견준다
const effortRank = (v: StaffNow['effort']) => EFFORT_LEVELS.indexOf(v === 'default' ? 'medium' : v)

/** 알리고 눌러야 할 것: 혼자 하는 힘이 커짐·대화를 잃음(warn) / 사용량이 늘어남(use) */
function cautionOf(field: Field, now: StaffNow, set: Partial<StaffNow>): { kind: 'warn' | 'use'; text: string } | null {
  if (field === 'isAutonomous' && set.isAutonomous) return { kind: 'warn', text: t('staffTalk.warn.auto') }
  if (field === 'provider') return { kind: 'warn', text: t('v3tools.engine.lost') }
  if (field === 'model' && (set.model === 'opus' || set.model === 'fable')) return { kind: 'use', text: t('staffTalk.warn.usage') }
  if (field === 'fast' && set.fast) return { kind: 'use', text: t('staffTalk.warn.usage') }
  if (field === 'effort' && set.effort && effortRank(set.effort) > effortRank(now.effort)) return { kind: 'use', text: t('staffTalk.warn.usage') }
  if (field === 'memory' && set.memory && MEMORY_ORDER.indexOf(set.memory) > MEMORY_ORDER.indexOf(now.memory)) return { kind: 'use', text: t('staffTalk.warn.usage') }
  return null
}

export function StaffTalkDialog({ staff, open, onClose }: { staff: Staff; open: boolean; onClose: () => void }) {
  const teams = useOffice((s) => s.teams)
  const isAutonomous = useOffice((s) => s.autonomous[staff.id] ?? false)
  const setAutonomous = useOffice((s) => s.setAutonomous)
  const [request, setRequest] = useState('')
  const [found, setFound] = useState<{ set: Partial<StaffNow>; cant: StaffCant[] } | null>(null)
  const [busy, setBusy] = useState<'ask' | 'apply' | null>(null)
  const [fail, setFail] = useState<{ at: 'ask' | 'apply'; raw: string } | null>(null)
  const turn = useRef(0)
  useEffect(() => {
    if (open) return
    turn.current++
    setRequest('')
    setFound(null)
    setBusy(null)
    setFail(null)
  }, [open])

  const now: StaffNow = {
    name: staff.name,
    role: staff.role,
    guide: staff.systemPrompt,
    provider: staff.provider,
    model: staff.model,
    effort: staff.effort ?? 'default',
    memory: staff.memory ?? 'normal',
    fast: staff.fast === true,
    isAutonomous,
    teamId: staff.teamId,
  }
  const set = found?.set ?? {}
  const fields = FIELDS.filter((f) => set[f] !== undefined)
  const isWorking = staff.status === 'working' || staff.status === 'waiting' || staff.status === 'netWait'

  const show = (f: Field, v: Partial<StaffNow>): string => {
    switch (f) {
      case 'role':
        return roleLabel(v.role ?? '')
      case 'provider':
        return ENGINE_NAME[v.provider!]
      case 'model':
        return v.model === 'default' ? t('staffPanel.model.default') : staff.provider === 'codex' ? codexModelName(v.model!) : claudeModelLabel(v.model!)
      case 'effort':
        return t(EFFORT_KEY[v.effort!] ?? (`tuning.effort.${v.effort}` as TKey))
      case 'memory':
        return t(`memory.${v.memory}` as TKey)
      case 'fast':
      case 'isAutonomous':
        return t(v[f] ? 'staffTalk.on' : 'staffTalk.off')
      case 'teamId':
        return teams.find((x) => x.id === v.teamId)?.name ?? t('staffPanel.noTeam')
      default:
        return String(v[f] ?? '')
    }
  }
  const drop = (f: Field) => {
    const next = { ...set }
    delete next[f]
    setFound(Object.keys(next).length || found?.cant.length ? { set: next, cant: found?.cant ?? [] } : null)
  }

  const ask = async () => {
    if (busy || !request.trim()) return
    const mine = ++turn.current
    setBusy('ask')
    setFail(null)
    try {
      const r = await withRefineTimeout(window.office.draftStaffChange(staff.id, request.trim(), isAutonomous), TIMEOUT_MS)
      if (mine !== turn.current) return
      setFound(r)
    } catch (e) {
      if (mine !== turn.current) return
      setFail({ at: 'ask', raw: errorText(e) })
    }
    setBusy(null)
  }
  const apply = async () => {
    if (busy || isWorking || !fields.length) return
    setBusy('apply')
    setFail(null)
    try {
      const { provider, guide, isAutonomous: auto, ...rest } = set
      // 못 바꿀 수 있는 엔진부터 — 막히면 나머지도 건드리지 않는다
      if (provider && provider !== staff.provider) {
        const r = await window.office.changeEngine(staff.id, provider)
        if (r.error) throw new Error(r.error)
      }
      const patch = { ...rest, ...(guide !== undefined ? { systemPrompt: guide } : {}) }
      if (Object.keys(patch).length) await window.office.updateStaff(staff.id, patch)
      if (auto !== undefined) setAutonomous(staff.id, auto)
      showToast({ kind: 'ok', title: t('staffTalk.done', { name: rest.name ?? staff.name }) })
      onClose()
    } catch (e) {
      setFail({ at: 'apply', raw: errorText(e) })
    }
    setBusy(null)
  }

  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && busy !== 'apply' && onClose()}
      isDirty={Boolean(request.trim())}
      title={t(found ? 'staffTalk.check.title' : 'staffTalk.ask.title', { name: staff.name })}
      desc={t(found ? (fields.length ? 'staffTalk.check.desc' : 'staffTalk.none') : 'staffTalk.ask.desc')}
      left={
        <Button variant="ghost" disabled={busy === 'apply'} onClick={() => (found ? (setFound(null), setFail(null)) : onClose())}>
          {t(found ? 'aiTeam.back' : 'common.cancel')}
        </Button>
      }
      actions={
        found ? (
          fields.length > 0 && (
            <Button onClick={() => void apply()} disabled={Boolean(busy) || isWorking}>
              {busy && <Loader2Icon className="animate-spin motion-reduce:animate-none" />}
              {t('staffTalk.apply')}
            </Button>
          )
        ) : (
          <Button onClick={() => void ask()} disabled={Boolean(busy) || !request.trim()}>
            {busy ? <Loader2Icon className="animate-spin motion-reduce:animate-none" /> : fail ? <RotateCwIcon /> : <SparklesIcon />}
            {t(busy ? 'staffTalk.finding' : 'staffTalk.go')}
          </Button>
        )
      }
    >
      {fail && (
        <FailBox title={t(fail.at === 'apply' ? 'staffTalk.applyFail' : 'staffTalk.fail')}>
          {t(fail.at === 'apply' ? 'staffTalk.applyFail.desc' : 'staffTalk.fail.desc')}
          <ErrorDetail raw={fail.raw} />
        </FailBox>
      )}
      {!found && (
        <>
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="staff-talk">{t('staffTalk.label')}</Label>
            <Textarea id="staff-talk" value={request} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setRequest(e.target.value)} placeholder={t('staffTalk.ph')} className="min-h-20" readOnly={Boolean(busy)} autoFocus />
            {!busy && !request.trim() && (
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((k) => (
                  <Chip key={k} onClick={() => setRequest(t(k))}>
                    {t(k)}
                  </Chip>
                ))}
              </div>
            )}
          </div>
          {busy ? <LoadingNote text={t('staffTalk.wait')} /> : <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('aiTeam.usage')}</p>}
        </>
      )}
      {found && (
        <>
          {isWorking && fields.length > 0 && (
            <p role="status" className="phone:text-base m-0 text-[13px] leading-5 font-semibold text-(--wait)">
              {t('staffTalk.working')}
            </p>
          )}
          {found.cant.map((c) => (
            <p key={c} className="text-muted-foreground phone:text-base m-0 text-[13px] leading-5">
              {t(`staffTalk.cant.${c}` as TKey)}
            </p>
          ))}
          {fields.map((f) => {
            const caution = cautionOf(f, now, set)
            return (
              <div key={f} className="flex min-w-0 flex-col gap-2 rounded-(--r-in) bg-(--surface-2) p-3" data-change={f}>
                <div className="flex min-w-0 items-center gap-2">
                  <div className="phone:text-base min-w-0 flex-1 text-sm leading-6 [overflow-wrap:anywhere]">
                    <span className="text-muted-foreground block text-xs phone:text-base">{t(LABEL[f])}</span>
                    {f !== 'guide' && (
                      <>
                        <span className="text-muted-foreground">{show(f, now)}</span> → <b>{show(f, set)}</b>
                      </>
                    )}
                  </div>
                  {!busy && (
                    <Button size="icon" variant="ghost" aria-label={t('aiTeam.remove', { name: t(LABEL[f]) })} title={t('staffTalk.keep')} onClick={() => drop(f)}>
                      <XIcon />
                    </Button>
                  )}
                </div>
                {f === 'guide' && <BeforeAfter before={now.guide} after={set.guide!} />}
                {caution && (
                  <p className={caution.kind === 'warn' ? 'phone:text-base m-0 flex gap-1.5 text-[13px] leading-5 font-semibold text-(--wait)' : 'text-muted-foreground phone:text-base m-0 text-[13px] leading-5'}>
                    {caution.kind === 'warn' && <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />}
                    <span>{caution.text}</span>
                  </p>
                )}
              </div>
            )
          })}
        </>
      )}
    </WorkDialog>
  )
}
