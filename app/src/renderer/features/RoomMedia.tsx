import { useMemo, useState } from 'react'
import { ChevronLeftIcon, FileCode2Icon, FileTextIcon, MessageSquareIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ArtifactViewer } from '@/components/artifact-viewer'
import { openImageViewer, type ViewerItem, type ViewerList } from '@/components/image-viewer'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { roomKey } from '@shared/chatUnread'
import { attachmentUrl, isImageAttachment, type ArtifactRef } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { Pane } from './talkKit'

// 12-06 5단계 A안: 대화방 사진·결과물 모음 칸. 방에 올라온 사진(최신이 위, 격자)과 결과물(목록)을 모으고,
// 사진을 누르면 이 방 사진끼리 이전·다음으로 넘기며 '원래 메시지로 가기'로 그 말풍선에 간다.
// PC는 방 오른쪽 칸(넓은 화면에선 '이 방의 업무' 자리), 폰은 대화를 덮는 화면

export interface RoomResult {
  artifact: ArtifactRef
  messageId: number
  meta: string
}

/** 이 방에 불러온 메시지의 사진(오래된 것부터 — 이전·다음 순서)과 결과물 */
export function useRoomMedia(room: string | undefined, onGoto: (messageId: number) => void, place: string): { photos: ViewerList; results: RoomResult[] } {
  const chat = useOffice((s) => s.chat)
  const staff = useOffice((s) => s.staff)
  return useMemo(() => {
    const items: ViewerItem[] = []
    const results: RoomResult[] = []
    const key = roomKey(room)
    for (const m of chat) {
      if (roomKey(m.room) !== key || !m.attachments?.length) continue
      const who = m.from === 'me' ? t('talk.me') : (staff.find((s) => s.id === m.from)?.name ?? t('common.formerStaff'))
      const meta = `${who} · ${fmtDate(m.ts, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
      for (const a of m.attachments) {
        if (a.artifact) results.push({ artifact: a.artifact, messageId: m.id, meta })
        else if (isImageAttachment(a)) items.push({ attachment: a, meta, messageId: m.id })
      }
    }
    return { photos: { items, place, onGoto: (item) => item.messageId != null && onGoto(item.messageId) }, results: results.reverse() }
  }, [chat, staff, room, place, onGoto])
}

type Tab = 'all' | 'photos' | 'results'

export function RoomMediaPanel({ media, roomName, older, onGoto, onClose, className }: { media: { photos: ViewerList; results: RoomResult[] }; roomName: string; older: { count: number; isBusy: boolean; loadMore: () => void }; onGoto: (messageId: number) => void; onClose: () => void; className?: string }) {
  const [tab, setTab] = useState<Tab>('all')
  const [opened, setOpened] = useState<ArtifactRef | null>(null)
  const photos = media.photos.items
  const results = media.results
  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: t('media.all') },
    { id: 'photos', label: `${t('media.photos')} ${photos.length}` },
    { id: 'results', label: `${t('media.results')} ${results.length}` },
  ]
  const showPhotos = tab !== 'results'
  const showResults = tab !== 'photos'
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
      <div role="tablist" aria-label={t('media.button')} className="flex shrink-0 gap-1.5 px-4 pb-3 max-md:px-4">
        {tabs.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={cn('min-h-9 rounded-full px-3 text-[13px] font-semibold max-md:min-h-11 max-md:px-4 max-md:text-[15px]', tab === x.id ? 'bg-sel text-primary-press' : 'bg-fill text-muted-foreground hover:bg-fill-hover')}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        {showPhotos && (
          <section aria-label={t('media.photos')}>
            {tab === 'all' && <Head label={t('media.photos')} count={photos.length} />}
            {photos.length === 0 ? (
              <p className="text-muted-foreground m-0 py-3 text-sm">{t('media.emptyPhotos')}</p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {/* 최신이 위 — 보기 창의 순서(오래된 것부터)는 그대로 두고 그 자리를 연다 */}
                {photos
                  .map((p, i) => ({ p, i }))
                  .reverse()
                  .map(({ p, i }) => (
                    <button key={`${p.attachment.id}-${p.messageId}`} type="button" onClick={() => openImageViewer(photos, i, media.photos)} aria-label={`${p.attachment.name} · ${p.meta ?? ''}`} className="bg-fill focus-ring aspect-square overflow-hidden rounded-[10px]">
                      <img src={attachmentUrl(p.attachment)} alt="" loading="lazy" className="size-full object-cover" />
                    </button>
                  ))}
              </div>
            )}
          </section>
        )}
        {showResults && (
          <section aria-label={t('media.results')}>
            {tab === 'all' && <Head label={t('media.results')} count={results.length} />}
            {results.length === 0 ? (
              <p className="text-muted-foreground m-0 py-3 text-sm">{t('media.emptyResults')}</p>
            ) : (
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
        )}
        {/* 이 방은 최근 대화만 불러와 있다 — 더 오래된 대화를 불러오면 그 안의 사진·결과물도 여기 모인다 */}
        {older.count > 0 && (
          <button type="button" disabled={older.isBusy} onClick={older.loadMore} className="text-primary self-start py-1 text-[13px] font-semibold hover:underline disabled:opacity-60 max-md:min-h-12 max-md:text-sm">
            {older.isBusy ? t('talk.older.loading') : t('media.older')}
          </button>
        )}
        <p className="text-muted-foreground m-0 text-xs max-md:text-sm">{t('media.note')}</p>
      </div>
      <ArtifactViewer artifact={opened} onClose={() => setOpened(null)} />
    </Pane>
  )
}

function Head({ label, count }: { label: string; count: number }) {
  return (
    <h3 className="m-0 mb-2 text-[13px] leading-5 font-bold max-md:text-[15px]">
      {label} <span className="text-muted-foreground font-semibold">{count}</span>
    </h3>
  )
}
