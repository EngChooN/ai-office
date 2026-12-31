// 폰 배치에서 화면 머리 대신 위 막대가 맡는 버튼 — 폰 틀(PhoneShell)과 PC의 좁은 기능 칸(PaneTools)이 같이 본다
import type { View } from '@/store'

/** 화면 안에 찾기 칸이 있는 화면: 머리 찾기 버튼이 그 칸을 펼친다 (시안: 찾기는 머리 오른쪽 하나, 본문 위 찾기 줄 없음) */
export const PAGE_SEARCH_VIEWS: readonly View[] = ['today', 'inbox', 'board', 'manuals', 'knowledge']
