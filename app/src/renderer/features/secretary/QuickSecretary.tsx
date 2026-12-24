import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { CircleMinusIcon, SearchIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import { modKey } from '@/lib/platform'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { IS_TOUCH } from '@/shell'
import { findHits, type QuickHit as Hit } from '@shared/secretaryShelf'
import { roleLabel } from '@shared/roleLabel'
import { isQuitTask } from '@shared/taskQuit'
import { EMPTY_SECRETARY, type TaskStatus } from '@shared/types'
import { t, type TKey } from '@shared/i18n'
import { Avatar } from '../StaffCard'
import { StateBadge, type Tone } from '../staffPanel/parts'
import { askSecretary, ExampleChips, FailBand, SecretaryMessages, SecretarySendMode, useSecretarySendMode, type SendFail } from './SecretaryChat'
import { SecretaryFace } from './SecretaryFace'
import { openWorkCard } from '@/features/work/workUi'

// 빠른 비서 ⌘K (시안 secretary.js progress): 어느 화면에서나 — 글을 치면 맞는 업무·직원 3줄, 그 아래 '비서에게 시키기'(Enter),
// 이번에 연 뒤의 대화. 바꾸는 일(확인 카드)은 비서 화면에서 승인한다 — [비서 화면에서 이어 보기]는 늘 보인다. 폰은 아래 시트

// 그만둔 카드(status 'done')는 줄에서 회색 '그만둠'으로 따로 보인다 (isQuitTask)
const TASK_BADGE: Record<TaskStatus, { tone: Tone; key: TKey }> = {
  doing: { tone: 'info', key: 'v2sec.task.doing' },
  review: { tone: 'wait', key: 'v2sec.task.review' },
  todo: { tone: 'neutral', key: 'v2sec.task.todo' },
  done: { tone: 'ok', key: 'v2sec.task.done' },
}

/** 찾은 말 표시 (색만이 아니라 굵게도) */
function Marked({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query.trim().toLowerCase())
  if (!query.trim() || i < 0) return <>{text}</>
  const n = query.trim().length
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-(--wait-bg) text-foreground rounded-sm font-bold">{text.slice(i, i + n)}</mark>
      {text.slice(i + n)}
    </>
  )
}

/** 작은 단축키 알약 (시안 .secretary-kbd) */
const Kbd = ({ children }: { children: ReactNode }) => <span className="bg-(--fill) text-muted-foreground inline-flex h-[22px] shrink-0 items-center rounded-(--r-pill) px-2 text-xs font-bold phone:h-auto phone:text-base">{children}</span>

