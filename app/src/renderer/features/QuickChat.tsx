import { useMemo, useState, type KeyboardEvent } from 'react'
import { CheckIcon, FolderIcon, PaperclipIcon, PlusIcon, RotateCcwIcon, XIcon } from 'lucide-react'
import { AttachButton, DraftAttachments, TooBigNote, uploadFiles, useDraftAttachments } from '@/components/attachments'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { AiProvider, ApprovalMode, ModelChoice, ProvidersStatus, Staff } from '@shared/types'
import { claudeModelLabel, codexModelName } from '@shared/modelNames'
import { quickRoomId, quickStaffIdOf, sortQuickChats } from '@shared/quickChat'
import { t } from '@shared/i18n'
import { isShownWorking } from '@shared/delegation'
import { friendlyError } from '@shared/ipcError'
import { useProviders } from './ProviderCards'
import { CLAUDE_MODEL_ROWS, codexDefaultLabel, codexDefaultWarning } from './modelOptions'
import { CodexModelOptions, KeepModelNames } from './ModelCards'
import { ErrorDetail } from './ErrorDetail'
import { Adv, FailBox, QuickIcon } from './talkKit'

// 빠른 대화 공용: 목록·상태 계산, 시작 창(시안 dlg-team quick-start·quick-detail), 파일 고칠 때 토글(설정 화면도 씀).
// 화면은 QuickChatPage.tsx. 전체 목록·검색·닫힌 대화 삭제도 같은 화면 안에서 처리한다.

const PROVIDERS: readonly AiProvider[] = ['claude', 'codex']
export const engineName = (p: AiProvider) => (p === 'codex' ? 'GPT' : 'Claude')
export const quickTitleOf = (s: Pick<Staff, 'quickTitle'>) => s.quickTitle || t('quick.untitled')

/** 빠른 대화 상태 배지: 답을 기다려요(허락·질문) · 쓰는 중 · 답변 받음(마지막 글이 임시 직원이고 쉬는 중) · 닫힘 · 그 밖(새 대화 등) */
export type QuickState = 'waiting' | 'writing' | 'answered' | 'closed' | 'open'
export function quickStateOf(s: Pick<Staff, 'id' | 'quickClosedAt' | 'approvals' | 'status' | 'awaitingTeam' | 'backgroundWaiting'>, lastFrom: string | undefined): QuickState {
  if (s.quickClosedAt) return 'closed'
  if (s.approvals.length > 0) return 'waiting'
  if (isShownWorking(s)) return 'writing'
  return lastFrom === s.id ? 'answered' : 'open'
}

/** AI 사용량 말: 적음 · 보통 · 많음 (토큰 합) */
export function usageLevel(tokens: number): string {
  return t(tokens < 50_000 ? 'talk.quick.useLow' : tokens < 500_000 ? 'talk.quick.useMid' : 'talk.quick.useHigh')
}

/** role="radio" 묶음 키보드: 고른 것만 Tab으로 들어가고, 화살표로 앞뒤 (끝에서 돌아간다) */
function radioKeys<T>(values: readonly T[], current: T, onPick: (v: T) => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const from = values.indexOf(current)
    const v = values[(from + step + values.length) % values.length]
    onPick(v)
    const radios = e.currentTarget.closest('[role=radiogroup]')?.querySelectorAll<HTMLElement>('[role=radio]')
    radios?.[values.indexOf(v)]?.focus()
  }
}

/** 빠른 대화 목록 (진행 중 먼저, 최근 순) */
export function useQuickChats() {
  const staff = useOffice((s) => s.staff)
  return useMemo(() => sortQuickChats(staff.filter((s) => s.kind === 'hired')), [staff])
}

/** 지금 보고 있는 빠른 대화의 임시 직원 (빠른 대화 방이 아니면 undefined) */
export function useQuickRoomStaff(): Staff | undefined {
  const chatRoom = useOffice((s) => s.chatRoom)
  const staff = useOffice((s) => s.staff)
  const id = quickStaffIdOf(chatRoom)
  return id ? staff.find((s) => s.id === id && s.isQuick) : undefined
}

