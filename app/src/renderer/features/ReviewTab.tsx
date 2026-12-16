import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckIcon, FileIcon, MessageSquareIcon, RefreshCwIcon, SendIcon, SparklesIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ifUnchanged, useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { NotOnWindows } from '@/components/not-on-windows'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import type { Staff, WorkChanges, WorkRevertInfo } from '@shared/types'
import { conflictPaths, summarizeChanges, type ChangeAction, type ChangeFileEasy } from '@shared/changeSummary'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { folderName, shortPath } from './status'
import { IconText } from '@/components/duo-icon'
import { RevertDialog } from './work/RevertDialog'
import { revertTarget, revertTaskTitles } from './work/boardModel'
import { AdvDetails, Banner, DoneBox, FailBox, ImpactList, LoadingNote, MoreDetails, PANE, StateBadge, type Tone } from './staffPanel/parts'

// 직원 패널 › 바뀐 파일 (시안 staff-tools empty·loading·progress·error·many):
// 맨 위 '바뀐 내용 요약'(파일 n개 · 한 줄 · 바뀐 모양 · 영향) + [이대로 두기][작업 전으로 되돌리기] → 고친 파일 목록(쉬운 이름·바뀐 점 한 줄) + 고른 파일의 바뀐 점.
// 코드 비교·파일 위치·남길 설명(커밋)·검토 받으러 보내기(푸시·PR)는 '고급'. 쉬운 요약은 main이 붙인다(WorkChanges.summary) — 예전 PC면 같은 규칙으로 여기서 만든다

const ACTION_KEY: Record<ChangeAction, TKey> = { modified: 'v3tools.act.modified', added: 'v3tools.act.added', deleted: 'v3tools.act.deleted', renamed: 'v3tools.act.renamed' }
const ACTION_TONE: Record<ChangeAction, Tone> = { modified: 'neutral', added: 'ok', deleted: 'neutral', renamed: 'neutral' }
/** 처음에 보이는 파일 수 (나머지는 '모두 보기') */
const FIRST_FILES = 8
const HM: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }

/** diff 전체에서 파일 하나 몫만 ('diff --git a/… b/경로' 묶음) */
function diffOf(diff: string, path: string): string {
  if (!diff) return ''
  const blocks = diff.split(/\n(?=diff --git )/)
  return blocks.find((b) => b.slice(0, b.indexOf('\n') >>> 0).endsWith(` b/${path}`)) ?? ''
}

/** diff 한 줄에 색을 입힌다 */
function DiffLine({ line }: { line: string }) {
  const color = line.startsWith('+') && !line.startsWith('+++') ? 'bg-(--ok-bg) text-foreground' : line.startsWith('-') && !line.startsWith('---') ? 'bg-(--err-bg) text-foreground' : line.startsWith('@@') ? 'bg-(--fill) text-muted-foreground' : 'text-muted-foreground'
  return <div className={cn('px-2 whitespace-pre', color)}>{line || ' '}</div>
}

/** 바뀐 모양 배지 — '이대로 두기'가 겹침으로 실패한 파일은 '! 겹침' */
function ActionBadge({ f, isConflict, className }: { f: ChangeFileEasy; isConflict: boolean; className?: string }) {
  return (
    <StateBadge tone={isConflict ? 'err' : ACTION_TONE[f.action]} className={className}>
      {t(isConflict ? 'v3tools.files.conflict' : ACTION_KEY[f.action])}
    </StateBadge>
  )
}

/** 고친 파일 한 줄: 쉬운 이름 · 바뀐 점 한 줄 · 바뀐 모양 배지 */
function FileRow({ f, isSel, isConflict, onPick }: { f: ChangeFileEasy; isSel: boolean; isConflict: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={isSel}
      onClick={onPick}
      className={cn('focus-visible:outline-(--focus) flex min-h-14 w-full min-w-0 items-center gap-2.5 border-t border-(--line) px-4 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2', isSel ? 'bg-(--fill)' : 'hover:bg-(--fill)/60')}
    >
      <FileIcon aria-hidden className="text-muted-foreground size-[18px] shrink-0" />
      <span className="min-w-0 flex-1">
        <b className="block text-[13px] leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{f.easyName}</b>
        <span className="text-muted-foreground block text-xs leading-[18px] [overflow-wrap:anywhere] phone:text-base phone:leading-6">{isConflict ? t('v3tools.files.conflictLine') : f.line}</span>
      </span>
      <ActionBadge f={f} isConflict={isConflict} className="shrink-0" />
    </button>
  )
}

