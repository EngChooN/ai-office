// 설정 화면 부품 (시안 settings/mockup-e.html): 묶음(제목 + 카드) · 한 줄(아이콘·이름·설명·조작) · 접는 줄 · 줄마다 "✓ 저장했어요" · 앱 안 확인 창.
// 설정 화면(SettingsPage)과 연결 묶음(connect/ConnectSection)이 같이 쓴다. 색은 index.css 변수만 → 다크도 저절로.
import { createContext, useCallback, useContext, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { ChevronRightIcon } from 'lucide-react'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch, SwitchTrack } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import type { Settings } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { ErrorDetail } from './ErrorDetail'

// ── 저장 표시 ──

type RowNote = { kind: 'ok'; at: number } | { kind: 'err'; reason: string }
const SavedContext = createContext<{ notes: Record<string, RowNote>; mark: (key: string, note: RowNote) => void } | null>(null)

/** 설정 화면 한 번 여는 동안 바꾼 줄을 기억한다 (다른 화면으로 나가면 지워진다) */
export function SavedProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Record<string, RowNote>>({})
  const mark = useCallback((key: string, note: RowNote) => setNotes((n) => ({ ...n, [key]: note })), [])
  const value = useMemo(() => ({ notes, mark }), [notes, mark])
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>
}

const errText = (e: unknown) => (e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(e ?? ''))

/** 바꾼 줄에 "✓ 저장했어요"를 붙인다. run이 실패하면 "! 저장하지 못했어요" */
export function useMarkSaved() {
  const ctx = useContext(SavedContext)
  return useCallback(
    async (key: string, run: () => Promise<unknown>) => {
      try {
        await run()
        ctx?.mark(key, { kind: 'ok', at: Date.now() })
      } catch (e) {
        ctx?.mark(key, { kind: 'err', reason: errText(e) })
      }
    },
    [ctx],
  )
}

/** 설정 값 하나 바꾸기 + 그 줄 저장 표시 */
export function useSaveSetting() {
  const markSaved = useMarkSaved()
  return useCallback((key: string, patch: Partial<Settings>) => void markSaved(key, () => window.office.updateSettings(patch)), [markSaved])
}

/**
 * 머리 오른쪽 저장 상태 (시안 settings head .saved): "✓ 모든 변경 저장됨 · 14:20".
 * 이번에 바꾼 것이 없으면 시각 없이, 저장 못 한 줄이 있으면 "! 저장하지 못한 설정 n건"
 */
export function SavedStatus({ className }: { className?: string }) {
  const notes = Object.values(useContext(SavedContext)?.notes ?? {})
  const errN = notes.filter((n) => n.kind === 'err').length
  const lastAt = Math.max(0, ...notes.map((n) => (n.kind === 'ok' ? n.at : 0)))
  if (errN > 0)
    return (
      <span role="alert" className={cn('text-xs leading-[18px] font-semibold text-(--err)', className)}>
        {t('v3set.savedAllFail', { n: errN })}
      </span>
    )
  return (
    <span role="status" className={cn('text-xs leading-[18px] font-semibold text-(--ok)', className)}>
      {lastAt > 0 ? t('v3set.savedAllAt', { time: fmtDate(lastAt, { hour: '2-digit', minute: '2-digit', hour12: false }) }) : t('v3set.savedAll')}
    </span>
  )
}

function RowNoteLine({ rowKey }: { rowKey?: string }) {
  const note = useContext(SavedContext)?.notes[rowKey ?? '']
  if (!rowKey || !note) return null
  if (note.kind === 'ok')
    return (
      <div role="status" className="phone:text-base basis-full text-xs leading-[18px] font-semibold text-(--ok)">
        {t('v3set.saved', { time: fmtDate(note.at, { hour: '2-digit', minute: '2-digit', hour12: false }) })}
      </div>
    )
  return (
    <div role="alert" className="phone:text-base basis-full text-xs leading-[18px] font-semibold text-(--err)">
      {t('v3set.saveFailedPlain')}
      <ErrorDetail raw={note.reason} />
    </div>
  )
}

