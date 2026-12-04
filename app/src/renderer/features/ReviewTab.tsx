import { useCallback, useEffect, useMemo, useState } from 'react'
import { GitCommitIcon, GitPullRequestIcon, RefreshCwIcon, SparklesIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ifUnchanged, useDraft } from '@/lib/drafts'
import { NotOnWindows } from '@/components/not-on-windows'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import type { Staff, WorkChanges, WorkRevertInfo } from '@shared/types'
import { t, type TKey } from '@shared/i18n'
import { shortPath } from './status'
import { IconText } from '@/components/duo-icon'
import { RevertDialog } from './work/RevertDialog'
import { revertTarget, revertTaskTitles } from './work/boardModel'

const STATUS_LABEL: Record<string, TKey> = { M: 'review.file.modified', A: 'review.file.added', D: 'review.file.deleted', R: 'review.file.renamed', '??': 'review.file.new', '?': 'review.file.changed' }

/** diff 한 줄에 색을 입힌다 */
function DiffLine({ line }: { line: string }) {
  const color = line.startsWith('+') && !line.startsWith('+++') ? 'text-status-working bg-status-working/10' : line.startsWith('-') && !line.startsWith('---') ? 'text-status-error bg-status-error/10' : line.startsWith('@@') ? 'text-accent-a' : line.startsWith('diff --git') ? 'text-foreground font-semibold mt-2' : 'text-muted-foreground'
  return <div className={cn('px-2 whitespace-pre', color)}>{line || ' '}</div>
}

