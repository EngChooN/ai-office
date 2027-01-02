// 말로 적어 팀·직원 만들기: ① 맡길 일 적기 → AI 초안 → ② 확인하고 만들기.
// 팀 만들기·직원 추가 창 위에 겹쳐 열린다 (닫으면 직접 만드는 창으로 돌아간다). 만들기는 사람이 누를 때만, 기존 createTeam·hire를 불러서 한다
import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ChevronRightIcon, Loader2Icon, RotateCwIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/lib/toast'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { withRefineTimeout } from '@shared/refineFilePlanUi'
import { TEAM_REQUEST_MAX, type TeamDraft } from '@shared/teamDraft'
import { isTutorialRunning } from '@shared/tutorial'
import { addPeople, DraftPeople, toMember, toPeople, type Person } from './aiDraftPeople'
import { ErrorDetail } from './ErrorDetail'
import { errorText, nextColor, sameNameTeam } from './orgGroup'
import { useProviders } from './ProviderCards'
import { FailBox, LoadingNote } from './today/parts'
import { WorkDialog } from './work/WorkDialog'

const DRAFT_TIMEOUT_MS = 120_000
const EXAMPLES: TKey[] = ['aiTeam.ex.1', 'aiTeam.ex.2', 'aiTeam.ex.3']

export interface AiTeamResult {
  /** 팀 없이 직원만이면 null */
  teamId: string | null
  /** 리더부터 */
  staffIds: string[]
}

/** 여는 카드 (직원 추가·팀·프로젝트 만들기·직원 설정 창 맨 위). 튜토리얼 중에는 정해진 순서를 따라야 해서 숨긴다 */
export function AiTeamCard({ onOpen, title = 'aiTeam.card.title', desc = 'aiTeam.card.desc' }: { onOpen: () => void; title?: TKey; desc?: TKey }) {
  const isTutorial = useOffice((s) => isTutorialRunning(s.tutorial))
  if (isTutorial) return null
  return (
    <button type="button" onClick={onOpen} className="focus-ring flex min-w-0 items-center gap-3 rounded-(--r-in) bg-(--sel) px-3.5 py-3 text-left">
      <SparklesIcon aria-hidden className="text-primary size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <b className="phone:text-base block text-sm leading-5">{t(title)}</b>
        <span className="text-muted-foreground phone:text-base block text-xs leading-[18px]">{t(desc)}</span>
      </span>
      <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
    </button>
  )
}

