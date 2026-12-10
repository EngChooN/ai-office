import { useState, type ReactNode } from 'react'
import { DownloadIcon, MoreHorizontalIcon, PresentationIcon, SparklesIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { Lab, Team } from '@shared/types'
import type { ChatRoomInfo } from '@shared/chatRooms'
import { t } from '@shared/i18n'
import { useRoomPeople } from './chatRoomHooks'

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
      <DialogContent isConfirm className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('talk.room.deleteTitle')}</DialogTitle>
          <DialogDescription>{t('chat.group.confirmDelete', { name: room.name })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" disabled={isBusy} onClick={() => void handleDelete()}>
            {isBusy ? t('approval.processing') : t('talk.room.deleteGo')}
          </Button>
        </DialogFooter>
      </DialogContent>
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

/** 방 머리 오른쪽 '⋯ 방 설정' */
export function RoomSettingsMenu({ room, description, buttonClassName = 'size-10 max-md:size-12', extra }: { room: RoomInfo | undefined; description: string; /** 머리 버튼 모양 (채팅방 A안은 떠 있는 유리 동그라미) */ buttonClassName?: string; /** 폰 A안: 머리에서 뺀 사진·파일·방에서 검색을 메뉴 맨 위에 */ extra?: (close: () => void) => ReactNode }) {
  const setView = useOffice((s) => s.setView)
  const setMeetingPreset = useOffice((s) => s.setMeetingPreset)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  // 팀 방·랩 방·단체방: 이 방 멤버를 참석자로 미리 고른 새 회의 폼을 연다 (12-07 대표 9번, OrgPage '팀 회의'와 같은 preset 경로). 전체 방은 회의 화면만
  const people = useRoomPeople(room)
  const openMeeting = () => {
    if (room) setMeetingPreset({ topic: t('talk.room.meetingTopic', { name: room.name }), participantIds: people.map((s) => s.id) })
    setView('meeting')
  }
  return (
    <>
      <PopMenu opens="down" icon={<MoreHorizontalIcon className="size-5" />} label={t('talk.room.settings')} buttonClassName={buttonClassName}>
        {(close) => (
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

/** 폰 분할 화면 위 막대의 🗑 (PhoneShell) — 같은 확인 창을 거친다 */
export function GroupRoomDeleteButton({ room }: { room: GroupRoom }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant="ghost" className="hover:text-status-error text-muted-foreground size-8 p-0" onClick={() => setIsOpen(true)} title={t('chat.group.delete')} aria-label={t('chat.group.delete')}>
        <Trash2Icon />
      </Button>
      <DeleteGroupDialog room={room} open={isOpen} onOpenChange={setIsOpen} />
    </>
  )
}
