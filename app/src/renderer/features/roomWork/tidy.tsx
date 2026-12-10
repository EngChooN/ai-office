import { CheckIcon, MinusIcon, XIcon, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { LayerProvider } from '@/components/ui/layer'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { runWork } from '../work/workUi'

// '이 방의 업무' 안 하는 업무 정리 (51절, 시안 room-history/cleanup.html): 고르기 모드 머리·빠른 고르기·아래 고정 줄,
// 목록 위 '오래 그대로인 일' 안내, 그만두기·지우기 확인 창(가운데 작은 유리 창 — 폰도 시트 대신 가운데)과 [되돌리기] 알림

export type TidyKind = 'quit' | 'delete'

/** 그만둔 뒤 [되돌리기]를 누를 틈 */
const UNDO_MS = 5000

/** 고르기 모드 머리 (시안 .selhead·.selsub): '정리할 업무 고르기' · [취소] + 설명 */
export function TidyHead({ onCancel, className }: { onCancel: () => void; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      <div className="flex min-h-14 items-center gap-1.5 pt-4 pr-3 pb-1.5 pl-4 max-md:pt-5">
        <h2 className="m-0 min-w-0 flex-1 text-[17px] leading-6 font-bold max-md:text-[22px] max-md:leading-7">{t('rh.tidy.title')}</h2>
        <button type="button" onClick={onCancel} className="bg-fill hover:bg-fill-hover h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold max-md:h-11 max-md:text-base">
          {t('common.cancel')}
        </button>
      </div>
      <p className="text-muted-foreground m-0 px-4 pb-1.5 text-xs leading-[1.45] break-keep max-md:text-sm">{t('rh.tidy.desc')}</p>
    </div>
  )
}

/** 빠른 고르기 (시안 .quick): '7일 넘게 그대로인 일 n개 고르기'(그것들이 다 골라져 있으면 파랑) · '모두 고르기' */
export function TidyQuick({ staleIds, allIds, picked, onPick }: { staleIds: string[]; allIds: string[]; picked: ReadonlySet<string>; onPick: (ids: string[]) => void }) {
  const isStaleOn = staleIds.length > 0 && staleIds.every((id) => picked.has(id))
  const isAllOn = allIds.length > 0 && allIds.every((id) => picked.has(id))
  const cls = 'h-[30px] rounded-full px-3 text-xs font-semibold max-md:h-9 max-md:text-sm'
  return (
    <div className="flex flex-wrap gap-1.5 px-4 pt-1 pb-2">
      {staleIds.length > 0 && (
        <button type="button" aria-pressed={isStaleOn} onClick={() => onPick(isStaleOn ? [...picked].filter((id) => !staleIds.includes(id)) : [...new Set([...picked, ...staleIds])])} className={cn(cls, isStaleOn ? 'bg-sel text-primary' : 'bg-fill hover:bg-fill-hover')}>
          {t('rh.tidy.pickStale', { count: staleIds.length })}
        </button>
      )}
      <button type="button" aria-pressed={isAllOn} onClick={() => onPick(isAllOn ? [] : allIds)} className={cn(cls, isAllOn ? 'bg-sel text-primary' : 'bg-fill hover:bg-fill-hover')}>
        {t('rh.tidy.pickAll')}
      </button>
    </div>
  )
}

/** 고르기 줄 앞 동그라미 체크 (시안 .ckb) */
export function TidyCheck({ isOn }: { isOn: boolean }) {
  return (
    <span aria-hidden className={cn('mt-[5px] grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors max-md:size-[26px]', isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-line')}>
      <CheckIcon className={cn('size-3.5', !isOn && 'opacity-0')} strokeWidth={3} />
    </span>
  )
}

/** 아래 고정 줄 (시안 .selbar): 'n개 고름' · [지우기](빨강 글자) · [그만두기 n개](파랑) — 칸이 스크롤돼도 바닥에 붙는다. 폰은 불투명(옛 웹뷰는 흐림이 꺼져 글자가 비친다, 12-10 5번).
 *  PC 바탕은 놓인 판 색 + 판 흐림 띠(.glass-band), 버튼은 plate(86절 후속) */
export function TidyBar({ count, onAsk }: { count: number; onAsk: (kind: TidyKind) => void }) {
  return (
    <div className="border-line sticky bottom-0 z-[4] mt-2.5 flex items-center gap-2 border-t glass-band px-4 pt-3 pb-4 phone:bg-surface phone:backdrop-filter-none max-md:pb-[max(1.875rem,env(safe-area-inset-bottom))]">
      <span className="text-muted-foreground mr-auto text-xs font-semibold max-md:text-sm">{count > 0 ? t('rh.tidy.picked', { count }) : t('rh.tidy.none')}</span>
      <LayerProvider value="plate">
        <Button type="button" variant="secondary" disabled={count === 0} onClick={() => onAsk('delete')} className="text-err h-9 px-3.5 text-[13px] max-md:h-11 max-md:text-[15px]">
          {t('rh.tidy.delete')}
        </Button>
        <Button type="button" disabled={count === 0} onClick={() => onAsk('quit')} className="h-9 px-3.5 text-[13px] max-md:h-11 max-md:text-[15px]">
          {count > 0 ? t('rh.tidy.quitN', { count }) : t('talk.work.quit')}
        </Button>
      </LayerProvider>
    </div>
  )
}

/** 목록 위 안내 줄 (시안 .stale): '오래 그대로인 일 n개 / 7일 넘게 아무도 손대지 않았어요' · [정리하기] */
export function StaleNote({ count, onGo }: { count: number; onGo: () => void }) {
  return (
    <div className="bg-background dark:bg-fill mx-4 mt-0.5 mb-1.5 flex min-w-0 items-center gap-2.5 rounded-[18px] px-3 py-2.5 text-xs leading-[1.4] max-md:text-sm">
      <span className="text-muted-foreground flex min-w-0 flex-1 flex-col">
        <b className="text-foreground font-semibold">{t('rh.stale.title', { count })}</b>
        {t('rh.stale.desc')}
      </span>
      <button type="button" onClick={onGo} className="bg-surface text-primary h-[30px] shrink-0 rounded-full px-3 text-xs font-semibold shadow-[0_1px_3px_rgba(0,0,0,.08)] max-md:h-9 max-md:text-sm">
        {t('rh.stale.go')}
      </button>
    </div>
  )
}

/** 확인 창에 보일 고른 업무 (제목·진행 중 담당) */
function useTidyTargets(ids: readonly string[]) {
  const tasks = useOffice((s) => s.tasks)
  const staff = useOffice((s) => s.staff)
  const picked = ids.flatMap((id) => tasks.find((x) => x.id === id) ?? [])
  const owners = [...new Set(picked.flatMap((x) => (x.status === 'doing' && x.assigneeId ? [staff.find((s) => s.id === x.assigneeId)?.name ?? ''] : [])).filter(Boolean))]
  const isRunning = picked.some((x) => x.status === 'doing')
  return { titles: picked.map((x) => x.title), owners, isRunning }
}

/**
 * 그만두기·지우기 확인 창 (시안 .cfm): 제목 "'제목' 업무를 / 업무 n개를 그만둘까요(지울까요)?", 여러 개면 제목 3개 + '외 n개',
 * 바뀌는 점(— 지난 업무로 / ! 하던 일 멈춤(담당) / ✓ 기록·결과물 남음), [그만두기](파랑)·[지우기](빨강)·[취소].
 * 판은 다른 창과 같은 진한 유리(glass-panel). 폰도 아래 시트가 아니라 가운데 작은 창(애플 경고 창처럼)
 */
export function TidyConfirm({ kind, ids, onClose, onDone }: { kind: TidyKind | null; ids: readonly string[]; onClose: () => void; onDone?: () => void }) {
  const { titles, owners, isRunning } = useTidyTargets(ids)
  const isQuit = kind === 'quit'
  const n = titles.length
  const title = n === 1 ? t(isQuit ? 'rh.cfm.quitOne' : 'rh.cfm.delOne', { title: titles[0] }) : t(isQuit ? 'rh.cfm.quitMany' : 'rh.cfm.delMany', { count: n })
  const points: { Mark: LucideIcon | '!'; color: string; text: string }[] = [
    { Mark: isQuit ? MinusIcon : XIcon, color: 'text-err', text: t(isQuit ? 'rh.cfm.quitGone' : 'rh.cfm.delGone') },
    ...(isRunning ? [{ Mark: '!' as const, color: 'text-wait', text: t('rh.cfm.stops', { names: owners.join('·') || t('talk.work.noOne') }) }] : []),
    { Mark: CheckIcon, color: 'text-ok', text: t(isQuit ? 'rh.cfm.quitKeep' : 'rh.cfm.delKeep') },
  ]
  const go = () => {
    if (!kind) return
    const picked = [...ids]
    onClose()
    void runTidy(kind, picked).then((ok) => ok && onDone?.())
  }
  return (
    <Dialog open={!!kind && n > 0} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        isFloatOff
        className={cn(
          'mo-alert gap-0 rounded-[30px] px-[18px] pt-5 pb-3.5 [--dlg-pb:14px] [--dlg-px:18px] max-w-[min(300px,calc(100vw-32px))] [&>button:last-child]:hidden',
          // 폰: 아래 시트 대신 가운데 작은 창 (손잡이 없음)
          'phone:top-1/2 phone:bottom-auto phone:left-1/2 phone:w-[calc(100%-48px)] phone:max-w-[320px] phone:-translate-x-1/2 phone:-translate-y-1/2 phone:rounded-[30px] phone:px-[18px] phone:pt-5 phone:pb-3.5 phone:[--dlg-pb:14px] phone:[--dlg-px:18px] phone:[&>div:first-child]:hidden',
        )}
      >
        <DialogTitle className="m-0 mb-2.5 text-[17px] leading-[1.35] font-bold [text-wrap:balance] break-keep phone:text-[19px]">{title}</DialogTitle>
        {n > 1 && (
          <div className="text-muted-foreground bg-fill mb-3 rounded-[14px] px-2.5 py-2 text-xs leading-[1.5] [overflow-wrap:anywhere] phone:text-sm">
            {titles.slice(0, 3).map((x, i) => (
              <div key={i}>{x}</div>
            ))}
            {n > 3 && <div>{t('rh.cfm.more', { count: n - 3 })}</div>}
          </div>
        )}
        <DialogDescription asChild>
          <ul className="text-muted-foreground m-0 mb-3.5 flex list-none flex-col p-0 text-[13px] leading-[1.5] phone:text-[15px]">
            {points.map(({ Mark, color, text }) => (
              <li key={text} className="flex gap-2 py-[3px]">
                <span aria-hidden className={cn('flex h-[1.5em] w-3.5 shrink-0 items-center justify-center font-bold', color)}>
                  {Mark === '!' ? Mark : <Mark className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0 break-keep">{text}</span>
              </li>
            ))}
          </ul>
        </DialogDescription>
        <div className="flex flex-col gap-2">
          <Button type="button" variant={isQuit ? 'default' : 'destructive'} onClick={go} className="h-11 text-[15px] font-bold phone:h-12 phone:text-base">
            {t(isQuit ? 'talk.work.quit' : 'rh.tidy.delete')}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose} className="text-foreground h-11 text-[15px] font-bold phone:h-12 phone:text-base">
            {t('common.cancel')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 고른 업무를 그만두거나(office.quitTasks — 알림에 5초 [되돌리기] = reopenQuitTasks) 지운다(deleteTask, 되돌리기 없음).
 * 하나라도 처리했으면 true
 */
export async function runTidy(kind: TidyKind, ids: readonly string[]): Promise<boolean> {
  if (ids.length === 0) return false
  const tasks = useOffice.getState().tasks
  const first = tasks.find((x) => x.id === ids[0])?.title ?? ''
  if (kind === 'quit') {
    const n = await runWork(first, () => window.office.quitTasks([...ids]))
    if (!n) return false
    showToast({
      kind: 'ok',
      title: n === 1 && ids.length === 1 ? t('rh.toast.quitOne', { title: first }) : t('rh.toast.quitMany', { count: n }),
      ms: UNDO_MS,
      actions: [{ label: t('rh.toast.undo'), onClick: () => void runWork(first, () => window.office.reopenQuitTasks([...ids])).then((c) => c && showToast(t('rh.toast.undone'))) }],
    })
    return true
  }
  const ok = await runWork(first, async () => {
    for (const id of ids) await window.office.deleteTask(id)
    return true
  })
  if (!ok) return false
  showToast(ids.length === 1 ? t('rh.toast.delOne', { title: first }) : t('rh.toast.delMany', { count: ids.length }))
  return true
}