/** 작업 결과 검토: 직원이 바꾼 파일과 diff를 보고, 결재하면 커밋 → 푸시·PR */
export function ReviewTab({ staff }: { staff: Staff }) {
  const [changes, setChanges] = useState<WorkChanges | null>(null)
  // 쓰던 커밋 메시지·PR 제목은 다른 탭·직원에 갔다 와도 남는다
  const [message, setMessage] = useDraft(`staff:${staff.id}:commit`, '')
  const [prTitle, setPrTitle] = useDraft(`staff:${staff.id}:prTitle`, '')
  const [isBusy, setIsBusy] = useState(false)
  const [output, setOutput] = useState('')
  const [revert, setRevert] = useState<WorkRevertInfo | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  // 방금 되돌린 결과 ('파일 n개를 작업 전으로 되돌렸어요.') — 빈 목록 안내 대신 이 한 줄만 보인다
  const [revertDone, setRevertDone] = useState('')
  const isHired = staff.kind === 'hired'
  const tasks = useOffice((s) => s.tasks)
  // 되돌릴 파일을 실제로 고친 일 (최근 것부터) — 연결 기록이 없으면 일 이름은 보여 주지 않는다
  const taskTitles = useMemo(() => (revert?.available ? revertTaskTitles(revert.taskIds, tasks) : []), [tasks, revert])
  // 실제로 되돌릴 폴더 (작업을 시작한 곳) — 그 뒤 일하는 곳을 바꿨으면 지금 폴더와 다르다
  const target = revertTarget(revert, staff.cwd)
  // 다른 직원으로 가거나 새 일을 시작하면 지난 결과는 지운다
  useEffect(() => setRevertDone(''), [staff.id, staff.status])

  const load = useCallback(() => {
    void window.office.workChanges(staff.id).then(setChanges)
    if (isHired) void window.office.workRevertInfo(staff.id).then(setRevert)
  }, [staff.id, isHired])
  useEffect(load, [load, staff.status])

  const run = async (job: () => Promise<{ ok: boolean; output: string }>) => {
    setIsBusy(true)
    const r = await job()
    setOutput(`${r.ok ? '✅' : '⚠️'} ${r.output}`)
    setIsBusy(false)
    load()
  }
  const handleRevert = async () => {
    setIsConfirming(false)
    setIsBusy(true)
    try {
      const r = await window.office.revertWork(staff.id)
      if (r.ok && r.restored > 0) {
        setRevertDone(r.output)
        setOutput('')
      } else setOutput(`${r.ok ? '✅' : '⚠️'} ${r.output}`)
    } finally {
      setIsBusy(false)
      load()
    }
  }
  const handleSuggest = async () => {
    setIsBusy(true)
    const text = await window.office.suggestCommitMessage(staff.id)
    if (text) setMessage(text)
    setIsBusy(false)
  }
  const handleCommit = () =>
    run(async () => {
      const sent = { message, prTitle }
      const r = await window.office.commitChanges(staff.id, message.trim())
      // 기다리는 사이 새로 쓴 메시지·PR 제목은 덮어쓰지 않는다
      if (r.ok) {
        setPrTitle(ifUnchanged(sent.prTitle, sent.message.trim().split('\n')[0]))
        setMessage(ifUnchanged(sent.message, ''))
      }
      return r
    })
  const handlePr = () =>
    run(async () => {
      const sent = prTitle
      const r = await window.office.pushAndCreatePr(staff.id, prTitle.trim(), t('review.prBody', { name: staff.name, role: staff.role }))
      if (r.ok) setPrTitle(ifUnchanged(sent, ''))
      return r
    })

  if (!changes) return <p className="text-muted-foreground p-4 text-xs">{t('review.loading')}</p>
  if (!staff.ownCwd && staff.kind === 'hired') return <p className="text-muted-foreground p-4 text-xs">{t('review.noOwnCwd')}</p>
  if (!changes.isGit) return <p className="text-muted-foreground p-4 text-xs">{t('review.notGit', { path: shortPath(staff.cwd) })}</p>

  return (
    <section data-split-rest className="flex min-h-0 flex-1 flex-col">
      <div className="border-b px-4 py-2 empty:hidden">
        <NotOnWindows reason={t('review.windowsNote')} detail={t('review.windowsNote.detail')} />
      </div>
      <div className="flex items-center gap-2 border-b px-4 py-2 text-xs">
        <span className="font-mono">{changes.branch || t('review.detachedHead')}</span>
        <span className="text-muted-foreground">
          {t('review.changeCount', { n: changes.files.length })}
          {changes.ahead ? ` · ${t('review.aheadCount', { n: changes.ahead })}` : ''}
        </span>
        <Button size="icon" variant="ghost" className="ml-auto size-7" onClick={load} aria-label={t('review.refresh')}>
          <RefreshCwIcon className="size-3.5" />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {isHired && revert && (
          <div className="flex flex-col gap-2 border-b px-4 py-2 text-xs">
            {!revert.available ? (
              <div className="text-muted-foreground">
                <p>{t(revert.stale ? 'review.revert.stale' : 'review.revert.noBase')}</p>
                {revert.stale && (
                  <details className="mt-1 text-[11px]">
                    <summary className="cursor-pointer">{t('common.more')}</summary>
                    <p className="mt-1">{t('review.revert.staleDetail')}</p>
                  </details>
                )}
              </div>
            ) : revert.files.length === 0 && revert.skipped.length === 0 ? (
              revertDone ? (
                <p role="status">✅ {revertDone}</p>
              ) : (
                <p className="text-muted-foreground">{t('review.revert.none')}</p>
              )
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1">{t('review.revert.summary', { n: revert.files.length, add: revert.files.reduce((a, f) => a + f.additions, 0), del: revert.files.reduce((a, f) => a + f.deletions, 0) })}</span>
                  {/* 되돌리기는 PC 파일을 git으로 바꿔서 휴대폰에서는 하지 않는다 (원격 v2 pc_only) */}
                  {!IS_REMOTE_SCREEN && (
                    <Button size="sm" variant="outline" onClick={() => setIsConfirming(true)} disabled={isBusy || revert.files.length === 0 || staff.status === 'working' || staff.status === 'waiting'}>
                      <Undo2Icon /> {t('review.revert.button')}
                    </Button>
                  )}
                </div>
                {revert.skipped.length > 0 && <p className="text-muted-foreground">{t('review.revert.skipped', { n: revert.skipped.length })}</p>}
              </>
            )}
          </div>
        )}
        {/* 위 되돌리기 줄이 이미 '바뀐 파일 없음'(또는 방금 되돌림)을 말하면 다시 쓰지 않는다 */}
        {changes.files.length === 0 && !(isHired && revert?.available && revert.files.length === 0 && revert.skipped.length === 0) && <p className="text-muted-foreground p-4 text-xs">{t('review.noChanges')}</p>}
        {changes.files.length > 0 && (
          <ul className="border-b px-4 py-2 text-xs">
            {changes.files.map((f) => (
              <li key={f.path} className="flex gap-2 py-0.5">
                <span className="text-muted-foreground w-12 shrink-0">{STATUS_LABEL[f.status] ? t(STATUS_LABEL[f.status]) : f.status}</span>
                <span className="selectable min-w-0 flex-1 truncate font-mono">{f.path}</span>
                <span className="text-status-working">+{f.additions}</span>
                <span className="text-status-error">-{f.deletions}</span>
              </li>
            ))}
          </ul>
        )}
        {changes.diff && <div className="selectable py-2 font-mono text-[11px] leading-4">{changes.diff.split('\n').map((l, i) => <DiffLine key={i} line={l} />)}</div>}
      </div>
      {isHired && (
        <footer className="flex flex-col gap-2 border-t p-4">
          {changes.files.length > 0 && (
            <>
              <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('review.commitMessage')} className="max-h-28 min-h-14 font-mono text-xs" />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={handleSuggest} disabled={isBusy}>
                  <SparklesIcon /> {t('review.suggest')}
                </Button>
                <Button size="sm" onClick={handleCommit} disabled={isBusy || !message.trim()}>
                  <GitCommitIcon /> {t('review.commit')}
                </Button>
              </div>
            </>
          )}
          {changes.files.length === 0 && changes.ahead > 0 && changes.hasGh && (
            <div className="flex gap-2">
              <Input value={prTitle} onChange={(e) => setPrTitle(e.target.value)} placeholder={t('review.prTitle')} className="h-8 text-xs" />
              <Button size="sm" onClick={handlePr} disabled={isBusy || !prTitle.trim()}>
                <GitPullRequestIcon /> {t('review.pushPr')}
              </Button>
            </div>
          )}
          {changes.ahead > 0 && !changes.hasGh && <p className="text-muted-foreground text-xs">{t('review.needGh')}</p>}
          {output && <pre className="bg-muted selectable max-h-24 overflow-auto rounded p-2 text-[11px] whitespace-pre-wrap"><IconText text={output} size={12} isLeadingOnly /></pre>}
        </footer>
      )}
      {/* 되돌리기 확인 (시안 dlg-work revert) */}
      <RevertDialog open={isConfirming} onOpenChange={setIsConfirming} staffName={staff.name} info={revert} cwd={target.cwd} currentCwd={target.isOther ? staff.cwd : undefined} taskTitles={taskTitles} onConfirm={handleRevert} isBusy={isBusy} />
    </section>
  )
}
