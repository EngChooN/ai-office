// 사무실에서 바로 답하기 (시안 competitor-analysis 3번): 직원 머리 위 대기 표시를 누르면 사무실 그림 위에 뜨는 유리 판.
// 한 건이면 바로 그 건, 여러 건이면 '답변 대기 N건' 목록 → 고르면 상세 → [목록으로]. 질문은 이 판에서 고르기·적기로 답하고,
// 허락 요청(결재)은 오늘의 업무·결재함 상세(PendingDetail)를 같은 판 안에 그대로 쓴다. 판은 하나만 — 다른 직원을 누르면 바꿔 연다.
// 판단(어느 건·어느 화면·판 자리)은 shared/officeAskUi.ts
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeftIcon, ChevronRightIcon, MessageCircleIcon, RotateCcwIcon, SendIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { getLayoutState, subscribeLayout } from '@/layout/layoutState'
import { Face, FailBox } from '@/features/today/parts'
import { itemView, PendingDetail, type ViewCtx } from '@/features/today/PendingDetail'
import { useDecidePhases } from '@/features/today/decidePhases'
import { sendResult } from '@/features/today/pendingOutcome'
import { useBackLayer } from '@/mobile/backStack'
import { collectAnswers, togglePick, type Custom, type Picked } from '@shared/questionAnswer'
import { initialPick, listHeadKind, nextAfterSent, officeAskItems, officeAskPlace, officeAskView, type OfficeAskItem, type PanelPlace } from '@shared/officeAskUi'
import { waitLabel, waitTime } from '@shared/workWait'
import type { Approval } from '@shared/types'
import { t } from '@shared/i18n'
import { closeOfficeAsk, useOfficeAsk, type OfficeAskTarget } from './officeAskOpen'

/** '답변 전달됨'을 보이는 시간 — 그 뒤 남은 건(목록·다음 건)으로 가거나 닫는다 */
const SENT_MS = 1800

const isPhoneNow = () => getLayoutState().isPhone

/** 3D 사무실은 그림이 화면 맨 위까지 차서, 알림이 뜨는 맨 위 줄을 비켜 판을 놓는다 */
const TOP_BAR_H = 44
const PANEL_TOP_GAP = 8

/** 사무실 보기(OfficeMap)가 그림 칸 옆에 둔다. mapRef = 사무실 그림 칸 (판 자리 계산용) */
export function OfficeAskPanel({ mapRef }: { mapRef: RefObject<HTMLElement | null> }) {
  const target = useOfficeAsk((s) => s.target)
  const view = useOffice((s) => s.view)
  const isInside = useOffice((s) => s.isInside)
  const isDecorating = useOffice((s) => s.isDecorating)
  const isWorkMode = useOffice((s) => s.settings.isWorkMode)
  // 사무실 안쪽 화면을 떠나거나 꾸미기·업무 모드가 되면 닫는다 (다음에 사무실을 열 때 저절로 뜨지 않게)
  const isAllowed = view === 'map' && isInside && !isDecorating && !isWorkMode
  useEffect(() => {
    if (!isAllowed) closeOfficeAsk()
  }, [isAllowed])
  useEffect(() => () => closeOfficeAsk(), [])
  if (!target || !isAllowed) return null
  // 다른 직원(또는 같은 직원을 다시) 누르면 처음부터 — 판은 하나만
  return <AskPanel key={target.nonce} target={target} mapRef={mapRef} />
}

type QSend = { phase: 'busy' | 'failed' }