/** 작업 결과 검토: 바뀐 내용 요약 → 이대로 두기(커밋) 또는 작업 전으로 되돌리기. 고급에서 남길 설명·검토 받으러 보내기(푸시·PR)
 *  직원 패널 '바뀐 파일' 탭 (12-16, 전엔 설정 창 기록 칸). onAsked: 실패 뒤 [직원에게 맞추게 하기]로 지시를 보낸 다음 (패널은 대화 탭으로)
 *  className: 스크롤 칸에 덧붙임 — 패널은 떠 있는 머리 판(--head-h) 밑에서 시작하게 위 여백을 준다 */
export function ReviewTab({ staff, onAsked, className }: { staff: Staff; onAsked?: () => void; className?: string }) {
  const [changes, setChanges] = useState<WorkChanges | null>(null)
  // 쓰던 커밋 메시지·PR 제목은 다른 탭·직원에 갔다 와도 남는다
  const [message, setMessage] = useDraft(`staff:${staff.id}:commit`, '')
  const [prTitle, setPrTitle] = useDraft(`staff:${staff.id}:prTitle`, '')
  const [isBusy, setIsBusy] = useState(false)
  /** '이대로 두기' 진행: busy = 기록 중, 글 = 실패 원문 */
  const [keep, setKeep] = useState<'idle' | 'busy' | { error: string }>('idle')
  const [output, setOutput] = useState('')
  const [revert, setRevert] = useState<WorkRevertInfo | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [picked, setPicked] = useState('')
  const [isAll, setIsAll] = useState(false)
  const [checkedAt, setCheckedAt] = useState(0)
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
    void window.office.workChanges(staff.id).then((c) => {
      setChanges(c)
      setCheckedAt(Date.now())
    })
    if (isHired) void window.office.workRevertInfo(staff.id).then(setRevert)
  }, [staff.id, isHired])
  useEffect(load, [load, staff.status])

  // 쉬운 요약: main이 붙인 것 · 예전 PC면 같은 규칙으로 여기서
  const sum = useMemo(() => (changes ? (changes.summary ?? summarizeChanges(changes.files)) : null), [changes])
  const files: ChangeFileEasy[] = sum?.files ?? []
  // '이대로 두기'가 겹침으로 실패했으면 겹친 파일 (배지 '! 겹침')
  const conflicts = useMemo(() => new Set(changes && typeof keep === 'object' ? conflictPaths(changes.files, keep.error) : []), [changes, keep])
  const sel = files.find((f) => f.path === picked) ?? files[0]
  const shownFiles = isAll ? files : files.slice(0, FIRST_FILES)
  const isWorking = staff.status === 'working' || staff.status === 'waiting'
  const canRevert = isHired && !IS_REMOTE_SCREEN && Boolean(revert?.available) && (revert?.files.length ?? 0) > 0
  const isKeeping = keep === 'busy'

  const run = async (job: () => Promise<{ ok: boolean; output: string }>) => {
    setIsBusy(true)
    try {
      const r = await job()
      setOutput(`${r.ok ? '✅' : '⚠️'} ${r.output}`)
    } finally {
      setIsBusy(false)
      load()
    }
  }
  const handleRevert = async () => {
    setIsConfirming(false)
    setIsBusy(true)
    try {
      const r = await window.office.revertWork(staff.id)
      if (r.ok && r.restored > 0) {
        setRevertDone(r.output)
        setOutput('')
        setKeep('idle')
      } else setOutput(`${r.ok ? '✅' : '⚠️'} ${r.output}`)
    } finally {
      setIsBusy(false)
      load()
    }
  }
  const handleSuggest = async () => {
    setIsBusy(true)
    try {
      const text = await window.office.suggestCommitMessage(staff.id)
      if (text) setMessage(text)
    } finally {
      setIsBusy(false)
    }
  }
  /** 이대로 두기 = 이 PC에 기록(커밋). 남길 설명을 안 썼으면 요약 문장으로 */
  const handleKeep = async () => {
    const sent = message
    const text = message.trim() || sum?.headline || t('review.changeCount', { n: files.length })
    setKeep('busy')
    setIsBusy(true)
    try {
      const r = await window.office.commitChanges(staff.id, text)
      if (!r.ok) return setKeep({ error: r.output })
      setKeep('idle')
      setOutput('')
      // 기다리는 사이 새로 쓴 설명·PR 제목은 덮어쓰지 않는다
      setPrTitle((v) => (v.trim() ? v : text.split('\n')[0]))
      setMessage(ifUnchanged(sent, ''))
      showToast({ kind: 'ok', title: t('v3tools.keep.done'), desc: text.split('\n')[0] })
    } catch {
      setKeep({ error: '' })
    } finally {
      setIsBusy(false)
      load()
    }
  }
  /** 실패 상자 [직원에게 맞추게 하기]: 실패 원문·겹친 파일을 붙여 직원에게 고치게 한다 (기록은 대표가 다시 '이대로 두기'로) */
  const handleAskFix = async () => {
    if (typeof keep !== 'object') return
    const list = [...conflicts]
    const text = t('v3tools.keep.askText', { files: list.length ? t('v3tools.keep.askFiles', { files: list.join(', ') }) : '', error: keep.error.slice(0, 4000) }).trim()
    try {
      await window.office.instruct(staff.id, text)
      setKeep('idle')
      showToast({ kind: 'ok', title: t('v3tools.keep.asked', { name: staff.name }), desc: t('v3tools.keep.askedDesc') })
      onAsked?.()
    } catch {
      showToast({ kind: 'err', title: t('v3tools.keep.askFailed', { name: staff.name }) })
    }
  }
  const handlePr = () =>
    run(async () => {
      const sent = prTitle
      // 기본 줄의 버튼은 제목을 따로 받지 않는다 — 비어 있으면 바뀐 내용 한 줄, 그것도 없으면 직원 이름
      const r = await window.office.pushAndCreatePr(staff.id, prTitle.trim() || sum?.headline || staff.name, t('review.prBody', { name: staff.name, role: staff.role }))
      if (r.ok) setPrTitle(ifUnchanged(sent, ''))
      return r
    })

  if (!changes)
    return (
      <section data-split-rest aria-busy className={cn('flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4', className)}>
        <LoadingNote>{t('v3tools.files.loading')}</LoadingNote>
        <div aria-hidden className={cn(PANE, 'gap-2')}>
          <span className="bg-(--fill) h-5 w-2/5 rounded-md" />
          <span className="bg-(--fill) h-4 w-4/5 rounded-md" />
          <span className="bg-(--fill) h-4 w-3/5 rounded-md" />
        </div>
      </section>
    )
  if (!staff.ownCwd && staff.kind === 'hired') return <Note className={className}>{t('review.noOwnCwd')}</Note>
  if (!changes.isGit) return <Note className={className}>{t('review.notGit', { path: shortPath(staff.cwd) })}</Note>

  const hasFiles = files.length > 0
  // [검토 받으러 보내기] — 기본 줄. '이대로 두기'로 저장이 끝난 뒤(보낼 기록이 있고) 이 PC에 GitHub 도구가 있을 때만 켜진다
  const canSend = changes.ahead > 0 && changes.hasGh
  const sendBtn = isHired && (
    <Button variant="outline" disabled={isBusy || isWorking || !canSend} title={canSend ? undefined : t(changes.ahead > 0 ? 'review.needGh' : 'staffEase.send.afterKeep')} onClick={() => void handlePr()}>
      <SendIcon /> {t('v3tools.adv.send')}
    </Button>
  )
  const folder = folderName(changes.cwd || staff.cwd)
  const addSum = files.reduce((a, f) => a + f.additions, 0)
  const delSum = files.reduce((a, f) => a + f.deletions, 0)
  // 바뀐 파일은 이 PC 폴더 안의 일 — 이대로 두기(커밋)·되돌리기 모두 돈을 쓰거나 밖으로 보내지 않는다 (밖으로 보내는 검토 받기는 '고급'의 따로 누르는 버튼)
  const impacts = [t('v3tools.impact.folder', { folder }), t('v3tools.impact.local'), ...(canRevert ? [t('v3tools.impact.undo')] : [])]
  const selDiff = sel ? diffOf(changes.diff, sel.path) : ''

  /** 남길 설명·검토 받으러 보내기 (고급) — 파일이 없어도 아직 안 올린 기록이 있으면 보인다 */
  const advanced = isHired && (hasFiles || changes.ahead > 0) && (
    <AdvDetails note={t('v3tools.adv.keep')} className={cn(hasFiles && 'phone:bg-(--surface-2)')}>
      <NotOnWindows reason={t('review.windowsNote')} detail={t('review.windowsNote.detail')} />
      {hasFiles && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold phone:text-base">{t('v3tools.adv.msg')}</span>
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={sum?.headline} className="max-h-28 min-h-14 text-sm" />
          <span className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">{t('v3tools.adv.msgHelp')}</span>
        </label>
      )}
      {hasFiles && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void handleSuggest()} disabled={isBusy}>
            <SparklesIcon /> {t('v3tools.adv.suggest')}
          </Button>
        </div>
      )}
      <p className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">
        {[t('v3tools.adv.branch', { branch: changes.branch || t('review.detachedHead') }), hasFiles ? t('v3tools.adv.lines', { add: addSum, del: delSum }) : '', changes.ahead ? t('review.aheadCount', { n: changes.ahead }) : ''].filter(Boolean).join(' · ')}
      </p>
      {changes.ahead > 0 && changes.hasGh && (
        <div className="flex flex-wrap items-center gap-2">
          <Input value={prTitle} onChange={(e) => setPrTitle(e.target.value)} placeholder={t('review.prTitle')} aria-label={t('review.prTitle')} className="h-10 min-w-0 flex-1 basis-48" />
          <Button size="sm" variant="secondary" onClick={() => void handlePr()} disabled={isBusy || !prTitle.trim()}>
            {t('v3tools.adv.send')}
          </Button>
        </div>
      )}
      <span className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">{changes.ahead > 0 && !changes.hasGh ? t('review.needGh') : changes.ahead > 0 ? t('v3tools.adv.sendDesc') : t('v3tools.adv.sendLater')}</span>
      {output && (
        <pre className="bg-(--surface) selectable max-h-24 overflow-auto rounded-(--r-in) p-2 text-[11px] whitespace-pre-wrap phone:text-sm">
          <IconText text={output} size={12} isLeadingOnly />
        </pre>
      )}
    </AdvDetails>
  )

  return (
    <section data-split-rest className={cn('flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4', className)}>
      {!hasFiles ? (
        <>
          {revertDone ? (
            <DoneBox title={revertDone} />
          ) : (
            <div className={cn(PANE, 'items-center py-8 text-center')}>
              <b className="text-lg leading-[26px]">{t('v3tools.files.emptyTitle')}</b>
              <p className="text-muted-foreground max-w-[420px] text-sm leading-[22px] phone:text-base phone:leading-6">{t('v3tools.files.emptyDesc', { folder })}</p>
            </div>
          )}
          {changes.ahead > 0 && sendBtn && <div className="flex flex-wrap gap-2">{sendBtn}</div>}
          <p className="text-muted-foreground flex flex-wrap items-center gap-1 text-xs phone:text-base">
            {t('v3tools.files.checked', { time: fmtDate(checkedAt, HM) })} ·
            <button type="button" onClick={load} className="text-primary min-h-10 font-semibold hover:underline phone:min-h-12">
              {t('v3tools.files.recheck')}
            </button>
          </p>
          {advanced}
        </>
      ) : (
        <>
          {/* 바뀐 내용 요약 — 판단 자료. 버튼은 요약을 읽은 바로 아래에만 */}
          <section aria-label={t('v3tools.sum.label')} className={PANE}>
            <span className="text-muted-foreground text-xs leading-[18px] font-semibold phone:text-base phone:leading-6">
              {[t('v3tools.sum.by', { name: staff.name }), revert?.available && revert.startedAt ? t('v3tools.sum.since', { time: fmtDate(revert.startedAt, HM) }) : ''].filter(Boolean).join(' · ')}
            </span>
            <h3 className="m-0 text-[17px] leading-[26px] font-bold [overflow-wrap:anywhere] phone:text-lg">{sum?.headline || t('review.changeCount', { n: files.length })}</h3>
            {sum?.detail && <p className="m-0 text-sm leading-[22px] phone:text-base phone:leading-6">{sum.detail}</p>}
            <ImpactList items={impacts} />
            {isKeeping && <Banner tone="info" title={t('v3tools.keep.busyTitle')} desc={t('v3tools.keep.busyDesc', { n: files.length })} />}
            {typeof keep === 'object' && (
              <FailBox title={t('v3tools.keep.failTitle')}>
                {conflicts.size > 0 ? t('v3tools.keep.conflictDesc', { name: staff.name }) : t('v3tools.keep.failDesc')}
                {keep.error && (
                  <MoreDetails label={t('v3tools.keep.raw')}>
                    <pre className="bg-(--surface) selectable max-h-32 overflow-auto rounded-(--r-in) p-2 font-mono text-[11px] whitespace-pre-wrap phone:text-sm">{keep.error}</pre>
                  </MoreDetails>
                )}
              </FailBox>
            )}
            {isHired && (
              <div className="flex flex-wrap gap-2">
                {/* 실패하면 시안 staff-tools error: [직원에게 맞추게 하기](주) [다시 시도] [되돌리기] — 휴대폰에서도 지시는 보낼 수 있다 */}
                {typeof keep === 'object' && (
                  <Button disabled={isBusy || isWorking} onClick={() => void handleAskFix()}>
                    <MessageSquareIcon /> {t('v3tools.keep.ask', { name: staff.name })}
                  </Button>
                )}
                <Button variant={typeof keep === 'object' ? 'secondary' : 'default'} disabled={isBusy || isWorking} onClick={() => void handleKeep()}>
                  {typeof keep === 'object' ? <RefreshCwIcon /> : <CheckIcon />}
                  {isKeeping ? t('v3tools.keep.busyBtn') : typeof keep === 'object' ? t('v3tools.keep.retry') : t('v3tools.keep.btn')}
                </Button>
                {sendBtn}
                {/* 되돌리기는 PC 파일을 git으로 바꿔서 휴대폰에서는 하지 않는다 (원격 v2 pc_only) */}
                {canRevert && (
                  <Button variant="ghost" disabled={isBusy || isWorking} onClick={() => setIsConfirming(true)}>
                    <Undo2Icon /> {t('review.revert.button')}
                  </Button>
                )}
              </div>
            )}
            {isHired && isWorking && <p className="text-muted-foreground m-0 text-xs phone:text-base">{t('v3tools.keep.working')}</p>}
            {isHired && revert && !revert.available && (
              <p className="text-muted-foreground m-0 text-xs leading-[18px] phone:text-base phone:leading-6">
                {t(revert.stale ? 'review.revert.stale' : 'review.revert.noBase')} {revert.stale && t('review.revert.staleDetail')}
              </p>
            )}
            {isHired && revert?.available && revert.skipped.length > 0 && <p className="text-muted-foreground m-0 text-xs phone:text-base">{t('review.revert.skipped', { n: revert.skipped.length })}</p>}
            {advanced}
          </section>

          {/* 파일 목록 + 고른 파일의 바뀐 점 (넓은 패널은 나란히) */}
          <div className="grid min-w-0 gap-3 @min-[720px]/panel:grid-cols-2 @min-[720px]/panel:items-start">
            <section aria-label={t('v3tools.files.title')} className="bg-(--surface-2) min-w-0 overflow-hidden rounded-(--r-in) phone:bg-(--surface) phone:rounded-(--r-card) phone:shadow-(--shadow-card)">
              <div className="flex items-center gap-2 px-4 py-2.5">
                <h2 className="m-0 flex-1 text-base leading-6 font-bold">
                  {t('v3tools.files.title')} <span className="text-muted-foreground font-semibold">{files.length}</span>
                </h2>
                <Button size="icon" variant="ghost" onClick={load} aria-label={t('review.refresh')} title={t('review.refresh')}>
                  <RefreshCwIcon className="size-4" />
                </Button>
              </div>
              {shownFiles.map((f) => (
                <FileRow key={f.path} f={f} isSel={f.path === sel?.path} isConflict={conflicts.has(f.path)} onPick={() => setPicked(f.path)} />
              ))}
              {files.length > FIRST_FILES && (
                <div className="border-t border-(--line) px-4 py-1.5">
                  <button type="button" onClick={() => setIsAll((v) => !v)} className="text-primary min-h-10 text-[13px] font-semibold hover:underline phone:min-h-12 phone:text-base">
                    {isAll ? t('v2staff.clampLess') : t('v3tools.files.all', { n: files.length, more: files.length - FIRST_FILES })}
                  </button>
                </div>
              )}
            </section>
            {sel && (
              <section aria-label={sel.easyName} className={PANE}>
                <div>
                  <span className="text-muted-foreground text-xs phone:text-base">{t('v3tools.files.title')}</span>
                  <h2 className="m-0 text-lg leading-[26px] font-bold [overflow-wrap:anywhere]">{sel.easyName}</h2>
                  <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs phone:text-base">
                    <ActionBadge f={sel} isConflict={conflicts.has(sel.path)} />
                    {sel.folder && <span className="[overflow-wrap:anywhere]">{t('v3tools.files.inFolder', { folder: sel.folder })}</span>}
                  </div>
                </div>
                <div>
                  <h3 className="m-0 mb-1 text-sm font-semibold phone:text-base">{t('v3tools.files.what')}</h3>
                  <p className="bg-(--surface) m-0 rounded-(--r-in) px-3 py-2 phone:bg-(--surface-2) text-sm leading-[22px] phone:text-base phone:leading-6">{sel.line}</p>
                </div>
                <AdvDetails note={t('v3tools.files.codeAdv')} className="phone:bg-(--surface-2)">
                  <p className="text-muted-foreground m-0 font-mono text-xs [overflow-wrap:anywhere] phone:text-sm">
                    <span className="selectable">{sel.path}</span> · +{sel.additions} −{sel.deletions}
                  </p>
                  {selDiff ? (
                    <div className="bg-(--surface-2) selectable max-h-[420px] overflow-auto rounded-(--r-in) py-2 phone:bg-(--surface) font-mono text-[11px] leading-4 phone:text-xs phone:leading-5">
                      {selDiff.split('\n').map((l, i) => (
                        <DiffLine key={i} line={l} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground m-0 text-xs phone:text-base">{t('v3tools.files.noDiff')}</p>
                  )}
                </AdvDetails>
              </section>
            )}
          </div>
        </>
      )}
      {/* 되돌리기 확인 (시안 dlg-work revert) */}
      <RevertDialog open={isConfirming} onOpenChange={setIsConfirming} staffName={staff.name} info={revert} cwd={target.cwd} currentCwd={target.isOther ? staff.cwd : undefined} taskTitles={taskTitles} onConfirm={handleRevert} isBusy={isBusy} />
    </section>
  )
}

/** 이 탭을 쓸 수 없는 까닭 한 판 (작업 폴더 없음·git 아님) */
function Note({ children, className }: { children: string; className?: string }) {
  return (
    <section data-split-rest className={cn('flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4', className)}>
      <p className={cn(PANE, 'text-muted-foreground text-sm leading-[22px] phone:text-base phone:leading-6')}>{children}</p>
    </section>
  )
}
