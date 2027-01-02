// 주간 신문 — 특집마다 지면 모양이 다르다. 글은 신문에 적힌 말 번호와 숫자를 지금 언어로 푼 것이고, 숫자는 모두 메인이 업무 기록에서 셌다.
// 이미지로 저장할 때는 업무 제목과 대표의 말을 처음부터 가린다
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { saveNode } from '@/lib/saveNode'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_POCKET, IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { fmtDate, fmtNumber, getLang, t, type TKey } from '@shared/i18n'
import { boughtName } from '@shared/ledgerText'
import type { Corner, ExtraWhat, Lead, Paper3d, Person } from '@shared/office3dPaper'
import type { Wish3d } from '@shared/office3dWishes'
import { ROOM_LABEL } from '@shared/office3d'
import { nameOf } from './decor3d'
import { closePaper, markRead, openPaper, usePapers } from './papers3d'
import { stageName } from './sitesUi3d'
import { usePortrait3d, useSite3d } from './usePortrait3d'

const HiddenContext = createContext(false)
/** 업무 제목·대표의 말. 가리는 동안에는 '비밀' */
const useSecret = () => {
  const isHidden = useContext(HiddenContext)
  return (text: string) => (isHidden ? t('d3.paper.hidden') : text)
}
const say = (key: string, args?: Record<string, string | number>) => t(key as TKey, args)
/** 0 = 월요일 */
const dayName = (day: number, style: 'long' | 'short') => fmtDate(new Date(2026, 5, 1 + day).getTime(), { weekday: style })

function Face({ who, isBust = true, className }: { who: Person; isBust?: boolean; className?: string }) {
  const url = usePortrait3d(who.avatar, isBust)
  return url && url !== 'pixel' ? <img src={url} alt={who.name} className={cn('object-contain', className)} /> : <span className={className} />
}

const whatOf = (x: ExtraWhat) => (x.what === 'season' ? t(`d3.season.${x.season}`) : t(`d3.paper.extra.${x.what}`, { n: x.n }))
/** AI가 쓴 글. 업무 이야기가 섞여 있어 가리는 동안과, 다른 언어로 볼 때는 정해 둔 말로 */
function usePaperText(paper: Paper3d) {
  const isHidden = useContext(HiddenContext)
  return !isHidden && paper.ai?.lang === getLang() ? paper.ai : undefined
}
export function useHeadline(paper: Paper3d): string {
  const secret = useSecret()
  const ai = usePaperText(paper)
  if (ai) return ai.head
  const { lead, title } = paper
  const args: Record<string, string> =
    lead.kind === 'work' ? { name: secret(lead.name) } : lead.kind === 'people' ? { a: (lead.pair?.[0] ?? lead.hires[0])?.name ?? '', b: lead.pair?.[1].name ?? '' } : lead.kind === 'extra' ? { what: whatOf(lead) } : {}
  return say(`d3.head.${title.set}.${title.v + 1}`, args)
}

const Block = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <b className="np-label">{label}</b>
    <div className="[overflow-wrap:anywhere]">{children}</div>
  </div>
)
const Masthead = ({ paper }: { paper: Paper3d }) => (
  <header className="np-mast">
    <b>{t('d3.paper')}</b>
    <span>
      {t('d3.paper.no', { n: paper.no })} · {t(`d3.paper.${paper.kind}`)} · {fmtDate(paper.kind === 'extra' ? paper.at : paper.from, { month: 'short', day: 'numeric' })}
      {paper.kind !== 'extra' && `–${fmtDate(paper.to - 1, { month: 'short', day: 'numeric' })}`}
    </span>
  </header>
)

// ── 1면 ──

