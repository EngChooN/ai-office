// 보고·결과물 상세 칸 (시안 results.js detail·homeDetail·error·long): 이동 경로·제목·배지 → 완료/실패 상자 → 보고 → 첨부 → 연결 → 처리 이력
import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, CheckIcon, EyeIcon, FileIcon, ImageOffIcon, LayoutGridIcon, MessageCircleIcon, RotateCwIcon } from 'lucide-react'
import { ArtifactViewer } from '@/components/artifact-viewer'
import { Markdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useChatGroups } from '@/features/chatRoomHooks'
import { openWorkCard } from '@/features/work/workUi'
import { requestSettingsSection } from '@/features/SettingsPage'
import { SECTION_ID } from '@/features/settingsSections'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { findRoom } from '@shared/chatRooms'
import type { GalleryEntry } from '@shared/gallery'
import { attachmentCount, JUST_DONE_MS, resultBadge, reviewedAt } from '@shared/resultsView'
import { attachmentUrl, type ArtifactRef, type Attachment } from '@shared/types'
import { t } from '@shared/i18n'
import { isQuitTask, stripQuitNote } from '@shared/taskQuit'
import { DeviceDot, Face, ResultBadge, dayText, shortTime, whenText } from './parts'
import { failureOf, useResults, type OpenFailure, type ResultDevice } from './useResults'

/** 업무 보드로 가서 그 카드의 업무 카드 창을 연다 */
export function openTaskOnBoard(taskId: string) {
  useOffice.getState().setView('board')
  openWorkCard(taskId)
}

/** 보고가 올라온 대화 자리로 (보드 FromChatChip과 같은 방식) */
function openRelatedChat(e: GalleryEntry) {
  const { openChatRoom, focusChat } = useOffice.getState()
  if (e.fromChat) {
    openChatRoom(e.fromChat.room)
    focusChat(e.fromChat.chatId)
  } else if (e.room !== undefined) openChatRoom(e.room || null)
}

/** 결과를 여는 동작 (문서 = 크게 보기 창, 화면 = 크게 보기) */
type OpenTarget = { kind: 'artifact'; artifact: ArtifactRef } | { kind: 'image'; image: Attachment }

