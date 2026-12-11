// 매뉴얼·지식 화면과 창이 같이 쓰는 작은 부품 (시안 report/a/manuals.js·knowledge.js·dlg-knowhow.js).
// 색은 index.css 변수만 쓴다 → 다크는 저절로 따라간다. 폰은 글자 16·누르는 칸 48
import type { ReactNode } from 'react'
import { CheckIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { WorkDialog } from '../work/WorkDialog'
import { PaneTabs, hhmm } from '../today/parts'

/** 목록 판 맨 위 '매뉴얼 · 지식' 탭 — 누르면 그 화면으로 간다 (시안 tabs([['매뉴얼', n], ['지식', n]])) */
export function KnowTabs({ value, manualsN, knowledgeN, right }: { value: 'manuals' | 'knowledge'; manualsN?: number | string; knowledgeN?: number | string; right?: ReactNode }) {
  const setView = useOffice((s) => s.setView)
  return (
    <PaneTabs<'manuals' | 'knowledge'>
      label={t('v3know.tabs')}
      memoryKey="know"
      right={right}
      value={value}
      onChange={(v) => v !== value && setView(v)}
      options={[
        { value: 'manuals', label: t('v3know.tab.manuals'), n: manualsN },
        { value: 'knowledge', label: t('v3know.tab.knowledge'), n: knowledgeN },
      ]}
    />
  )
}

/** 창 왼쪽 아래 저장 상태 (시안 R.saved): '✓ 임시 저장 14:20' · '! 저장 실패' */
export function SavedState({ at, isFailed, label }: { at?: number | null; isFailed?: boolean; label?: string }) {
  if (isFailed)
    return (
      <span role="status" className="phone:text-base text-[13px] font-semibold text-(--err)">
        {t('v3know.saved.fail')}
      </span>
    )
  if (!at) return null
  return (
    <span role="status" className="text-muted-foreground phone:text-base inline-flex items-center gap-1 text-[13px]">
      <CheckIcon aria-hidden className="size-3.5 text-(--ok)" />
      {label ?? t('v3know.saved.draft', { time: hhmm(at) })}
    </span>
  )
}

/** 네모 체크 한 줄 (시안 .dlg-knowhow-ck): 상자 · 글 · 작은 설명. 누르는 칸 40, 폰 48 */
export function CheckRow({ checked, onChange, label, sub, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <label className={cn('phone:min-h-12 phone:text-base flex min-h-10 min-w-0 cursor-pointer items-start gap-2.5 py-2 text-sm leading-5', className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          'mt-px flex size-5 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--focus) peer-focus-visible:outline-solid',
          checked ? 'border-primary bg-primary' : 'border-(--input) bg-(--surface)',
        )}
      >
        {checked && <CheckIcon className="size-3.5" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        {label}
        {sub && <small className="text-muted-foreground phone:text-base block text-xs leading-[18px]">{sub}</small>}
      </span>
    </label>
  )
}

/** 꼬리표 붙은 점 목록 (시안 .dlg-knowhow-fx): 지워져요 / 남아요 / 쓰던 직원 */
export function TagPoints({ items }: { items: { tone: 'gone' | 'stay' | 'who'; tag: string; text: ReactNode }[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {items.map((p, i) => (
        <li key={i} className="phone:text-base phone:leading-6 flex min-w-0 items-start gap-2.5 text-sm leading-[22px]">
          <span
            className={cn(
              'phone:text-base mt-0.5 min-w-16 shrink-0 rounded-full px-2.5 py-0.5 text-center text-xs leading-[18px] font-bold',
              p.tone === 'gone' && 'bg-(--err-bg) text-(--err)',
              p.tone === 'stay' && 'bg-(--ok-bg) text-(--ok)',
              p.tone === 'who' && 'bg-(--wait-bg) text-(--wait)',
            )}
          >
            {p.tag}
          </span>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.text}</span>
        </li>
      ))}
    </ul>
  )
}

/** 지우기 확인 창 (window.confirm 대신 앱 안 창). 첫 초점은 [취소] */
export function DeleteConfirm({
  open,
  onOpenChange,
  title,
  desc,
  confirmLabel,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  desc?: string
  confirmLabel: string
  onConfirm: () => void
  children?: ReactNode
}) {
  return (
    <WorkDialog
      open={open}
      onOpenChange={onOpenChange}
      size="confirm"
      isVertical
      title={title}
      desc={desc}
      actions={
        <>
          <Button variant="outline" autoFocus onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onOpenChange(false)
              onConfirm()
            }}
          >
            <Trash2Icon />
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </WorkDialog>
  )
}

/** 작은 알약 (시안 .manuals-scope · .knowledge-tags span) */
export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('phone:text-base inline-flex min-h-6 max-w-full items-center rounded-full bg-(--fill) px-2.5 py-0.5 text-xs leading-[18px] font-semibold [overflow-wrap:anywhere]', className)}>{children}</span>
}

/** 오류 메시지에서 사람이 읽을 부분만 (IPC 머리말 떼기) */
export const errorText = (e: unknown) => String(e instanceof Error ? e.message : e).replace(/^(Error: )?(Error invoking remote method '[^']+': )?(\w*Error: )?/, '')