/** onManual: [직접 만들기] — 없으면 닫기만 한다 (직접 만드는 창 위에 겹쳐 연 경우) */
export function AiTeamDialog({ open, onClose, onDone, onManual = onClose }: { open: boolean; onClose: () => void; onDone: (r: AiTeamResult) => void; onManual?: () => void }) {
  const teams = useOffice(useShallow((s) => s.teams.filter((x) => x.kind === 'hired')))
  const staff = useOffice((s) => s.staff)
  const providers = useProviders(open)
  const [request, setRequest] = useState('')
  const [draft, setDraft] = useState<Pick<TeamDraft, 'name' | 'description'> | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [change, setChange] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [teamId, setTeamId] = useState<string | null>(null)
  const [busy, setBusy] = useState<'draft' | 'make' | null>(null)
  const [fail, setFail] = useState<{ at: 'draft' | 'change' | 'make'; raw: string } | null>(null)
  // 기다리는 사이 창을 닫으면 늦게 온 초안을 버린다
  const turn = useRef(0)
  useEffect(() => {
    if (open) return
    turn.current++
    setRequest('')
    setDraft(null)
    setPeople([])
    setChange('')
    setEditing(null)
    setTeamId(null)
    setBusy(null)
    setFail(null)
  }, [open])

  const isStarted = Boolean(teamId) || people.some((p) => p.madeId)
  const teamName = draft?.name.trim() ?? ''
  const isTaken = !teamId && Boolean(sameNameTeam(teamName, teams))
  const canMake = !busy && !isTaken && people.length > 0 && people.every((p) => p.name.trim() && p.role.trim())

  const ask = async (isChange: boolean) => {
    if (busy || !request.trim() || (isChange && !change.trim())) return
    const mine = ++turn.current
    setBusy('draft')
    setFail(null)
    try {
      const now: TeamDraft | undefined = draft ? { ...draft, members: people.map(toMember) } : undefined
      const d = await withRefineTimeout(window.office.draftTeam({ request: request.trim(), ...(isChange && now ? { draft: now, change: change.trim() } : {}) }), DRAFT_TIMEOUT_MS)
      if (mine !== turn.current) return
      setDraft({ name: d.name, description: d.description })
      setPeople(toPeople(d.members, staff, isChange ? people : []))
      setChange('')
      setEditing(null)
    } catch (e) {
      if (mine !== turn.current) return
      setFail({ at: isChange ? 'change' : 'draft', raw: errorText(e) })
    }
    setBusy(null)
  }

  const make = async () => {
    if (!canMake || !draft) return
    setBusy('make')
    setFail(null)
    setEditing(null)
    const { labs } = useOffice.getState()
    try {
      let id = teamId
      if (teamName && !id) {
        id = (await window.office.createTeam(teamName, nextColor([...teams.map((x) => x.color), ...labs.map((l) => l.color)]))).id
        setTeamId(id)
      }
      const ids = await addPeople(people, id, providers.status, setPeople)
      if (id) await window.office.updateTeam(id, { leadId: ids[0], description: draft.description })
      const title = id ? t('aiTeam.done.team', { name: teamName }) : people.some((p) => !p.staffId) ? t('aiTeam.done.staff') : t('aiTeam.done.already', { name: people[0].name })
      showToast({ kind: 'ok', title, desc: t('aiTeam.done.next') })
      onDone({ teamId: id, staffIds: ids })
    } catch (e) {
      setFail({ at: 'make', raw: errorText(e) })
    }
    setBusy(null)
  }

  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && busy !== 'make' && onClose()}
      isDirty={Boolean(request.trim()) || busy === 'make'}
      title={t(draft ? 'aiTeam.check.title' : 'aiTeam.ask.title')}
      desc={isStarted ? undefined : t(draft ? 'aiTeam.check.desc' : 'aiTeam.ask.desc')}
      left={
        draft ? (
          // 일부를 만든 뒤에는 처음으로 돌아가지 않는다 (같은 사람을 또 만들지 않게)
          !isStarted && (
            <Button variant="ghost" disabled={Boolean(busy)} onClick={() => (setDraft(null), setPeople([]), setFail(null))}>
              {t('aiTeam.back')}
            </Button>
          )
        ) : (
          <Button variant="ghost" onClick={onManual}>
            {t('aiTeam.manual')}
          </Button>
        )
      }
      actions={
        draft ? (
          <Button onClick={() => void make()} disabled={!canMake}>
            {busy === 'make' && <Loader2Icon className="animate-spin motion-reduce:animate-none" />}
            {t(busy === 'make' ? 'aiTeam.making' : isStarted ? 'aiTeam.makeRest' : 'aiTeam.make')}
          </Button>
        ) : (
          <Button onClick={() => void ask(false)} disabled={Boolean(busy) || !request.trim()}>
            {busy ? <Loader2Icon className="animate-spin motion-reduce:animate-none" /> : fail ? <RotateCwIcon /> : <SparklesIcon />}
            {t(busy ? 'aiTeam.filling' : 'aiTeam.fill')}
          </Button>
        )
      }
    >
      {!draft && (
        <>
          {fail && (
            <FailBox title={t('aiTeam.fail')}>
              {t('aiTeam.fail.desc')}
              <ErrorDetail raw={fail.raw} />
            </FailBox>
          )}
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="ai-team-request">{t('aiTeam.ask.label')}</Label>
            <Textarea id="ai-team-request" value={request} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setRequest(e.target.value)} placeholder={t('aiTeam.ask.ph')} className="min-h-28" readOnly={Boolean(busy)} autoFocus />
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
          {busy ? <LoadingNote text={t('aiTeam.wait')} /> : <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('aiTeam.usage')}</p>}
        </>
      )}

      {draft && (
        <>
          {fail && (
            <FailBox title={t(fail.at === 'make' ? 'aiTeam.makeFail' : 'aiTeam.fail')}>
              {t(fail.at === 'make' ? 'aiTeam.makeFail.desc' : 'aiTeam.change.fail')}
              <ErrorDetail raw={fail.raw} />
            </FailBox>
          )}
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="ai-team-name">{t('aiTeam.team')}</Label>
            <Input id="ai-team-name" value={draft.name} maxLength={40} disabled={Boolean(busy) || isStarted} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-invalid={isTaken} aria-describedby="ai-team-name-note" />
            <p id="ai-team-name-note" role={isTaken ? 'alert' : undefined} className={isTaken ? 'phone:text-base m-0 text-xs font-semibold text-(--err)' : 'text-muted-foreground phone:text-base m-0 text-xs'}>
              {isTaken ? t('aiTeam.team.taken') : teamName ? draft.description : t('aiTeam.team.none')}
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="phone:text-base text-sm font-semibold">{t('aiTeam.people')}</span>
            <DraftPeople people={people} setPeople={setPeople} isBusy={Boolean(busy)} hasLead={Boolean(teamName)} editing={editing} setEditing={setEditing} />
          </div>
          {!isStarted && (
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="ai-team-change">{t('aiTeam.change.label')}</Label>
              <Textarea id="ai-team-change" value={change} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setChange(e.target.value)} placeholder={t('aiTeam.change.ph')} className="min-h-12" readOnly={Boolean(busy)} />
              {busy === 'draft' ? (
                <LoadingNote text={t('aiTeam.wait')} />
              ) : (
                change.trim() && (
                  <Button variant="secondary" className="self-start" disabled={Boolean(busy)} onClick={() => void ask(true)}>
                    <SparklesIcon /> {t('aiTeam.change.go')}
                  </Button>
                )
              )}
            </div>
          )}
          <p className="text-muted-foreground phone:text-base m-0 text-xs">{t(IS_REMOTE_SCREEN ? 'aiTeam.safe.ask' : 'aiTeam.safe')}</p>
        </>
      )}
    </WorkDialog>
  )
}
