// 작업 전으로 되돌리기 확인 (시안 dlg-work.js revert): 누가·어느 폴더에서(+어떤 일로) · 빨간 경고 상자(돌아가는 것·지워지는 것·남는 것) · 영향 줄 · 파일 목록 · 기기·폴더 · '자세히'에 전체 경로
import { RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { t } from '@shared/i18n'
import type { WorkRevertInfo } from '@shared/types'
import { revertCounts, revertKind, type RevertKind } from './boardModel'
import { Facts, Impact, More, subj } from './parts'
import { currentWorkspace, useWorkspaces } from '../workspace/useWorkspaces'
import { WorkDialog } from './WorkDialog'

const ROW: Record<RevertKind, 'wk.rv.rowMod' | 'wk.rv.rowNew' | 'wk.rv.rowDel'> = { modified: 'wk.rv.rowMod', new: 'wk.rv.rowNew', deleted: 'wk.rv.rowDel' }
const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p

/** cwd: 실제로 되돌릴 폴더 · currentCwd: 지금 일하는 곳이 cwd와 다를 때만 · taskTitles: 되돌릴 파일을 실제로 고친 일 (최근 것부터) */
export function RevertDialog({ open, onOpenChange, staffName, info, cwd, currentCwd, taskTitles = [], onConfirm, isBusy }: { open: boolean; onOpenChange: (open: boolean) => void; staffName: string; info: WorkRevertInfo | null; cwd?: string; currentCwd?: string; taskTitles?: string[]; onConfirm: () => void; isBusy?: boolean }) {
  const ws = useWorkspaces()
  const device = currentWorkspace(ws)?.name ?? t('pending.device.thisPc')
  const files = info?.files ?? []
  const c = revertCounts(files)
  const folder = cwd ? baseName(cwd) : ''
  const descVars = { name: subj(staffName), folder, n: files.length, task: taskTitles[0] ?? '', more: taskTitles.length - 1 }
  const desc = t(taskTitles.length > 1 ? 'wk.rv.descTasks' : taskTitles.length ? 'wk.rv.descTask' : 'wk.rv.desc', descVars)
  const back = [c.modified ? t('wk.rv.backMod', { n: c.modified }) : '', c.deleted ? t('wk.rv.backDel', { n: c.deleted }) : ''].filter(Boolean).join(' ')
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
      desc={desc}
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
      {currentCwd && (
        <p role="note" className="m-0 rounded-(--r-in) bg-(--surface-2) p-3 text-[13px] leading-5 font-semibold phone:text-base phone:leading-6">
          {t('wk.rv.otherFolder', { folder, current: baseName(currentCwd) })}
        </p>
      )}
      <div role="note" className="flex flex-col gap-1 rounded-(--r-in) bg-(--err-bg) p-3">
        <b className="text-(--err)">! {t('wk.rv.warn')}</b>
        <p className="m-0 text-[13px] leading-5 phone:text-base phone:leading-6">
          {back && `${back} `}
          {t('wk.rv.stays')}
        </p>
        {c.new > 0 && <p className="m-0 text-[13px] leading-5 font-semibold text-(--err) phone:text-base phone:leading-6">{t('wk.rv.newGone', { n: c.new })}</p>}
        <Impact items={impact} className="mt-1" />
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
      <Facts
        rows={[
          [t('wk.rv.device'), device],
          ...(folder ? [[t('wk.rv.folder'), folder] as [string, string]] : []),
        ]}
      />
      <More label={t('wk.rv.paths')}>
        <ul className="selectable m-0 flex list-none flex-col gap-0.5 p-0 font-mono text-xs [overflow-wrap:anywhere]">
          {cwd && (
            <li className="text-muted-foreground">
              {t('wk.rv.folderPath')} {cwd}
            </li>
          )}
          {currentCwd && (
            <li className="text-muted-foreground">
              {t('wk.rv.currentPath')} {currentCwd}
            </li>
          )}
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
