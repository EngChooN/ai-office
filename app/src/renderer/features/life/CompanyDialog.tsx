// 한마디로 회사 차리기 (01-02 대표, 시안 feedback-0102/alive 3번): 한마디 → 직원·첫 업무·반복할 일 초안 → [이대로 시작] 한 번으로 모두.
// 만들기는 사람이 누를 때만, 기존 createTeam·hire·createTask·saveSchedule을 불러서 한다
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Loader2Icon, RotateCwIcon, SparklesIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/lib/toast'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { hasCompany } from '@shared/companyInfo'
import type { CompanyDraft, CompanyDraftRepeat, CompanyDraftTask } from '@shared/companyDraft'
import { t, type TKey } from '@shared/i18n'
import { withRefineTimeout } from '@shared/refineFilePlanUi'
import { TEAM_REQUEST_MAX } from '@shared/teamDraft'
import { addPeople, DraftPeople, toMember, toPeople, type Person } from '../aiDraftPeople'
import { ErrorDetail } from '../ErrorDetail'
import { errorText, nextColor, sameNameTeam } from '../orgGroup'
import { useProviders } from '../ProviderCards'
import { FailBox, LoadingNote } from '../today/parts'
import { WorkDialog } from '../work/WorkDialog'
import { everyText } from './lifeUi'

const DRAFT_TIMEOUT_MS = 120_000
const EXAMPLES: TKey[] = ['company.ex.1', 'company.ex.2', 'company.ex.3']
/** 확인 화면의 한 줄. who = 맡을 사람(Person.key), isMade = 이미 만들어 다시 만들지 않는다 */
type Line<T> = Omit<T, 'by'> & { key: string; who: string; isMade?: boolean }
type SetLines<T> = Dispatch<SetStateAction<Line<T>[]>>

const toLines = <T extends CompanyDraftTask>(list: readonly T[], people: readonly Person[]): Line<T>[] => list.map(({ by, ...x }) => ({ ...x, key: crypto.randomUUID(), who: (people[by] ?? people[0]).key }))

