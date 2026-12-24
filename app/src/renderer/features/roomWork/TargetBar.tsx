import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckIcon, CircleSlashIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useDraft } from '@/lib/drafts'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import type { ChatTargetCandidate, ChatTargetPreview, ChatTaskTarget } from '@shared/types'
import { StateMark } from './parts'
import { noteOldPc, useThread } from './thread'

// 단체방 입력란 위 '받는 업무: OO · 변경' (docs/specs/task-thread.md 4-2~4-4): 보낼 말이 어느 업무에 기록될지 보내기 전에 보인다.
// 값은 앱 뒤쪽이 정하고(previewChatTarget) 화면은 보인 값을 그대로 보낸다 — 여기서 짐작하지 않는다

/** 글을 치다 이만큼 멈추면 다시 묻는다 */
const ASK_DELAY_MS = 350

type Pick = { kind: ChatTaskTarget['kind']; taskId?: string; title?: string }

export interface ChatTargetState {
  /** 보낼 말에 실을 값 — 표시가 없으면 undefined (예전처럼 앱이 짐작) */
  value: ChatTaskTarget | undefined
  title: string
  isPicked: boolean
  /** 답장 때문에 고른 값 */
  isFromReply: boolean
  candidates: readonly ChatTargetCandidate[]
  pick: (next: ChatTaskTarget) => void
}

const KIND_TITLE = { new: 'thread.target.new', none: 'thread.target.none' } as const
export const pickKey = (room: string | undefined) => `chat:${room ?? 'all'}:target`

/**
 * 단체방 '받는 업무'. 직접 고른 값은 답장·@이름을 바꿔도 그대로고, 한 번 보내거나 입력란을 비우거나 방을 옮기면 풀린다
 * (업무 대화방에 잠깐 다녀오는 동안은 쓰던 글과 함께 남는다 — 방을 옮길 때 ChatPage가 비운다)
 */