type Of<K extends Lead['kind']> = Extract<Lead, { kind: K }>
function SitePhoto({ site }: { site: NonNullable<Of<'work'>['site']> }) {
  const url = useSite3d(site.kind, site.color, site.stage)
  return url && url !== 'pixel' ? <img src={url} alt="" className="h-52 object-contain" /> : null
}
function WorkLead({ lead }: { lead: Of<'work'> }) {
  const secret = useSecret()
  return (
    <>
      <div className="np-scene">{lead.site ? <SitePhoto site={lead.site} /> : lead.who && <Face who={lead.who} isBust={false} className="h-48" />}</div>
      <div className="np-cols">
        <Block label={t('d3.paper.work.story', { days: lead.days })}>
          {lead.steps > 1 ? t('d3.paper.work.steps', { n: lead.steps }) : t('d3.paper.work.one')} {lead.redo ? t('d3.paper.work.redo', { n: lead.redo }) : t('d3.paper.work.noRedo')}
        </Block>
        {lead.word && (
          <Block label={t('d3.paper.word')}>
            “{secret(lead.word)}” {t('d3.paper.word.note')}
          </Block>
        )}
      </div>
    </>
  )
}
function PeopleCover({ lead }: { lead: Of<'people'> }) {
  const cover = lead.pair ?? lead.hires.slice(0, 2)
  return (
    <div className="np-cover">
      {cover.map((who) => (
        <Face key={who.id} who={who} isBust={false} className="h-full min-w-0 max-w-[45%]" />
      ))}
    </div>
  )
}
function PeopleLead({ lead, hasTalk }: { lead: Of<'people'>; hasTalk: boolean }) {
  const did = [lead.meetings && t('d3.paper.pair.meet', { n: lead.meetings }), lead.shared && t('d3.paper.pair.share', { n: lead.shared })].filter(Boolean).join(', ')
  return (
    <div className="flex flex-col gap-3">
      {did && <Block label={t('d3.paper.pair.did')}>{did}</Block>}
      {!hasTalk && <Block label={lead.pair ? t('d3.paper.pair.ask', { a: lead.pair[1].name, b: lead.pair[0].name }) : t('d3.paper.hire.ask', { a: lead.hires[0]?.name ?? '' })}>{lead.pair ? say(`d3.paper.quip.people.${lead.quip + 1}`) : t('d3.paper.quip.people.2')}</Block>}
      {lead.hires.length > 0 && <Block label={t('d3.paper.hires')}>{lead.hires.map((h) => t('d3.paper.hire.day', { name: h.name, day: dayName(h.day, 'long') })).join(' ')}</Block>}
    </div>
  )
}
function OfficeLead({ lead, image }: { lead: Of<'office'>; image?: string }) {
  const rooms = [...new Set(lead.rooms)].map((k) => t(ROOM_LABEL[k])).join(', ')
  return (
    <>
      {image && <img src={image} alt={t('d3.paper.photoAlt')} className="aspect-[8/5] w-full object-cover" />}
      <div className="np-cols mt-4">
        {rooms && <Block label={t('d3.paper.office.room')}>{rooms}</Block>}
        {lead.grades > 0 && <Block label={t('d3.paper.office.grade')}>{t('d3.paper.office.gradeN', { n: lead.grades })}</Block>}
        {lead.items.length > 0 && <Block label={t('d3.paper.office.item')}>{lead.items.map(boughtName).join(', ')}</Block>}
        {lead.spot && <Block label={t('d3.paper.office.spot')}>{t('d3.paper.office.spotN', { name: nameOf(lead.spot.model), n: lead.spot.n })}</Block>}
        <Block label={t('d3.paper.office.guest')}>{say(`d3.paper.quip.office.${lead.quip + 1}`)}</Block>
      </div>
    </>
  )
}
function RecordLead({ lead, done }: { lead: Of<'record'>; done: number }) {
  const most = Math.max(1, ...lead.days)
  return (
    <>
      <p className="np-huge">{t('d3.paper.record.n', { n: fmtNumber(lead.n) })}</p>
      <p>{t(`d3.paper.record.${lead.span}`, { n: fmtNumber(lead.was) })}</p>
      <ul className="np-bars">
        {lead.days.map((n, i) => (
          <li key={i} data-top={n === most || undefined}>
            <span>{n || ''}</span>
            <i style={{ height: 3 + (n / most) * 84 }} />
            <span>{dayName(i, 'short')}</span>
          </li>
        ))}
      </ul>
      <div className="np-cols mt-4">
        {lead.peak && <Block label={t('d3.paper.record.peak')}>{dayName(lead.peak.day, 'long')} {fmtDate(new Date(2026, 5, 1, lead.peak.hour).getTime(), { hour: 'numeric' })}</Block>}
        <Block label={t('d3.paper.record.once')}>{t('d3.paper.record.onceN', { all: done, n: lead.once })}</Block>
      </div>
    </>
  )
}
const PAPERS = ['#fff', '#ffcf4a', '#a9cdf5']
const CREW_SHOWN = 4
function ExtraLead({ lead }: { lead: Of<'extra'> }) {
  const secret = useSecret()
  const staff = useOffice((s) => s.staff).filter((s) => s.kind === 'hired' && !s.isQuick && !s.isPractice)
  return (
    <>
      <div className="np-cheer">
        {Array.from({ length: 22 }, (_, i) => (
          <i key={i} aria-hidden style={{ left: `${(i * 37 + 4) % 97}%`, top: `${(i * 23 + 6) % 74}%`, background: PAPERS[i % 3], rotate: `${i * 41}deg` }} />
        ))}
        {staff.slice(0, CREW_SHOWN).map((s) => (
          <Face key={s.id} who={s} isBust={false} className="h-40 min-w-0 max-w-[24%]" />
        ))}
      </div>
      <p className="mt-4">
        {lead.first && `${t('d3.paper.extra.first', { title: secret(lead.first) })} `}
        {t('d3.paper.extra.now', { staff: lead.staff, total: fmtNumber(lead.total) })}
      </p>
    </>
  )
}
function LeadBody({ paper }: { paper: Paper3d }) {
  const { lead } = paper
  const ai = usePaperText(paper)
  switch (lead.kind) {
    case 'work':
      return <WorkLead lead={lead} />
    case 'people':
      return <PeopleLead lead={lead} hasTalk={!!ai?.interviews.length} />
    case 'office':
      return <OfficeLead lead={lead} image={paper.image} />
    case 'record':
      return <RecordLead lead={lead} done={paper.done} />
    case 'extra':
      return <ExtraLead lead={lead} />
    case 'card':
      return (
        <div className="flex flex-col gap-1">
          {!ai && <p>{say(`d3.paper.quip.card.${lead.quip + 1}`)}</p>}
          {paper.done > 0 && <p>{t('d3.paper.card.n', { n: paper.done })}</p>}
        </div>
      )
  }
}