export function ResultDetail({ entry: e, device, onBack }: { entry: GalleryEntry; device: ResultDevice; onBack: () => void }) {
  const task = useOffice((s) => s.tasks.find((x) => x.id === e.id))
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useChatGroups()
  const failure = useResults((s) => s.failures[e.id] ?? null)
  const setFailure = useResults((s) => s.setFailure)
  const [viewer, setViewer] = useState<ArtifactRef | null>(null)
  const [zoom, setZoom] = useState<Attachment | null>(null)
  const [lastTarget, setLastTarget] = useState<OpenTarget | null>(null)

  const lab = labs.find((l) => l.id === e.labId)
  const isQuit = task ? isQuitTask(task) : false
  const badge = resultBadge(task?.status, isQuit)
  // 그만둔 업무는 '검토 완료' 시각·'방금 완료' 상자를 보이지 않는다
  const doneAt = task?.status === 'done' && !isQuit ? reviewedAt(task.history) : null
  const isJustDone = doneAt !== null && Date.now() - doneAt < JUST_DONE_MS
  // '(그만둠) …' 안내 줄은 걷는다 — 그만둠 표시는 배지가 한다
  const body = stripQuitNote(e.body || e.summary || '').trim()
  const artifacts = e.artifacts ?? []
  const hasChat = Boolean(e.fromChat) || e.room !== undefined
  const chatRoomName = hasChat ? (findRoom((e.fromChat ? e.fromChat.room : e.room) || null, teams, labs, groups)?.name ?? t('chat.room.allName')) : ''
  const first: OpenTarget | null = artifacts[0] ? { kind: 'artifact', artifact: artifacts[0] } : e.images[0] ? { kind: 'image', image: e.images[0] } : null

  const fail = (target: OpenTarget, f: OpenFailure) => {
    setFailure(e.id, f)
    showToast({
      kind: 'err',
      title: t('v2results.fail.title'),
      desc: f === 'offline' ? t('v2results.fail.toastOffline', { device: device.name }) : t('v2results.fail.toastOther', { title: e.title }),
      actions: [{ label: t('v2results.retry'), onClick: () => void open(target) }],
    })
  }

  // 문서는 먼저 열 수 있는지 물어보고(연결 끊김·없어짐을 상세 칸에서 알리려고) 크게 보기 창을 연다
  const open = async (target: OpenTarget) => {
    setLastTarget(target)
    if (target.kind === 'image') {
      setFailure(e.id, null)
      return setZoom(target.image)
    }
    try {
      const view = await window.office.artifactOpen(target.artifact.id, target.artifact.version)
      if (!view) return fail(target, 'missing')
      setFailure(e.id, null)
      setViewer(target.artifact)
    } catch (err) {
      fail(target, failureOf(err))
    }
  }
  const openWithApp = (a: Attachment) =>
    window.office.openAttachment(a.id).catch((err) => {
      setZoom(null)
      fail({ kind: 'image', image: a }, failureOf(err))
    })
  const retry = () => void open(lastTarget ?? first!)

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(body)
      showToast(t('v2results.copied'))
    } catch {
      showToast(t('v2results.copyFail'))
    }
  }

  const fileButtonLabel = failure ? t('v2results.retry') : t('v2results.view')
  const actions = (
    <>
      {first &&
        (failure ? (
          <Button onClick={retry}>
            <RotateCwIcon />
            {t('v2results.retry')}
          </Button>
        ) : (
          <Button onClick={() => void open(first)}>
            <EyeIcon />
            {t('v2results.view')}
          </Button>
        ))}
      {task && (
        <Button variant="secondary" onClick={() => openTaskOnBoard(task.id)}>
          {t('v2results.relTask')}
        </Button>
      )}
      {hasChat && (
        <Button variant="secondary" onClick={() => openRelatedChat(e)}>
          {t('v2results.relChat')}
        </Button>
      )}
    </>
  )

  return (
    <>
      <section className="bg-card rounded-card flex min-w-0 flex-col gap-5 p-5 shadow-(--shadow-card)" aria-label={e.title}>
        <div>
          {/* 한 칸 배치(폰·좁은 창)는 뒤로, 그 밖은 이동 경로 */}
          <button
            type="button"
            onClick={onBack}
            aria-label={t('v2results.backAria')}
            className="text-primary focus-ring phone:inline-flex -ml-2 mb-1 hidden min-h-12 max-[767px]:inline-flex items-center gap-1 rounded-full px-2 text-base font-semibold"
          >
            <ChevronLeftIcon className="size-5" />
            {t('v2results.back')}
          </button>
          <div className="text-muted-foreground phone:hidden flex flex-wrap items-center gap-1.5 max-[767px]:hidden text-xs leading-[18px]">
            {t('navGroup.results')}
            <ChevronRightIcon className="size-3" />
            {dayText(e.finishedAt)}
          </div>
          <h2 className="mt-1.5 mb-1 text-xl leading-7 font-bold [overflow-wrap:anywhere]">{e.title}</h2>
          <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs leading-[18px]">
            <ResultBadge state={badge} />
            <Face staffId={e.staffId} name={e.staffName} size={20} />
            <b className="text-foreground font-semibold">{e.staffName}</b>
            <span>
              · {t('v2results.finished', { time: whenText(e.finishedAt) })}
              {lab && ` · ${t('v2results.project', { name: lab.name })}`}
            </span>
          </div>
          {/* 폰은 아래 고정 줄에 (시안 actbar) */}
          <div className="phone:hidden mt-3 flex flex-wrap gap-2">
            {actions}
            {body && <ReportCopyButton body={body} onCopy={() => void copyReport()} />}
          </div>
        </div>

        {isJustDone && (
          <div className="rounded-card bg-(--ok-bg) p-4" role="status">
            <div className="flex items-center gap-1.5 text-base leading-6 font-bold text-(--ok)">
              <CheckIcon className="size-4" strokeWidth={3} />
              {t('v2results.done.title')}
            </div>
            <div className="mt-1 text-[13px] leading-5">{t('v2results.done.desc', { n: attachmentCount(e) })}</div>
          </div>
        )}

        {failure && (
          <div className="rounded-card bg-(--err-bg) p-3" role="alert">
            <b className="block text-sm leading-5 text-(--err)">! {t('v2results.fail.title')}</b>
            <div className="mt-0.5 text-xs leading-[18px]">
              {failure === 'offline'
                ? t('v2results.fail.offline', { device: device.name })
                : failure === 'other'
                  ? t('v2results.fail.other')
                  : // 보기 창과 같은 실패 문구 (v1-diff 394 '다음 차례': artifact.missing / artifact.gone)
                    t('v2results.fail.kept', { reason: t(failure === 'gone' ? 'artifact.gone' : 'artifact.missing') })}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {first && (
                <Button variant="secondary" onClick={retry}>
                  <RotateCwIcon />
                  {t('v2results.retry')}
                </Button>
              )}
              {failure === 'offline' && !IS_REMOTE_SCREEN && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    requestSettingsSection(SECTION_ID.remote)
                    useOffice.getState().setView('settings')
                  }}
                >
                  {t('v2results.deviceLink')}
                </Button>
              )}
            </div>
          </div>
        )}

        <Section title={t('v2results.sec.report')} note={shortTime(e.finishedAt)}>
          {body ? <ReportBody body={body} /> : <p className="text-muted-foreground m-0 text-sm">{t('v2results.noBody')}</p>}
        </Section>

        <Section title={t('v2results.sec.attach', { n: attachmentCount(e) })} note={attachmentCount(e) > 0 ? t('v2results.sec.source', { device: device.name }) : undefined}>
          {attachmentCount(e) === 0 ? (
            <p className="text-muted-foreground m-0 text-sm">{t('v2results.noFiles')}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {e.images.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {e.images.map((img) => (
                    <ImagePreview key={img.id} image={img} onOpen={() => void open({ kind: 'image', image: img })} />
                  ))}
                </div>
              )}
              {artifacts.map((a) => (
                <FileLine
                  key={`${a.id}-${a.version}`}
                  name={a.title}
                  sub={`${t(`artifact.kind.${a.kind}`)} · `}
                  device={device}
                  button={{
                    label: fileButtonLabel,
                    onClick: () => void open({ kind: 'artifact', artifact: a }),
                  }}
                />
              ))}
              {e.files.map((f) => (
                <FileLine key={f.path} name={f.path.split('/').pop() || f.path} sub={`${t('v2results.fileChanged')} · ${f.path} · `} device={device} />
              ))}
            </div>
          )}
        </Section>

        <Section title={t('v2results.sec.links')}>
          <div className="grid grid-cols-1 gap-2 min-[1024px]:grid-cols-2">
            <LinkCard
              icon={<LayoutGridIcon />}
              title={t('v2results.link.task', { title: e.title })}
              desc={task ? t('v2results.link.taskDesc') : t('v2results.link.taskGone')}
              onClick={task ? () => openTaskOnBoard(task.id) : undefined}
            />
            <LinkCard
              icon={<MessageCircleIcon />}
              title={hasChat ? t('v2results.link.chat', { room: chatRoomName }) : t('v2results.relChat')}
              desc={hasChat ? t('v2results.link.chatDesc') : t('v2results.link.chatNone')}
              onClick={hasChat ? () => openRelatedChat(e) : undefined}
            />
          </div>
        </Section>

        <Section title={t('v2results.sec.history')}>
          <ul className="m-0 list-none p-0 text-[13px] leading-5">
            {e.startedAt !== undefined && <HistoryLine at={e.startedAt} text={t('v2results.hist.start')} />}
            <HistoryLine at={e.finishedAt} text={t('v2results.hist.report')} />
            {doneAt !== null && <HistoryLine at={doneAt} text={t('v2results.hist.done')} isNow />}
            {task?.status === 'review' && <HistoryLine text={t('v2results.hist.review')} />}
          </ul>
        </Section>
      </section>

      {/* 폰: 아래 고정 행동 (시안 actbar — 관련 대화 + 결과 보기/다시 시도) */}
      {(first || hasChat) && (
        <div className="glass phone:sticky phone:bottom-[calc(var(--phone-foot,0px)-40px)] z-10 mt-4 hidden gap-2 rounded-full p-2 phone:flex">
          {hasChat && (
            <Button size="lg" variant="secondary" className="flex-1" onClick={() => openRelatedChat(e)}>
              {t('v2results.relChat')}
            </Button>
          )}
          {first && (
            <Button size="lg" className="flex-1" onClick={failure ? retry : () => void open(first)}>
              {failure && <RotateCwIcon />}
              {failure ? t('v2results.retry') : t('v2results.view')}
            </Button>
          )}
        </div>
      )}

      <ArtifactViewer artifact={viewer} onClose={() => setViewer(null)} />
      <Dialog open={Boolean(zoom)} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogContent className="max-w-4xl">
          <DialogTitle className="truncate pr-8 text-sm">{zoom?.name}</DialogTitle>
          {zoom && <img src={attachmentUrl(zoom)} alt={zoom.name} className="max-h-[70vh] w-full object-contain" />}
          {zoom && (
            <Button variant="secondary" className="w-fit" onClick={() => void openWithApp(zoom)}>
              {IS_REMOTE_SCREEN ? t('artifact.download') : t('attach.openDefault')}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="text-muted-foreground mt-0 mb-2 flex items-center justify-between gap-2 text-[13px] leading-5 font-bold">
        {title}
        {note && <span className="text-xs leading-[18px] font-normal">{note}</span>}
      </h3>
      {children}
    </div>
  )
}

