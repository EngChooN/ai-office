import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { useRoomWorkList } from './controls'
import { DetailBack, RoomWorkDetail } from './RoomWorkDetail'
import { RoomWorkListView } from './RoomWorkListView'

// 폰(대화 폭 1100 미만) '이 방의 업무' 시트 (49절 A안, 시안 a.html 폰 ②③): 방 머리 밑 요약 줄을 누르면 아래에서 긴 시트가 올라오고,
// 줄을 누르면 시트 안에서 상세로 바뀐다(‹ 이 방의 업무로 뒤로). 넓은 화면은 가운데 창 (DialogContent 규칙)

/** 목록 ↔ 상세 한 칸 (옆 칸·시트 공용 상태): 보던 업무가 없어지면 목록으로 */
export function useRoomWorkNav(room: string | undefined) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [pastAll, setPastAll] = useState(false)
  const exists = useOffice((s) => (openId ? s.tasks.some((x) => x.id === openId) : false))
  useEffect(() => {
    setOpenId(null)
    setPastAll(false)
  }, [room])
  return { openId: exists ? openId : null, open: setOpenId, back: () => setOpenId(null), pastAll, toggleMore: () => setPastAll((v) => !v) }
}

/** people: 목록 아래 '이 방의 직원' (ChatRoomAside가 넘긴다) */
export function RoomWorkSheet({ room, open, onClose, people }: { room: string | undefined; open: boolean; onClose: () => void; people?: ReactNode }) {
  const nav = useRoomWorkNav(room)
  const list = useRoomWorkList(room, nav.pastAll)
  const boxRef = useRef<HTMLDivElement>(null)
  // 목록 ↔ 상세를 바꾸면 맨 위부터
  useEffect(() => {
    boxRef.current?.scrollTo({ top: 0 })
  }, [nav.openId])
  // 닫으면 다음에 열 때 목록부터
  useEffect(() => {
    if (!open) nav.back()
  }, [open])
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        ref={boxRef}
        aria-describedby={undefined}
        className="content-start gap-0 px-0 pt-0 [--dlg-px:0px] max-md:min-h-[60dvh] phone:h-[92dvh] phone:px-0 phone:pt-[18px] phone:[--dlg-px:0px]"
      >
        {nav.openId ? (
          <>
            <DialogTitle className="sr-only">{t('talk.work.title')}</DialogTitle>
            <DetailBack onBack={nav.back} className="pr-14" />
            <RoomWorkDetail room={room} taskId={nav.openId} onLeave={onClose} />
          </>
        ) : (
          <>
            <div className="flex min-h-14 items-center pt-5 pr-14 pb-1.5 pl-4">
              <DialogTitle className="text-[22px] leading-7 font-bold max-md:text-[22px]">{t('talk.work.title')}</DialogTitle>
            </div>
            <RoomWorkListView list={list} pastAll={nav.pastAll} onOpen={nav.open} onMore={nav.toggleMore} />
            {people}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