function AskPanel({ target, mapRef }: { target: OfficeAskTarget; mapRef: RefObject<HTMLElement | null> }) {
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const person = staff.find((s) => s.id === target.staffId)
  const name = person?.name ?? ''
  const items = useMemo(() => officeAskItems(target.staffId, staff, tasks), [target.staffId, staff, tasks])
  const itemsRef = useRef(items)
  itemsRef.current = items
  // 한 번 본 건은 기억해 둔다 — 보내는 중에 목록에서 빠져도 쓴 답과 함께 상세를 그리고, '이미 처리됐어요'에 제목을 보인다
  const seen = useRef(new Map<string, OfficeAskItem>())
  for (const it of items) seen.current.set(it.key, it)

  const [pickedKey, setPickedKey] = useState<string | null>(() => initialPick(items))
  const [qSend, setQSend] = useState<Record<string, QSend>>({})
  const [sentKey, setSentKey] = useState<string | null>(null)
  const [goneKeys, setGoneKeys] = useState<ReadonlySet<string>>(() => new Set())
  const phases = useDecidePhases()
  const heldKeys = useMemo(() => {
    const keys = new Set(Object.keys(qSend))
    // 이 판(또는 앱 안 다른 곳)에서 누른 결재는 처리 중·완료·실패 상자가 남게 붙잡는다 (결재함 상세와 같은 규칙 keepsGoneItem)
    for (const [id, ph] of Object.entries(phases)) if (ph.phase !== 'idle') keys.add(`ap:${id}`)
    return keys
  }, [qSend, phases])
  const shown = officeAskView({ items, pickedKey, heldKeys, sentKey, goneKeys })
  const shownItem = shown.mode === 'detail' ? (items.find((x) => x.key === shown.key) ?? seen.current.get(shown.key)) : undefined

  // 결재를 이 판에서 허락·반려·고쳐 달라 해서 끝나면 '결정 전달됨'으로
  // 결재 상세는 길어서 판을 화면 높이의 80%까지 높이고(위로 올려) 버튼 줄을 판 아래에 붙인다
  const isApprovalShown = shownItem?.kind === 'approval'
  const pickedApprovalPhase = shownItem?.kind === 'approval' ? phases[shownItem.approval.id]?.phase : undefined
  useEffect(() => {
    if (pickedApprovalPhase === 'done' && shownItem) setSentKey(shownItem.key)
  }, [pickedApprovalPhase, shownItem])

  // '답변 전달됨'을 잠깐 보인 뒤 남은 건으로 (없으면 닫는다)
  useEffect(() => {
    if (!sentKey) return
    const timer = window.setTimeout(() => {
      const next = nextAfterSent(itemsRef.current.filter((x) => x.key !== sentKey))
      setSentKey(null)
      if (next.action === 'close') closeOfficeAsk()
      else setPickedKey(next.key)
    }, SENT_MS)
    return () => window.clearTimeout(timer)
  }, [sentKey])

  // Esc로 닫는다 — 판 안에서 띄운 확인 창(멈추기 등)이 열려 있으면 그 창이 먼저 닫히게 둔다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (document.querySelector('[data-slot="dialog"]:not([data-dialog-window] *), [role="alertdialog"]')) return
      closeOfficeAsk()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 판 자리: PC는 사무실 그림 위(넓으면 직원 반대편 440, 좁으면 오른쪽 360), 폰은 아래에서 올라오는 판
  const isPhone = useSyncExternalStore(subscribeLayout, isPhoneNow)
  const [place, setPlace] = useState<PanelPlace | null>(null)
  useLayoutEffect(() => {
    const el = mapRef.current
    if (!el || isPhone) return
    const fit = () => {
      const r = el.getBoundingClientRect()
      setPlace(officeAskPlace({ left: r.left, top: r.top, width: r.width, height: r.height }, { w: window.innerWidth, h: window.innerHeight }, target.x, isApprovalShown, r.top < TOP_BAR_H ? TOP_BAR_H + PANEL_TOP_GAP : undefined))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    window.addEventListener('resize', fit)
    // 페이지가 스크롤되면 그림과 같이 움직인다
    window.addEventListener('scroll', fit, true)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
      window.removeEventListener('scroll', fit, true)
    }
  }, [mapRef, isPhone, target.x, isApprovalShown])

  // 열리면 판으로 초점 (질문 상세는 입력칸이 스스로 받는다)
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus({ preventScroll: true })
  }, [])

  const ctx: ViewCtx = useMemo(() => ({ staffById: new Map(staff.map((s) => [s.id, s])), tasks, now: Date.now() }), [staff, tasks])

  const sendAnswer = async (key: string, approvalId: string, answers: Record<string, string>) => {
    if (qSend[key]?.phase === 'busy') return
    setPickedKey(key)
    setQSend((m) => ({ ...m, [key]: { phase: 'busy' } }))
    const r = await sendResult(() => window.office.answerQuestion(approvalId, answers))
    if (r.phase === 'done') {
      setQSend(({ [key]: _, ...rest }) => rest)
      setSentKey(key)
    } else if (r.failKind === 'stale') {
      // 이미 끝난 질문이라고 돌아왔다 — 다른 곳에서 먼저 답했다
      setQSend(({ [key]: _, ...rest }) => rest)
      setGoneKeys((g) => new Set(g).add(key))
    } else setQSend((m) => ({ ...m, [key]: { phase: 'failed' } }))
  }

  const toList = () => setPickedKey(null)
  const canList = items.length >= 2
  // 휴대폰 뒤로 가기: 여러 건 중 하나를 보고 있으면 '목록으로'와 같게, 아니면 판을 닫는다
  useBackLayer(true, canList && shown.mode === 'detail' ? toList : closeOfficeAsk, 'page')

  let head = name
  let body: React.ReactNode
  if (shown.mode === 'sent') {
    const it = seen.current.get(shown.key)
    body = (
      <div role="status" aria-live="polite" className="flex flex-col gap-1 px-5 pt-1 pb-5">
        <div className="flex items-center gap-2 text-base leading-6 font-bold">
          <MessageCircleIcon aria-hidden className="text-primary size-5" />
          {t(it?.kind === 'question' ? 'officeAsk.sent.title' : 'officeAsk.sent.decided')}
        </div>
        <p className="text-muted-foreground m-0 text-sm leading-5">{t('officeAsk.sent.desc', { name })}</p>
      </div>
    )
  } else if (shown.mode === 'gone') {
    const it = shown.key ? seen.current.get(shown.key) : undefined
    const title = it ? itemView(it, ctx).title : ''
    body = (
      <div className="flex flex-col gap-3 px-5 pt-1 pb-5">
        <div role="status">
          <h3 className="m-0 text-lg leading-[26px] font-bold">{t('officeAsk.gone.title')}</h3>
          <p className="text-muted-foreground m-0 mt-1 text-sm leading-5 [overflow-wrap:anywhere]">
            {title ? t('officeAsk.gone.descTitle', { title }) : t('officeAsk.gone.desc')} {shown.left > 0 ? t('officeAsk.gone.left', { n: shown.left }) : t('officeAsk.gone.none')}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {shown.left > 0 && (
            <Button variant="secondary" onClick={() => setPickedKey(initialPick(items.filter((x) => x.key !== shown.key)))}>
              {t('officeAsk.toList')}
            </Button>
          )}
          <Button onClick={closeOfficeAsk}>{t('officeAsk.close')}</Button>
        </div>
      </div>
    )
  } else if (shown.mode === 'list') {
    head = t(listHeadKind(items) === 'answer' ? 'officeAsk.head.listAnswer' : 'officeAsk.head.listCheck', { name, n: items.length })
    body = (
      <ul className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto px-4 pt-1 pb-4">
        {items.map((it) => {
          const w = waitTime(it.since, ctx.now)
          return (
            <li key={it.key}>
              <Button
                variant="ghost"
                onClick={() => setPickedKey(it.key)}
                className="text-foreground h-auto min-h-14 w-full justify-start gap-3 rounded-(--r-in) bg-(--surface) px-4 py-2.5 text-left font-normal whitespace-normal shadow-(--shadow-card) hover:bg-(--fill)"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-[22px] font-semibold [overflow-wrap:anywhere]">{rowTitle(it, ctx)}</span>
                  <span className="text-muted-foreground block text-[13px] leading-5">
                    {t(`officeAsk.kind.${it.kind}`)}
                    {w && ` · ${t('officeAsk.waited', { time: waitLabel(w) })}`}
                  </span>
                </span>
                <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
              </Button>
            </li>
          )
        })}
      </ul>
    )
  } else if (shownItem) {
    head = t(shownItem.kind === 'question' ? 'officeAsk.head.answer' : 'officeAsk.head.check', { name })
    const back = canList ? (
      <Button variant="ghost" size="sm" onClick={toList} className="-ml-2 self-start">
        <ChevronLeftIcon aria-hidden />
        {t('officeAsk.toList')}
      </Button>
    ) : null
    if (shownItem.kind === 'question') {
      const taskTitle = shownItem.approval.taskId ? tasks.find((x) => x.id === shownItem.approval.taskId)?.title : undefined
      body = (
        <QuestionAsk
          key={shownItem.key}
          approval={shownItem.approval}
          taskTitle={taskTitle}
          back={back}
          send={qSend[shownItem.key]}
          onSend={(answers) => void sendAnswer(shownItem.key, shownItem.approval.id, answers)}
        />
      )
    } else if (shownItem.kind === 'plan') {
      // 계획 확인은 내용이 길어 결재함 상세로 보낸다
      body = (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pt-1 pb-5">
          {back}
          <div>
            <div className="text-muted-foreground text-sm leading-5">{t('officeAsk.kind.plan')}</div>
            <h3 className="m-0 mt-0.5 text-lg leading-[26px] font-bold [overflow-wrap:anywhere]">{shownItem.task.title}</h3>
            <p className="text-muted-foreground m-0 mt-1 text-sm leading-5">{t('officeAsk.plan.desc')}</p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeOfficeAsk}>
              {t('officeAsk.later')}
            </Button>
            <Button
              onClick={() => {
                const taskId = shownItem.task.id
                closeOfficeAsk()
                useOffice.getState().openPlanInInbox(taskId)
              }}
            >
              {t('officeAsk.openInbox')}
            </Button>
          </div>
        </div>
      )
    } else {
      body = (
        // data-page-scroll: 결재 상세(FooterPane)가 버튼 줄 고정 높이를 이 칸 기준으로 잰다 (오늘 화면에서는 페이지 스크롤 칸)
        <div data-page-scroll className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pt-1 pb-4">
          {back}
          {/* 결재함·오늘의 업무 상세 그대로 — 받는 사람·본문 풀어 보이기, [허락]·[반려]·[고쳐 달라] */}
          <PendingDetail item={shownItem} ctx={ctx} crumb={[]} isPhoneOpen={isPhone} onBack={canList ? toList : closeOfficeAsk} backLabel={name} />
        </div>
      )
    }
  }

  if (!isPhone && !place) return null
  // 결재는 판 높이를 정해 둔다 — 내용이 판 안에서 움직이고 버튼 줄이 판 아래에 보인다. 폰은 자판(--ime)이 열리면 판 전체가 그만큼 올라간다
  const style = isPhone ? { left: 0, right: 0, bottom: 'var(--ime, 0px)', maxHeight: 'calc(85vh - var(--ime, 0px))' } : { left: place!.left, top: place!.top, width: place!.width, maxHeight: place!.maxHeight, ...(isApprovalShown ? { height: place!.maxHeight } : {}) }
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={t('officeAsk.panel', { name })}
      tabIndex={-1}
      data-office-ask
      data-tour="tut-ask"
      style={style}
      className={cn(
        'glass-panel panel-glass text-foreground fixed z-30 flex min-w-0 flex-col overflow-hidden shadow-(--shadow-dialog) outline-none',
        isPhone ? 'rounded-t-(--r-card) pb-[env(safe-area-inset-bottom)]' : 'rounded-(--r-card)',
      )}
    >
      {/* 머리: 제목은 판 바탕 위 글자, 닫기만 둥근 버튼 (막대 통째 알약 금지) */}
      <div className="flex min-h-14 shrink-0 items-center gap-2 pt-2 pr-3 pb-1 pl-5">
        {/* 폰: 누구에게 답하는지 얼굴로 한 번 더 (시안 3번 폰 — 직원이 붙어 있을 때 주인 확인) */}
        {isPhone && person && <Face staff={person} size={32} />}
        <h2 className="m-0 min-w-0 flex-1 text-lg leading-[26px] font-bold [overflow-wrap:anywhere]">{head}</h2>
        <Button size="icon" variant="ghost" className="glass-field" onClick={closeOfficeAsk} aria-label={t('officeAsk.close')}>
          <XIcon />
        </Button>
      </div>
      {body}
    </div>,
    document.body,
  )
}

