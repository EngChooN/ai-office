// 목표 고르기 · 프로젝트 건물 · 우리 거리 창. 준비는 메인이 하고 AI를 부르지 않는다 — 일은 '시작'을 눌러야 시작한다
import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeftIcon, CheckIcon, FolderIcon, PlayIcon, PlusIcon, SignpostIcon, TicketIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { AiProjectDialog } from '@/features/AiProjectDialog'
import { AiTeamCard } from '@/features/AiTeamDialog'
import { openResult, useResults } from '@/features/results/useResults'
import { coinText } from '@/features/shop/coin'
import { openAssign, openWorkCard, runWork } from '@/features/work/workUi'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { BUILD_KINDS, fullDoc, type Office3dDoc } from '@shared/office3d'
import { COLOR_OF_KIND, FINALE, KIND_OF_START, SITE_COLORS, SITE_DECOS, SITE_KINDS, SITE_SLOTS, START_KEYS, type Site3dInfo, type SiteColor, type SiteKind, type SiteLook, type StartKey } from '@shared/office3dSites'
import { PASS_AFTER, passesLeft, START_DONE_COINS, START_PLANS, START_STEP_COINS, START_STEPS, STEP_MAX, STEP_TITLE_MAX, TOPIC_MAX, type StepEdit } from '@shared/office3dStarts'
import type { Task } from '@shared/types'
import { ROOM_LABEL } from '@shared/office3d'
import { saveSites } from './decor3d'
import { SITE_HEX } from './sites3d'
import { openSiteWindow, stageName, useSites, useSiteWindow } from './sitesUi3d'
import { usePortrait3d, useSite3d } from './usePortrait3d'

const RESULTS_SHOWN = 5
const CREW_SHOWN = 6

/** 건물 그림. isShadow = 아직 생기지 않은 모습 */
function SitePicture({ kind, color, stage, isShadow = false, className }: { kind: SiteKind; color: SiteColor; stage: number; isShadow?: boolean; className?: string }) {
  const url = useSite3d(kind, color, stage)
  const look = cn('object-contain', isShadow && 'opacity-15 brightness-0 dark:invert', className)
  return url && url !== 'pixel' ? <img src={url} alt="" draggable={false} className={look} /> : <span className={className} />
}
function Face({ avatar, name }: { avatar: number; name: string }) {
  const url = usePortrait3d(avatar, true)
  return (
    <span className="flex w-14 min-w-0 flex-col items-center gap-1">
      {url && url !== 'pixel' ? <img src={url} alt="" className="size-10 rounded-full bg-(--fill)" /> : <span className="size-10 rounded-full bg-(--fill)" />}
      <span className="max-w-full truncate text-xs">{name}</span>
    </span>
  )
}
const Label = ({ children }: { children: ReactNode }) => <h3 className="text-muted-foreground text-xs">{children}</h3>

export function SiteWindows3d() {
  const open = useSiteWindow((s) => s.open)
  const saved = useOffice((s) => s.office3d)
  if (!open) return null
  const doc = fullDoc(saved)
  const close = () => openSiteWindow(null)
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && close()} win={{ w: 600 }}>
      {open.kind === 'start' ? <StartWindow /> : open.kind === 'street' ? <StreetWindow doc={doc} /> : <SiteWindow key={open.id} id={open.id} doc={doc} />}
    </Dialog>
  )
}

// ── 목표 고르기 ──

