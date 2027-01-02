import { useState } from 'react'
import { AlertTriangleIcon, CheckIcon, MinusIcon, PencilIcon, RotateCwIcon, Undo2Icon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useOffice, type View } from '@/store'
import { useNow } from '@/features/status'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { SecretaryBatchItem, SecretaryCard, SecretaryStep } from '@shared/types'
import { t, tr, type TKey } from '@shared/i18n'
import { NativeSelect } from '@/components/ui/select'
import { useProviders } from '../ProviderCards'
import { CodexModelOptions, KeepModelNames } from '../ModelCards'
import { CLAUDE_MODEL_ROWS } from '../modelOptions'
import { claudeModelLabel, modelDisplayName } from '@shared/modelNames'
import { CompareList } from './CompareView'
import { DoneBox, FailBox, ImpactList, ToneMark } from '../staffPanel/parts'
import { CardHead, cardFrameClass, cardPhase, NOT_REPEATABLE, useClosedCards } from './cardView'
import { ErrorDetail } from '../ErrorDetail'

// 확인 카드 (시안 secretary.js confirmCard): 상태 배지 + "확인 카드 · n단계" · 제목 · 번호 원 단계 · 바뀌는 것 · 비교 ·
// "10분 안에 승인하지 않으면 다시 확인해요" + [반려] [고치기] [승인]. [승인]을 눌러야만 앱이 실행한다 (main secretaryCore)

/** 위험 카드의 동사 버튼 */
const DANGER_VERB: Record<string, TKey> = { fire: 'secretary.danger.fire', deleteTeam: 'secretary.danger.deleteTeam', deleteLab: 'secretary.danger.deleteLab', deleteManual: 'secretary.danger.deleteManual', deleteChatGroup: 'v2sec.danger.deleteRoom' }

/** 끝난 카드 [결과 보기]가 여는 화면 — 마지막으로 성공한 단계의 일 */
const RESULT_VIEW: Record<string, View> = {
  hire: 'org', updateStaff: 'org', fire: 'org', changeEngine: 'org', setEquipment: 'org', setTrust: 'org', setRefDocs: 'org', moveStaff: 'org', recruitExternal: 'org',
  createTeam: 'org', updateTeam: 'org', deleteTeam: 'org', mergeTeams: 'org', createLab: 'org', updateLab: 'org', deleteLab: 'org',
  createTask: 'board', updateTask: 'board', assignTask: 'board', deleteTask: 'board', deleteTasks: 'board', mergeTasks: 'board', startTasks: 'board', stopTask: 'board', resumePlan: 'board', quitPlan: 'board', quitTask: 'board', quitTasks: 'board', reopenQuitTasks: 'board', reviewPlan: 'board',
  instruct: 'chat', interrupt: 'chat', sendChat: 'chat', saveChatReservation: 'chat', chatReservationAction: 'chat',
  startMeeting: 'meeting', answerMeetingDecision: 'meeting', endMeeting: 'meeting', resolveMeetingOutcome: 'meeting',
  saveSchedule: 'schedule', deleteSchedule: 'schedule', runScheduleNow: 'schedule',
  saveManual: 'manuals', deleteManual: 'manuals', trainStaff: 'manuals', trainGroups: 'manuals', startRun: 'manuals',
  saveKnowledge: 'knowledge', deleteKnowledge: 'knowledge',
  decide: 'inbox', answerQuestion: 'inbox', approveAlways: 'inbox', deleteApprovalRule: 'settings', updateSettings: 'settings', setAutoFull: 'settings',
  reworkTask: 'board', moveTaskRequest: 'board', requestRevision: 'inbox', waitingAction: 'chat', cancelSent: 'chat', createChatGroup: 'chat', deleteChatGroup: 'chat', startQuickChat: 'chat', closeQuickChat: 'chat', ackScheduleResults: 'schedule', faultRestart: 'dashboard', faultReleaseBrowserLock: 'dashboard', stopAllWork: 'dashboard',
  buyItem: 'shop', claimMission: 'shop', setTitle: 'shop', applySurface: 'map', setGear: 'map', placeItem: 'map', placeGridItem: 'map', moveGridItem: 'map', storeItem: 'map', stowAllGrid: 'map', restoreGridItems: 'map',
}
const BOARD_METHODS = new Set(['reworkTask', 'createTask', 'updateTask', 'assignTask', 'startTasks', 'stopTask', 'mergeTasks', 'resumePlan', 'quitPlan', 'quitTask', 'quitTasks', 'reopenQuitTasks'])
const methodsOf = (card: SecretaryCard) => card.steps.flatMap((s) => (s.items ?? [s]).filter((x) => x.status === 'done').map((x) => x.method))
/** 끝난 카드가 보여 줄 화면 (모르면 null) */
export function resultViewOf(card: SecretaryCard): View | null {
  const views = methodsOf(card)
    .map((m) => RESULT_VIEW[m])
    .filter(Boolean)
  return views.at(-1) ?? null
}
export const touchesBoard = (card: SecretaryCard) => methodsOf(card).some((m) => BOARD_METHODS.has(m))

