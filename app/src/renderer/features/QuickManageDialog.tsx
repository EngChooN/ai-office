import { useEffect, useMemo, useState } from 'react'
import { CheckIcon, PlayIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import type { AiProvider, QuickChatStats } from '@shared/types'
import { quickRoomId } from '@shared/quickChat'
import { fmtDate, t } from '@shared/i18n'
import { engineName, quickTitleOf, usageLevel, useQuickChats } from './QuickChat'
import { formatCost } from './status'
import { FailBox, MoreLink } from './talkKit'

// 빠른 대화 관리 창 (시안 dlg-team quick-manage): 찾기·거르기는 높이 그대로, 목록만 스크롤. 골라 지우기(앱 확인 창) · 대화 열기.
// 대화마다 금액·AI 사용량은 quickChatStats().perChat (옛 PC는 없음)

/** 처음 펼쳐 두는 줄 수 — 넘으면 '모두 보기 n건 (m건 더)' */
const SHOWN_MAX = 7

type StatusFilter = 'all' | 'open' | 'closed'

export function QuickManageDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  // 닫힘 움직임 동안 내용을 그려 두고, 다 닫힌 뒤 지워 다음에 열 때 새로 시작한다 (29절)
  const { held } = useHeld(open)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-[560px] flex-col">{held && <ManageBody onClose={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function ManageBody({ onClose }: { onClose: () => void }) {
  const chats = useQuickChats()
  const chatRoom = useOffice((s) => s.chatRoom)
  const setChatRoom = useOffice((s) => s.setChatRoom)
  const openChatRoom = useOffice((s) => s.openChatRoom)
  const [stats, setStats] = useState<QuickChatStats | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [engine, setEngine] = useState<AiProvider | null>(null)
  const [isAll, setIsAll] = useState(false)
  const [isConfirm, setIsConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [failed, setFailed] = useState(0)
  useEffect(() => {
    let isLive = true
    window.office
      .quickChatStats()
      .then((v) => isLive && setStats(v))
      .catch(() => isLive && setStats(null))
    return () => {
      isLive = false
    }
  }, [])
  const openN = chats.filter((s) => !s.quickClosedAt).length
  const closedN = chats.length - openN
  const q = query.trim().toLowerCase()
  const list = useMemo(
    () =>
      chats.filter(
        (s) =>
          (status === 'all' || (status === 'open') === !s.quickClosedAt) &&
          (!engine || s.provider === engine) &&
          (!q || quickTitleOf(s).toLowerCase().includes(q) || s.cwd.toLowerCase().includes(q)),
      ),
    [chats, status, engine, q],
  )
  const shown = isAll ? list : list.slice(0, SHOWN_MAX)
  // 다른 곳에서 지워진 대화는 고른 목록에서 뺀다
  const ids = useMemo(() => new Set(chats.map((s) => s.id)), [chats])
  const selected = [...picked].filter((id) => ids.has(id))
  const isAllPicked = list.length > 0 && list.every((s) => picked.has(s.id))
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const removePicked = async () => {
    setIsDeleting(true)
    let fails = 0
    const left = new Set<string>()
    for (const id of selected) {
      try {
        await window.office.deleteQuickChat(id)
        if (chatRoom === quickRoomId(id)) setChatRoom(null)
      } catch {
        fails += 1
        left.add(id)
      }
    }
    setIsDeleting(false)
    setIsConfirm(false)
    setPicked(left)
    setFailed(fails)
  }
  const chip = (label: string, isOn: boolean, onClick: () => void) => (
    <button type="button" aria-pressed={isOn} onClick={onClick} className={cn('inline-flex min-h-10 items-center gap-1 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap max-md:min-h-12 max-md:text-sm', isOn ? 'bg-foreground text-background' : 'bg-fill')}>
      {label}
    </button>
  )
  const filterName = [status === 'all' ? t('talk.quick.all') : t(status === 'open' ? 'talk.quick.stRunning' : 'talk.quick.stClosed'), engine ? engineName(engine) : null].filter(Boolean).join(' · ')
  if (isConfirm)
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t('talk.manage.confirmTitle', { count: selected.length })}</DialogTitle>
          <DialogDescription>{t('talk.manage.confirmDesc')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsConfirm(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" disabled={isDeleting} onClick={() => void removePicked()}>
            <Trash2Icon />
            {isDeleting ? t('approval.processing') : t('quick.manage.delete', { count: selected.length })}
          </Button>
        </DialogFooter>
      </>
    )
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('quick.manage.title')}</DialogTitle>
        <DialogDescription>{t('talk.manage.summary', { count: chats.length, open: openN, closed: closedN })}</DialogDescription>
      </DialogHeader>
      <label className="bg-fill flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 max-md:h-12">
        <SearchIcon className="text-muted-foreground size-4 shrink-0" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('talk.manage.find')} aria-label={t('talk.manage.find')} className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none max-md:text-base" />
      </label>
      <div className="flex shrink-0 flex-wrap gap-2">
        {chip(t('talk.manage.all', { count: chats.length }), status === 'all', () => setStatus('all'))}
        {chip(`▶ ${t('talk.manage.running', { count: openN })}`, status === 'open', () => setStatus(status === 'open' ? 'all' : 'open'))}
        {chip(`○ ${t('talk.manage.closed', { count: closedN })}`, status === 'closed', () => setStatus(status === 'closed' ? 'all' : 'closed'))}
        {(['claude', 'codex'] as const).map((p) => chip(`${engineName(p)} ${chats.filter((s) => s.provider === p).length}`, engine === p, () => setEngine(engine === p ? null : p)))}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2">
        <span className="text-sm max-md:text-base">{t('talk.manage.picked', { count: selected.length, filter: filterName })}</span>
        <Button size="sm" variant="ghost" disabled={list.length === 0} onClick={() => setPicked(isAllPicked ? new Set() : new Set(list.map((s) => s.id)))}>
          {isAllPicked ? t('talk.manage.unpickAll') : t('quick.manage.selectAll')}
        </Button>
      </div>
      <div className="bg-surface-2 min-h-[120px] flex-1 overflow-y-auto rounded-in" tabIndex={0} aria-label={t('talk.manage.listLabel')}>
        {shown.map((s) => {
          const isOn = picked.has(s.id)
          const use = stats?.perChat?.[s.id]
          const meta = [`${engineName(s.provider)} · ${fmtDate(s.quickClosedAt ?? s.hiredAt, { month: 'numeric', day: 'numeric' })}`, use ? formatCost(use.costUsd) : null, use ? t('talk.quick.usage', { level: usageLevel(use.tokensIn + use.tokensOut) }) : null].filter(Boolean).join(' · ')
          return (
            <div key={s.id} role="checkbox" aria-checked={isOn} tabIndex={0} onClick={() => toggle(s.id)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), toggle(s.id))} className="border-line flex min-h-[52px] cursor-pointer flex-wrap items-center gap-2.5 border-t px-3 py-2 first:border-t-0">
              <span className={cn('flex size-[22px] shrink-0 items-center justify-center rounded-md border-2', isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>{isOn && <CheckIcon className="size-3.5" strokeWidth={3} />}</span>
              <span className="flex min-w-0 flex-[1_1_160px] flex-col">
                <b className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] max-md:text-base">{quickTitleOf(s)}</b>
                <span className="text-muted-foreground text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm">{meta}</span>
              </span>
              {s.quickClosedAt ? (
                <Badge variant="neutral">○ {t('talk.quick.stClosed')}</Badge>
              ) : (
                <Badge variant="info">
                  <PlayIcon className="fill-current" />
                  {t('talk.quick.stRunning')}
                </Badge>
              )}
            </div>
          )
        })}
        {list.length === 0 && <p className="text-muted-foreground m-0 px-3 py-4 text-sm">{t('talk.list.noMatch')}</p>}
        {!isAll && list.length > SHOWN_MAX && (
          <MoreLink className="px-3" onClick={() => setIsAll(true)}>
            {t('talk.manage.more', { count: list.length, rest: list.length - SHOWN_MAX })}
          </MoreLink>
        )}
      </div>
      {failed > 0 && (
        <FailBox title={t('talk.manage.failTitle', { count: failed })} actions={<Button size="sm" onClick={() => setIsConfirm(true)}>{t('talk.quick.retry')}</Button>}>
          {t('talk.manage.failDesc')}
        </FailBox>
      )}
      <DialogFooter className="items-center">
        <Button variant={selected.length ? 'destructive' : 'outline'} className="sm:mr-auto" disabled={!selected.length} onClick={() => (setFailed(0), setIsConfirm(true))}>
          <Trash2Icon />
          {t('quick.manage.delete', { count: selected.length })}
        </Button>
        <Button
          disabled={selected.length !== 1}
          onClick={() => {
            openChatRoom(quickRoomId(selected[0]))
            onClose()
          }}
        >
          {t('quick.manage.open')}
        </Button>
      </DialogFooter>
    </>
  )
}
