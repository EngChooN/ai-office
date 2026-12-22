import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronDownIcon, PlusIcon, RotateCwIcon, SendIcon } from 'lucide-react'
import { Button, PhoneHit } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { AttachButton, AttachmentView, DraftAttachments, pasteCodeBlock, useDraftAttachments } from '@/components/attachments'
import { Markdown } from '@/components/markdown'
import { handleComposerKey, NEWLINE_HINT } from '@/lib/composerKeys'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { EMPTY_SECRETARY, type Attachment, type SecretaryMessage } from '@shared/types'
import { ApprovalCards } from './ApprovalCards'
import { ConfirmCard } from './ConfirmCard'
import { EditCompareCard } from './EditCompareCard'
import { useDraft } from '@/lib/drafts'
import { useSecretaryDraft } from './draft'
import { SecretaryFace } from './SecretaryFace'
import { QueuedBadge, useQueuePosition } from './QueuedBadge'
import { fmtDate, t } from '@shared/i18n'
import { QUEUE_MAX } from '@shared/secretaryQueue'
import { countsAsStaff } from '@shared/quickChat'
import { isResumable, type SecretaryResumeFail } from '@shared/secretaryProgress'
import { IS_TOUCH } from '@/shell'
import { findSecretaryHits, stepIndex } from '@shared/chatFind'
import { SearchField, useSearchHighlight } from '../ChatExtras'
import { Banner, Clamp } from '../staffPanel/parts'
import { CopyMenuBubble } from '../talkKit'
import { StepsCard } from '../StepsCard'
import { CancelButton, StopButton } from '../StopControls'
import { SendModeMenu, type SendMode } from '@/components/send-mode-menu'
import { TypingDots } from '@/components/typing-dots'
import { continuesRun } from '@shared/chatRun'

// 비서 대화: 대화방 말풍선·입력줄과 같은 모양 (시안 secretary.js .bub · R.roomInput). 비서 화면과 ⌘K 빠른 창이 함께 쓴다

export const useSecretary = () => useOffice((s) => s.secretary ?? EMPTY_SECRETARY)

const HM: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }
const timeText = (ts: number) => fmtDate(ts, HM)

/** 칩에 넣을 카드 제목 — 길면 앞부분만 */
const clipTitle = (title: string) => (title.length > 24 ? `${title.slice(0, 24)}…` : title)

/** 예시 질문 (완료 기준 ★ 질문에서) — 이름이 들어가는 칩은 이 사무실 직원으로 채운다 */
export function useExampleQuestions() {
  const staff = useOffice((s) => s.staff)
  // 연습·빠른 대화 임시 직원은 예시에 이름을 쓰지 않는다
  const hired = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
  const qa = hired.find((s) => /QA|큐에이|테스트/i.test(s.role)) ?? hired[0]
  const designer = hired.find((s) => /디자/.test(s.role))
  // 방금 끝낸 확인 카드가 있으면 이어 묻기 칩을 앞에 (시안 done: "배너 진행 상황 알려 줘")
  const lastCard = useOffice((s) => (s.secretary ?? EMPTY_SECRETARY).messages.findLast((m) => m.card?.kind === 'confirm')?.card)
  const doneTitle = lastCard?.status === 'done' ? clipTitle(lastCard.title) : ''
  const follow = doneTitle ? [t('v2sec.follow.progress', { title: doneTitle }), t('v2sec.follow.next')] : []
  return [
    ...follow,
    t('secretary.ex.status'),
    t('secretary.ex.approvals'),
    t('secretary.ex.overnight'),
    t('secretary.ex.hire'),
    designer ? t('secretary.ex.designNamed', { name: designer.name }) : t('secretary.ex.design'),
    qa ? t('secretary.ex.guideNamed', { name: qa.name }) : t('secretary.ex.guide'),
  ]
}

/** 예시 질문 칩 4개 줄 (시안 .chiprow: 줄바꿈). 대화가 없을 때만 — 비서 첫 화면·빠른 비서 빈 화면.
 *  대화 중 입력줄 위 칩은 12-06 대표 지적(공간 낭비)으로 없앴다 */