export function useChatTarget({ room, text, replyTo, hasDraft, isOff }: { room: string | undefined; text: string; replyTo: number | undefined; hasDraft: boolean; /** 묻지 않는다 (업무 대화방·불러오는 중) */ isOff: boolean }): ChatTargetState {
  const [picked, setPicked] = useDraft<Pick | null>(pickKey(room), null)
  const [answer, setAnswer] = useState<{ room: string; preview: ChatTargetPreview } | null>(null)
  const isUnsupported = useThread((s) => s.isUnsupported)
  // 이 값이 바뀌면 글이 그대로여도 앱이 고를 업무가 달라질 수 있다: 업무가 생기거나 끝남·직원이 일을 시작하거나 마침
  const tasksSig = useOffice((s) => s.tasks.map((x) => (x.parentId ? '' : `${x.id}:${x.status}:${x.title}`)).join('|'))
  const staffSig = useOffice((s) => s.staff.map((x) => `${x.id}:${x.status === 'working' ? (x.progress?.chatId ?? 'w') : ''}`).join('|'))
  const key = room ?? ''
  const seq = useRef(0)
  const asked = useRef<string | null>(null)
  useEffect(() => {
    if (isOff || isUnsupported) return
    // 늦게 온 옛 답은 버린다
    const mine = ++seq.current
    const ask = () => {
      asked.current = key
      window.office
        .previewChatTarget(text, room ?? null, replyTo === undefined ? undefined : { replyTo })
        .then((preview) => mine === seq.current && setAnswer({ room: key, preview }))
        // 못 물었으면 표시를 지운다 — 옛 값을 보인 채 보내지 않게
        .catch((e) => (noteOldPc(e), mine === seq.current && setAnswer(null)))
    }
    // 방에 들어온 첫 물음은 바로
    if (asked.current !== key) return ask()
    const timer = setTimeout(ask, ASK_DELAY_MS)
    return () => clearTimeout(timer)
  }, [key, room, text, replyTo, tasksSig, staffSig, isOff, isUnsupported])
  useEffect(() => () => void seq.current++, [])

  const preview = !isOff && !isUnsupported && answer?.room === key ? answer.preview : null
  // 입력란을 비우면 앱이 고른 값으로 (글을 쓰기 전에 먼저 고르는 것은 그대로 둔다)
  const had = useRef(hasDraft)
  useEffect(() => {
    if (had.current && !hasDraft) setPicked(null)
    had.current = hasDraft
  }, [hasDraft, setPicked])
  // 고른 업무가 그사이 지워졌거나 끝난 지 오래됐거나, 표시할 업무가 없어졌으면 푼다
  const isPickGone = !!picked && !!preview && (!preview.show || (picked.kind === 'task' && !preview.candidates.some((c) => c.taskId === picked.taskId)))
  useEffect(() => {
    if (isPickGone) setPicked(null)
  }, [isPickGone, setPicked])

  const pick = (next: ChatTaskTarget) => setPicked({ kind: next.kind, ...(next.taskId ? { taskId: next.taskId, title: useOffice.getState().tasks.find((x) => x.id === next.taskId)?.title } : {}) })
  return useMemo(() => {
    const chosen = picked && !isPickGone && !isOff && !isUnsupported ? picked : null
    const source: Pick | null = chosen ?? (preview?.show ? { ...preview.target, title: preview.title } : null)
    return {
      value: source ? { kind: source.kind, ...(source.taskId ? { taskId: source.taskId } : {}) } : undefined,
      title: !source ? '' : source.kind === 'task' ? (source.title ?? '') : t(KIND_TITLE[source.kind]),
      isPicked: !!chosen,
      isFromReply: !chosen && preview?.source === 'reply',
      candidates: preview?.candidates ?? [],
      pick,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pick은 그릴 때마다 새 함수지만 하는 일은 같다
  }, [picked, isPickGone, preview, isOff, isUnsupported])
}

/** '받는 업무: OO · 변경' 한 줄 알약. onChange가 없으면(업무 대화방) 고정 표시 — 바탕 띠 없이 알약만 떠 있다 */
export function TargetBar({ title, isPicked, note, onChange, isOpen, isPlain, className }: { title: string; isPicked?: boolean; note?: string; onChange?: () => void; isOpen?: boolean; /** 메뉴 판 안이면 유리 대신 회색 */ isPlain?: boolean; className?: string }) {
  return (
    <div data-target-bar className={cn('flex max-w-full min-w-0 items-center gap-1 self-start rounded-full px-3 py-1 text-xs leading-5 max-md:text-sm', isPlain ? 'bg-fill' : 'lg-plate', className)}>
      <span className="text-muted-foreground shrink-0">{t('thread.target.label')}</span>
      <b className={cn('min-w-0 truncate font-semibold', isPicked && 'text-primary')} title={title}>
        {title}
      </b>
      {note && <span className="text-muted-foreground shrink-0 max-[380px]:hidden">({note})</span>}
      {onChange && (
        <>
          <span aria-hidden className="text-muted-foreground shrink-0">·</span>
          <Button type="button" variant="ghost" aria-haspopup="menu" aria-expanded={isOpen} aria-label={t('thread.target.changeLabel', { title })} onMouseDown={(e) => e.preventDefault()} onClick={onChange} className="hit-44 relative h-auto p-0 text-xs leading-5 hover:bg-transparent hover:underline max-md:text-sm phone:min-h-0 phone:min-w-0 phone:p-0 phone:text-sm">
            {t('thread.target.change')}
          </Button>
        </>
      )}
    </div>
  )
}

/** 고르는 창 속 목록: 지금 하는 일 · 최근 끝난 업무(스크롤) ─ 새 일로 시키기 · 업무에 기록 안 함 */
export function TargetList({ target, onPicked }: { target: ChatTargetState; onPicked: () => void }) {
  const tasks = useOffice((s) => s.tasks)
  const active = target.candidates.filter((c) => c.group === 'active')
  const recent = target.candidates.filter((c) => c.group === 'recent')
  const choose = (next: ChatTaskTarget) => {
    target.pick(next)
    onPicked()
  }
  const row = (c: ChatTargetCandidate) => {
    const isOn = target.value?.kind === 'task' && target.value.taskId === c.taskId
    return (
      <PickRow key={c.taskId} isOn={isOn} icon={<StateMark state={c.status === 'done' ? 'done' : c.status === 'review' ? 'review' : c.status === 'doing' ? 'working' : 'queued'} size={18} />} end={c.isPicked ? t('thread.pick.auto') : undefined} onClick={() => choose({ kind: 'task', taskId: c.taskId })}>
        {tasks.find((x) => x.id === c.taskId)?.title ?? c.title}
      </PickRow>
    )
  }
  const head = (text: string, hint?: string) => (
    <p className="text-muted-foreground m-0 flex items-baseline gap-2 px-3 pt-1.5 pb-0.5 text-xs font-bold max-md:text-sm">
      {text}
      {hint && <span className="font-normal">{hint}</span>}
    </p>
  )
  return (
    <div className="flex min-h-0 flex-col">
      {/* 업무 목록만 스크롤 — 새 일·기록 안 함은 업무가 많아도 늘 보인다 */}
      <div className="max-h-[min(38dvh,300px)] min-h-0 overflow-y-auto">
        {active.length > 0 && head(t('rh.aside.now'))}
        {active.map(row)}
        {recent.length > 0 && head(t('thread.pick.recent'), t('thread.pick.recentHint'))}
        {recent.map(row)}
      </div>
      <div role="separator" className="bg-line my-1 h-px shrink-0" />
      <PickRow isOn={target.value?.kind === 'new'} icon={<PlusIcon className="text-primary size-[18px]" />} end={!target.isPicked && target.value?.kind === 'new' ? t('thread.pick.auto') : undefined} onClick={() => choose({ kind: 'new' })}>
        {t('thread.pick.new')}
      </PickRow>
      <PickRow isOn={target.value?.kind === 'none'} icon={<CircleSlashIcon className="text-muted-foreground size-[18px]" />} onClick={() => choose({ kind: 'none' })}>
        {t('thread.pick.none')}
      </PickRow>
    </div>
  )
}

function PickRow({ icon, children, end, isOn, onClick }: { icon: ReactNode; children: ReactNode; end?: string; isOn: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" role="menuitemradio" aria-checked={isOn} onMouseDown={(e) => e.preventDefault()} onClick={onClick} className={cn('h-auto min-h-11 w-full min-w-0 justify-start gap-2.5 rounded-(--r-menu-item) px-3 py-2 text-left text-sm leading-5 whitespace-normal max-md:min-h-12 max-md:text-base max-md:leading-6', isOn ? 'bg-sel hover:bg-sel' : 'text-foreground font-normal')}>
      <span className="inline-flex w-[18px] shrink-0 justify-center">{icon}</span>
      <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</span>
      {end && <span className="text-muted-foreground shrink-0 text-xs font-normal max-md:text-sm">{end}</span>}
      {isOn && <CheckIcon aria-hidden className="size-4 shrink-0" />}
    </Button>
  )
}