// ── 뒷면 ──

const FUN = new Set<Corner['key']>(['talk', 'sky', 'ask', 'want', 'comic'])
function timeText(sec: number) {
  if (sec < 60) return t('d3.corner.boss.sec', { n: sec })
  return sec < 3600 ? t('d3.corner.boss.min', { n: Math.round(sec / 60) }) : t('d3.corner.boss.hour', { n: Math.round(sec / 3600) })
}
function CornerBody({ corner: c, onWish }: { corner: Corner; onWish: ((wish: Wish3d) => void) | null }) {
  const secret = useSecret()
  switch (c.key) {
    case 'star':
      return (
        <div className="flex items-center gap-3">
          <Face who={c.who} className="size-14 shrink-0 rounded-full bg-black/5" />
          <p>{t(`d3.corner.star.${c.mode}`, { name: c.who.name, n: c.n })}</p>
        </div>
      )
    case 'then':
      return <p>{t(`d3.corner.then.${c.ago}`, { title: secret(c.title) })}</p>
    case 'turn':
      return <p>{t('d3.corner.turn.text', { title: secret(c.title), n: c.n })}</p>
    case 'meet':
      return <p>{t('d3.corner.meet.text', { topic: secret(c.topic), answer: secret(c.answer) })}</p>
    case 'boss':
      return <p>{t('d3.corner.boss.text', { n: c.n, time: timeText(c.sec) })}</p>
    case 'things': {
      const names = c.labels.map(boughtName).join(', ')
      return <p>{c.n > c.labels.length ? t('d3.corner.things.more', { names, n: c.n }) : names}</p>
    }
    case 'town':
      return (
        <p>
          {t('d3.corner.town.text', { name: secret(c.name), stage: stageName(c.site, c.stage) })} {c.left !== null && t('d3.corner.town.next', { n: c.left })}
        </p>
      )
    case 'talk':
      return (
        <div className="flex items-start gap-3">
          <Face who={c.who} className="size-14 shrink-0 rounded-full bg-black/5" />
          <p>
            <b>{say(`d3.corner.talk.${c.v + 1}.q`)}</b>
            <br />
            {c.who.name}: {say(`d3.corner.talk.${c.v + 1}.a`, { wish: t(`d3.wish.${c.taste}`), like: c.like ? t(`d3.taste.${c.like}.rest`) : '' })}
          </p>
        </div>
      )
    case 'sky':
      return <p>{say(`d3.corner.sky.${c.sky}.${c.v + 1}`)}</p>
    case 'ask':
      return (
        <p>
          <b>
            {c.who.name}: {say(`d3.corner.ask.${c.v + 1}.q`)}
          </b>
          <br />
          {say(`d3.corner.ask.${c.v + 1}.a`)}
        </p>
      )
    case 'want':
      return (
        <div className="flex flex-col items-start gap-2">
          <p>
            {c.who.name}: {t(`d3.wish.${c.wish}`)}
          </p>
          {onWish && (
            <Button size="sm" variant="secondary" onClick={() => onWish({ id: c.who.id, kind: c.wish })}>
              {t('d3.corner.want.go')}
            </Button>
          )}
        </div>
      )
    case 'comic':
      return (
        <div className="np-comic">
          <p>{say(`d3.corner.comic.${c.v + 1}`)}</p>
          <Face who={c.who} className="h-24" />
        </div>
      )
  }
}

