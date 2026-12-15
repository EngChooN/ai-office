import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { ChatRoomList } from './ChatRoomList'
import { ChatRoomRail } from './ChatRoomRail'

/** 화면 바깥 폭(여백 포함)이 이보다 좁으면 방 목록 240을 접은 띠 88로 — 바깥 여백(lg 좌우 48) + 목록 + 간격 뒤에 대화가 480은 남게 */
const LIST_FOLD_WIDTH = 788

/** 요소 바깥 폭(border-box)이 px 미만인지 — 창 크기·직원 패널 폭이 바뀔 때마다 다시 잰다 (768 미만 폰 배치는 CSS가 따로 가르므로 여기선 안 본다).
 *  안쪽 폭으로 재면 여백이 있는 단체방과 여백이 없는 회의실 상자가 32~48px 어긋나 경계 폭에서 두 화면의 펼침/접힘이 달라진다 */
function useIsNarrower(ref: React.RefObject<HTMLElement | null>, px: number) {
  const [isNarrow, setIsNarrow] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => setIsNarrow((entry.borderBoxSize?.[0]?.inlineSize ?? el.offsetWidth) < px))
    ro.observe(el, { box: 'border-box' })
    return () => ro.disconnect()
  }, [ref, px])
  return isNarrow
}

/** 방 목록을 접을지 — 단체방·회의실 화면이 같은 기준으로 재서, 같은 창 폭이면 두 화면의 펼침/접힘이 같다. 사용자가 고정/접기 상태를 관리할 필요가 없다 */
export function useIsRoomListFolded(ref: React.RefObject<HTMLElement | null>) {
  return useIsNarrower(ref, LIST_FOLD_WIDTH)
}

/**
 * 단체방·회의실 화면 왼쪽 방 목록 (PC): 넓으면 세로 목록, 좁으면 88px 얼굴+이름 띠.
 * 띠의 펼치기는 임시 겹침 목록이고, 너비가 넓어지면 저절로 전체 목록으로 돌아간다.
 * 회의실 화면에서는 회의실 줄만 고른 표시이고, 방을 누르면 단체방으로 가서 그 방을 연다 (chatRoomHooks useRoomEntries)
 * 가운데 폭(split) 폰 배치는 탭 글자(일본어 'クイックチャット')가 잘리지 않게 목록을 296으로 넓힌다
 * listClassName: 단체방 화면의 폰 목록/방 전환처럼 목록에만 붙일 것
 */
export function ChatRoomSide({ current, isFolded, listClassName }: { current: string | undefined; isFolded: boolean; listClassName?: string }) {
  return (
    <>
      <ChatRoomList current={current} className={cn(isFolded ? 'md:hidden' : 'md:flex md:w-60 md:shrink-0 split:md:w-[296px]', listClassName)} />
      {isFolded && (
        <div className="flex max-md:hidden">
          <ChatRoomRail current={current} />
        </div>
      )}
    </>
  )
}