/** 보고 본문: 세 줄까지 보이고 넘치면 '더 보기 (전체 n줄)' (시안 long) */
function ReportBody({ body }: { body: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [lines, setLines] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || isOpen) return
    const measure = () => {
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 22
      setLines(el.scrollHeight > el.clientHeight + 2 ? Math.max(4, Math.round(el.scrollHeight / lh)) : 0)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [body, isOpen])
  return (
    <div className="max-w-[720px] rounded-(--r-in) bg-(--surface-2) p-3 text-sm leading-[22px]">
      <div ref={ref} className={cn('[overflow-wrap:anywhere] [&_*]:leading-[22px]', !isOpen && 'line-clamp-3 [&_*]:my-0! [&_:is(h1,h2,h3,h4)]:text-[1em]!')}>
        <Markdown className="text-sm">{body}</Markdown>
      </div>
      {(lines > 0 || isOpen) && (
        <button type="button" onClick={() => setIsOpen((v) => !v)} className="text-primary focus-ring rounded py-2 text-[13px] leading-5 font-semibold">
          {isOpen ? t('v2results.readLess') : t('v2results.readMore', { n: lines })}
        </button>
      )}
    </div>
  )
}

/** '보고 복사' — 보고가 세 줄을 넘을 때만 (시안 long) */
function ReportCopyButton({ body, onCopy }: { body: string; onCopy: () => void }) {
  if (body.split('\n').filter((l) => l.trim()).length <= 3 && body.length <= 240) return null
  return (
    <Button variant="ghost" onClick={onCopy}>
      {t('v2results.copy')}
    </Button>
  )
}

