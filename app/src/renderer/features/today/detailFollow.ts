// 목록+상세 화면(today/parts SplitLayout): 긴 목록을 내려 아래 줄을 누르면 상세 칸을 지금 보이는 자리까지 내린다.
// 상세는 페이지 맨 위에 있어서, 내려가 있으면 눌러도 화면 밖에서만 바뀌었다 (900~1400폭 '아무 일도 안 일어남', 12-24 점검).
// 칸 안 스크롤(sticky + 높이 제한)은 긴 상세를 두 겹 스크롤로 만들어서 쓰지 않는다 — 페이지 스크롤 하나로 끝까지 읽힌다

/** 붙는 머리와 상세 사이 틈 */
export const DETAIL_GAP = 12

/** 상세를 얼마나 내려야 머리 바로 밑에 보이나. gridTop = 목록·상세 칸의 윗변, headBottom = 붙어 있는 머리의 아랫변 (둘 다 화면 좌표) */
export const detailOffset = (gridTop: number, headBottom: number): number => Math.max(0, Math.round(headBottom + DETAIL_GAP - gridTop))

/** 스크롤할 때: 위로 올리면 상세가 머리 밑에 붙어 따라 올라가고(빈자리가 남지 않게), 아래로 내리면 그대로 둬 긴 상세를 읽게 한다 */
export const offsetOnScroll = (current: number, gridTop: number, headBottom: number): number => Math.min(current, detailOffset(gridTop, headBottom))
