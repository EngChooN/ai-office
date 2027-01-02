// 직원들의 대화 전체 보기 · 직원의 한마디에 답하기 · 오늘 우리 사무실 (01-02 대표, 시안 feedback-0102/alive 6~8번)
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { HeartIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { FIX_MAX, type DayStory, type LifeTalk, type LifeWord } from '@shared/officeLife'
import { Face, LoadingNote } from '../today/parts'
import { openWorkCard } from '../work/workUi'
import { AiTeamDialog } from '../AiTeamDialog'
import { CompanyDialog } from './CompanyDialog'
import { tellFail, useLife, useLifeUi } from './lifeUi'

/** 닫히는 동안에도, 목록에서 빠진 뒤에도 마지막에 보던 것을 그대로 그린다 */
function useLast<T>(now: T | undefined): T | undefined {
  const last = useRef(now)
  if (now) last.current = now
  return now ?? last.current
}
const useStaffName = () => {
  const staff = useOffice((s) => s.staff)
  return (id: string) => staff.find((s) => s.id === id)
}

function TalkDialog() {
  const id = useLifeUi((s) => s.talkId)
  const { talks } = useLife()
  const find = useStaffName()
  const x = useLast<LifeTalk>(talks.find((q) => q.id === id))
  if (!x) return null
  const same = (q: LifeTalk) => (q.a === x.a && q.b === x.b) || (q.a === x.b && q.b === x.a)
  const before = talks.slice(0, talks.findIndex((q) => q.id === x.id)).findLast((q) => q.toldAt !== null && q.memo && same(q))
  const [a, b] = [find(x.a), find(x.b)]
  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && useLifeUi.setState({ talkId: null })} win={{ w: 440 }}>
      <DialogContent className="max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{[a?.name, b?.name].filter(Boolean).join(' · ')}</DialogTitle>
          <DialogDescription>{before ? t('life.talk.before', { memo: before.memo }) : t('life.talk.note')}</DialogDescription>
        </DialogHeader>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {x.lines.map((l, i) => {
            const isB = l.by === 'b'
            return (
              <li key={i} className={cn('flex items-end gap-2', isB && 'flex-row-reverse')}>
                <Face staff={isB ? b : a} size={32} />
                <span className={cn('phone:text-base max-w-[75%] rounded-[16px] px-3.5 py-2 text-sm leading-[22px] [overflow-wrap:anywhere]', isB ? 'rounded-br-[4px] bg-(--sel)' : 'rounded-bl-[4px] bg-(--fill)')}>{l.text}</span>
              </li>
            )
          })}
        </ul>
        {before && <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('life.talk.note')}</p>}
      </DialogContent>
    </Dialog>
  )
}

function WordDialog() {
  const id = useLifeUi((s) => s.wordId)
  const { words } = useLife()
  const find = useStaffName()
  const w = useLast<LifeWord>(words.find((q) => q.id === id))
  const [text, setText] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  useEffect(() => setText(''), [id])
  if (!w) return null
  const s = find(w.staffId)
  const name = s?.name ?? ''
  // 보내는 사이 다른 직원의 창을 열었으면 그 창은 닫지 않는다
  const close = () => useLifeUi.setState((u) => (u.wordId === w.id ? { wordId: null } : u))
  const send = async (run: () => Promise<unknown>, after: () => void) => {
    setIsBusy(true)
    try {
      await run()
      close()
      after()
    } catch (e) {
      tellFail(e)
    }
    setIsBusy(false)
  }
  const redo = (note: string) => window.office.reworkTask(w.taskId, note)
  const redone = () => showToast({ kind: 'ok', title: t('life.word.redoing', { name }), desc: w.title, taskId: w.taskId })
  const praise = () =>
    send(
      () => window.office.replyWord(w.id, { kind: 'praise' }),
      () => {
        useLifeUi.setState((u) => ({ cheer: { staffId: w.staffId, n: (u.cheer?.n ?? 0) + 1 } }))
        showToast({ kind: 'ok', title: t('life.word.praised', { name }) })
      },
    )
  /** 앞으로 지킬 점: 지침에 적는다. 이번 결과도 고칠지는 한 번 더 고른다 */
  const keep = (fix: string) =>
    send(
      () => window.office.replyWord(w.id, { kind: 'fix', text: fix }),
      () => showToast({ kind: 'ok', title: t('life.word.kept', { text: fix }), desc: name, ms: 9000, actions: [{ label: t('life.word.redo'), onClick: () => void redo(fix).then(redone, tellFail) }] }),
    )
  /** 이번 일에서만 고칠 점: 지침에는 적지 않는다 */
  const fix = () =>
    send(async () => {
      await redo(text.trim())
      await window.office.replyWord(w.id, { kind: 'close' })
    }, redone)
  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && close()} win={{ w: 440 }}>
      <DialogContent className="max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>{w.title}</DialogDescription>
        </DialogHeader>
        <div className="flex items-end gap-2">
          <Face staff={s} size={48} />
          <p className="phone:text-base m-0 min-w-0 rounded-[16px] rounded-bl-[4px] bg-(--fill) px-3.5 py-2.5 text-sm leading-[22px] [overflow-wrap:anywhere]">{w.text}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={isBusy} onClick={() => void praise()}>
            <HeartIcon /> {t('life.word.good')}
          </Button>
          {w.fixes.map((f) => (
            <Chip key={f} disabled={isBusy} onClick={() => void keep(f)}>
              {f}
            </Chip>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim() && !isBusy) void fix()
          }}
        >
          <Input value={text} maxLength={FIX_MAX} onChange={(e) => setText(e.target.value)} placeholder={t('life.word.ph')} aria-label={t('life.word.ph')} className="min-w-0 flex-1" />
          {text.trim() && (
            <Button type="submit" disabled={isBusy}>
              {t('life.word.send')}
            </Button>
          )}
        </form>
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => {
            close()
            openWorkCard(w.taskId)
          }}
        >
          {t('life.word.see')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}

