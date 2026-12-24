import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { ChevronLeftIcon, FileCode2Icon, FileTextIcon, MessageSquareIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { ArtifactViewer } from '@/components/artifact-viewer'
import { openImageViewer, type ViewerItem, type ViewerList } from '@/components/image-viewer'
import { useLoadOlderOnTop } from '@/components/useLoadOlderOnTop'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { useBackLayer } from '@/mobile/backStack'
import { roomKey } from '@shared/chatUnread'
import { isMediaOf, mediaView, prependMedia, type RoomMediaKind, type RoomMediaPage } from '@shared/roomMedia'
import { attachmentUrl, type ArtifactRef, type ChatMessage, type Staff } from '@shared/types'
import { fmtDate, fmtNumber, t } from '@shared/i18n'
import { OlderTop, Pane } from './talkKit'

// 12-06 5단계 A안: 대화방 사진·결과물 모음 칸. 방에 올라온 사진(최신이 위, 격자)과 결과물(목록)을 모으고,
// 사진을 누르면 이 방 사진끼리 이전·다음으로 넘기며 '원래 메시지로 가기'로 그 말풍선에 간다.
// PC는 방 오른쪽 칸(넓은 화면에선 '이 방의 업무' 자리), 폰은 대화를 덮는 화면

interface RoomResult {
  artifact: ArtifactRef
  messageId: number
  meta: string
}

const KINDS: RoomMediaKind[] = ['photos', 'results']
const PAGE = 60

const photosOf = (messages: readonly ChatMessage[], staff: readonly Staff[]): ViewerItem[] =>
  messages.flatMap((m) => (m.attachments ?? []).filter((a) => isMediaOf('photos', a)).map((attachment) => ({ attachment, meta: metaOf(m, staff), messageId: m.id })))

/** 대화 속 사진을 눌렀을 때 이전·다음으로 넘길 사진 — 지금 대화에 불러온 것만 (오래된 것부터) */
export function useRoomPhotos(room: string | undefined, onGoto: (messageId: number) => void, place: string): ViewerList {
  const chat = useOffice((s) => s.chat)
  const staff = useOffice((s) => s.staff)
  return useMemo(() => {
    const key = roomKey(room)
    return { items: photosOf(chat.filter((m) => roomKey(m.room) === key), staff), place, onGoto: (item) => item.messageId != null && onGoto(item.messageId) }
  }, [chat, staff, room, place, onGoto])
}

/**
 * 이 방의 사진 또는 결과물을 종류별로 따로 불러온다 — 다른 탭·뒤의 대화 목록을 건드리지 않는다.
 * messages는 오래된 것부터, total은 방 전체 개수(예전 PC면 불러온 만큼). 새로 온 글은 바로 더한다
 */
function useMediaKind(room: string | undefined, kind: RoomMediaKind, isActive: boolean) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [got, setGot] = useState<{ page: RoomMediaPage; sinceId: number } | null>(null)
  const chat = useOffice((s) => s.chat)
  const firstId = got?.page.messages[0]?.id
  const load = useCallback(async () => {
    const p = await window.office.chatPage(room ?? null, { limit: PAGE, media: kind, ...(firstId === undefined ? {} : { beforeId: firstId }) })
    const page: RoomMediaPage = { messages: p.messages, hasMore: p.hasMore, ...(p.media ? { total: p.media.total } : {}) }
    setGot((cur) => (cur ? { ...cur, page: prependMedia(cur.page, page) } : { page, sinceId: p.media?.lastId ?? p.messages.at(-1)?.id ?? 0 }))
  }, [room, kind, firstId])
  const isFirst = !got
  // 첫 쪽은 안 보는 탭도 받는다 (탭의 개수). 그다음부터는 보는 탭만 바닥 가까이에서
  const { state, loadOlder, maybeLoadOlder } = useLoadOlderOnTop(scrollRef, { hasMore: isFirst || got.page.hasMore, load, edge: 'bottom', contentKey: firstId, isActive: isActive && !isFirst })
  const loadFirst = useEffectEvent(loadOlder)
  useEffect(() => void loadFirst(), [])
  const view = useMemo(() => {
    const key = roomKey(room)
    return got && mediaView(kind, got.page, chat.filter((m) => roomKey(m.room) === key), got.sinceId)
  }, [got, chat, kind, room])
  return { scrollRef, view, hasMore: isFirst || got.page.hasMore, state, loadOlder, maybeLoadOlder }
}

