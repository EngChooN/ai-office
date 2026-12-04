// 작업 전으로 되돌리기 확인 (시안 dlg-work.js revert): 빨간 경고 상자 · 영향 줄 · 파일 목록(쉬운 이름 + 무엇이 되는지) · '자세히'에 경로
import { RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { t } from '@shared/i18n'
import type { WorkRevertInfo } from '@shared/types'
import { revertCounts, revertKind, type RevertKind } from './boardModel'
import { Impact, More, subj } from './parts'
import { WorkDialog } from './WorkDialog'

const ROW: Record<RevertKind, 'wk.rv.rowMod' | 'wk.rv.rowNew' | 'wk.rv.rowDel'> = { modified: 'wk.rv.rowMod', new: 'wk.rv.rowNew', deleted: 'wk.rv.rowDel' }
const baseName = (p: string) => p.split('/').filter(Boolean).pop() ?? p

export function RevertDialog({ open, onOpenChange, staffName, info, cwd, onConfirm, isBusy }: { open: boolean; onOpenChange: (open: boolean) => void; staffName: string; info: WorkRevertInfo | null; cwd?: string; onConfirm: () => void; isBusy?: boolean }) {
  const files = info?.files ?? []
  const c = revertCounts(files)
  const impact = [
    ...(c.modified ? [{ text: t('wk.rv.impMod', { n: c.modified }) }] : []),
    ...(c.new ? [{ text: t('wk.rv.impNew', { n: c.new }), warn: true }] : []),
    ...(c.deleted ? [{ text: t('wk.rv.impDel', { n: c.deleted }) }] : []),
  ]
  return (
    <WorkDialog
      open={open}
      onOpenChange={onOpenChange}
      size="confirm"
      title={t('wk.rv.title')}
      desc={t('wk.rv.desc', { name: subj(staffName), n: files.length })}
      left={
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          {t('common.cancel')}
        </Button>
      }
      actions={
        <Button variant="destructive" onClick={onConfirm} disabled={isBusy || files.length === 0}>
          <RotateCcwIcon />
          {t('wk.rv.confirm')}
        </Button>
      }
    >
      <div role="note" className="flex flex-col gap-1 rounded-(--r-in) bg-(--err-bg) p-3">
        <b className="text-(--err)">! {t('wk.rv.warn')}</b>
        <Impact items={impact} />
      </div>
      <div className="rounded-(--r-in) bg-(--surface-2)">
        {files.map((f) => (
          <div key={f.path} className="flex min-h-[52px] min-w-0 flex-col justify-center border-t border-(--line) px-3 py-2 first:border-t-0">
            <b className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{baseName(f.path)}</b>
            <span className="text-muted-foreground text-xs leading-[18px] phone:text-sm phone:leading-[22px]">{t(ROW[revertKind(f)])}</span>
          </div>
        ))}
      </div>
      {info && info.skipped.length > 0 && <p className="text-muted-foreground text-sm phone:text-base">{t('review.revert.skipped', { n: info.skipped.length })}</p>}
      <More label={t('wk.rv.paths')}>
        <ul className="selectable m-0 flex list-none flex-col gap-0.5 p-0 font-mono text-xs [overflow-wrap:anywhere]">
          {cwd && <li className="text-muted-foreground">{cwd}</li>}
          {files.map((f) => (
            <li key={f.path}>
              {f.status} {f.path}
            </li>
          ))}
        </ul>
      </More>
    </WorkDialog>
  )
}