/** 지면 한 장 */
function Sheet({ paper, onWish }: { paper: Paper3d; onWish: ((wish: Wish3d) => void) | null }) {
  const headline = useHeadline(paper)
  const ai = usePaperText(paper)
  const talks = ai?.interviews ?? []
  // AI가 쓴 인터뷰가 있으면 정해 둔 인터뷰는 쉰다
  const corners = talks.length ? paper.corners.filter((c) => c.key !== 'talk') : paper.corners
  return (
    <article className="np" data-kind={paper.kind}>
      {paper.lead.kind === 'people' && <PeopleCover lead={paper.lead} />}
      <div className="np-front">
        <Masthead paper={paper} />
        <h3 className="np-head">{headline}</h3>
        {ai && <p className="np-story">{ai.story.join(' ')}</p>}
        <LeadBody paper={paper} />
      </div>
      {corners.length + talks.length > 0 && (
        <section className="np-back" aria-label={t('d3.paper.back')}>
          {talks.length > 0 && (
            <div className="np-corner np-wide np-talk">
              <h4>
                {t('d3.corner.talk')} <small>{t('d3.paper.fun')}</small>
              </h4>
              <div className="flex flex-col gap-3">
                {talks.map((x) => (
                  <div key={x.who.id} className="flex items-start gap-3">
                    <Face who={x.who} className="size-14 shrink-0 rounded-full bg-black/5" />
                    <p className="min-w-0">
                      <b>{x.q}</b>
                      <br />
                      {x.who.name}: {x.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {corners.map((c) => (
            <div key={c.key} className={cn('np-corner', c.key === 'comic' && 'np-wide')}>
              <h4>
                {t(`d3.corner.${c.key}`)} {FUN.has(c.key) && <small>{t('d3.paper.fun')}</small>}
              </h4>
              <CornerBody corner={c} onWish={onWish} />
            </div>
          ))}
        </section>
      )}
    </article>
  )
}

/** 신문을 펼친 창. onWish = '구합니다'에서 소원을 들어주러 가기 */
export function PaperWindow({ openWishes, onWish }: { openWishes: readonly Wish3d[]; onWish: (wish: Wish3d) => void }) {
  const papers = usePapers((s) => s.papers)
  const openId = usePapers((s) => s.openId)
  const [isSaving, setIsSaving] = useState(false)
  const [isHidden, setIsHidden] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const at = papers?.findIndex((p) => p.id === openId) ?? -1
  const paper = papers?.[at]
  const isUnread = useOffice((s) => !!openId && !!s.office3d?.news?.unread.includes(openId))
  useEffect(() => {
    if (paper && isUnread) void markRead(paper.id)
  }, [paper?.id, isUnread])
  useEffect(() => {
    setIsSaving(false)
    setIsHidden(true)
  }, [openId])
  if (!papers || !paper) return null
  // 휴대폰 화면에서는 파일로 내려받을 곳이 없다
  const canSave = !IS_REMOTE_SCREEN && !IS_POCKET
  const save = async () => {
    const node = sheetRef.current?.firstElementChild
    if (!(node instanceof HTMLElement)) return
    setIsBusy(true)
    const isOk = await saveNode(node, `ai-office-paper-${paper.no}.png`).then(() => true, () => false)
    setIsBusy(false)
    showToast({ kind: isOk ? 'ok' : 'err', title: t(isOk ? 'd3.paper.saved' : 'd3.paper.saveFail') })
    if (isOk) setIsSaving(false)
  }
  const turn = (to: number) => papers[to] && void openPaper(papers[to].id)
  const wishHere = (wish: Wish3d) => {
    closePaper()
    onWish(wish)
  }
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && closePaper()} win={{ w: 620 }}>
      <DialogContent className="max-w-[620px] gap-0 p-0! phone:p-0!" aria-describedby={undefined}>
        <DialogTitle className="px-5 pt-4 pb-3 text-base">{t(paper.kind === 'extra' ? 'd3.paper.extra' : 'd3.paper')}</DialogTitle>
        <HiddenContext value={isSaving && isHidden}>
          <div ref={sheetRef} className="np-desk">
            <Sheet paper={paper} onWish={!isSaving && paper.corners.some((c) => c.key === 'want' && openWishes.some((w) => w.id === c.who.id && w.kind === c.wish)) ? wishHere : null} />
          </div>
        </HiddenContext>
        <div className="flex flex-wrap items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {isSaving ? (
            <>
              <Button variant="ghost" size="icon" aria-label={t('common.cancel')} title={t('common.cancel')} onClick={() => setIsSaving(false)}>
                <ArrowLeftIcon />
              </Button>
              <label className="mr-auto flex items-center gap-2 text-sm">
                <Switch checked={!isHidden} onCheckedChange={(v) => setIsHidden(!v)} /> {t('d3.paper.show')}
              </label>
              <Button disabled={isBusy} onClick={() => void save()}>
                <DownloadIcon /> {t('d3.paper.saveNow')}
              </Button>
              {isHidden && <DialogDescription className="text-muted-foreground w-full text-xs">{t('d3.paper.saveHint')}</DialogDescription>}
            </>
          ) : (
            <>
              <Button variant="ghost" size="icon" disabled={!papers[at + 1]} aria-label={t('d3.paper.prev')} title={t('d3.paper.prev')} onClick={() => turn(at + 1)}>
                <ChevronLeftIcon />
              </Button>
              <span className="text-muted-foreground text-sm tabular-nums">{t('d3.paper.no', { n: paper.no })}</span>
              <Button variant="ghost" size="icon" disabled={at === 0} aria-label={t('d3.paper.next')} title={t('d3.paper.next')} onClick={() => turn(at - 1)}>
                <ChevronRightIcon />
              </Button>
              {canSave && (
                <Button variant="secondary" className="ml-auto" onClick={() => setIsSaving(true)}>
                  <DownloadIcon /> {t('d3.paper.save')}
                </Button>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Cover({ paper, isUnread }: { paper: Paper3d; isUnread: boolean }) {
  const headline = useHeadline(paper)
  return (
    <li>
      <Button variant="ghost" className="np-mini" data-kind={paper.kind} onClick={() => void openPaper(paper.id)}>
        <small>
          {t('d3.paper.no', { n: paper.no })} {isUnread && <i aria-label={t('d3.paper.new')} className="bg-primary inline-block size-1.5 rounded-full align-middle" />}
        </small>
        <b>{headline}</b>
      </Button>
    </li>
  )
}
/** 지난 신문이 꽂힌 책장 (경영 현황 → 회사) */
export function PaperShelf() {
  const papers = usePapers((s) => s.papers)
  const news = useOffice((s) => s.office3d?.news)
  if (!papers) return null
  return (
    <div>
      <h3 className="text-muted-foreground text-xs">{t('d3.paper.shelf')}</h3>
      {papers.length === 0 && <p className="text-muted-foreground mt-1 text-xs">{t('d3.paper.none')}</p>}
      <ul className="mt-1.5 grid grid-cols-3 gap-2">
        {papers.map((p) => (
          <Cover key={p.id} paper={p} isUnread={!!news?.unread.includes(p.id)} />
        ))}
      </ul>
      {papers.length > 0 && !news?.hasStand && <p className="text-muted-foreground mt-1.5 text-xs">{t('d3.paper.collect')}</p>}
    </div>
  )
}