/** 단계 이름·내용을 지금 언어로 — 키가 없는 예전 카드는 저장된 글자 그대로 */
const labelOf = (s: SecretaryStep | SecretaryBatchItem) => (s.labelI18n ? tr(s.labelI18n) : s.label)
const detailOf = (s: SecretaryStep | SecretaryBatchItem) => (s.detailI18n ? s.detailI18n.map((l) => tr(l)).join('\n') : s.detail)

/** 묶음 항목 한 줄: 실행 전에는 체크(빼기), 실행 뒤에는 결과 표시 */
function BatchItem({ item, isChoosing, isOn, onToggle }: { item: SecretaryBatchItem; isChoosing: boolean; isOn: boolean; onToggle: () => void }) {
  const isOff = isChoosing ? !isOn : item.isExcluded
  return (
    <li className={cn('flex items-start gap-1.5 text-xs leading-[18px] phone:text-base phone:leading-6', isOff && 'opacity-50')}>
      {isChoosing ? (
        <input type="checkbox" checked={isOn} onChange={onToggle} aria-label={t('secretary.batch.include')} className="mt-0.5 shrink-0" />
      ) : item.status === 'done' ? (
        <CheckIcon className="text-(--ok) size-3.5 shrink-0" aria-label={t('secretary.step.done')} />
      ) : item.status === 'failed' ? (
        <XIcon className="text-(--err) size-3.5 shrink-0" aria-label={t('secretary.step.failed')} />
      ) : (
        <MinusIcon className={cn('size-3.5 shrink-0', item.status === 'running' ? 'text-primary animate-pulse' : 'text-muted-foreground')} aria-label={item.isExcluded ? t('secretary.batch.excluded') : t('secretary.step.skipped')} />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={cn('break-words', item.risk === 'caution' && 'text-(--wait)', isOff && 'line-through')}>
          <span className="font-medium">{labelOf(item)}</span> {item.detail && <span className="selectable whitespace-pre-wrap">{detailOf(item)}</span>}
        </span>
        {item.status === 'failed' && (
          <span className="text-(--err)">
            {t('secretary.step.failNote')}
            <ErrorDetail raw={item.error} />
          </span>
        )}
      </div>
    </li>
  )
}

/** 단계 번호 원 (시안 .secretary-steps .no): 끝남 ✓ · 실패 ! · 실행 중 ▶ · 건너뜀 – · 그 밖엔 번호 */
function StepNo({ step, no }: { step: SecretaryStep; no: number }) {
  const base = 'inline-flex size-[22px] shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums'
  if (step.status === 'done') return <span className={cn(base, 'bg-(--ok-bg) text-(--ok)')} aria-label={t('secretary.step.done')}><ToneMark tone="ok" /></span>
  if (step.status === 'failed') return <span className={cn(base, 'bg-(--err-bg) text-(--err)')} aria-label={t('secretary.step.failed')}>!</span>
  if (step.status === 'running') return <span className={cn(base, 'bg-(--sel) text-(--primary-press) animate-pulse motion-reduce:animate-none')} aria-label={t('secretary.running')}><ToneMark tone="info" /></span>
  if (step.status === 'skipped') return <span className={cn(base, 'bg-(--surface-2) text-muted-foreground')} aria-label={t('secretary.step.skipped')}>–</span>
  return <span className={cn(base, 'bg-(--surface-2)')}>{no}</span>
}

/** 바로 바꾼 가벼운 화면 설정 (plan-secretary.md 2-2) — 확인 없이 끝났으므로 무엇이 바뀌었는지와 [되돌리기]만 짧게 */
function InstantCard({ card, instant }: { card: SecretaryCard; instant: NonNullable<SecretaryCard['instant']> }) {
  const [isSending, setIsSending] = useState(false)
  const [isFailed, setIsFailed] = useState(false)
  const undo = async () => {
    setIsSending(true)
    setIsFailed(false)
    try {
      await window.office.secretaryRun(card.id, { undo: true })
    } catch {
      setIsFailed(true)
    } finally {
      setIsSending(false)
    }
  }
  return (
    <article className={cardFrameClass('ok')} aria-label={t('v2sec.instant.title')}>
      <CardHead card={card} phase="ok" kindLabel={t('v2sec.instant.kind')} label={t('v2sec.instant.title')} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-[1_1_200px] whitespace-pre-wrap [overflow-wrap:anywhere]">{card.steps.map(detailOf).join('\n')}</p>
        {!instant.undo &&
          (IS_REMOTE_SCREEN && instant.isPcOnly ? (
            <span className="text-muted-foreground text-xs phone:text-base">{t('v2sec.instant.pcOnly')}</span>
          ) : (
            <Button size="sm" variant="outline" disabled={isSending} onClick={() => void undo()}>
              <Undo2Icon /> {t('v2sec.instant.undo')}
            </Button>
          ))}
      </div>
      {instant.undo && (
        <p role="status" className="text-muted-foreground text-xs phone:text-base">
          {t(instant.undo === 'done' ? 'v2sec.instant.undone' : 'v2sec.instant.changed')}
        </p>
      )}
      {isFailed && (
        <p role="alert" className="text-xs text-(--err) phone:text-base">
          {t('v2sec.instant.fail')}
        </p>
      )}
    </article>
  )
}

export function ConfirmCard({ card }: { card: SecretaryCard }) {
  return card.instant ? <InstantCard card={card} instant={card.instant} /> : <StepsCard card={card} />
}

function StepsCard({ card }: { card: SecretaryCard }) {
  const now = useNow(30_000)
  const closed = useClosedCards((s) => s.ids)
  const closeCard = useClosedCards((s) => s.close)
  const setView = useOffice((s) => s.setView)
  const [isEditing, setIsEditing] = useState(false)
  const [edits, setEdits] = useState<Record<number, Record<string, string>>>({})
  const [isSending, setIsSending] = useState(false)
  const { status: providers } = useProviders(isEditing)
  // 묶음에서 뺀 항목: 단계 번호 → 항목 번호들 (1부터 — secretaryRun의 excluded와 같은 모양)
  const [excluded, setExcluded] = useState<Record<number, number[]>>({})
  const phase = cardPhase(card, now, closed)
  const isWaiting = phase === 'wait'
  const isDanger = card.risk === 'danger'
  const failedAt = card.steps.findIndex((s) => s.status === 'failed')
  const canEdit = !isDanger && card.steps.some((s) => s.editable)

  const run = async (fromStep?: number) => {
    setIsSending(true)
    try {
      const hasEdits = Object.keys(edits).length > 0
      const hasExcluded = Object.values(excluded).some((n) => n.length > 0)
      await window.office.secretaryRun(card.id, fromStep ? { fromStep } : hasEdits || hasExcluded ? { ...(hasEdits ? { edits } : {}), ...(hasExcluded ? { excluded } : {}) } : undefined)
    } finally {
      setIsSending(false)
      setIsEditing(false)
    }
  }
  const setEdit = (no: number, name: string, value: string) => setEdits((e) => ({ ...e, [no]: { ...e[no], [name]: value } }))
  const toggleItem = (no: number, itemNo: number) =>
    setExcluded((e) => {
      const off = e[no] ?? []
      return { ...e, [no]: off.includes(itemNo) ? off.filter((n) => n !== itemNo) : [...off, itemNo] }
    })
  // 고를 수 있는 항목이 모두 빠지면 실행할 게 없다
  const isAllExcluded = card.steps.every((s, i) => s.items && (excluded[i + 1]?.length ?? 0) >= s.items.length)
  const dangerKey = card.steps.flatMap((s) => s.items ?? [s]).map((s) => DANGER_VERB[s.method]).find(Boolean)
  const view = resultViewOf(card)
  const doneSummary = card.steps.map(labelOf).join(' · ')

  return (
    <article className={cardFrameClass(phase)} aria-label={`${t('v2sec.kind.card')} ${card.title}`}>
      <CardHead card={card} phase={phase} kindLabel={t('v2sec.card.head', { n: card.steps.length })} />
      <h3 className="line-clamp-2 text-base leading-6 font-semibold [overflow-wrap:anywhere]" title={card.title}>
        {card.title}
      </h3>
      {isDanger && isWaiting && <FailBox title={t('secretary.dangerWarn')} />}
      <ol className="flex flex-col gap-1.5">
        {card.steps.map((s, i) => (
          <li key={i} className={cn('flex min-w-0 items-start gap-2.5 text-[13px] leading-5 phone:text-base phone:leading-6', s.status === 'skipped' && 'text-muted-foreground')}>
            <StepNo step={s} no={i + 1} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 [overflow-wrap:anywhere]">
              <span className={cn('font-medium', s.risk === 'caution' && 'text-(--wait)', s.risk === 'danger' && 'text-(--err)')}>{labelOf(s)}</span>
              {/* 앱이 실제 인자로 만든 내용 — 실행될 지시 문장·시간·폴더·권한 값을 줄이지 않고 보인다 */}
              {s.detail && <span className="text-muted-foreground selectable text-xs leading-[18px] whitespace-pre-wrap phone:text-base phone:leading-6"><KeepModelNames text={detailOf(s)} /></span>}
              {/* 비서(모델)가 붙인 설명은 보조로만 */}
              {s.note && <span className="text-muted-foreground text-xs phone:text-base">{t('secretary.stepNote', { note: s.note })}</span>}
              {s.status === 'failed' && (
                <span className="text-xs text-(--err) phone:text-base">
                  {t('secretary.step.failNote')}
                  <ErrorDetail raw={s.error} />
                </span>
              )}
              {s.status === 'skipped' && !s.items && <span className="text-xs phone:text-base">{t('secretary.step.skippedNote')}</span>}
              {s.items && (
                <>
                  {isWaiting && s.items.length > 1 && (
                    <span className="text-muted-foreground text-xs phone:text-base">{t('secretary.batch.chosen', { total: s.items.length, n: s.items.length - (excluded[i + 1]?.length ?? 0) })}</span>
                  )}
                  <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                    {s.items.map((it, j) => (
                      <BatchItem key={j} item={it} isChoosing={isWaiting} isOn={!excluded[i + 1]?.includes(j + 1)} onToggle={() => toggleItem(i + 1, j + 1)} />
                    ))}
                  </ul>
                </>
              )}
              {isEditing && s.editable && (
                <div className="grid grid-cols-1 gap-1.5 @md:grid-cols-2">
                  {Object.entries(s.editable).map(([name, value]) => {
                    const engine = edits[i + 1]?.엔진 ?? s.editable?.엔진
                    const cur = edits[i + 1]?.[name] ?? value
                    return (
                      <label key={name} className={cn('text-muted-foreground flex items-center gap-1.5 text-xs', name === '모델' && 'flex-wrap @md:col-span-2')}>
                        <span className="w-14 shrink-0">{name}</span>
                        {name === '엔진' ? (
                          <NativeSelect value={cur} onChange={(e) => setEdits((ed) => ({ ...ed, [i + 1]: { ...ed[i + 1], 엔진: e.target.value, ...(s.editable?.모델 !== undefined ? { 모델: 'default' } : {}) } }))}>
                            <option value="claude">Claude</option>
                            <option value="codex">GPT</option>
                          </NativeSelect>
                        ) : name === '모델' ? (
                          <NativeSelect value={cur} onChange={(e) => setEdit(i + 1, name, e.target.value)} className="min-w-0 flex-[1_1_244px] pr-8 pl-3">
                            {engine === 'codex' ? (
                              <CodexModelOptions codex={providers?.codex} saved={cur} />
                            ) : (
                              <>
                                {CLAUDE_MODEL_ROWS.map((r) => (
                                  <option key={r.value} value={r.value}>
                                    {r.value === 'default' ? t('staffPanel.model.default') : claudeModelLabel(r.value, providers?.claude.modelInfos)}
                                  </option>
                                ))}
                                {/* 목록에 없는 값도 지우지 않고 남긴다 */}
                                {!CLAUDE_MODEL_ROWS.some((r) => r.value === cur) && <option value={cur}>{modelDisplayName(cur)}</option>}
                              </>
                            )}
                          </NativeSelect>
                        ) : (
                          <Input value={cur} onChange={(e) => setEdit(i + 1, name, e.target.value)} placeholder={name === '작업 폴더' ? t('secretary.cwdEmpty') : undefined} className="h-8 text-xs" />
                        )}
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {/* 바뀌는 것 (main secretaryDescribe) — 확인을 기다릴 때만. 예전 카드는 없다 */}
      {card.impact && card.impact.length > 0 && (isWaiting || phase === 'run') && (
        <div className="flex flex-col gap-1.5">
          <b className="text-xs font-semibold phone:text-base">{t('v2sec.card.impact')}</b>
          <ImpactList items={card.impact.map((x) => tr(x))} />
        </div>
      )}
      {card.compares && card.compares.length > 0 && <CompareList compares={card.compares} />}
      {card.notes && card.notes.length > 0 && isWaiting && <p className="text-muted-foreground text-xs phone:text-base">{t('secretary.memo', { notes: card.notes.join(' · ') })}</p>}
      {card.warnings.length > 0 && isWaiting && (
        <div className="flex flex-col gap-1">
          {card.warnings.map((w) => (
            <p key={w} className="flex items-start gap-1.5 text-xs text-(--wait) phone:text-base">
              <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" /> {w}
            </p>
          ))}
        </div>
      )}
      {phase === 'run' && <p className="text-muted-foreground text-xs phone:text-base">{t('secretary.running')}</p>}
      {phase === 'ok' && (
        <DoneBox
          title={card.steps.length > 1 ? t('v2sec.card.doneTitle', { n: card.steps.length }) : t('v2sec.card.doneOne')}
          actions={
            (view || touchesBoard(card)) && (
              <>
                {view && (
                  <Button size="sm" onClick={() => setView(view)}>
                    {t('v2sec.card.see')}
                  </Button>
                )}
                {touchesBoard(card) && view !== 'board' && (
                  <Button size="sm" variant="outline" onClick={() => setView('board')}>
                    {t('v2sec.card.board')}
                  </Button>
                )}
              </>
            )
          }
        >
          {doneSummary}
        </DoneBox>
      )}
      {(phase === 'err' || phase === 'closed') && (
        <FailBox title={failedAt > 0 ? t('v2sec.card.failTitle', { done: failedAt, at: failedAt + 1 }) : t('v2sec.card.failFirst')}>
          {phase === 'closed' ? t('v2sec.card.closedNote') : failedAt > 0 ? t('v2sec.card.failKeep', { done: failedAt, at: failedAt + 1 }) : t('v2sec.card.failKeepFirst')}
          {phase === 'err' && failedAt >= 0 && NOT_REPEATABLE.has(card.steps[failedAt].method) && <span className="mt-1 block text-(--wait)">{t('secretary.resumeWarn', { n: failedAt + 1 })}</span>}
        </FailBox>
      )}
      {isWaiting && (
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <p className="text-muted-foreground min-w-0 flex-[1_1_200px] text-xs leading-[18px] phone:text-base phone:leading-6">{t('v2sec.card.ttl')}</p>
          <Button size="sm" variant="outline" disabled={isSending} onClick={() => void window.office.secretaryCancel(card.id)}>
            {t('v2sec.card.reject')}
          </Button>
          {canEdit && (
            <Button size="sm" variant="ghost" disabled={isSending} onClick={() => setIsEditing((v) => !v)}>
              <PencilIcon /> {isEditing ? t('secretary.editClose') : t('secretary.edit')}
            </Button>
          )}
          <Button size="sm" variant={isDanger ? 'destructive' : 'default'} disabled={isSending || isAllExcluded} onClick={() => void run()}>
            {isSending ? t('v2sec.card.approving') : isDanger && dangerKey ? t(dangerKey) : t('v2sec.card.approve')}
          </Button>
        </div>
      )}
      {phase === 'old' && (
        <div className="flex justify-end border-t pt-3">
          <Button size="sm" variant="outline" onClick={() => void window.office.secretaryAsk(t('secretary.ask.recheck'))}>
            {t('v2sec.meta.recheck')}
          </Button>
        </div>
      )}
      {phase === 'err' && failedAt >= 0 && (
        <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
          <Button size="sm" variant="outline" disabled={isSending} onClick={() => closeCard(card.id)}>
            {t('v2sec.card.cancel')}
          </Button>
          <Button size="sm" disabled={isSending} onClick={() => void run(failedAt + 1)}>
            <RotateCwIcon /> {t('secretary.resumeFrom', { n: failedAt + 1 })}
          </Button>
        </div>
      )}
    </article>
  )
}