/** 파일 고칠 때: 매번 묻기 / 자동 승인 (시작 창·설정 공통, 시안 dlg-team-seg) */
export function QuickApprovalToggle({ value, onChange }: { value: ApprovalMode; onChange: (v: ApprovalMode) => void }) {
  const options: { value: ApprovalMode; label: string }[] = [
    { value: 'ask', label: t('quick.approval.ask') },
    { value: 'acceptEdits', label: t('talk.quick.autoApprove') },
  ]
  return (
    <div className="flex flex-col gap-1">
      <div className="bg-fill flex w-fit flex-wrap rounded-full p-[3px]" role="radiogroup" aria-label={t('quick.approval.label')}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            tabIndex={value === o.value ? 0 : -1}
            onKeyDown={radioKeys(
              options.map((x) => x.value),
              value,
              onChange,
            )}
            onClick={() => onChange(o.value)}
            className={cn('focus-ring flex min-h-[38px] items-center rounded-full px-3 text-[13px] font-semibold max-md:min-h-12 max-md:text-sm', value === o.value ? 'bg-surface shadow-[0_3px_8px_rgba(0,0,0,.12),0_0_0_.5px_rgba(0,0,0,.04)]' : '')}
          >
            {o.label}
          </button>
        ))}
      </div>
      {/* 알아서 하기를 고르면 무엇을 묻지 않는지, 아니면 알아서 하기가 뭔지 */}
      <span className="text-muted-foreground text-xs max-md:text-sm">{t(value === 'acceptEdits' ? 'quick.approval.acceptEditsHint' : 'talk.quick.autoWhy')}</span>
    </div>
  )
}

/** 쓸 AI 종류 이름: Claude 기본은 '기본 (추천)', GPT 기본은 '기본 (지금 모델)' */
const modelLabel = (provider: AiProvider, m: string, status: ProvidersStatus | null) =>
  provider === 'codex' ? (m === 'default' ? codexDefaultLabel(status?.codex) : codexModelName(m)) : m === 'default' ? t('talk.quick.modelDefault') : claudeModelLabel(m, status?.claude.modelInfos)

/** 시작 창의 첫 질문 — 다른 곳(빈 화면 바로 시작 칩·오류 뒤 다시 시도)이 채워 열 수 있다 */
let presetQuestion = ''
let presetProvider: AiProvider | null = null
export function openQuickStart(question = '', provider: AiProvider | null = null) {
  presetQuestion = question
  presetProvider = provider
  useOffice.getState().setQuickStartOpen(true)
}

/** 빠른 대화 시작: (붙인 파일 저장) → 만들고 → (쓸 AI 종류) → (첫 질문·파일을 보낸다). 실패하면 오류를 던진다.
 *  파일은 대화를 만들기 전에 저장한다 — 저장이 실패하면 빈 대화가 남지 않게 */
export async function startQuick(input: { provider: AiProvider; cwd: string; approvalMode: ApprovalMode; model: ModelChoice; question: string; files?: File[] }) {
  const attachments = input.files?.length ? await uploadFiles(input.files) : []
  const s = await window.office.startQuickChat({ provider: input.provider, ...(input.cwd ? { cwd: input.cwd } : {}), approvalMode: input.approvalMode, model: input.model })
  const room = quickRoomId(s.id)
  useOffice.getState().openChatRoom(room)
  if (input.question.trim() || attachments.length) await window.office.sendChat(input.question.trim(), attachments, room, 'wait')
  return s
}