function StartWindow() {
  const [key, setKey] = useState<StartKey | null>(null)
  const [isAiOpen, setIsAiOpen] = useState(false)
  return (
    <DialogContent className="max-w-[620px]">
      <DialogHeader>
        <DialogTitle>{key ? t(`d3.start.${key}`) : t('d3.start.title')}</DialogTitle>
        <DialogDescription>{key ? t('d3.start.note') : t('d3.start.lead')}</DialogDescription>
      </DialogHeader>
      {key ? (
        <StartForm key={key} pick={key} onBack={() => setKey(null)} />
      ) : (
        <>
          <AiProjectDialog open={isAiOpen} onClose={() => setIsAiOpen(false)} onDone={(id) => openSiteWindow({ kind: 'site', id })} />
          <AiTeamCard title="aiProject.card.title" desc="aiProject.card.desc" onOpen={() => setIsAiOpen(true)} />
          <ul className="grid grid-cols-3 gap-2.5 phone:grid-cols-2">
            {START_KEYS.map((k) => {
              const kind = KIND_OF_START[k]
              return (
                <li key={k}>
                  <Button variant="ghost" data-start={k} className="h-auto w-full flex-col text-foreground gap-1 rounded-(--r-in) bg-(--fill) p-3 whitespace-normal" onClick={() => setKey(k)}>
                    <SitePicture kind={kind} color={COLOR_OF_KIND[kind]} stage={5} className="aspect-square w-full max-w-32" />
                    <b className="text-sm leading-5 font-semibold">{t(`d3.start.${k}`)}</b>
                    <span className="text-muted-foreground text-xs font-normal">{t(`d3.site.${kind}`)}</span>
                  </Button>
                </li>
              )
            })}
          </ul>
          <DialogFooter>
            <Button variant="secondary" onClick={() => openSiteWindow(null)}>
              {t('d3.start.look')}
            </Button>
          </DialogFooter>
        </>
      )}
    </DialogContent>
  )
}

function StartForm({ pick, onBack }: { pick: StartKey; onBack(): void }) {
  const hired = useOffice((s) => s.staff).filter((s) => s.kind === 'hired' && !s.isQuick && !s.isPractice)
  const [what, setWhat] = useState('')
  const [who, setWho] = useState('')
  const [steps, setSteps] = useState(['', '', ''])
  const [staffId, setStaffId] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const isFree = pick === 'free'
  const written = steps.filter((x) => x.trim())
  const canStart = !!what.trim() && (!isFree || written.length > 0) && !isBusy
  const plan = START_PLANS[pick]
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canStart) return
    setIsBusy(true)
    const res = await runWork(t('d3.start.make'), () => window.office.startGoal({ key: pick, what, who, ...(isFree ? { steps: written, staffId: staffId || null } : {}) }))
    setIsBusy(false)
    if (!res) return
    if (!res.ok || !res.labId) return showToast({ kind: 'err', title: res.message })
    showToast({ kind: 'ok', title: res.message, desc: t('d3.start.readyDesc') })
    openSiteWindow({ kind: 'site', id: res.labId })
  }
  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {t('d3.start.what')}
        <Input autoFocus value={what} maxLength={TOPIC_MAX} placeholder={t(`d3.start.${pick}.ph`)} onChange={(e) => setWhat(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {t('d3.start.who')}
        <Input value={who} maxLength={TOPIC_MAX} placeholder={t(`d3.start.${pick}.who`)} onChange={(e) => setWho(e.target.value)} />
      </label>
      {isFree ? (
        <div className="flex flex-col gap-2">
          <Label>{t('d3.start.stepsFree')}</Label>
          {steps.map((x, i) => (
            <Input key={i} aria-label={t('d3.start.stepN', { n: i + 1 })} placeholder={t('d3.start.stepN', { n: i + 1 })} maxLength={STEP_TITLE_MAX} value={x} onChange={(e) => setSteps(steps.map((y, n) => (n === i ? e.target.value : y)))} />
          ))}
          {steps.length < STEP_MAX && (
            <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setSteps([...steps, ''])}>
              <PlusIcon /> {t('d3.start.add')}
            </Button>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('d3.start.crew')}
            <NativeSelect value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">{t('d3.start.crew.none')}</option>
              {hired.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
      ) : (
        <>
          <div>
            <Label>{t('d3.start.steps')}</Label>
            <ol className="mt-1.5 flex flex-col gap-1.5 text-sm">
              {START_STEPS.map((n) => (
                <li key={n} className="flex gap-2">
                  <span className="text-primary font-bold tabular-nums">{n}</span> {t(`d3.start.${pick}.${n}` as TKey)}
                </li>
              ))}
            </ol>
          </div>
          <div>
            <Label>{t('d3.start.crew')}</Label>
            <p className="mt-1 text-sm">
              {plan.crew
                .map((c) => {
                  const mine = hired.find((s) => c.roles.includes(s.role))
                  return mine ? mine.name : t('d3.start.crew.new', { name: t(`pack.market.${c.market}.name` as TKey) })
                })
                .join(' · ')}
            </p>
          </div>
        </>
      )}
      <p className="text-muted-foreground rounded-(--r-in) bg-(--fill) px-3.5 py-2.5 text-[13px] leading-5">
        {t('d3.start.reward', { step: coinText(START_STEP_COINS), all: coinText(START_DONE_COINS) })}
        <br />
        {t('d3.start.pass', { room: t(ROOM_LABEL[plan.room]), n: PASS_AFTER })}
      </p>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onBack}>
          <ArrowLeftIcon /> {t('capa.back')}
        </Button>
        <Button type="submit" disabled={!canStart}>
          {t(isBusy ? 'd3.start.making' : 'd3.start.make')}
        </Button>
      </DialogFooter>
    </form>
  )
}

