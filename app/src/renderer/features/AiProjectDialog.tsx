// 말로 적어 프로젝트 만들기: ① 이루고 싶은 일 적기 → AI 초안(목표·담당·할 일) → ② 확인하고 만들기. 일은 시작하지 않는다.
// 새 프로젝트 창과 '어떤 일부터 시작할까요?' 창 위에 겹쳐 열린다. 만들기는 hire와 startGoal(plan)로 한다
import { useEffect, useRef, useState } from 'react'
import { Loader2Icon, RotateCwIcon, SparklesIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { STEP_TITLE_MAX, TOPIC_MAX } from '@shared/office3dStarts'
import { PROJECT_GOAL_MAX, type ProjectDraft, type ProjectDraftTask } from '@shared/projectDraft'
import { withRefineTimeout } from '@shared/refineFilePlanUi'
import { TEAM_REQUEST_MAX } from '@shared/teamDraft'
import { addPeople, DraftPeople, toMember, toPeople, type Person } from './aiDraftPeople'
import { ErrorDetail } from './ErrorDetail'
import { errorText } from './orgGroup'
import { useProviders } from './ProviderCards'
import { FailBox, LoadingNote } from './today/parts'
import { WorkDialog } from './work/WorkDialog'

const DRAFT_TIMEOUT_MS = 120_000
const EXAMPLES: TKey[] = ['aiProject.ex.1', 'aiProject.ex.2', 'aiProject.ex.3']

/** 확인 화면의 할 일. who = 맡을 사람의 key (차례가 바뀌거나 사람이 빠져도 맞게) */
type DraftTask = Omit<ProjectDraftTask, 'by'> & { key: string; who: string }

export function AiProjectDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (labId: string) => void }) {
  const staff = useOffice((s) => s.staff)
  const providers = useProviders(open)
  const [request, setRequest] = useState('')
  const [draft, setDraft] = useState<Pick<ProjectDraft, 'kind' | 'name' | 'goal'> | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [tasks, setTasks] = useState<DraftTask[]>([])
  const [change, setChange] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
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
    setTasks([])
    setChange('')
    setEditing(null)
    setBusy(null)
    setFail(null)
  }, [open])

  const isStarted = people.some((p) => p.madeId)
  /** 맡을 사람의 차례 (빠진 사람 몫은 첫 사람에게) */
  const ownerOf = (task: DraftTask) => Math.max(0, people.findIndex((p) => p.key === task.who))
  const canMake = !busy && Boolean(draft?.name.trim()) && people.every((p) => p.name.trim() && p.role.trim()) && tasks.length > 0 && tasks.every((x) => x.title.trim())

  const ask = async (isChange: boolean) => {
    if (busy || !request.trim() || (isChange && !change.trim())) return
    const mine = ++turn.current
    setBusy('draft')
    setFail(null)
    try {
      const now: ProjectDraft | undefined = draft ? { ...draft, members: people.map(toMember), tasks: tasks.map((x) => ({ title: x.title, detail: x.detail, doneWhen: x.doneWhen, by: ownerOf(x) })) } : undefined
      const d = await withRefineTimeout(window.office.draftProject({ request: request.trim(), ...(isChange && now ? { draft: now, change: change.trim() } : {}) }), DRAFT_TIMEOUT_MS)
      if (mine !== turn.current) return
      const list = toPeople(d.members, staff, isChange ? people : [])
      setDraft({ kind: d.kind, name: d.name, goal: d.goal })
      setPeople(list)
      setTasks(d.tasks.map(({ by, ...x }) => ({ ...x, key: crypto.randomUUID(), who: (list[by] ?? list[0]).key })))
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
    try {
      const ids = await addPeople(people, null, providers.status, setPeople)
      const res = await window.office.startGoal({
        key: draft.kind,
        what: draft.name.trim(),
        who: '',
        plan: { goal: draft.goal.trim(), memberIds: ids, tasks: tasks.map((x) => ({ title: x.title, detail: x.detail, doneWhen: x.doneWhen, staffId: ids[ownerOf(x)] })) },
      })
      if (!res.ok || !res.labId) throw new Error(res.message)
      showToast({ kind: 'ok', title: res.message, desc: t('d3.start.readyDesc') })
      onDone(res.labId)
    } catch (e) {
      setFail({ at: 'make', raw: errorText(e) })
    }
    setBusy(null)
  }

  const patch = (key: string, next: Partial<DraftTask>) => setTasks((list) => list.map((x) => (x.key === key ? { ...x, ...next } : x)))

  return (
    <WorkDialog
      open={open}
      onOpenChange={(o) => !o && busy !== 'make' && onClose()}
      isDirty={Boolean(request.trim()) || busy === 'make'}
      title={t(draft ? 'aiTeam.check.title' : 'aiProject.ask.title')}
      desc={isStarted ? undefined : t(draft ? 'aiTeam.check.desc' : 'aiProject.ask.desc')}
      left={
        draft ? (
          !isStarted && (
            <Button variant="ghost" disabled={Boolean(busy)} onClick={() => (setDraft(null), setFail(null))}>
              {t('aiTeam.back')}
            </Button>
          )
        ) : (
          <Button variant="ghost" onClick={onClose}>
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
      {fail && (
        <FailBox title={t(fail.at === 'make' ? 'aiTeam.makeFail' : 'aiTeam.fail')}>
          {t(fail.at === 'make' ? 'aiTeam.makeFail.desc' : fail.at === 'change' ? 'aiTeam.change.fail' : 'aiTeam.fail.desc')}
          <ErrorDetail raw={fail.raw} />
        </FailBox>
      )}
      {!draft && (
        <>
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="ai-project-request">{t('aiProject.ask.label')}</Label>
            <Textarea id="ai-project-request" value={request} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setRequest(e.target.value)} placeholder={t('aiProject.ask.ph')} className="min-h-28" readOnly={Boolean(busy)} autoFocus />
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
          {busy ? <LoadingNote text={t('aiProject.wait')} /> : <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('aiTeam.usage')}</p>}
        </>
      )}

      {draft && (
        <>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="ai-project-name">{t('aiProject.name')}</Label>
            <Input id="ai-project-name" value={draft.name} maxLength={TOPIC_MAX} disabled={Boolean(busy)} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="ai-project-goal">{t('aiProject.goal')}</Label>
            <Textarea id="ai-project-goal" value={draft.goal} maxLength={PROJECT_GOAL_MAX} disabled={Boolean(busy)} onChange={(e) => setDraft({ ...draft, goal: e.target.value })} className="min-h-12" />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="phone:text-base text-sm font-semibold">{t('aiTeam.people')}</span>
            <DraftPeople people={people} setPeople={setPeople} isBusy={Boolean(busy)} hasLead editing={editing} setEditing={setEditing} />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="phone:text-base text-sm font-semibold">{t('aiProject.tasks', { n: tasks.length })}</span>
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {tasks.map((x, i) => (
                <li key={x.key} className="flex min-w-0 flex-col gap-2 rounded-(--r-in) bg-(--surface-2) p-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className="text-primary w-4 shrink-0 text-center text-sm font-bold tabular-nums">
                      {i + 1}
                    </span>
                    <Input value={x.title} maxLength={STEP_TITLE_MAX} disabled={Boolean(busy)} aria-label={t('d3.start.stepN', { n: i + 1 })} onChange={(e) => patch(x.key, { title: e.target.value })} />
                    {tasks.length > 1 && !busy && (
                      <Button size="icon" variant="ghost" aria-label={t('aiTeam.remove', { name: x.title })} onClick={() => setTasks((list) => list.filter((y) => y.key !== x.key))}>
                        <XIcon />
                      </Button>
                    )}
                  </div>
                  <p className="text-muted-foreground phone:text-base m-0 pl-6 text-[13px] leading-5 [overflow-wrap:anywhere]">{x.detail}</p>
                  {x.doneWhen && (
                    <p className="phone:text-base m-0 pl-6 text-[13px] leading-5 [overflow-wrap:anywhere]">
                      <b>{t('aiProject.doneWhen')}</b> {x.doneWhen}
                    </p>
                  )}
                  {people.length > 1 && (
                    <label className="phone:text-base flex items-center gap-2 pl-6 text-[13px]">
                      <span className="text-muted-foreground shrink-0">{t('aiProject.by')}</span>
                      <NativeSelect value={people[ownerOf(x)].key} disabled={Boolean(busy)} onChange={(e) => patch(x.key, { who: e.target.value })}>
                        {people.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                  )}
                </li>
              ))}
            </ol>
          </div>
          {!isStarted && (
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="ai-project-change">{t('aiTeam.change.label')}</Label>
              <Textarea id="ai-project-change" value={change} maxLength={TEAM_REQUEST_MAX} onChange={(e) => setChange(e.target.value)} placeholder={t('aiProject.change.ph')} className="min-h-12" readOnly={Boolean(busy)} />
              {busy === 'draft' ? (
                <LoadingNote text={t('aiProject.wait')} />
              ) : (
                change.trim() && (
                  <Button variant="secondary" className="self-start" disabled={Boolean(busy)} onClick={() => void ask(true)}>
                    <SparklesIcon /> {t('aiTeam.change.go')}
                  </Button>
                )
              )}
            </div>
          )}
          <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('aiProject.notStarted')}</p>
        </>
      )}
    </WorkDialog>
  )
}
