import type { Entry } from './index.ts'

/** 여러 화면이 같이 쓰는 글자 */
export default {
  'common.cancel': { ko: '취소', en: 'Cancel', ja: 'キャンセル', zh: '取消' },
  'common.confirm': { ko: '확인', en: 'OK', ja: 'OK', zh: '确定' },
  'common.save': { ko: '저장', en: 'Save', ja: '保存', zh: '保存' },
  'common.close': { ko: '닫기', en: 'Close', ja: '閉じる', zh: '关闭' },
  'common.delete': { ko: '삭제', en: 'Delete', ja: '削除', zh: '删除' },
  // 탭 줄 오른쪽 깔때기 메뉴 이름 (components/filter-menu.tsx)
  'common.filterMenu': { ko: '거르기', en: 'Filter', ja: '絞り込み', zh: '筛选' },
  'common.more': { ko: '자세히', en: 'Details', ja: '詳しく', zh: '详细' },
  // 대표가 [그만두기]로 닫은 기획·함께 닫힌 하위 업무 표시 (shared/taskQuit.ts) — 완료(초록 체크)와 구별되는 회색
  'common.quit': { ko: '그만둠', en: 'Dropped', ja: '中止', zh: '已放弃' },
  'common.quitCount': { ko: '그만둠 {n}개', en: '{n} dropped', ja: '中止 {n}件', zh: '已放弃 {n} 项' },
  // 마크다운 코드 블록 오른쪽 위 복사 버튼 (#19)
  'common.copyCode': { ko: '코드 복사', en: 'Copy code', ja: 'コードをコピー', zh: '复制代码' },
  'common.copiedCode': { ko: '코드를 복사했어요', en: 'Code copied', ja: 'コードをコピーしました', zh: '已复制代码' },
  'common.me': { ko: '나', en: 'Me', ja: '自分', zh: '我' },
  'common.formerStaff': { ko: '퇴사자', en: 'Former staff', ja: '退職者', zh: '已离职员工' },
  'common.toBottom': { ko: '맨 아래로', en: 'Jump to latest', ja: '最新へ', zh: '回到底部' },
  'common.newMessages': { ko: '새 메시지 {count}', en: '{count} new', ja: '新着 {count}', zh: '{count} 条新消息' },
  // 보내기가 실패하면 쓴 글·첨부를 입력칸에 되돌린다 (lib/drafts)
  'common.sendFailedKept': {
    ko: '보내지 못했어요. 쓴 내용을 다시 넣어 두었으니 한 번 더 보내 주세요',
    en: "Couldn't send. Your message is back in the box — please send it again",
    ja: '送れませんでした。書いた内容を戻したので、もう一度送ってください',
    zh: '发送失败。已把内容放回输入框，请再发送一次',
  },
  // 오류가 프로그램 원문뿐일 때 먼저 보일 쉬운 문장 (원문은 [자세히] — features/ErrorDetail FriendlyError)
  'common.errorTryAgain': {
    ko: '문제가 생겨 하지 못했어요. 잠시 뒤 다시 해 주세요',
    en: 'Something went wrong. Please try again in a moment',
    ja: '問題が起きてできませんでした。少し待ってからもう一度お試しください',
    zh: '出了点问题，没能完成。请稍后再试',
  },
} satisfies Record<string, Entry>