/** 화면 미리보기 (시안 .pv): 실제 캡처 + 이름·종류 */
function ImagePreview({ image, onOpen }: { image: Attachment; onOpen: () => void }) {
  const [isBroken, setIsBroken] = useState(false)
  return (
    <button type="button" onClick={onOpen} className="bg-card focus-ring min-w-0 overflow-hidden rounded-(--r-in) text-left shadow-[inset_0_0_0_1px_var(--line)]">
      <div className="flex aspect-[16/10] items-center justify-center overflow-hidden border-b border-(--line) bg-(--surface-2)">
        {isBroken ? <ImageOffIcon className="text-muted-foreground size-6" /> : <img src={attachmentUrl(image)} alt="" className="size-full object-cover" onError={() => setIsBroken(true)} />}
      </div>
      <div className="min-w-0 px-2.5 py-2 text-xs leading-[18px]">
        <b className="block text-[13px] [overflow-wrap:anywhere]">{image.name}</b>
        <span className="text-muted-foreground">{t('v2results.fileScreen')}</span>
      </div>
    </button>
  )
}

/** 파일 줄 (시안 .fileline): 아이콘 · 이름 · 종류 · 기기 · 버튼 */
function FileLine({ name, sub, device, button }: { name: string; sub: string; device: ResultDevice; button?: { label: string; onClick: () => void } }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
      <FileIcon className="text-muted-foreground size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <b className="block text-[13px] leading-5 font-semibold [overflow-wrap:anywhere]">{name}</b>
        <span className="text-muted-foreground text-xs leading-[18px] [overflow-wrap:anywhere]">
          {sub}
          <DeviceDot name={device.name} isOn={device.isOn} />
        </span>
      </div>
      {button && (
        <Button variant="ghost" onClick={button.onClick}>
          {button.label}
        </Button>
      )}
    </div>
  )
}

/** 연결 칸 (시안 .results-link) */
function LinkCard({ icon, title, desc, onClick }: { icon: React.ReactNode; title: string; desc: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="text-muted-foreground shrink-0 [&_svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[13px] leading-5 [overflow-wrap:anywhere]">{title}</b>
        <span className="text-muted-foreground text-xs leading-[18px]">{desc}</span>
      </span>
      {onClick && <ChevronRightIcon className="text-muted-foreground size-4 shrink-0" />}
    </>
  )
  const cls = 'flex min-w-0 items-center gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-left'
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(cls, 'focus-ring hover:bg-(--fill-hover)')}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

function HistoryLine({ at, text, isNow }: { at?: number; text: string; isNow?: boolean }) {
  return (
    <li className={cn('flex gap-2.5 py-1', isNow && 'font-semibold text-(--ok)')}>
      <time className="text-muted-foreground w-[72px] shrink-0 font-normal">{at !== undefined ? shortTime(at) : ''}</time>
      <span className="inline-flex items-center gap-1">
        {isNow && <CheckIcon className="size-3.5" strokeWidth={3} />}
        {text}
      </span>
    </li>
  )
}