export function CompanyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const staff = useOffice((s) => s.staff)
  const providers = useProviders(open)
  const [request, setRequest] = useState('')
  const [head, setHead] = useState<Pick<CompanyDraft, 'name' | 'work'> | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [tasks, setTasks] = useState<Line<CompanyDraftTask>[]>([])
  const [repeats, setRepeats] = useState<Line<CompanyDraftRepeat>[]>([])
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
    setHead(null)
    setPeople([])
    setTasks([])
    setRepeats([])
    setChange('')
    setEditing(null)
    setTeamId(null)
    setBusy(null)
    setFail(null)
  }, [open])

  const isStarted = Boolean(teamId) || people.some((p) => p.madeId)
  const canMake = !busy && people.length > 0 && people.every((p) => p.name.trim() && p.role.trim())
  // 뺀 사람의 일은 첫 사람에게
  const at = (who: string) => Math.max(0, people.findIndex((p) => p.key === who))

  const ask = async (isChange: boolean) => {
    if (busy || !request.trim() || (isChange && !change.trim())) return
    const mine = ++turn.current
    setBusy('draft')
    setFail(null)
    try {
      const byOf = <T extends CompanyDraftTask>({ key: _key, who, isMade: _made, ...x }: Line<T>) => ({ ...x, by: at(who) })
      const now = head && { ...head, members: people.map(toMember), tasks: tasks.map(byOf<CompanyDraftTask>), repeats: repeats.map(byOf<CompanyDraftRepeat>) }
      const d = await withRefineTimeout(window.office.draftCompany({ request: request.trim(), ...(isChange && now ? { draft: now, change: change.trim() } : {}) }), DRAFT_TIMEOUT_MS)
      if (mine !== turn.current) return
      const next = toPeople(d.members, staff, isChange ? people : [])
      setHead({ name: d.name, work: d.work })
      setPeople(next)
      setTasks(toLines(d.tasks, next))
      setRepeats(toLines(d.repeats, next))
      setChange('')
      setEditing(null)
    } catch (e) {
      if (mine !== turn.current) return
      setFail({ at: isChange ? 'change' : 'draft', raw: errorText(e) })
    }
    setBusy(null)
  }

  const make = async () => {
    if (!canMake || !head) return
    setBusy('make')
    setFail(null)
    setEditing(null)
    const { teams, labs, settings } = useOffice.getState()
    const done = <T,>(set: SetLines<T>, key: string) => set((list) => list.map((x) => (x.key === key ? { ...x, isMade: true } : x)))
    try {
      // 둘 이상이면 한 팀으로 (같은 이름의 팀이 있으면 숫자를 붙인다)
      let id = teamId
      if (!id && people.length > 1 && head.name) {
        let name = head.name
        for (let n = 2; sameNameTeam(name, teams); n++) name = `${head.name} ${n}`
        id = (await window.office.createTeam(name, nextColor([...teams.map((x) => x.color), ...labs.map((l) => l.color)]))).id
        setTeamId(id)
      }
      const ids = await addPeople(people, id, providers.status, setPeople)
      if (id) await window.office.updateTeam(id, { leadId: ids[0], description: head.work })
      // 우리 회사 정보는 비어 있을 때만 채운다
      if (head.work && !IS_REMOTE_SCREEN && !hasCompany(settings.company)) await window.office.updateSettings({ company: { name: '', work: head.work, customers: '', tone: '' } })
      for (const x of repeats) {
        if (x.isMade) continue
        // 답을 못 받고 다시 눌러도 같은 예약이 둘 생기지 않게 늘 같은 id로
        await window.office.saveSchedule({ id: x.key, staffId: ids[at(x.who)], label: x.title, time: x.time, weekdays: x.weekdays, instruction: x.detail, enabled: true })
        done(setRepeats, x.key)
      }
      for (const x of tasks) {
        if (x.isMade) continue
        await window.office.createTask({ title: x.title, detail: x.detail, teamId: id, assigneeId: ids[at(x.who)], start: true })
        done(setTasks, x.key)
      }
      onClose()
      const s = useOffice.getState()
      s.setHireOpen(false)
      if (!settings.isWorkMode) s.setView('map')
      showToast({ kind: 'ok', title: t('company.done'), desc: t(tasks.length ? 'company.done.desc' : 'aiTeam.done.next') })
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
      title={t(head ? 'company.check.title' : 'company.card.title')}
      desc={head ? undefined : t('company.card.desc')}
      left={
        head ? (
          // 일부를 만든 뒤에는 처음으로 돌아가지 않는다 (같은 사람을 또 만들지 않게)
          !isStarted && (
            <Button variant="ghost" disabled={Boolean(busy)} onClick={() => (setHead(null), setPeople([]), setFail(null))}>
              {t('aiTeam.back')}
            </Button>
          )
        ) : (
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        )
      }
      actions={
        head ? (
          <Button onClick={() => void make()} disabled={!canMake}>
            {busy === 'make' && <Loader2Icon className="animate-spin motion-reduce:animate-none" />}
            {t(busy === 'make' ? 'company.starting' : isStarted ? 'company.rest' : 'company.start')}
          </Button>
        ) : (
          <Button onClick={() => void ask(false)} disabled={Boolean(busy) || !request.trim()}>
            {busy ? <Loader2Icon className="animate-spin motion-reduce:animate-none" /> : fail ? <RotateCwIcon /> : <SparklesIcon />}
            {t(busy ? 'aiTeam.filling' : 'company.fill')}
          </Button>
        )
      }
    >
      {fail && (
        <FailBox title={t(fail.at === 'make' ? 'aiTeam.makeFail' : 'aiTeam.fail')}>
          {t(fail.at === 'make' ? 'aiTeam.makeFail.desc' : fail.at === 'change' ? 'aiTeam.change.fail' : 'aiTeam.fail.desc')}
          <ErrorDetail raw={fail.raw} />
        </FailBox>
      )}
      {!head ? (
        <>
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="company-request">{t('company.ask.label')}</Label>
            <Textarea id="company-request" value={request} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setRequest(e.target.value)} placeholder={t('company.ask.ph')} className="min-h-24" readOnly={Boolean(busy)} autoFocus />
            {!busy && !request.trim() && (
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((k) => (
                  <Chip key={k} className="h-auto py-2 text-left whitespace-normal" onClick={() => setRequest(t(k))}>
                    {t(k)}
                  </Chip>
                ))}
              </div>
            )}
          </div>
          {busy ? <LoadingNote text={t('aiTeam.wait')} /> : <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('aiTeam.usage')}</p>}
        </>
      ) : (
        <>
          <Part title={t('company.people', { n: people.length })}>
            <DraftPeople people={people} setPeople={setPeople} isBusy={Boolean(busy)} hasLead={people.length > 1} editing={editing} setEditing={setEditing} />
          </Part>
          <Lines title={t('company.tasks')} list={tasks} setList={setTasks} isBusy={Boolean(busy)} subOf={(x) => people[at(x.who)]?.name ?? ''} />
          <Lines title={t('company.repeats')} list={repeats} setList={setRepeats} isBusy={Boolean(busy)} subOf={(x) => `${everyText(x)} ${x.time} · ${people[at(x.who)]?.name ?? ''}`} />
          {!isStarted && (
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="company-change">{t('company.change')}</Label>
              <Textarea id="company-change" value={change} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setChange(e.target.value)} placeholder={t('company.change.ph')} className="min-h-12" readOnly={Boolean(busy)} />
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
        </>
      )}
    </WorkDialog>
  )
}

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-2">
    <span className="phone:text-base text-sm font-semibold">{title}</span>
    {children}
  </div>
)

function Lines<T extends CompanyDraftTask>({ title, list, setList, isBusy, subOf }: { title: string; list: Line<T>[]; setList: SetLines<T>; isBusy: boolean; subOf: (x: Line<T>) => string }) {
  if (!list.length) return null
  return (
    <Part title={title}>
      {list.map((x) => (
        <div key={x.key} className="flex min-w-0 items-center gap-3 rounded-(--r-in) bg-(--surface-2) px-3.5 py-2.5">
          <span className="min-w-0 flex-1">
            <b className="phone:text-base block text-sm leading-5 [overflow-wrap:anywhere]">{x.title}</b>
            <span className="text-muted-foreground phone:text-base block text-xs leading-[18px]">{subOf(x)}</span>
          </span>
          {!x.isMade && !isBusy && (
            <Button size="icon" variant="ghost" aria-label={t('company.remove', { title: x.title })} onClick={() => setList((all) => all.filter((q) => q.key !== x.key))}>
              <XIcon />
            </Button>
          )}
        </div>
      ))}
    </Part>
  )
}
