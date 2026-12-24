// 작업 전으로 되돌리기 확인 (시안 dlg-work.js revert): 누가·어느 폴더에서(+어떤 일로) · 빨간 경고 상자(되돌리면 생기는 일 한 줄·남는 것) · 영향 줄 · 파일 목록(쉬운 이름 · '새 파일 → 지움') · 기기·폴더 · '자세히'에 전체 경로
// 쉬운 요약은 main이 붙인다(WorkRevertInfo.summary) — 예전 PC면 같은 규칙으로 여기서 만든다
import { RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import type { WorkRevertInfo } from '@shared/types'
import { summarizeChanges } from '@shared/changeSummary'
import { revertCounts } from './boardModel'
import { Facts, Impact, More, subj } from './parts'
import { currentWorkspace, useWorkspaces } from '../workspace/useWorkspaces'
import { WorkDialog } from './WorkDialog'

const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p

/** cwd: 실제로 되돌릴 폴더 · currentCwd: 지금 일하는 곳이 cwd와 다를 때만 · taskTitles: 되돌릴 파일을 실제로 고친 일 (최근 것부터) */
export function RevertDialog({ open, onOpenChange, staffName, info, cwd, currentCwd, taskTitles = [], onConfirm, isBusy }: { open: boolean; onOpenChange: (open: boolean) => void; staffName: string; info: WorkRevertInfo | null; cwd?: string; currentCwd?: string; taskTitles?: string[]; onConfirm: () => void; isBusy?: boolean }) {
  const ws = useWorkspaces()
  const device = currentWorkspace(ws)?.name ?? t('pending.device.thisPc')
  const files = info?.files ?? []
  const c = revertCounts(files)
  const sum = info ? (info.summary ?? summarizeChanges(info.files, 'revert')) : null
  const folder = cwd ? baseName(cwd) : ''
  const descVars = { name: subj(staffName), folder, n: files.length, task: taskTitles[0] ?? '', more: taskTitles.length - 1 }
  const desc = t(taskTitles.length > 1 ? 'wk.rv.descTasks' : taskTitles.length ? 'wk.rv.descTask' : 'wk.rv.desc', descVars)
  const impact = [
    ...(c.modified ? [{ text: t('wk.rv.impMod', { n: c.modified }) }] : []),
    ...(c.new ? [{ text: t('wk.rv.impNew', { n: c.new }), warn: true }] : []),
    ...(c.deleted ? [{ text: t('wk.rv.impDel', { n: c.deleted }) }] : []),
    // 되돌리기는 이 PC 폴더의 파일만 바꾼다 (돈을 쓰거나 밖으로 보내는 일 없음)
    { text: t('v3tools.impact.local') },
  ]
  return (
    <WorkDialog
      open={open}
      onOpenChange={onOpenChange}
      size="confirm"
      isVertical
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
        {sum?.detail && <p className={cn('m-0 text-[13px] leading-5 font-semibold phone:text-base phone:leading-6', c.new > 0 && 'text-(--err)')}>{sum.detail}</p>}
        <p className="m-0 text-[13px] leading-5 phone:text-base phone:leading-6">{t('wk.rv.stays')}</p>
        <Impact items={impact} className="mt-1" />
      </div>
      <div className="rounded-(--r-in) bg-(--surface-2)">
        {(sum?.files ?? []).map((f) => (
          <div key={f.path} className="flex min-h-[52px] min-w-0 flex-col justify-center border-t border-(--line) px-3 py-2 first:border-t-0">
            <b className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{f.easyName}</b>
            <span className="text-muted-foreground text-xs leading-[18px] phone:text-sm phone:leading-[22px]">{f.line}</span>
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