function useRowTone(rowKey?: string) {
  const note = useContext(SavedContext)?.notes[rowKey ?? '']
  if (!rowKey || !note) return ''
  // 12-06 6단계: 왼쪽 색 띠 없이 연한 바탕만 — 저장 결과는 행 안 글(RowNoteLine)이 알린다
  return note.kind === 'ok' ? 'bg-(--ok-bg)' : 'bg-(--err-bg)'
}

// ── 틀 ──

/** 묶음 (시안 E .grp): 카드 밖 회색 제목 + 줄을 담는 카드. 첫 줄은 위 선 없이 */
export function SetGroup({ id, title, note, children }: { id?: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-[calc(var(--page-head-h,96px)+12px)]">
      <h3 className="text-muted-foreground phone:text-base m-0 px-1.5 pb-1.5 text-[13px] leading-[18px] font-semibold">
        {title}
        {note && <span className="font-normal"> · {note}</span>}
      </h3>
      <div className="overflow-hidden rounded-(--r-card) bg-(--surface) shadow-(--shadow-card) [&>*:first-child]:border-t-0">{children}</div>
    </section>
  )
}

/** 묶음 카드 밖에 두는 줄 (문제 띠·안내 글) */
export function FullRow({ children }: { children: ReactNode }) {
  return <div className="min-w-0">{children}</div>
}

/** 묶음 카드 (연결 확인 창 등 카드 하나로 따로 보일 때) */
export function SetCard({ id, title, desc, children, className }: { id?: string; title: string; desc?: string; children?: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn('min-w-0 scroll-mt-[calc(var(--page-head-h,96px)+12px)] overflow-hidden rounded-(--r-card) bg-(--surface) shadow-(--shadow-card)', className)}>
      <h3 className="phone:text-lg phone:leading-[26px] m-0 px-4 pt-4 pb-1 text-[15px] leading-[22px] font-bold">{title}</h3>
      {desc && <p className="text-muted-foreground phone:text-base phone:leading-6 m-0 px-4 pb-2 text-xs leading-[18px]">{desc}</p>}
      {children}
    </section>
  )
}

/** 줄 앞 색 아이콘 (시안 E .ic): 30 네모에 흰 그림 */
export type RowIconDef = { Icon: ComponentType<{ className?: string }>; color: string }
function RowIcon({ icon }: { icon: RowIconDef }) {
  const { Icon, color } = icon
  return (
    <span aria-hidden className="phone:size-7 grid size-[30px] shrink-0 place-items-center rounded-lg text-white" style={{ background: color }}>
      <Icon className="size-[17px]" />
    </span>
  )
}

const rowClass = 'flex min-w-0 flex-wrap items-center gap-3 border-t border-(--line) px-4 py-2.5 min-h-[52px]'

function RowText({ label, desc, icon }: { label: ReactNode; desc?: ReactNode; icon?: RowIconDef }) {
  return (
    <span className="flex min-w-0 flex-[1_1_200px] items-center gap-3.5">
      {icon && <RowIcon icon={icon} />}
      <span className="block min-w-0 flex-1">
        <b className="phone:text-base phone:leading-6 block text-[15px] leading-5 font-semibold [overflow-wrap:anywhere]">{label}</b>
        {desc && <span className="text-muted-foreground phone:text-[13px] phone:leading-5 mt-px block text-[13px] leading-[18px] [overflow-wrap:anywhere]">{desc}</span>}
      </span>
    </span>
  )
}

/** 한 줄: 아이콘·이름·설명 + 오른쪽 조작. rowKey가 있으면 바꾼 뒤 "✓ 저장했어요" */
export function SetRow({ id, rowKey, icon, label, desc, children, isDisabled, after }: { id?: string; rowKey?: string; icon?: RowIconDef; label: ReactNode; desc?: ReactNode; children?: ReactNode; isDisabled?: boolean; after?: ReactNode }) {
  const tone = useRowTone(rowKey)
  return (
    <div id={id} className={cn(rowClass, 'scroll-mt-[calc(var(--page-head-h,96px)+12px)]', tone, isDisabled && 'opacity-55')}>
      <RowText label={label} desc={desc} icon={icon} />
      {children && <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>}
      {icon ? (
        <div className="basis-full pl-11 empty:hidden">
          <RowNoteLine rowKey={rowKey} />
        </div>
      ) : (
        <RowNoteLine rowKey={rowKey} />
      )}
      {/* 아래 글은 아이콘 오른쪽 글자 시작선에 맞춘다 (아이콘 30 + 틈 14) */}
      {after && <div className={cn('basis-full', icon && 'pl-11')}>{after}</div>}
    </div>
  )
}

