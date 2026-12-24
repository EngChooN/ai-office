// 결과물 상세 (시안 dlg-work.js artifact): 실제 미리보기 + 요약 | 사실 칸(종류·판·올린 직원·관련 업무·관련 대화), 버튼 [파일 위치 열기] [결과 보기].
// '결과 보기'는 크게 보기 창(ArtifactViewer). 보고·결과물 화면에서도 openArtifactDetail로 연다
import { useEffect, useState } from 'react'
import { EyeIcon, FolderOpenIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/markdown'
import { actionFailureKey } from '@/components/artifact-viewer'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { stripQuitNote } from '@shared/taskQuit'
import type { ArtifactVersionInfo, ArtifactView } from '@shared/types'
import { currentWorkspace, useWorkspaces } from '../workspace/useWorkspaces'
import { hasTaskChat, openTaskChat } from './BoardCard'
import { clockLabel, FaceName, Facts, LinkButton, More, Quote, Section, subj } from './parts'
import { WorkDialog } from './WorkDialog'
import { useHeld } from '@/lib/motion'

import { openArtifactViewer, openWorkCard, useWorkUi } from './workUi'

export function ArtifactDetailDialog() {
  // 닫힌 뒤에도 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: target, isOpen } = useHeld(useWorkUi((s) => s.artifact))
  const task = useOffice((s) => (target?.taskId ? s.tasks.find((tk) => tk.id === target.taskId) : undefined))
  const staffId = target?.staffId ?? task?.assigneeId ?? undefined
  const staff = useOffice((s) => (staffId ? s.staff.find((x) => x.id === staffId) : undefined))
  const [versions, setVersions] = useState<ArtifactVersionInfo[]>([])
  // null = 지워져 없는 결과물 (인터넷과 상관없다), 'failed' = 그 밖의 까닭으로 못 받음
  const [view, setView] = useState<ArtifactView | null | 'loading' | 'failed'>('loading')
  const [actionError, setActionError] = useState<ReturnType<typeof actionFailureKey> | null>(null)
  // 있는 곳(기기): 원격 PC 창이면 그 PC 이름, 이 PC 창이면 '이 PC'. 휴대폰은 모른다. 폴더는 화면에 오는 데이터가 없어 뺀다
  const remotePc = currentWorkspace(useWorkspaces())
  useEffect(() => {
    if (!target) return
    let isCurrent = true
    setView('loading')
    setActionError(null)
    window.office.artifactVersions(target.id).then((v) => isCurrent && setVersions(v), () => isCurrent && setVersions([]))
    window.office.artifactOpen(target.id).then((v) => isCurrent && setView(v), (e: { code?: string }) => isCurrent && setView(e?.code === 'file_not_found' ? null : 'failed'))
    return () => {
      isCurrent = false
    }
  }, [target])
  if (!target) return null
  const close = () => useWorkUi.setState({ artifact: null })
  const latest = versions[versions.length - 1]
  const version = typeof view === 'object' && view ? view.version : (latest?.version ?? target.version)
  const at = latest?.createdAt ?? target.updatedAt
  const name = staff?.name ?? target.staffName ?? ''
  const rows: [React.ReactNode, React.ReactNode][] = [
    [t('wk.art.kind'), t(`artifact.kind.${target.kind}`)],
    [t('wk.art.version'), t('wk.art.versionVal', { n: version })],
  ]
  const where = remotePc?.name ?? (IS_REMOTE_SCREEN ? '' : t('workspace.self'))
  if (where) rows.push([t('artifact.where'), where])
  if (name) rows.push([t('wk.art.by'), name])
  if (task) rows.push([t('wk.art.task'), <LinkButton onClick={() => (close(), openWorkCard(task.id))}>{task.title} ›</LinkButton>])
  if (task && hasTaskChat(task)) rows.push([t('wk.fact.chat'), <LinkButton onClick={() => (close(), openTaskChat(task))}>{t('wk.act.relatedChat')} ›</LinkButton>])
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && close()}
      title={target.title}
      desc={task ? t('wk.art.desc', { task: task.title }) : name ? t('wk.art.descNoTask', { name: subj(name) }) : undefined}
      head={
        <div className="flex flex-wrap items-center gap-2">
          <FaceName staff={staff} />
          {at && <span className="text-muted-foreground text-xs phone:text-sm">· {clockLabel(at)} · {t(`artifact.kind.${target.kind}`)}</span>}
        </div>
      }
      actions={
        <>
          {!IS_REMOTE_SCREEN && (
            <Button variant="outline" onClick={() => window.office.artifactReveal(target.id).catch((e) => setActionError(actionFailureKey(e)))}>
              <FolderOpenIcon />
              {t('artifact.reveal')}
            </Button>
          )}
          <Button onClick={() => (close(), openArtifactViewer(target))}>
            <EyeIcon />
            {t('wk.act.result')}
          </Button>
        </>
      }
    >
      {actionError && (
        <p role="alert" className="text-sm text-(--err)">
          {t(actionError)}
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px] phone:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-h-[200px] flex-col gap-2 rounded-(--r-in) bg-(--surface-2) p-4">
            {view === 'loading' ? (
              <span aria-hidden className="aspect-video w-full animate-pulse rounded-(--r-in) bg-(--fill) motion-reduce:animate-none" />
            ) : view && view !== 'failed' ? (
              // 첫 화면만 보는 작은 미리보기 — 크게 보기 창과 같은 격리 iframe (누름은 막는다)
              <iframe sandbox="allow-scripts" src={view.url} title={view.title} tabIndex={-1} className="pointer-events-none aspect-video w-full rounded-(--r-in) bg-white shadow-(--shadow-card)" />
            ) : (
              <p className="text-muted-foreground text-sm">{t(view === 'failed' ? 'artifact.error' : 'artifact.missing')}</p>
            )}
            <span className="text-muted-foreground text-xs phone:text-sm">{t('wk.art.firstScreen')}</span>
          </div>
          {task?.result && stripQuitNote(task.result).trim() && (
            <Section title={t('wk.art.summary')}>
              <Quote className="line-clamp-6">
                <Markdown doc>{stripQuitNote(task.result).trim()}</Markdown>
              </Quote>
            </Section>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Facts rows={rows} />
          {/* 파일: 실제 경로는 화면에 오지 않아(ArtifactRef엔 원본 파일 이름만) 이름을 보여 준다 */}
          <More label={t('wk.fact.more')}>
            <Facts rows={[[t('wk.art.file'), <span className="font-mono text-xs [overflow-wrap:anywhere]">{target.name}</span>]]} />
          </More>
        </div>
      </div>
    </WorkDialog>
  )
}