/** 시작 창 (시안 quick-start·quick-detail): 누구와(로그인 상태·고치는 방법) · 첫 질문(선택) · 접힌 '자세히'(쓸 AI 종류·작업 폴더·파일 고칠 때) */
export function QuickStartDialog() {
  // 닫힘 움직임 동안 그려 두고, 다 닫힌 뒤 지워 다음에 열 때 새로 시작한다 (29절)
  const { held, isOpen } = useHeld(useOffice((s) => s.isQuickStartOpen))
  const setOpen = useOffice((s) => s.setQuickStartOpen)
  if (!held) return null
  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && setOpen(false)} win={{ w: 560 }}>
      <DialogContent className="max-w-[560px]">
        <StartForm onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function StartForm({ onClose }: { onClose: () => void }) {
  const defaultApproval = useOffice((s) => s.settings.quickApproval ?? 'ask')
  const { status, isChecking, check } = useProviders(true)
  const [provider, setProvider] = useState<AiProvider>(() => presetProvider ?? 'claude')
  const [question, setQuestion] = useState(() => presetQuestion)
  const files = useDraftAttachments()
  const [cwd, setCwd] = useState('')
  const [approval, setApproval] = useState<ApprovalMode>(defaultApproval)
  const [models, setModels] = useState<Record<AiProvider, ModelChoice>>({ claude: 'default', codex: 'default' })
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<{ text: string; raw: string } | null>(null)
  const model = models[provider]
  const isReady = (p: AiProvider) => status?.[p].state === 'ready'
  const other: AiProvider = provider === 'claude' ? 'codex' : 'claude'
  const isPickedReady = isReady(provider)
  const modelWarning = provider === 'codex' && model === 'default' ? codexDefaultWarning(status?.codex) : null
  const start = async () => {
    setIsStarting(true)
    setError(null)
    try {
      await startQuick({ provider, cwd, approvalMode: approval, model, question, files: files.files })
      presetQuestion = ''
      presetProvider = null
      onClose()
    } catch (e) {
      // 창 안 실패 상자로만 알린다 (다시 시도는 상자 안)
      setError(friendlyError(e, t('quick.start.failed')))
    } finally {
      setIsStarting(false)
    }
  }
  const login = () => void (provider === 'codex' ? window.office.openCodexLogin() : window.office.openClaudeLogin())
  const badgeOf = (p: AiProvider) => {
    // 로그인 상태를 못 받았으면(확인 실패) 배지 없이 둔다
    if (!status) return isChecking ? <Badge variant="neutral">{t('quick.start.checking')}</Badge> : null
    if (isReady(p))
      return (
        <Badge variant="ok">
          <CheckIcon />
          {t('talk.quick.signedIn')}
        </Badge>
      )
    return p === provider ? <Badge variant="err">! {t('quick.start.notReady')}</Badge> : <Badge variant="neutral">{t('talk.quick.notSignedIn')}</Badge>
  }
  const option = (p: AiProvider) => {
    const isOn = provider === p
    const isErr = isOn && Boolean(status) && !isReady(p)
    return (
      <button
        key={p}
        type="button"
        role="radio"
        aria-checked={isOn}
        tabIndex={isOn ? 0 : -1}
        onKeyDown={radioKeys(PROVIDERS, provider, setProvider)}
        onClick={() => setProvider(p)}
        className={cn('flex min-w-0 items-start gap-2.5 rounded-in p-3 text-left', isErr ? 'bg-err-bg shadow-[inset_0_0_0_2px_var(--err)]' : isOn ? 'bg-surface shadow-[inset_0_0_0_2px_var(--primary)]' : 'bg-surface-2')}
      >
        <span className={cn('mt-px flex size-5 shrink-0 items-center justify-center rounded-full border-2', isOn ? 'border-primary bg-primary' : 'border-input')}>{isOn && <span className="bg-surface size-2 rounded-full" />}</span>
        <QuickIcon size={24} />
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="text-sm leading-5 max-md:text-base max-md:leading-6">{engineName(p)}</b>
          <span className="text-muted-foreground text-xs leading-[18px] max-md:text-sm">{t(p === 'codex' ? 'talk.quick.gptDesc' : 'talk.quick.claudeDesc')}</span>
        </span>
        {badgeOf(p)}
      </button>
    )
  }
  const folderName = cwd ? cwd.split(/[\\/]/).filter(Boolean).at(-1) : ''
  const note = [modelLabel(provider, model, status), folderName || t('talk.quick.noFolder'), t(approval === 'ask' ? 'talk.quick.askEach' : 'talk.quick.autoEach')].join(' · ')
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-1.5">
          <PlusIcon className="size-5" />
          {t('quick.start.title')}
        </DialogTitle>
        <DialogDescription>{t('talk.quick.startDesc')}</DialogDescription>
      </DialogHeader>
      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <div className="text-muted-foreground mb-1.5 text-xs font-semibold max-md:text-sm">{t('quick.start.ask')}</div>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label={t('quick.start.ask')}>
            {PROVIDERS.map((p) => (
              <div key={p} className="flex flex-col gap-2">
                {option(p)}
                {p === provider && status && !isPickedReady && (
                  <div role="alert" className="bg-err-bg ml-3 flex flex-col gap-2 rounded-in px-3 py-2.5">
                    <b className="text-err text-sm max-md:text-base">! {t('talk.quick.needLogin', { engine: engineName(p) })}</b>
                    <span className="text-xs max-md:text-sm">{t('talk.quick.needLoginDesc', { other: engineName(other) })}</span>
                    <div className="flex flex-wrap gap-2">
                      {!IS_REMOTE_SCREEN && (
                        <Button size="sm" variant="secondary" onClick={login}>
                          {t('talk.quick.howLogin')}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setProvider(other)}>
                        {t('talk.quick.switchTo', { engine: engineName(other) })}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs font-semibold max-md:text-sm">{t('talk.quick.question')}</span>
          <Textarea value={question} onChange={(e) => setQuestion(e.target.value)} {...files.bind} rows={2} placeholder={t('talk.quick.questionPh')} className="max-h-40 min-h-12 resize-none" />
        </label>
        {/* 첫 질문에 파일 붙이기 (클립 버튼·붙여넣기·끌어다 놓기) — 칸 밖에 둬서 label 누르기와 겹치지 않게 */}
        <div className="-mt-2 flex min-w-0 flex-col gap-2">
          <DraftAttachments files={files.files} onRemove={files.remove} />
          <TooBigNote draft={files} />
          <AttachButton onPick={files.add} className="text-muted-foreground hover:text-foreground inline-flex min-h-8 w-fit items-center gap-1.5 rounded-full text-xs font-semibold max-md:min-h-11 max-md:text-sm">
            <PaperclipIcon aria-hidden className="size-4" />
            {t('attach.attach')}
          </AttachButton>
        </div>
        <Adv label={t('talk.quick.detail')} note={<KeepModelNames text={note} />}>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">{t('talk.quick.model')}</span>
            <NativeSelect value={model} onChange={(e) => setModels((v) => ({ ...v, [provider]: e.target.value as ModelChoice }))} aria-label={t('talk.quick.model')}>
              {provider === 'codex' ? (
                <CodexModelOptions codex={status?.codex} saved={model} />
              ) : (
                CLAUDE_MODEL_ROWS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {modelLabel(provider, r.value, status)}
                  </option>
                ))
              )}
            </NativeSelect>
            <span className={cn('text-xs max-md:text-sm', modelWarning ? 'text-(--wait)' : 'text-muted-foreground')}><KeepModelNames text={modelWarning ?? t('talk.quick.modelHelp')} /></span>
          </label>
          {!IS_REMOTE_SCREEN && (
            <div className="flex flex-col gap-1">
              {/* 질문 소제목 + 한 줄 설명 (D6) */}
              <h4 className="m-0 text-sm font-bold max-md:text-base">{t('quick.start.folder')}</h4>
              <span className="text-muted-foreground text-xs max-md:text-sm">{t('uxd.quick.folderDesc')}</span>
              <div className="bg-fill flex min-h-10 items-center gap-2 rounded-full py-1 pr-1 pl-3.5">
                <span className={cn('min-w-0 flex-1 truncate text-sm', !cwd && 'text-muted-foreground')} title={cwd}>
                  {cwd || t('talk.quick.noFolder')}
                </span>
                {cwd && (
                  <button type="button" onClick={() => setCwd('')} aria-label={t('quick.start.folderClear')} className="text-muted-foreground shrink-0 p-1">
                    <XIcon className="size-4" />
                  </button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const picked = await window.office.pickFolder()
                    if (picked) setCwd(picked)
                  }}
                >
                  <FolderIcon />
                  {t('talk.quick.pickFolder')}
                </Button>
              </div>
            </div>
          )}
          {!IS_REMOTE_SCREEN && (
            <div className="flex flex-col gap-1.5">
              <h4 className="m-0 text-sm font-bold max-md:text-base">{t('quick.approval.label')}</h4>
              <QuickApprovalToggle value={approval} onChange={setApproval} />
            </div>
          )}
        </Adv>
        {error && (
          <FailBox
            title={t('talk.quick.startFail')}
            actions={
              <>
                <Button size="sm" disabled={isStarting} onClick={() => void start()}>
                  <RotateCcwIcon />
                  {t('talk.quick.retry')}
                </Button>
                {!IS_REMOTE_SCREEN && (
                  <Button size="sm" variant="secondary" onClick={login}>
                    {t('talk.quick.connect')}
                  </Button>
                )}
              </>
            }
          >
            {error.text}
            {question.trim() && ` ${t('talk.quick.questionKept', { text: question.trim() })}`}
            <ErrorDetail raw={error.raw} />
          </FailBox>
        )}
        {status && !isPickedReady && <p className="text-muted-foreground m-0 text-xs max-md:text-sm">{t('talk.quick.afterLogin')}</p>}
      </div>
      <DialogFooter className="items-center">
        <Button variant="outline" className="sm:mr-auto" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        {status && !isPickedReady ? (
          <Button disabled={isChecking} onClick={() => void check()}>
            <RotateCcwIcon />
            {isChecking ? t('quick.start.checking') : t('talk.quick.recheck')}
          </Button>
        ) : (
          <Button disabled={isStarting || (!status && isChecking)} onClick={() => void start()}>
            {isStarting ? t('approval.processing') : t('quick.start.go')}
          </Button>
        )}
      </DialogFooter>
    </>
  )
}