function StoryRow({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <li className="flex flex-col gap-0.5 rounded-(--r-in) bg-(--surface-2) px-3.5 py-3">
      <b className="phone:text-base text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{title}</b>
      {children && <span className="text-muted-foreground phone:text-base text-[13px] leading-5 [overflow-wrap:anywhere]">{children}</span>}
    </li>
  )
}
function StoryDialog() {
  const isOpen = useLifeUi((s) => s.isStoryOpen)
  const find = useStaffName()
  const [story, setStory] = useState<DayStory | null>(null)
  const close = () => useLifeUi.setState({ isStoryOpen: false })
  useEffect(() => {
    if (!isOpen) return
    let isLive = true
    setStory(null)
    window.office.officeStory().then(
      (s) => isLive && setStory(s),
      (e: unknown) => {
        if (!isLive) return
        close()
        tellFail(e)
      },
    )
    return () => {
      isLive = false
    }
  }, [isOpen])
  const name = (id: string) => find(id)?.name ?? ''
  const pair = ({ a, b }: { a: string; b: string }) => ({ a: name(a), b: name(b) })
  const isEmpty = story && !story.doneCount && !story.talks.length && !story.praised.length && !story.pals.length
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && close()} win={{ w: 480 }}>
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{t('life.story.title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('life.story.open')}</DialogDescription>
        </DialogHeader>
        {!story ? (
          <LoadingNote text={t('v3office.loading')} />
        ) : isEmpty ? (
          <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('life.story.none')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {story.doneCount > 0 && <StoryRow title={t('life.story.done', { n: story.doneCount })}>{story.done.map((x) => `${name(x.staffId)} · ${x.title}`).join(' / ')}</StoryRow>}
            {story.praised.map((x) => (
              <StoryRow key={x.staffId + x.title} title={t('life.story.praised', { name: name(x.staffId) })}>{x.title}</StoryRow>
            ))}
            {story.pals.map((x) => (
              <StoryRow key={x.a + x.b} title={t(x.isBest ? 'life.story.best' : 'life.story.pal', pair(x))}>{t('life.story.pal.why')}</StoryRow>
            ))}
            {story.talks.map((x) => (
              <StoryRow key={x.a + x.b + x.memo} title={t('life.story.talk', pair(x))}>{x.memo}</StoryRow>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function LifeDialogs() {
  const isCompanyOpen = useLifeUi((s) => s.isCompanyOpen)
  const isTeamOpen = useLifeUi((s) => s.isTeamOpen)
  const closeTeam = () => useLifeUi.setState({ isTeamOpen: false })
  return (
    <>
      <TalkDialog />
      <WordDialog />
      <StoryDialog />
      <CompanyDialog open={isCompanyOpen} onClose={() => useLifeUi.setState({ isCompanyOpen: false })} />
      <AiTeamDialog
        open={isTeamOpen}
        onClose={closeTeam}
        onManual={() => {
          closeTeam()
          useOffice.getState().setHireOpen(true)
        }}
        onDone={({ staffIds }) => {
          closeTeam()
          useOffice.getState().select(staffIds[0])
        }}
      />
    </>
  )
}
