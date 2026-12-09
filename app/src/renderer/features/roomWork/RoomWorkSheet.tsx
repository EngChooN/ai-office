import { useEffect, useRef, useState, type ReactNode } from 'react'
import { XIcon } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { useRoomWorkList } from './controls'
import { DetailBack, RoomWorkDetail } from './RoomWorkDetail'
import { RoomWorkHead, RoomWorkListView } from './RoomWorkListView'
import { TidyHead } from './tidy'

// 폰(대화 폭 1100 미만) '이 방의 업무' 시트 (49절 A안, 시안 a.html 폰 ②③): 방 머리 밑 요약 줄을 누르면 아래에서 긴 시트가 올라오고,
// 줄을 누르면 시트 안에서 상세로 바뀐다(‹ 이 방의 업무로 뒤로). 넓은 화면은 가운데 창 (DialogContent 규칙).
// 51절 추가: 머리 아래 탭 [지금 하는 일 n | 지난 업무 | 직원 n]

/**
 * 목록 ↔ 상세 한 칸 (옆 칸·시트 공용 상태): 보던 업무가 없어지면 목록으로.
 * picked: 고르기 모드(51절 [정리])에서 고른 업무 — null이면 고르기 모드가 아니다.
 * tab: 목록 탭 [지금 하는 일 | 지난 업무 | 직원(폰 시트만)] — 방을 바꾸면 지금 하는 일로
 */
export function useRoomWorkNav(room: string | undefined) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [pastAll, setPastAll] = useState(false)
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null)
  const [tab, setTab] = useState<RoomWorkTab>('now')
  const exists = useOffice((s) => (openId ? s.tasks.some((x) => x.id === openId) : false))
  useEffect(() => {
    setOpenId(null)
    setPastAll(false)
    setPicked(null)
    setTab('now')
  }, [room])
  return {
    openId: exists ? openId : null,
    open: setOpenId,
    back: () => setOpenId(null),
    pastAll,
    toggleMore: () => setPastAll((v) => !v),
    picked,
    tab,
    setTab,
    startTidy: (ids: readonly string[] = []) => (setTab('now'), setPicked(new Set(ids))),
    setPicked: (ids: Iterable<string>) => setPicked(new Set(ids)),
    endTidy: () => setPicked(null),
  }
}

export type RoomWorkNav = ReturnType<typeof useRoomWorkNav>
export type RoomWorkTab = 'now' | 'past' | 'staff'

/** people: 직원 탭 본문 '이 방의 직원' (ChatRoomAside가 넘긴다) · staffCount: 직원 탭의 수 */
export function RoomWorkSheet({ room, open, onClose, people, staffCount }: { room: string | undefined; open: boolean; onClose: () => void; people?: ReactNode; staffCount?: number }) {
  const nav = useRoomWorkNav(room)
  const list = useRoomWorkList(room, nav.pastAll)
  const boxRef = useRef<HTMLDivElement>(null)
  // 목록 ↔ 상세를 바꾸면 맨 위부터
  useEffect(() => {
    boxRef.current?.scrollTo({ top: 0 })
  }, [nav.openId, nav.tab])
  // 닫으면 다음에 열 때 목록부터 (고르기 모드도 끝낸다)
  useEffect(() => {
    if (open) return
    nav.back()
    nav.endTidy()
    nav.setTab('now')
  }, [open])
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        ref={boxRef}
        aria-describedby={undefined}
        // 고르기 모드: 아래 고정 줄이 시트 바닥에 붙게 세로 flex로, 오른쪽 위 × 대신 [취소] (시안 tidy-phones ②)
        // 목록: 닫기(×)는 머리(RoomWorkHead) 안 [정리] 오른쪽으로 옮겨 머리와 함께 위에 붙는다
        className={cn('content-start gap-0 px-0 pt-0 [--dlg-px:0px] max-md:min-h-[60dvh] phone:h-[92dvh] phone:px-0 phone:pt-[18px] phone:[--dlg-px:0px]', !nav.openId && '[&>button:last-child]:hidden', nav.picked && !nav.openId && 'flex flex-col pb-0 phone:pb-0')}
      >
        {nav.picked && !nav.openId ? (
          <>
            <DialogTitle className="sr-only">{t('rh.tidy.title')}</DialogTitle>
            <TidyHead onCancel={nav.endTidy} />
            <RoomWorkListView list={list} nav={nav} />
          </>
        ) : nav.openId ? (
          <>
            <DialogTitle className="sr-only">{t('talk.work.title')}</DialogTitle>
            <DetailBack onBack={nav.back} className="pr-14" />
            <RoomWorkDetail room={room} taskId={nav.openId} onLeave={onClose} onBack={nav.back} />
          </>
        ) : (
          <>
            <RoomWorkHead
              nav={nav}
              count={list.current.length}
              staffCount={staffCount}
              title={<DialogTitle className="text-[22px] leading-7 font-bold max-md:text-[22px]">{t('talk.work.title')}</DialogTitle>}
              end={
                // 폰 시트는 끌어 내려 닫으니 ✕를 숨긴다 (12-10 폰 피드백 4번)
                <DialogClose className="text-primary hover:bg-fill phone:hidden flex size-10 shrink-0 items-center justify-center rounded-full">
                  <XIcon className="size-5" />
                  <span className="sr-only">{t('common.close')}</span>
                </DialogClose>
              }
            />
            {nav.tab === 'staff' ? people : <RoomWorkListView list={list} nav={nav} />}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
