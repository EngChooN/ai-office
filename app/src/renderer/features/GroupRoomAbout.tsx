import { useState, type ReactNode } from 'react'
import { ChevronLeftIcon, DownloadIcon, GlobeIcon, MoreHorizontalIcon, PresentationIcon, SparklesIcon, Trash2Icon } from 'lucide-react'
import { Dialog } from '@/components/ui/dialog'
import { ConfirmActions, ConfirmDesc, ConfirmDialogContent, ConfirmTitle } from '@/components/ui/confirm-dialog'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { Lab, Team } from '@shared/types'
import { chatRoomMembers, type ChatRoomInfo } from '@shared/chatRooms'
import { t } from '@shared/i18n'
import { countsAsStaff } from '@shared/quickChat'
import { useRoomPeople } from './chatRoomHooks'
import { startBrowser, useBrowserPane } from './browserPane/browserStore'
import { Avatar } from './StaffCard'

// 단체방 '⋯ 방 설정' (시안 chat.js chat-rh) — 예전 ⓘ 방 설명·함께 있는 팀·프로젝트·🗑 지우기를 한곳에.
// 지우기는 앱 확인 창(대화 기록은 남는다), 실패는 알림. 대화 기록 저장(.md)은 PC에서만, 회의·비서 입구도 여기(폰 위 막대에서 빠진 것)

type RoomInfo = ChatRoomInfo<Team, Lab>
type GroupRoom = Extract<RoomInfo, { kind: 'group' }>