export function ExampleChips({ className }: { className?: string }) {
  const questions = useExampleQuestions().slice(0, 4)
  const isBusy = useOffice((s) => (s.secretary ?? EMPTY_SECRETARY).isBusy)
  return (
    <div role="group" aria-label={t('v2sec.quick.faq')} className={cn('flex flex-wrap gap-2', className)}>
      {questions.map((q) => (
        // 처음 화면의 출발점 단추 — 유리 알약 (25절 4번), 크기는 칩 그대로
        <button
          key={q}
          type="button"
          disabled={isBusy}
          className="glass-field inline-flex h-auto min-h-9 max-w-full shrink-0 items-center rounded-(--r-pill) border-0 px-4 py-1.5 text-[13px] font-semibold whitespace-normal text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--focus) focus-visible:outline-solid disabled:cursor-not-allowed disabled:text-muted-foreground phone:min-h-12 phone:text-base"
          onClick={() => void window.office.secretaryAsk(q)}
        >
          {q}
        </button>
      ))}
    </div>
  )
}

/** 아침 요약 아래 [다시 안 보기] — 누르면 설정이 꺼지고 안내 문구로 바뀐다 */
function BriefOff() {
  const isOn = useOffice((s) => s.settings.isSecretaryBriefOn)
  if (!isOn) return <span className="text-muted-foreground text-xs phone:text-base">{t('secretary.brief.offDone')}</span>
  return (
    <button type="button" onClick={() => void window.office.updateSettings({ isSecretaryBriefOn: false })} className="text-muted-foreground self-start text-xs underline-offset-2 hover:underline phone:text-base">
      {t('secretary.brief.off')}
    </button>
  )
}

/** 상한에 걸려 멈춘 안내 아래 [이어서 하기] — 누르면 답하는 동안 꺼지고, 비서가 실제로 일을 시작하면 서버가 '썼음'으로 바꿔 사라진다 (시작 전에 실패하면 다시 누를 수 있다). 그 뒤 새 질문을 했으면 안 보인다.
 *  다른 기기에서 먼저 눌러 늦게 누른 쪽은 버튼이 사라져도 안내 한 줄을 남긴다 */
function ResumeButton({ noticeId }: { noticeId: number }) {
  const { messages, isBusy } = useSecretary()
  const [failed, setFailed] = useState<SecretaryResumeFail | null>(null)
  const isOpen = isResumable(messages, noticeId)
  if (!isOpen && !failed) return null
  const press = async () => {
    const r = await window.office.secretaryResume(noticeId)
    setFailed(r.ok ? null : r.reason)
  }
  // 버튼이 없어졌으면(다른 기기에서 먼저 시작 등) 어떤 이유로 못 눌렀든 "이미 이어서 하는 중"
  const error = !failed ? '' : !isOpen || failed === 'gone' ? t('secretary.resume.gone') : failed === 'rate' ? t('secretary.queue.rate') : t('secretary.resume.busy')
  return (
    <>
      {isOpen && (
        <Button size="sm" variant="outline" disabled={isBusy} onClick={() => void press()} className={cn(IS_TOUCH && 'min-h-9 px-4')}>
          <RotateCwIcon />
          {t('secretary.resume.button')}
        </Button>
      )}
      {error && <span className="text-muted-foreground text-xs phone:text-base">{error}</span>}
    </>
  )
}

/** 말풍선 머리: 얼굴·이름·시각 (내 말은 시각·나) */
function Who({ isMe, ts }: { isMe?: boolean; ts: number }) {
  return (
    <div className={cn('text-muted-foreground mb-1 flex items-center gap-2 text-xs leading-[18px] phone:text-sm', isMe && 'justify-end')}>
      {isMe ? (
        <>
          <span className="tabular-nums">{timeText(ts)}</span>
          <b className="text-foreground font-semibold">{t('v2sec.me')}</b>
        </>
      ) : (
        <>
          <SecretaryFace className="size-6" />
          <b className="text-foreground font-semibold">{t('secretary.name')}</b>
          <span className="tabular-nums">{timeText(ts)}</span>
        </>
      )}
    </div>
  )
}

/** 묶음 안 말풍선의 시간: PC에서 마우스를 올리거나 안에 초점이 있을 때만 (폰엔 없음) */
function RunTime({ ts }: { ts: number }) {
  return <span className="text-muted-foreground shrink-0 text-[11px] leading-[22px] tabular-nums opacity-0 transition-opacity group-focus-within/run:opacity-100 group-hover/run:opacity-100 phone:hidden">{timeText(ts)}</span>
}