export function QuickSecretary() {
  const isOpen = useOffice((s) => s.isQuickSecretaryOpen)
  const setOpen = useOffice((s) => s.setQuickSecretaryOpen)
  const setView = useOffice((s) => s.setView)
  const select = useOffice((s) => s.select)
  const tasks = useOffice((s) => s.tasks)
  const staff = useOffice((s) => s.staff)
  const [since, setSince] = useState(0)
  const [query, setQuery] = useState('')
  const [fail, setFail] = useState<SendFail | null>(null)
  const [hasMoreBelow, setHasMoreBelow] = useState(false)
  const sendMode = useSecretarySendMode()
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!isOpen) return
    setSince(Date.now())
    setQuery('')
    setFail(null)
    void window.office.secretaryOpened()
  }, [isOpen])
  // 참·거짓만 꺼낸다 (스냅샷마다 빠른 창 전체를 다시 그리지 않게)
  const hasTalk = useOffice((s) => (s.secretary ?? EMPTY_SECRETARY).messages.some((m) => m.ts >= since) || (s.secretary ?? EMPTY_SECRETARY).isBusy)
  const hits = useMemo(() => findHits(query, tasks, staff), [query, tasks, staff])
  const q = query.trim()

  const close = () => setOpen(false)
  const goSecretary = () => {
    close()
    setView('secretary')
  }
  const ask = () => {
    if (!q) return
    const text = q
    setQuery('')
    setFail(null)
    // 기다리는 줄이 꽉 찼거나 너무 잦으면 main이 받지 않는다 — 쓴 글은 그대로 둔다
    void askSecretary(text, [], sendMode.isNow)
      .then((r) => {
        if (r && !r.ok && r.reason !== 'empty') {
          setQuery((now) => now || text)
          setFail({ kind: r.reason })
        }
      })
      .catch(() => {
        setQuery((now) => now || text)
        setFail({ kind: 'failed' })
      })
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    ask()
  }
  const openHit = (h: Hit) => {
    close()
    if (h.kind === 'staff') select(h.staff.id)
    else {
      setView('board')
      openWorkCard(h.task.id)
    }
  }
  // 폰 긴 시트: 아래에 더 있으면 "↓ 아래로 더 있어요"
  const checkMore = () => {
    const el = scrollRef.current
    setHasMoreBelow(Boolean(el && el.scrollHeight - el.scrollTop - el.clientHeight > 24))
  }
  useEffect(() => {
    if (!isOpen) return
    const el = scrollRef.current
    if (!el) return
    checkMore()
    const ro = new ResizeObserver(checkMore)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [isOpen, hasTalk, hits.length])

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {/* 휴대폰 앱(태블릿 배치): 키보드 위 영역의 위쪽에 붙이고, 높이를 그 영역 안으로 묶는다. 넘치면 본문만 안에서 스크롤 (입력칸은 늘 보인다) */}
      <DialogContent className="mobile:top-[calc((100dvh-var(--ime,0px))*0.06+env(safe-area-inset-top))] mobile:max-h-[calc((100dvh-var(--ime,0px))*0.94-env(safe-area-inset-top)-1rem)] top-[12%] flex max-h-[80vh] max-w-xl translate-y-0 flex-col gap-3">
        <div className="pr-10">
          <DialogTitle className="text-lg leading-[26px] font-bold">{t('v2sec.quick.title')}</DialogTitle>
          <DialogDescription className="tight:sr-only mt-1 text-[13px] leading-5 phone:text-base phone:leading-6">{t('v2sec.quick.desc')}</DialogDescription>
        </div>
        {/* 세로 폰에서 비서가 답하는 중이면 보내는 방식은 찾기 칸 아랫줄로 (다른 입력칸의 .send-mode 규칙과 같게) */}
        <label className={cn('bg-(--fill) flex h-11 shrink-0 items-center gap-2 rounded-(--r-pill) px-3.5', !sendMode.isBusy ? 'phone:h-12' : 'short:h-12 portrait:h-auto portrait:flex-wrap portrait:gap-y-0 portrait:rounded-[24px] portrait:pb-1')}>
          <SearchIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          <input
            ref={inputRef}
            autoFocus
            role="combobox"
            aria-expanded={hits.length > 0}
            aria-controls="quick-secretary-hits"
            aria-label={t('v2sec.quick.ph')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setFail(null)
            }}
            onKeyDown={onKeyDown}
            placeholder={t('v2sec.quick.ph')}
            className={cn('placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none phone:text-base', sendMode.isBusy && 'portrait:h-11 portrait:basis-[calc(100%-1.5rem)]')}
          />
          {sendMode.isBusy ? <SecretarySendMode mode={sendMode.mode} onPick={sendMode.setMode} className="-mr-2 ml-auto" /> : !IS_TOUCH && <Kbd>{modKey()}K</Kbd>}
        </label>
        {fail && <FailBand fail={fail} />}
        <div ref={scrollRef} onScroll={checkMore} data-secretary-scroll className="tight:flex-none relative -mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <div className="flex flex-col gap-3 pb-1">
            {q && (
              <>
                <div id="quick-secretary-hits-h" className="text-muted-foreground -mb-1 text-xs leading-[18px] font-bold phone:text-base">
                  {hits.length ? t('v2sec.quick.hits', { n: hits.length }) : t('v2sec.quick.noHits')}
                </div>
                {hits.length > 0 && (
                  <div id="quick-secretary-hits" role="listbox" aria-labelledby="quick-secretary-hits-h" className="bg-(--surface-2) overflow-hidden rounded-(--r-in)">
                    {hits.map((h) => (
                      <button
                        key={h.kind === 'task' ? `t:${h.task.id}` : `s:${h.staff.id}`}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => openHit(h)}
                        className="hover:bg-(--fill) flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left not-first:border-t"
                      >
                        {h.kind === 'staff' ? (
                          <Avatar avatar={h.staff.avatar} name={h.staff.name} teamId={h.staff.teamId} className="size-8 shrink-0" />
                        ) : h.who ? (
                          <Avatar avatar={h.who.avatar} name={h.who.name} teamId={h.who.teamId} className="size-8 shrink-0" />
                        ) : (
                          <span className="bg-(--fill) size-8 shrink-0 rounded-full" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm leading-5 [overflow-wrap:anywhere] phone:text-base phone:leading-6">
                            <b className="font-semibold">
                              <Marked text={h.kind === 'task' ? h.task.title : h.staff.name} query={q} />
                            </b>
                            <span className="text-muted-foreground"> · {t(h.kind === 'task' ? 'v2sec.quick.kindTask' : 'v2sec.quick.kindStaff')}</span>
                          </span>
                          <span className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs phone:text-base">
                            {h.kind === 'task' ? (
                              <>
                                {isQuitTask(h.task) ? (
                                  <Badge variant="neutral" className="phone:h-auto phone:min-h-6 phone:text-base">
                                    <CircleMinusIcon aria-hidden className="size-3 shrink-0" />
                                    {t('common.quit')}
                                  </Badge>
                                ) : (
                                  <StateBadge tone={TASK_BADGE[h.task.status].tone}>{t(TASK_BADGE[h.task.status].key)}</StateBadge>
                                )}
                                <span>{h.who ? t('v2sec.quick.taskMeta', { name: h.who.name }) : t('v2sec.quick.noAssignee')}</span>
                              </>
                            ) : (
                              <span>
                                <Marked text={roleLabel(h.staff.role)} query={q} />
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" onClick={ask} className="bg-(--fill) hover:bg-(--fill-hover) flex min-h-14 w-full items-center gap-2.5 rounded-(--r-in) px-3 py-2 text-left">
                  <SecretaryFace className="size-8" />
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm leading-5 font-semibold phone:text-base phone:leading-6">{t('v2sec.quick.tell')}</b>
                    <span className="block text-xs leading-[18px] [overflow-wrap:anywhere] phone:text-base phone:leading-6">{t('v2sec.quick.tellDesc', { q })}</span>
                  </span>
                  {!IS_TOUCH && <Kbd>Enter</Kbd>}
                </button>
              </>
            )}
            {!q && !hasTalk && (
              // 비어 있을 때: 기록에서 뽑은 제안 (처음 쓰는 사람은 자주 묻는 것)
              <ExampleChips
                onPick={(text) => {
                  setQuery(text)
                  inputRef.current?.focus()
                }}
              />
            )}
            {hasTalk && (
              <>
                <div role="separator" className="text-muted-foreground flex items-center gap-2 text-xs phone:text-base">
                  <span className="bg-(--line) h-px flex-1" />
                  {t('v2sec.quick.since')}
                  <span className="bg-(--line) h-px flex-1" />
                </div>
                <SecretaryMessages since={since} />
              </>
            )}
          </div>
          {/* 폰 긴 시트: 스크롤할 게 남았다는 단서 */}
          <div aria-hidden className={cn('pointer-events-none sticky bottom-0 hidden bg-gradient-to-b from-transparent to-(--surface) to-45% pt-7 pb-2 text-center text-base font-semibold text-(--text-2)', hasMoreBelow && 'phone:block')}>
            ↓ {t('v2sec.quick.moreBelow')}
          </div>
        </div>
        {/* 공통 버튼 줄 — 다른 창과 같은 유리 질감 버튼(86절 A11). 윗줄 없이 판 위에 바로(80절 A안) */}
        {/* 낮은 세로 폰에서 키보드가 열리면(tight:) 붙어 있는 버튼 줄이 찾기 칸을 덮는다 → 버튼 줄을 풀어 창 전체가 함께 스크롤되게 */}
        <DialogFooter className="tight:relative tight:bottom-0 shrink-0 items-center">
          <span className="text-muted-foreground mr-auto text-xs phone:text-base">{t('v2sec.quick.sinceOnly')}</span>
          <Button variant="outline" onClick={close}>
            {t('v2sec.quick.close')}
          </Button>
          <Button onClick={goSecretary}>{t('v2sec.quick.continue')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
