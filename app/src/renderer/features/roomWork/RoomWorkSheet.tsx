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

// 폰 시트 머리(목록 머리·상세 '‹ 이 방의 업무'): 시트 위 여백 18px(손잡이 자리)까지 머리가 덮고, 스크롤해도 시트 맨 위에 붙는다.
// 바탕은 불투명 — 가상 폰의 옛 웹뷰(크롬 113)는 흐림이 꺼져 목록 글자가 비쳤고, 여백 틈으로 목록이 지나가며 손잡이도 같이 밀려 사라졌다(12-10 폰 피드백 5번).
// 그래서 손잡이 막대도 머리가 직접 그린다(창 손잡이와 같은 자리 — dialog.tsx [data-grabber])
const SHEET_HEAD = 'phone:-top-[18px] phone:-mt-[18px] phone:bg-surface phone:backdrop-filter-none phone:before:absolute phone:before:top-2 phone:before:left-1/2 phone:before:h-[5px] phone:before:w-9 phone:before:-translate-x-1/2 phone:before:rounded-[3px] phone:before:bg-(--grabber)'

// PC 목록·고르기 본문 칸: 머리 아래 남은 높이만 스크롤 (창 높이 고정). 폰은 칸을 없애(contents) 시트 전체 스크롤 그대로
const LIST_BODY = 'min-h-0 flex-1 overflow-y-auto phone:contents'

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
  const bodyRef = useRef<HTMLDivElement>(null)
  // 목록 ↔ 상세를 바꾸면 맨 위부터 (PC 목록·고르기는 본문 칸이 따로 스크롤된다)
  useEffect(() => {
    boxRef.current?.scrollTo({ top: 0 })
    bodyRef.current?.scrollTo({ top: 0 })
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
        // PC는 목록·고르기·상세 모두 높이 고정 — 탭·상세를 오가거나 줄이 늘고 줄 때 창 크기가 출렁이지 않게 (폰은 92dvh 그대로)
        // PC 목록·고르기는 판이 다른 큰 창과 같은 옅은 유리 — 머리는 스크롤 칸(LIST_BODY) 밖에 두고 바탕을 비워 판과 이어 보이고, 줄이 머리 밑으로 지나가지 않는다(흐림 겹침 없음).
        // 폰은 시트 전체가 스크롤되고 머리가 붙는 그대로 + 판 불투명(phone:panel-opaque)
        className={cn('content-start gap-0 px-0 pt-0 [--dlg-px:0px] h-[min(80vh,720px)] max-md:min-h-[60dvh] phone:h-[92dvh] phone:px-0 phone:pt-[18px] phone:[--dlg-px:0px]', !nav.openId && 'flex flex-col overflow-hidden phone:panel-opaque phone:overflow-y-auto [&>button:last-child]:hidden', !nav.openId && !nav.picked && 'phone:grid', nav.picked && !nav.openId && 'pb-0 phone:pb-0')}
      >
        {nav.picked && !nav.openId ? (
          <>
            <DialogTitle className="sr-only">{t('rh.tidy.title')}</DialogTitle>
            <TidyHead onCancel={nav.endTidy} />
            {/* 줄은 목록 안 칸이 스크롤 — 아래 고정 줄(.glass-band)은 유리 판 위에 띠·흐림을 겹치지 않게 바탕을 비운다 (폰은 TidyBar의 phone: 불투명이 이긴다) */}
            <div className="flex min-h-0 flex-1 flex-col [--panel-band:transparent] [--panel-blur:none] phone:contents">
              <RoomWorkListView list={list} nav={nav} />
            </div>
          </>
        ) : nav.openId ? (
          <>
            <DialogTitle className="sr-only">{t('talk.work.title')}</DialogTitle>
            <DetailBack onBack={nav.back} className={cn('pr-14 phone:pt-[30px]', SHEET_HEAD)} />
            <RoomWorkDetail room={room} taskId={nav.openId} onLeave={onClose} onBack={nav.back} />
          </>
        ) : (
          <>
            <RoomWorkHead
              className={cn('static bg-transparent phone:sticky phone:pt-[18px]', SHEET_HEAD)}
              nav={nav}
              count={list.current.length}
              staffCount={staffCount}
              title={<DialogTitle className="text-[22px] leading-7 font-bold max-md:text-[22px]">{t('talk.work.title')}</DialogTitle>}
              end={
                // 폰 시트는 끌어 내려 닫으니 ✕를 숨긴다 (12-10 폰 피드백 4번)
                <DialogClose className="mat-plate text-primary hover:bg-fill phone:hidden flex size-10 shrink-0 items-center justify-center rounded-full">
                  <XIcon className="size-5" />
                  <span className="sr-only">{t('common.close')}</span>
                </DialogClose>
              }
            />
            <div ref={bodyRef} className={LIST_BODY}>
              {nav.tab === 'staff' ? people : <RoomWorkListView list={list} nav={nav} />}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