/** isContinued: 같은 쪽이 이어 말한 글 — 얼굴·이름·시각 줄 없이 말풍선만 (연속 메시지 묶기) */
export const SecretaryBubble = memo(function SecretaryBubble({ message: m, onRetry, isContinued = false }: { message: SecretaryMessage; onRetry?: () => void; isContinued?: boolean }) {
  if (m.role === 'notice')
    return (
      <div className="flex flex-col items-center gap-1.5">
        <span className="bg-(--surface-2) text-muted-foreground max-w-[90%] rounded-(--r-in) px-3 py-1 text-xs whitespace-pre-wrap phone:text-base">{m.text}</span>
        {m.resume && <ResumeButton noticeId={m.id} />}
      </div>
    )
  if (m.role === 'me') return <MyBubble message={m} isContinued={isContinued} />
  if (m.steps)
    return (
      <div className="flex w-full min-w-0 flex-col">
        {!isContinued && <Who ts={m.ts} />}
        <StepsCard steps={m.steps} />
      </div>
    )
  const hasBox = Boolean(m.card || m.approvalIds)
  const bubble = (m.text.trim() || m.isError) && (
        <CopyMenuBubble
          text={m.isError ? '' : m.text}
          className={cn(
            'selectable min-w-0 self-start rounded-[18px] px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] phone:text-base phone:leading-6',
            !isContinued && 'rounded-tl-[4px]',
            m.isError ? 'bg-(--err-bg) text-foreground' : 'bg-(--fill)',
            hasBox && 'max-w-[min(560px,92%)]',
          )}
        >
          {m.isError ? (
            // 앱이 쓴 안내라 마크다운으로 (로그인 안내의 화면 링크·번호 목록 #20)
            <div className="flex flex-col gap-2">
              <b className="font-semibold text-(--err)">! {t('v2sec.error.title')}</b>
              <Markdown>{m.text}</Markdown>
              <span className="text-muted-foreground">{t('v2sec.error.kept')}</span>
              {onRetry && (
                <Button size="sm" variant="secondary" className="self-start" onClick={onRetry}>
                  <RotateCwIcon /> {t('v2sec.error.retry')}
                </Button>
              )}
            </div>
          ) : (
            <Clamp lines={3} moreKey="v2sec.more" lessKey="v2sec.less">
              <Markdown>{m.text}</Markdown>
            </Clamp>
          )}
        </CopyMenuBubble>
      )
  return (
    <div className={cn('flex min-w-0 flex-col', hasBox ? 'w-full' : 'max-w-[min(560px,92%)]')}>
      {!isContinued && <Who ts={m.ts} />}
      {bubble && isContinued ? (
        <div className="flex min-w-0 items-end gap-1.5">
          {bubble}
          <RunTime ts={m.ts} />
        </div>
      ) : (
        bubble
      )}
      {m.approvalIds ? (
        <ApprovalCards ids={m.approvalIds} />
      ) : m.card ? (
        <div className="mt-2 min-w-0">{m.card.kind === 'edit' ? <EditCompareCard card={m.card} /> : <ConfirmCard card={m.card} />}</div>
      ) : null}
      {m.isBrief && (
        <div className="mt-1">
          <BriefOff />
        </div>
      )}
    </div>
  )
})

/** 내 말풍선: 차례를 기다리는 동안은 흐리게 + '차례 기다림 · n번째' 줄 */
function MyBubble({ message: m, isContinued }: { message: SecretaryMessage; isContinued: boolean }) {
  const isQueued = useQueuePosition(m.id) > 0
  const isAnswering = useOffice((s) => s.secretary?.answering === m.id)
  const bubble = m.text.trim() && <CopyMenuBubble text={m.text} className={cn('bg-(--sel) text-foreground selectable min-w-0 rounded-[18px] px-3 py-2 text-sm leading-[22px] whitespace-pre-wrap [overflow-wrap:anywhere] phone:text-base phone:leading-6', !isContinued && 'rounded-tr-[4px]', (isQueued || m.isCanceled) && 'opacity-60')}>{m.text}</CopyMenuBubble>
  return (
    <div className="ml-auto flex max-w-[min(560px,88%)] min-w-0 flex-col items-end">
      {!isContinued && <Who isMe ts={m.ts} />}
      {bubble && isContinued ? (
        <div className="flex min-w-0 items-end justify-end gap-1.5">
          <RunTime ts={m.ts} />
          {bubble}
        </div>
      ) : (
        bubble
      )}
      {/* 붙인 파일 (단체방·빠른 대화와 같은 첨부 보기) */}
      {m.attachments?.length ? (
        <div className={cn('mt-1.5 flex justify-end', isQueued && 'opacity-60')}>
          <AttachmentView attachments={m.attachments} size="sm" />
        </div>
      ) : null}
      {isQueued && (
        <div className="mt-1">
          <QueuedBadge msgId={m.id} />
        </div>
      )}
      {isAnswering && <CancelButton isStarted onCancel={() => window.office.secretaryCancelAsk(m.id)} className="mt-1" />}
      {m.isCanceled && <span className="text-muted-foreground mt-1 text-xs phone:text-sm">{t('sent.canceled')}</span>}
      {m.stopped && !m.isCanceled && <span className="text-muted-foreground mt-1 text-xs phone:text-sm">{t('sent.stopped')}</span>}
    </div>
  )
}