/** 목록 줄 제목: 질문은 질문 문장, 결재·계획은 결재함 줄과 같은 제목 */
function rowTitle(it: OfficeAskItem, ctx: ViewCtx): string {
  if (it.kind === 'question') return it.approval.questions?.[0]?.question || itemView(it, ctx).title
  return itemView(it, ctx).title
}

/** 질문 상세: 업무 이름(작은 글) + 질문(18/26 굵게, 생략 없음) + 고르기 + '답변' 칸 + [나중에][답변 보내기]. 보내기 실패해도 고른 답·적은 글은 그대로 */
function QuestionAsk({ approval, taskTitle, back, send, onSend }: { approval: Approval; taskTitle?: string; back: React.ReactNode; send?: QSend; onSend: (answers: Record<string, string>) => void }) {
  const questions = approval.questions ?? []
  const [picked, setPicked] = useState<Picked>({})
  const [custom, setCustom] = useState<Custom>({})
  const answers = collectAnswers(questions, picked, custom)
  const isBusy = send?.phase === 'busy'
  const isFailed = send?.phase === 'failed'
  const handleSend = () => {
    if (answers && !isBusy) onSend(answers)
  }
  return (
    <>
      {/* 질문·고르기·입력칸은 판 안에서 움직이고, 버튼 줄은 아래에 붙어 있다 */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-1 pb-3">
        {back}
        {taskTitle && <div className="text-muted-foreground -mb-2 text-sm leading-5 [overflow-wrap:anywhere]">{taskTitle}</div>}
        {questions.map((q, i) => {
          const fieldId = `office-ask-${approval.id}-${i}`
          return (
            <div key={q.question} role="group" aria-label={q.question} className="flex flex-col gap-3">
              <div>
                {!taskTitle && q.header && <div className="text-muted-foreground text-sm leading-5">{q.header}</div>}
                <p className="m-0 text-lg leading-[26px] font-bold [overflow-wrap:anywhere] whitespace-pre-wrap">{q.question}</p>
                {q.multiSelect && <div className="text-muted-foreground mt-0.5 text-sm leading-5">{t('officeAsk.multi')}</div>}
              </div>
              {q.options.length > 0 && (
                <div className="phone:flex-col flex flex-wrap gap-2">
                  {q.options.map((o) => (
                    <Chip
                      key={o.label}
                      selected={(picked[q.question] ?? []).includes(o.label)}
                      disabled={isBusy}
                      title={o.description || undefined}
                      onClick={() => setPicked((p) => togglePick(p, q.question, o.label, q.multiSelect))}
                      className="phone:min-h-10 phone:w-full phone:justify-start phone:text-base h-auto max-w-full py-2 text-left text-sm whitespace-normal [overflow-wrap:anywhere]"
                    >
                      {o.label}
                    </Chip>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label htmlFor={fieldId} className="text-sm leading-5 font-semibold">
                  {t('officeAsk.answer')}
                </label>
                <Textarea
                  id={fieldId}
                  // 폰은 판이 뜨자마자 자판이 올라와 질문·고르기를 가리지 않게 — 칸을 누를 때만
                  autoFocus={i === 0 && !getLayoutState().isPhone}
                  value={custom[q.question] ?? ''}
                  disabled={isBusy}
                  onChange={(e) => setCustom((c) => ({ ...c, [q.question]: e.target.value }))}
                  onKeyDown={(e) => {
                    // ⌘/Ctrl+Enter로 보내기 (그냥 Enter는 줄바꿈)
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                  placeholder={t('officeAsk.placeholder')}
                  className="min-h-[72px] text-[15px]"
                />
                {q.options.length > 0 && <div className="text-muted-foreground text-sm leading-5">{t('officeAsk.pickOrWrite')}</div>}
              </div>
            </div>
          )
        })}
        {isFailed && <FailBox title={t('officeAsk.fail.title')}>{t('officeAsk.fail.desc')}</FailBox>}
      </div>
      <div className="phone:[&>*]:min-h-12 phone:[&>*]:flex-1 flex min-h-16 shrink-0 flex-wrap items-center justify-end gap-2 px-5 pt-1 pb-4">
        <Button variant="secondary" onClick={closeOfficeAsk}>
          {t('officeAsk.later')}
        </Button>
        <Button disabled={!answers || isBusy} aria-busy={isBusy || undefined} onClick={handleSend}>
          {isBusy ? (
            <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
          ) : isFailed ? (
            <RotateCcwIcon />
          ) : (
            <SendIcon />
          )}
          {isBusy ? t('officeAsk.sending') : isFailed ? t('officeAsk.retry') : t('officeAsk.send')}
        </Button>
      </div>
    </>
  )
}