/**
 * 스위치 줄 (켜짐·꺼짐 글자 없이 스위치 하나 — 시안 E). 조작이 스위치 하나뿐이면 줄 전체가 스위치(이름·설명을 눌러도 켜고 끔),
 * 다른 버튼·글(extra)과 같이 있으면 스위치만 따로 이름을 단다
 */
export function SwitchRow({
  id,
  rowKey,
  icon,
  label,
  desc,
  checked,
  onChange,
  disabled,
  extra,
  after,
}: {
  id?: string
  rowKey?: string
  icon?: RowIconDef
  label: string
  desc?: ReactNode
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  extra?: ReactNode
  after?: ReactNode
}) {
  const tone = useRowTone(rowKey)
  if (extra)
    return (
      <SetRow id={id} rowKey={rowKey} icon={icon} label={label} desc={desc} isDisabled={disabled} after={after}>
        {extra}
        <label className="phone:min-h-12 inline-flex min-h-10 items-center">
          <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
        </label>
      </SetRow>
    )
  return (
    <div id={id} className={cn('scroll-mt-[calc(var(--page-head-h,96px)+12px)] border-t border-(--line)', tone)}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="flex min-h-[52px] w-full min-w-0 flex-wrap items-center gap-3 px-4 py-2.5 text-left hover:bg-(--fill)/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus) focus-visible:outline-solid disabled:cursor-not-allowed disabled:opacity-55"
      >
        <RowText label={label} desc={desc} icon={icon} />
        <span className="phone:min-h-12 inline-flex min-h-10 items-center">
          <SwitchTrack checked={checked} />
        </span>
      </button>
      {(rowKey || after) && (
        <div className={cn('flex flex-col gap-2 px-4 pb-3 empty:hidden', icon && 'pl-[60px]')}>
          <RowNoteLine rowKey={rowKey} />
          {after}
        </div>
      )}
    </div>
  )
}

// ── 접는 줄 (시안 E의 '›' 줄 — 상세를 줄 아래에 펼친다) ──

const FoldContext = createContext<{ open: ReadonlySet<string>; setOpen: (id: string, isOpen: boolean) => void } | null>(null)

/** 펼친 줄을 기억한다 — 바로가기(설정 화면)가 안쪽 칸을 열 때 바깥에서 펼친다 */
export function FoldProvider({ open, setOpen, children }: { open: ReadonlySet<string>; setOpen: (id: string, isOpen: boolean) => void; children: ReactNode }) {
  const value = useMemo(() => ({ open, setOpen }), [open, setOpen])
  return <FoldContext.Provider value={value}>{children}</FoldContext.Provider>
}

/** 접는 줄: 이름·설명 + 오른쪽 지금 값 + ›. 누르면 줄 아래 회색 칸에 상세 줄(children)을 펼친다 */
export function FoldRow({ id, icon, label, desc, value, children }: { id: string; icon?: RowIconDef; label: string; desc?: ReactNode; value?: ReactNode; children: ReactNode }) {
  const ctx = useContext(FoldContext)
  const [ownOpen, setOwnOpen] = useState(false)
  const isOpen = ctx ? ctx.open.has(id) : ownOpen
  const toggle = () => (ctx ? ctx.setOpen(id, !isOpen) : setOwnOpen(!isOpen))
  const panelId = `${id}-detail`
  return (
    <div id={id} className="scroll-mt-[calc(var(--page-head-h,96px)+12px)] border-t border-(--line)">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={toggle}
        className="flex min-h-[52px] w-full min-w-0 flex-wrap items-center gap-3 px-4 py-2.5 text-left hover:bg-(--fill)/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus) focus-visible:outline-solid"
      >
        <RowText label={label} desc={desc} icon={icon} />
        <span className="text-muted-foreground phone:text-base ml-auto inline-flex min-h-10 max-w-full items-center gap-2.5 text-sm">
          {value}
          <ChevronRightIcon aria-hidden className={cn('size-4 shrink-0 text-(--text-3) transition-transform motion-reduce:transition-none', isOpen && 'rotate-90')} />
        </span>
      </button>
      {isOpen && (
        <div id={panelId} className="border-t border-(--line) bg-(--surface-2) [&>*:first-child]:border-t-0">
          {children}
        </div>
      )}
    </div>
  )
}