/** 찾기 결과로 갈 말풍선 — seq는 같은 말풍선으로 다시 갈 때도 움직이게 */
export interface SecretaryFocus {
  id: number
  seq: number
}

const MD = { month: 'long', day: 'numeric' } as const

/** 앞 대화 요약 줄 (시안 .secretary-sum): "앞 대화 요약 · 11월 28일 ~ 12월 2일 · 대화 214개 · [펼치기]" */
function SummaryRow({ text, from, to, count }: { text: string; from?: number; to?: number; count?: number }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className="bg-(--surface-2) text-muted-foreground rounded-(--r-in) px-3 py-2.5 text-[13px] leading-5 phone:text-base phone:leading-6">
      <div className="flex flex-wrap items-center gap-2">
        <ChevronDownIcon aria-hidden className={cn('size-4 shrink-0 transition-transform', isOpen && 'rotate-180')} />
        <b className="text-foreground font-semibold">{t('v2sec.summary.title')}</b>
        {from && to && count ? <span>· {t('v2sec.summary.range', { from: fmtDate(from, MD), to: fmtDate(to, MD), n: count })}</span> : null}
        <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((v) => !v)} className="text-primary font-semibold hover:underline">
          {t(isOpen ? 'v2sec.summary.close' : 'v2sec.summary.open')}
        </button>
      </div>
      {isOpen && <p className="selectable text-foreground mt-2 whitespace-pre-wrap">{text}</p>}
    </div>
  )
}

/** 과거를 읽는 중인지 (맨 아래에서 이만큼 넘게 올라가 있으면) — 새 글이 와도 끌어내리지 않는다 (dir §5) */
const NEAR_BOTTOM_PX = 160

/**
 * 대화 목록. since를 주면 그 뒤 대화만 (빠른 창). searchQuery·focus는 비서 화면의 대화 찾기.
 * 스크롤 칸(data-secretary-scroll)이 위에 있으면 맨 아래 가까울 때만 새 글을 따라 내려간다 — 내가 보낸 글은 늘 보이게
 */