/** 단체방 지우기 확인 창 — 지운 뒤 전체 방으로 */
function DeleteGroupDialog({ room, open, onOpenChange }: { room: GroupRoom; open: boolean; onOpenChange: (v: boolean) => void }) {
  const setChatRoom = useOffice((s) => s.setChatRoom)
  const [isBusy, setIsBusy] = useState(false)
  const handleDelete = async () => {
    setIsBusy(true)
    try {
      await window.office.deleteChatGroup(room.group.id)
      onOpenChange(false)
      setChatRoom(null)
    } catch {
      showToast({ kind: 'err', title: t('chat.group.deleteFailed') })
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ConfirmDialogContent>
        <ConfirmTitle>{t('talk.room.deleteTitle')}</ConfirmTitle>
        <ConfirmDesc>{t('chat.group.confirmDelete', { name: room.name })}</ConfirmDesc>
        <ConfirmActions isDanger disabled={isBusy} confirmLabel={isBusy ? t('approval.processing') : t('talk.room.deleteGo')} onConfirm={() => void handleDelete()} onCancel={() => onOpenChange(false)} />
      </ConfirmDialogContent>
    </Dialog>
  )
}

/** 방 대화 기록을 글 파일로 저장 (PC 저장 창) */
async function saveLog(room: string | null) {
  try {
    const path = await window.office.saveRoomChatLog(room)
    if (path) showToast({ kind: 'ok', title: t('talk.room.logSaved'), desc: path })
  } catch {
    showToast({ kind: 'err', title: t('talk.room.logFailed') })
  }
}

/** 누구 브라우저를 열지 고르기: 이 방 직원 (전체 방은 모두). 켜져 있는 직원이 위 */
function BrowserPick({ room, onBack, onDone }: { room: RoomInfo | undefined; onBack: () => void; onDone: () => void }) {
  const states = useBrowserPane((s) => s.states)
  const staff = useOffice((s) => s.staff)
  const isOn = (id: string) => states.some((b) => b.staffId === id)
  const hired = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
  const people = (room ? chatRoomMembers(room, hired) : hired).toSorted((a, b) => Number(isOn(b.id)) - Number(isOn(a.id)))
  return (
    <div className="flex flex-col gap-0.5">
      <PopMenuItem icon={<ChevronLeftIcon />} className="font-semibold" onClick={onBack}>
        {t('browserView.open.pick')}
      </PopMenuItem>
      {people.map((s) => (
        <PopMenuItem key={s.id} onClick={() => (onDone(), void startBrowser(s.id))}>
          <Avatar avatar={s.avatar} name={s.name} teamId={s.teamId} className="size-6 shrink-0 rounded-lg" />
          <span className="min-w-0 flex-1 truncate">{s.name}</span>
          {isOn(s.id) && <span className="text-muted-foreground shrink-0 text-xs">{t('browserView.open.isOn')}</span>}
        </PopMenuItem>
      ))}
    </div>
  )
}

/** 방 머리 오른쪽 '⋯ 방 설정' */
export function RoomSettingsMenu({ room, description, buttonClassName = 'size-10 max-md:size-12', extra }: { room: RoomInfo | undefined; description: string; /** 머리 버튼 모양 (채팅방 A안은 떠 있는 유리 동그라미) */ buttonClassName?: string; /** 폰 A안: 머리에서 뺀 사진·파일·방에서 검색을 메뉴 맨 위에 */ extra?: (close: () => void) => ReactNode }) {
  const setView = useOffice((s) => s.setView)
  const setMeetingPreset = useOffice((s) => s.setMeetingPreset)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isPicking, setIsPicking] = useState(false)
  // 팀 방·랩 방·단체방: 이 방 멤버를 참석자로 미리 고른 새 회의 폼을 연다 (12-07 대표 9번, OrgPage '팀 회의'와 같은 preset 경로). 전체 방은 회의 화면만
  const people = useRoomPeople(room)
  const openMeeting = () => {
    if (room) setMeetingPreset({ topic: t('talk.room.meetingTopic', { name: room.name }), participantIds: people.map((s) => s.id) })
    setView('meeting')
  }
  return (
    <>
      <PopMenu opens="down" icon={<MoreHorizontalIcon className="size-5" />} label={t('talk.room.settings')} buttonClassName={buttonClassName} onOpenChange={(v) => v && setIsPicking(false)}>
        {(close) => isPicking ? <BrowserPick room={room} onBack={() => setIsPicking(false)} onDone={close} /> : (
          <div className="flex flex-col gap-0.5">
            {extra && <div className="mb-1 flex flex-col gap-0.5 border-b pb-1">{extra(close)}</div>}
            <p className="text-muted-foreground px-2.5 pt-1 pb-2 text-xs leading-[18px]">{description}</p>
            {room?.kind === 'group' && (
              <div className="flex flex-col gap-1.5 border-t px-2.5 py-2">
                <span className="text-muted-foreground text-[11px] font-medium">{t('chat.group.includes')}</span>
                <span className="flex flex-wrap gap-1">
                  {[...room.teams, ...room.labs].map((g) => (
                    <span key={g.id} className="bg-fill flex items-center gap-1 rounded-full px-2 text-[11px] leading-5">
                      <span className="size-1.5 rounded-full" style={{ background: g.color }} />
                      {g.name}
                    </span>
                  ))}
                </span>
              </div>
            )}
            <div className="flex flex-col gap-0.5 border-t pt-1">
              {window.officeBrowser && (
                <PopMenuItem icon={<GlobeIcon />} onClick={() => setIsPicking(true)}>
                  {t('browserView.open')}
                </PopMenuItem>
              )}
              {!IS_REMOTE_SCREEN && (
                <PopMenuItem icon={<DownloadIcon />} onClick={() => (close(), void saveLog(room?.room ?? null))}>
                  {t('talk.room.saveLog')}
                </PopMenuItem>
              )}
              <PopMenuItem icon={<PresentationIcon />} onClick={() => (close(), openMeeting())}>
                {t(room ? 'talk.room.meetingWithMembers' : 'talk.room.meeting')}
              </PopMenuItem>
              <PopMenuItem icon={<SparklesIcon />} onClick={() => (close(), setView('secretary'))}>
                {t('talk.room.secretary')}
              </PopMenuItem>
              {room?.kind === 'group' && (
                <PopMenuItem icon={<Trash2Icon />} className="text-err" onClick={() => (close(), setIsDeleteOpen(true))}>
                  {t('chat.group.delete')}
                </PopMenuItem>
              )}
            </div>
          </div>
        )}
      </PopMenu>
      {room?.kind === 'group' && <DeleteGroupDialog room={room} open={isDeleteOpen} onOpenChange={setIsDeleteOpen} />}
    </>
  )
}