type Tab = RoomMediaKind

/** 방을 바꾸면 새로 만든다 (부르는 쪽에서 key=방) */
export function RoomMediaPanel({ room, roomName, onGoto, onClose, className }: { room: string | undefined; roomName: string; onGoto: (messageId: number) => void; onClose: () => void; className?: string }) {
  const [tab, setTab] = useState<Tab>('photos')
  const [opened, setOpened] = useState<ArtifactRef | null>(null)
  useBackLayer(true, onClose, 'page')
  const staff = useOffice((s) => s.staff)
  const kinds = { photos: useMediaKind(room, 'photos', tab === 'photos'), results: useMediaKind(room, 'results', tab === 'results') }
  const photoView = kinds.photos.view
  const resultView = kinds.results.view
  const photoList = useMemo<ViewerList>(
    () => ({
      items: photosOf(photoView?.messages ?? [], staff),
      place: roomName,
      onGoto: (item) => item.messageId != null && onGoto(item.messageId),
    }),
    [photoView, staff, roomName, onGoto],
  )
  const photos = photoList.items
  const results = useMemo(() => (resultView?.messages ?? []).flatMap((m) => (m.attachments ?? []).flatMap((a): RoomResult[] => (a.artifact ? [{ artifact: a.artifact, messageId: m.id, meta: metaOf(m, staff) }] : []))).reverse(), [resultView, staff])
  const tabs: { value: Tab; label: string }[] = [
    { value: 'photos', label: labelOf(t('media.photos'), photoView) },
    { value: 'results', label: labelOf(t('media.results'), resultView) },
  ]
  return (
    <Pane as="aside" label={t('media.button')} className={cn('flex min-h-0 flex-col', className)}>
      {/* 머리: (폰) ‹ 대화로 · 사진·결과물 / 방 이름 · ✕ */}
      <div className="flex shrink-0 items-center gap-2 px-4 pt-3.5 pb-2 max-md:h-16 max-md:px-2 max-md:pt-0 max-md:pb-0">
        <Button variant="ghost" size="icon" className="glass glass-btn size-12 shrink-0 rounded-full md:hidden" onClick={onClose} aria-label={t('media.backToChat')}>
          <ChevronLeftIcon className="size-6" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-base leading-6 font-bold max-md:text-[17px]">{t('media.button')}</h2>
          <p className="text-muted-foreground m-0 truncate text-xs leading-[18px] max-md:text-sm">{roomName}</p>
        </div>
        <Button variant="ghost" size="icon" className="glass-field size-10 shrink-0 rounded-full max-md:hidden" onClick={onClose} aria-label={t('media.close')}>
          <XIcon className="size-4" />
        </Button>
      </div>
      {/* 탭: 같은 자리(방 오른쪽 칸) '이 방의 업무' 탭과 같은 유리 막대 + 고른 칸 밝은 유리 (86절 후속 — 평면 알약이던 것) */}
      <div className="shrink-0 px-4 pb-3">
        <Segmented<Tab> role="tablist" size="sm" className="mx-auto" aria-label={t('media.button')} value={tab} onValueChange={setTab} options={tabs} />
      </div>
      {/* 탭마다 스크롤 상자를 따로 둔다 — 감춘 탭도 남겨 보던 자리를 지킨다 */}
      {KINDS.map((kind) => {
        const { scrollRef, view, hasMore, state, loadOlder, maybeLoadOlder } = kinds[kind]
        // 더 있는데 아직 찾는 중이면 '없어요'라고 하지 않는다 (예전 PC는 대화를 거슬러 올라가며 찾는다)
        const isEmpty = !hasMore && !!view && view.messages.every((m) => !m.attachments?.some((a) => isMediaOf(kind, a)))
        return (
          <div key={kind} ref={scrollRef} onScroll={maybeLoadOlder} hidden={tab !== kind} className={cn('min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4', tab === kind && 'flex')}>
            <section aria-label={t(`media.${kind}`)}>
              {isEmpty && <p className="text-muted-foreground m-0 py-3 text-sm">{t(kind === 'photos' ? 'media.emptyPhotos' : 'media.emptyResults')}</p>}
              {kind === 'photos' && photos.length > 0 && (
              <div className="grid grid-cols-3 gap-1.5">
                {/* 최신이 위 — 보기 창의 순서(오래된 것부터)는 그대로 두고 그 자리를 연다 */}
                {photos
                  .map((p, i) => ({ p, i }))
                  .reverse()
                  .map(({ p, i }) => (
                    <button key={`${p.attachment.id}-${p.messageId}`} type="button" onClick={() => openImageViewer(photos, i, photoList)} aria-label={`${p.attachment.name} · ${p.meta ?? ''}`} className="bg-fill focus-ring aspect-square overflow-hidden rounded-[10px]">
                      <img src={attachmentUrl(p.attachment)} alt="" loading="lazy" className="size-full object-cover" />
                    </button>
                  ))}
              </div>
              )}
              {kind === 'results' && results.length > 0 && (
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {results.map((r) => {
                  const Icon = r.artifact.kind === 'html' ? FileCode2Icon : FileTextIcon
                  return (
                    <li key={`${r.artifact.id}-${r.artifact.version}-${r.messageId}`} className="border-line flex items-center gap-1 rounded-[12px] border p-1">
                      <button type="button" onClick={() => setOpened(r.artifact)} className="focus-ring flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-[9px] px-1.5 py-1 text-left hover:bg-(--fill)">
                        <span className="bg-sel text-primary inline-flex size-9 shrink-0 items-center justify-center rounded-[9px]">
                          <Icon className="size-[18px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <b className="block truncate text-sm leading-5 font-semibold max-md:text-base">{r.artifact.title}</b>
                          <span className="text-muted-foreground block truncate text-xs leading-[18px] max-md:text-sm">
                            {t(`artifact.kind.${r.artifact.kind}`)} · {r.meta}
                          </span>
                        </span>
                      </button>
                      <Button variant="ghost" size="icon" className="text-muted-foreground size-10 shrink-0 rounded-full max-md:size-12" onClick={() => onGoto(r.messageId)} aria-label={t('viewer.goto')} title={t('viewer.goto')}>
                        <MessageSquareIcon className="size-4" />
                      </Button>
                    </li>
                  )
                })}
              </ul>
              )}
            </section>
            {state !== 'idle' && <OlderTop hasMore={null} state={state} onRetry={() => void loadOlder()} />}
            {!!view && <p className="text-muted-foreground m-0 text-xs max-md:text-sm">{t('media.note')}</p>}
          </div>
        )
      })}
      <ArtifactViewer artifact={opened} onClose={() => setOpened(null)} />
    </Pane>
  )
}

/** 탭 이름 + 방 전체 개수 (세기 전에는 이름만) */
const labelOf = (name: string, view: { total: number } | null) => (view ? `${name} ${fmtNumber(view.total)}` : name)

const metaOf = (m: ChatMessage, staff: readonly Staff[]) => {
  const who = m.from === 'me' ? t('talk.me') : (staff.find((s) => s.id === m.from)?.name ?? t('common.formerStaff'))
  return `${who} · ${fmtDate(m.ts, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
}