export function SecretaryMessages({ since, className, empty, searchQuery = '', focus = null }: { since?: number; className?: string; empty?: ReactNode; searchQuery?: string; focus?: SecretaryFocus | null }) {
  const { messages, isBusy, activity, summary, summaryFrom, summaryTo, summaryCount } = useSecretary()
  const shown = useMemo(() => (since ? messages.filter((m) => m.ts >= since) : messages), [messages, since])
  // 화면을 연 뒤에 온 글만 아래에서 올라오며 나타난다 (29절 10번)
  const [openedAt] = useState(() => Date.now())
  const endRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const isNearRef = useRef(true)
  useEffect(() => {
    const el = box?.closest<HTMLElement>('[data-secretary-scroll]')
    if (!el) return
    const onScroll = () => {
      isNearRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX
    }
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [box])
  const last = shown.at(-1)
  // 중괄호로 감싼다: 요즘 Chrome의 scrollIntoView는 Promise를 돌려줘서 그대로 돌려주면 React가 정리 함수로 부른다
  useLayoutEffect(() => {
    if (isNearRef.current || last?.role === 'me') endRef.current?.scrollIntoView({ block: 'end' })
  }, [shown.length, isBusy, last?.card?.status, last?.role])
  // 대화 찾기: 찾는 말 표시 · 결과로 고른 말풍선으로 스크롤하고 잠깐 강조 (단체방과 같은 방식)
  useSearchHighlight(box, searchQuery, shown)
  const [flashId, setFlashId] = useState<number | null>(null)
  useEffect(() => {
    if (!focus) return
    box?.querySelector(`[data-secretary-id="${focus.id}"]`)?.scrollIntoView({ block: 'center' })
    setFlashId(focus.id)
    const timer = setTimeout(() => setFlashId(null), 1600)
    return () => clearTimeout(timer)
  }, [focus, box])
  const lastMine = [...messages].reverse().find((m) => m.role === 'me')
  const retry = lastMine ? () => void window.office.secretaryAsk(lastMine.text, lastMine.attachments) : undefined
  // 연속 메시지 묶기: 내 말·비서 말이 5분 안에 이어지면 묶는다. 안내 줄·오류 말풍선은 앞뒤를 끊는다
  const continued = useMemo(() => {
    const ids = new Set<number>()
    let prev: SecretaryMessage | null = null
    for (const m of shown) {
      if (m.role === 'notice' || m.isError) {
        prev = null
        continue
      }
      if (continuesRun(prev && { from: prev.role, ts: prev.ts }, { from: m.role, ts: m.ts })) ids.add(m.id)
      prev = m
    }
    return ids
  }, [shown])
  if (shown.length === 0 && !isBusy) return <>{empty}</>
  return (
    <div ref={setBox} className={cn('flex flex-col gap-4', className)}>
      {summary && !since && <SummaryRow text={summary} from={summaryFrom} to={summaryTo} count={summaryCount} />}
      {shown.map((m) => (
        // 묶음 안 글은 위 글과 4px만 띄운다 (목록 간격 16px - 12px)
        <div key={m.id} data-secretary-id={m.id} className={cn('group/run flex min-w-0 rounded-(--r-in)', continued.has(m.id) && '-mt-3', m.ts > openedAt && 'mo-rise', flashId === m.id && 'mo-flash')}>
          <SecretaryBubble message={m} onRetry={m.isError ? retry : undefined} isContinued={continued.has(m.id)} />
        </div>
      ))}
      {isBusy && (
        <div className="mo-rise flex min-w-0 flex-col">
          <Who ts={Date.now()} />
          <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-muted-foreground bg-(--fill) rounded-[18px] rounded-tl-[4px] px-3 py-2 text-sm phone:text-base">
            {activity || t('secretary.thinking').replace(/…$/, '')} <TypingDots className="ml-0.5 align-middle" />
          </span>
          <StopButton onStop={() => window.office.secretaryStop()} />
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  )
}

const SEARCH_GO_DELAY_MS = 250

/** 비서가 답하는 중일 때만 보이는 보내는 방식 — 비서 화면·⌘K·바탕화면 비서 공통. 쉬는 중이면 늘 바로 보낸다 */
export function useSecretarySendMode() {
  const isBusy = useOffice((s) => (s.secretary ?? EMPTY_SECRETARY).isBusy)
  const [mode, setMode] = useState<SendMode>('after')
  return { isBusy, mode, setMode, isNow: isBusy && mode === 'now' }
}

export const SecretarySendMode = ({ mode, onPick, className }: { mode: SendMode; onPick: (m: SendMode) => void; className?: string }) => <SendModeMenu className={className} mode={mode} onPick={onPick} label={t('v2staff.composer.mode')} hints={{ after: 'v2sec.mode.afterHint', now: 'v2sec.mode.nowHint' }} />

/** 비서에게 보내기 — 끼어들 때만 셋째 자리를 붙인다 (예전 버전 PC는 두 자리만 받는다) */
export const askSecretary = (text: string, attachments: Attachment[], isNow: boolean) => (isNow ? window.office.secretaryAsk(text, attachments, 'now') : window.office.secretaryAsk(text, attachments.length ? attachments : undefined))

/** 비서 대화 찾기 줄 (#18): 단체방 찾기 줄을 그대로 쓰고, 결과는 화면에 있는 비서 대화에서 바로 찾는다 */
export function SecretarySearch({ onClose, onQuery, onGo }: { onClose: () => void; onQuery: (q: string) => void; onGo: (id: number) => void }) {
  const { messages } = useSecretary()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const hits = useMemo(() => findSecretaryHits(messages, query), [messages, query])
  // 새 대화가 와서 결과가 줄어도 칸을 넘지 않게
  const current = Math.min(index, Math.max(hits.length - 1, 0))
  const hitsRef = useRef(hits)
  hitsRef.current = hits
  useEffect(() => {
    const q = query.trim()
    onQuery(q)
    setIndex(0)
    if (!q) return
    // 치는 동안 매번 끌려가지 않게 잠깐 멈췄을 때 가장 최근 결과로
    const timer = setTimeout(() => {
      const first = hitsRef.current[0]
      if (first !== undefined) onGo(first)
    }, SEARCH_GO_DELAY_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 찾는 말이 바뀔 때만
  }, [query])
  useEffect(() => () => onQuery(''), [onQuery])
  const move = (step: number) => {
    const next = stepIndex(current, step, hits.length)
    if (next === null) return
    setIndex(next)
    onGo(hits[next])
  }
  return <SearchField query={query} onChange={setQuery} total={hits.length} index={current} onMove={move} onClose={onClose} />
}

/** 보내지 못한 까닭 — 입력 위 띠로 보인다 (시안 error ③) */
export type SendFail = { kind: 'full' | 'rate' | 'failed' } | { kind: 'custom'; text: string }

export function FailBand({ fail }: { fail: SendFail }) {
  if (fail.kind === 'custom') return <Banner tone="wait" title={fail.text} />
  if (fail.kind === 'full') return <Banner tone="wait" title={t('v2sec.band.full', { n: QUEUE_MAX })} desc={t('v2sec.band.fullDesc')} />
  if (fail.kind === 'rate') return <Banner tone="wait" title={t('v2sec.band.rate')} desc={t('v2sec.band.rateDesc')} />
  return <Banner tone="wait" title={t('v2sec.band.failed')} desc={t('v2sec.band.failedDesc')} />
}

const sizeText = (n: number) => `${Math.max(1, Math.round(n / 1024 / 1024))}MB`

/**
 * 비서 입력줄 (시안 R.roomInput: ＋ · 둥근 입력칸 · 보내기). 보내지 못하면 쓴 글·붙인 파일을 되돌리고 입력 위에 띠로 까닭을 보인다 — 그 사이 새로 쓴 글은 덮어쓰지 않는다.
 * ＋는 파일 붙이기 하나라 메뉴 없이 바로 고르기 (빠른 대화 입력 줄과 같은 방식) — 붙인 파일은 칩으로 보이고 ×로 뺀다. 붙여넣기·끌어 놓기도 된다.
 * onSubmit을 주면 비서 대신 그쪽으로 보낸다 (바탕화면 비서 펼침 창에서 직원·대화방에 보낼 때 — 그때는 ＋가 없다). placeholder: 좁은 창은 짧은 안내로 바꿔 끼운다
 */
export function SecretaryComposer({
  autoFocus,
  onSent,
  placeholder,
  onSubmit,
  sendFailedText = t('deskPet.sendFailed'),
  draftKey,
  disabled = false,
}: {
  autoFocus?: boolean
  onSent?: () => void
  placeholder?: string
  onSubmit?: (text: string) => Promise<unknown> | void
  sendFailedText?: string
  /** 주면 쓰던 글·붙인 파일을 다른 페이지에 갔다 와도 남긴다 (비서 페이지만 — ⌘K·펫 창은 창이 따로라 저장소를 같이 못 쓴다) */
  draftKey?: string
  /** 대화를 불러오는 동안 잠근다 */
  disabled?: boolean
}) {
  const local = useState('')
  const kept = useDraft(draftKey ?? '', '')
  const [draft, setDraft] = draftKey ? kept : local
  const [fail, setFail] = useState<SendFail | null>(null)
  const [tooBig, setTooBig] = useState<File[]>([])
  const files = useDraftAttachments(draftKey ? `${draftKey}:files` : undefined, setTooBig)
  // 바탕화면 비서 펼침 창(onSubmit)은 글만 보낸다
  const canAttach = !onSubmit
  const sendMode = useSecretarySendMode()
  const ref = useRef<HTMLTextAreaElement>(null)
  const prefill = useSecretaryDraft((s) => s.prefill)
  // 채우기 신호는 한 번만 쓴다 — 남겨 두면 다른 페이지에 갔다 와서 다시 그려질 때 고쳐 쓴 글을 덮어쓴다
  useEffect(() => {
    if (!prefill) return
    setDraft(prefill.text)
    useSecretaryDraft.setState({ prefill: null })
    ref.current?.focus()
  }, [prefill])
  const hasFiles = canAttach && files.files.length > 0
  const send = () => {
    const text = draft.trim()
    if ((!text && !hasFiles) || disabled) return
    const picked = canAttach ? files.files : []
    setDraft('')
    files.clear()
    setFail(null)
    setTooBig([])
    // 그 사이 새로 쓴 글·붙인 파일은 덮어쓰지 않는다
    const restore = (why: SendFail | null) => {
      setDraft((now) => (now.trim() ? now : text))
      if (picked.length) files.restore(picked)
      setFail(why)
    }
    if (onSubmit) {
      void Promise.resolve(onSubmit(text)).catch(() => restore({ kind: 'custom', text: sendFailedText }))
    } else {
      // 비서: 기다리는 줄이 꽉 찼거나 너무 잦으면 main이 받지 않는다 — 대화에 남지 않으니 입력창에 그대로 둔다
      void files
        .upload(picked)
        .then((attachments) => askSecretary(text, attachments, sendMode.isNow))
        .then((r) => {
          if (r && !r.ok) restore(r.reason === 'empty' ? null : { kind: r.reason })
        })
        .catch(() => restore({ kind: 'failed' }))
    }
    onSent?.()
  }
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => handleComposerKey(e, send, setDraft)
  return (
    <div className="flex flex-col gap-2">
      {fail && <FailBand fail={fail} />}
      {tooBig.length > 0 && <FailBand fail={{ kind: 'custom', text: tooBig.map((f) => t('talk.attach.tooBig', { name: f.name, size: sizeText(f.size) })).join(' ') }} />}
      {canAttach && <DraftAttachments files={files.files} onRemove={files.remove} />}
      {/* 입력칸 2안(90절): ＋ · 글 · 보내기가 한 알약 — 대화방과 같은 크기. ＋가 없으면(onSubmit) 글이 칸 왼쪽 16px에서 시작.
          보내기는 폰 Button 최소 48px을 푼다(phone:min-*-0) — 안 풀면 ＋보다 커지고 칸이 높아져 안내 글이 아래로 처졌다(12-16) */}
      <div className={cn('glass-field lgx-field flex min-w-0 items-end gap-2.5 rounded-[25px] p-1.5 phone:rounded-[27px] phone:p-[7px]', !canAttach && 'pl-4 phone:pl-4')}>
        {canAttach && (
          <AttachButton onPick={files.add} className="lgs lg-on text-primary relative inline-flex size-[38px] shrink-0 items-center justify-center rounded-full disabled:opacity-50 phone:size-10">
            <span className="sr-only">{t('talk.plus.attach')}</span>
            <PlusIcon aria-hidden className="size-5" />
            <PhoneHit />
          </AttachButton>
        )}
        <Textarea
          ref={ref}
          autoFocus={autoFocus}
          value={draft}
          disabled={disabled}
          onChange={(e) => {
            setDraft(e.target.value)
            setFail(null)
          }}
          onKeyDown={handleKeyDown}
          {...(canAttach ? files.bind : { onPaste: pasteCodeBlock })}
          rows={1}
          aria-label={t('v2sec.placeholder')}
          placeholder={disabled ? t('v2sec.loadingPh') : (placeholder ?? (IS_TOUCH || sendMode.isBusy ? t('v2sec.placeholder') : t('secretary.placeholder', { hint: String(NEWLINE_HINT) })))}
          // 낮은 세로 폰: 보내는 방식이 아랫줄로 가 높아진 만큼 글 칸 최대 높이를 줄인다 (StaffPanel과 같게)
          className="portrait:has-[+.send-mode]:max-h-[min(8rem,calc(100dvh-var(--ime,0px)-env(safe-area-inset-top)-204px))] field-sizing-content placeholder:truncate placeholder-shown:field-sizing-fixed placeholder-shown:h-[38px] placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap max-h-32 min-h-[38px] min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-0 disabled:bg-transparent py-[9px] leading-5 shadow-none focus-visible:ring-0 phone:min-h-10 phone:placeholder-shown:h-10 phone:py-2 phone:leading-6"
        />
        {!onSubmit && sendMode.isBusy && <SecretarySendMode mode={sendMode.mode} onPick={(m) => (sendMode.setMode(m), ref.current?.focus())} />}
        <Button size="icon" className="glass-send lgs-in relative size-[38px] shrink-0 rounded-full phone:size-10 phone:min-h-0 phone:min-w-0" onClick={send} disabled={(!draft.trim() && !hasFiles) || disabled} aria-label={t('secretary.send')}>
          <SendIcon className="size-[18px] phone:size-5" />
          <PhoneHit />
        </Button>
      </div>
    </div>
  )
}