// ── 건물 하나 ──

function nextText(site: Site3dInfo) {
  if (site.isEnded) return t('d3.site.ended')
  if (site.left === null) return t('d3.site.nextEnd')
  const name = stageName(site.kind, site.stage + 1)
  return site.steps ? t('d3.site.nextStep', { name }) : t('d3.site.nextBricks', { name, n: site.left })
}
const stageText = (site: Site3dInfo) => (site.stage >= FINALE ? t('d3.site.final') : site.stage ? t('d3.site.stage', { n: site.stage }) : t('d3.site.ready'))

function SiteWindow({ id, doc }: { id: string; doc: Office3dDoc }) {
  const { all } = useSites(doc)
  const tasks = useOffice((s) => s.tasks)
  const staff = useOffice((s) => s.staff)
  const entries = useResults((s) => s.entries)
  const [isLook, setIsLook] = useState(false)
  const site = all.find((x) => x.id === id)
  if (!site)
    return (
      <DialogContent className="max-w-[420px]" aria-describedby={undefined}>
        <DialogTitle>{t('d3.site')}</DialogTitle>
        <p className="text-muted-foreground text-sm">{t('d3.site.street.none')}</p>
      </DialogContent>
    )
  const start = doc.starts?.[id]
  const steps = (start?.steps ?? []).flatMap((x) => tasks.find((k) => k.id === x) ?? [])
  const results = site.resultIds.flatMap((x) => tasks.find((k) => k.id === x) ?? []).slice(0, RESULTS_SHOWN)
  const crew = site.staffIds.flatMap((x) => staff.find((s) => s.id === x) ?? []).slice(0, CREW_SHOWN)
  const leave = (act: () => void) => {
    openSiteWindow(null)
    act()
  }
  const openWork = (task: Task) => leave(() => (entries.some((e) => e.id === task.id) ? openResult(task.id) : openWorkCard(task.id)))
  return (
    <DialogContent className="max-w-[560px]">
      <DialogHeader>
        <DialogTitle className="pr-8 [overflow-wrap:anywhere]">{site.name}</DialogTitle>
        <DialogDescription>
          {t(`d3.site.${site.kind}`)} · {stageText(site)}
        </DialogDescription>
      </DialogHeader>
      <div className="rounded-(--r-card) bg-linear-to-b from-[#dff0ff] to-[#eaf6e4] p-3 text-[#26364d] dark:from-[#23354d] dark:to-[#243a30] dark:text-white">
        <SitePicture kind={site.kind} color={site.color} stage={site.stage} className="mx-auto h-44 w-full phone:h-36" />
        <ol className="mt-1 grid grid-cols-6 gap-1">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <li key={n} aria-current={n === site.stage || undefined} title={stageName(site.kind, n)} className={cn('flex min-w-0 flex-col items-center rounded-(--r-in) p-1', n === site.stage && 'bg-white/70 dark:bg-white/15')}>
              <SitePicture kind={site.kind} color={site.color} stage={n} isShadow={n > site.stage} className="aspect-square w-full max-w-14" />
              <span className="sr-only">{stageName(site.kind, n)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-1.5 text-center text-[13px] leading-5 font-medium">{nextText(site)}</p>
        {site.isRedo && <p className="text-center text-[13px] leading-5">{t('d3.site.redo')}</p>}
      </div>
      {start && <Steps labId={id} steps={steps} isEnded={site.isEnded} onLeave={leave} />}
      <div>
        <Label>{t('d3.site.results')}</Label>
        {results.length ? (
          <ul className="mt-1 flex flex-col">
            {results.map((x) => (
              <li key={x.id}>
                <Button variant="ghost" className="h-9 w-full text-foreground justify-start px-2 text-sm font-normal" onClick={() => openWork(x)}>
                  <span className="truncate">{x.title}</span>
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground mt-1 text-sm">{t('d3.site.noResults')}</p>
        )}
      </div>
      {crew.length > 0 && (
        <div>
          <Label>{t('d3.site.crew')}</Label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {crew.map((s) => (
              <Face key={s.id} avatar={s.avatar} name={s.name} />
            ))}
          </div>
        </div>
      )}
      {!start && <p className="text-muted-foreground text-xs leading-5">{t('d3.site.brickInfo')}</p>}
      {isLook && <Looks site={site} doc={doc} />}
      <DialogFooter>
        <Button variant="secondary" aria-expanded={isLook} onClick={() => setIsLook(!isLook)}>
          {t('d3.site.look')}
        </Button>
        <Button variant="secondary" onClick={() => leave(() => useOffice.getState().setView('org'))}>
          <FolderIcon /> {t('d3.site.project')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

const STATE_TEXT: Record<Task['status'], TKey> = { todo: 'd3.start.begin', doing: 'd3.start.doing', review: 'd3.start.check', done: 'd3.start.done' }

function Steps({ labId, steps, isEnded, onLeave }: { labId: string; steps: Task[]; isEnded: boolean; onLeave(act: () => void): void }) {
  const [draft, setDraft] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const next = steps.find((x) => x.status !== 'done')
  const edit = async (change: StepEdit) => {
    const res = await runWork(t('d3.start.add'), () => window.office.editGoalStep(labId, change))
    if (res && !res.ok) showToast({ kind: 'err', title: res.message })
    return !!res?.ok
  }
  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (draft.trim() && (await edit({ add: draft }))) setDraft('')
  }
  const press = async (task: Task) => {
    if (task.status !== 'todo') return onLeave(() => openWorkCard(task.id))
    if (!task.assigneeId) return openAssign(task.id)
    setBusyId(task.id)
    await runWork(task.title, () => window.office.assignTask(task.id, task.assigneeId!))
    setBusyId(null)
  }
  return (
    <div>
      <Label>{t('d3.start.count', { done: steps.filter((x) => x.status === 'done').length, total: steps.length })}</Label>
      <ol className="mt-1.5 flex flex-col gap-1.5">
        {steps.map((x, i) => {
          const isNext = x.id === next?.id && (x.status === 'todo' || x.status === 'review')
          return (
            <li key={x.id} className="flex items-center gap-2 rounded-(--r-in) bg-(--fill) py-1.5 pr-1.5 pl-3 text-sm">
              <span aria-hidden className={cn('w-4 shrink-0 text-center font-bold tabular-nums', x.status === 'done' ? 'text-(--ok)' : 'text-primary')}>
                {x.status === 'done' ? <CheckIcon className="size-4" /> : i + 1}
              </span>
              <span className={cn('min-w-0 flex-1 leading-5 [overflow-wrap:anywhere]', x.status === 'done' && 'text-muted-foreground')}>{x.title}</span>
              <Button size="sm" variant={isNext ? 'default' : 'ghost'} disabled={busyId !== null || isEnded} onClick={() => void press(x)} aria-label={`${x.title} · ${t(x.status === 'todo' && !x.assigneeId ? 'd3.start.pick' : STATE_TEXT[x.status])}`}>
                {x.status === 'todo' && x.assigneeId && <PlayIcon />} {t(x.status === 'todo' && !x.assigneeId ? 'd3.start.pick' : STATE_TEXT[x.status])}
              </Button>
              {x.status === 'todo' && !isEnded && (
                <Button size="icon" variant="ghost" aria-label={t('d3.start.remove', { title: x.title })} title={t('d3.start.remove', { title: x.title })} onClick={() => void edit({ remove: x.id })}>
                  <XIcon />
                </Button>
              )}
            </li>
          )
        })}
      </ol>
      {!isEnded && steps.length < STEP_MAX && (
        <form className="mt-1.5 flex gap-2" onSubmit={(e) => void add(e)}>
          <Input aria-label={t('d3.start.add')} placeholder={t('d3.start.add')} value={draft} maxLength={STEP_TITLE_MAX} onChange={(e) => setDraft(e.target.value)} />
          <Button type="submit" size="icon" variant="secondary" disabled={!draft.trim()} aria-label={t('d3.start.add')}>
            <PlusIcon />
          </Button>
        </form>
      )}
    </div>
  )
}

function Looks({ site, doc }: { site: Site3dInfo; doc: Office3dDoc }) {
  const look = doc.sites?.look[site.id] ?? {}
  const change = (next: SiteLook) => void saveSites((s) => ({ ...s, look: { ...s.look, [site.id]: next } }))
  return (
    <div className="flex flex-col gap-3 rounded-(--r-in) bg-(--fill) p-3.5 text-sm">
      <label className="flex items-center justify-between gap-3">
        {t('d3.site.kind')}
        <NativeSelect value={site.kind} onChange={(e) => change({ ...look, kind: e.target.value as SiteKind })}>
          {SITE_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`d3.site.${k}`)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <div className="flex items-center justify-between gap-3">
        {t('d3.site.color')}
        <span role="group" aria-label={t('d3.site.color')} className="flex gap-1.5">
          {SITE_COLORS.map((c) => (
            <Button key={c} size="icon" variant="ghost" aria-pressed={c === site.color} aria-label={t(`d3.site.color.${c}`)} title={t(`d3.site.color.${c}`)} onClick={() => change({ ...look, color: c })} className={cn(c === site.color && 'ring-primary ring-2')}>
              <i className="size-5 rounded-full" style={{ background: SITE_HEX[c] }} />
            </Button>
          ))}
        </span>
      </div>
      <label className="flex items-center justify-between gap-3">
        {t('d3.site.deco')}
        <NativeSelect
          value={site.deco ?? ''}
          onChange={(e) => {
            const { deco: _, ...rest } = look
            const deco = SITE_DECOS.find((d) => d === e.target.value)
            change(deco ? { ...rest, deco } : rest)
          }}
        >
          <option value="">{t('d3.site.deco.none')}</option>
          {SITE_DECOS.map((d) => (
            <option key={d} value={d}>
              {t(`d3.site.deco.${d}`)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="flex items-center justify-between gap-3">
        {t('d3.site.sign')}
        <Switch
          checked={site.hasSign}
          onCheckedChange={(isOn) => {
            const { noSign: _, ...rest } = look
            change(isOn ? rest : { ...rest, noSign: true })
          }}
          aria-label={t('d3.site.sign')}
        />
      </label>
    </div>
  )
}

// ── 우리 거리 ──

function StreetWindow({ doc }: { doc: Office3dDoc }) {
  const { all, shown } = useSites(doc)
  const passes = BUILD_KINDS.filter((k) => passesLeft(doc, k) > 0)
  const isOn = (id: string) => shown.some((x) => x.id === id)
  const toggle = (id: string) => {
    if (isOn(id)) return void saveSites(({ pins = [], off = [], ...s }) => ({ ...s, pins: pins.filter((x) => x !== id), off: [...off, id] }))
    if ((doc.sites?.pins?.length ?? 0) >= SITE_SLOTS) return showToast({ kind: 'err', title: t('d3.site.pinFull', { n: SITE_SLOTS }) })
    void saveSites(({ pins = [], off = [], ...s }) => ({ ...s, pins: [...pins, id], off: off.filter((x) => x !== id) }))
  }
  return (
    <DialogContent className="max-w-[560px]">
      <DialogHeader>
        <DialogTitle>{t('d3.site.street')}</DialogTitle>
        <DialogDescription>{t('d3.site.street.lead', { n: SITE_SLOTS })}</DialogDescription>
      </DialogHeader>
      {passes.length > 0 && (
        <p className="flex items-center gap-2 rounded-(--r-in) bg-(--fill) px-3.5 py-2.5 text-sm">
          <TicketIcon aria-hidden className="text-primary size-4 shrink-0" />
          <span className="min-w-0 flex-1">{t('d3.start.passGot', { room: passes.map((k) => t(ROOM_LABEL[k])).join(', ') })}</span>
          <Button
            size="sm"
            onClick={() => {
              openSiteWindow(null)
              useOffice.getState().setInside(true)
              useOffice.getState().setDecorating(true)
            }}
          >
            {t('d3.start.build')}
          </Button>
        </p>
      )}
      {all.length === 0 && <p className="text-muted-foreground py-6 text-center text-sm">{t('d3.site.street.none')}</p>}
      <ul className="flex flex-col gap-1.5">
        {all.map((x) => (
          <li key={x.id} className="flex items-center gap-2 rounded-(--r-in) bg-(--fill) pr-2">
            <Button variant="ghost" aria-label={t('d3.site.open', { name: x.name })} className="h-auto min-w-0 flex-1 justify-start gap-3 text-foreground rounded-(--r-in) p-2 text-left font-normal" onClick={() => openSiteWindow({ kind: 'site', id: x.id })}>
              <SitePicture kind={x.kind} color={x.color} stage={x.stage} className="size-14 shrink-0" />
              <span className="min-w-0">
                <b className="block truncate text-sm font-semibold">{x.name}</b>
                <span className="text-muted-foreground block truncate text-xs">
                  {stageText(x)} · {x.steps ? t('d3.start.count', x.steps) : t('d3.site.bricks', { n: x.bricks })}
                </span>
              </span>
            </Button>
            <Switch checked={isOn(x.id)} onCheckedChange={() => toggle(x.id)} aria-label={`${x.name} · ${t('d3.site.pin')}`} title={t(isOn(x.id) ? 'd3.site.unpin' : 'd3.site.pin')} />
          </li>
        ))}
      </ul>
      {all.length > 0 && (
        <label className="flex items-center justify-between gap-3 text-sm">
          {t('d3.site.hideNames')}
          <Switch
            checked={!!doc.sites?.isNameHidden}
            onCheckedChange={(isHidden) =>
              void saveSites(({ isNameHidden: _, ...s }) => (isHidden ? { ...s, isNameHidden: true } : s))
            }
            aria-label={t('d3.site.hideNames')}
          />
        </label>
      )}
      <DialogFooter>
        <Button onClick={() => openSiteWindow({ kind: 'start' })}>
          <SignpostIcon /> {t('d3.start.new')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