/** 카드 맨 아래 버튼 줄 */
export function SetFoot({ children }: { children: ReactNode }) {
  return <div className={cn(rowClass, 'min-h-0 gap-2')}>{children}</div>
}

/** 회색 작은 안내 글 */
export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-muted-foreground phone:text-base m-0 text-xs leading-[18px]', className)}>{children}</p>
}

/** 한 줄 설명 뒤 '자세히' — 누르면 긴 설명이 펼쳐진다 (시안 E) */
export function More({ children }: { children: ReactNode }) {
  return (
    <details className="phone:text-base text-xs">
      <summary className="text-primary w-fit cursor-pointer font-semibold">{t('v3set.more')}</summary>
      <div className="text-muted-foreground mt-1 flex flex-col gap-1 [&>p]:m-0">{children}</div>
    </details>
  )
}

// ── 앱 안 확인 창 (window.confirm 대신) ──

export interface ConfirmOptions {
  title: string
  desc?: string
  /** 창 본문(무엇이 바뀌는지 등) */
  body?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  isDanger?: boolean
}
type ConfirmRequest = ConfirmOptions & { resolve: (ok: boolean) => void }
const useConfirmStore = create<{ req: ConfirmRequest | null }>(() => ({ req: null }))

function ConfirmHost() {
  // 닫힌 뒤에도 닫힘 움직임 동안 마지막 요청으로 그려 둔다 (29절)
  const { held: req, isOpen } = useHeld(useConfirmStore((s) => s.req))
  const close = (ok: boolean) => {
    req?.resolve(ok)
    useConfirmStore.setState({ req: null })
  }
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close(false)}>
      {req && (
        <DialogContent isConfirm>
          <DialogHeader>
            <DialogTitle>{req.title}</DialogTitle>
            {req.desc && <DialogDescription>{req.desc}</DialogDescription>}
          </DialogHeader>
          {req.body}
          <DialogFooter>
            <Button variant="outline" onClick={() => close(false)}>
              {req.cancelLabel ?? t('common.cancel')}
            </Button>
            <Button variant={req.isDanger ? 'destructive' : 'default'} onClick={() => close(true)}>
              {req.confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}

let isHostMounted = false
/** 확인 창 자리를 처음 쓸 때 한 번 붙인다 — 기기 추가 창처럼 설정 화면 밖에서 불러도 뜨게 */
function ensureConfirmHost() {
  if (isHostMounted) return
  isHostMounted = true
  const el = document.createElement('div')
  el.dataset.confirmHost = ''
  document.body.appendChild(el)
  createRoot(el).render(<ConfirmHost />)
}

/** 앱 안 확인 창을 띄우고 고른 값을 돌려준다 (취소·닫기 = false). 이미 떠 있던 창은 취소로 닫는다 */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  ensureConfirmHost()
  return new Promise((resolve) => {
    useConfirmStore.getState().req?.resolve(false)
    useConfirmStore.setState({ req: { ...options, resolve } })
  })
}

/** 확인 창 본문: 굵은 소제목 + 점 목록 (시안 .settings-dlh / .settings-dl) */
export function ConfirmList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="phone:text-base m-0 mb-1 text-sm leading-[22px] font-bold">{title}</p>
      <ul className="phone:text-base m-0 list-disc pl-5 text-sm leading-[22px] [&>li+li]:mt-1">
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  )
}
