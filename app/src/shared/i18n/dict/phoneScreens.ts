import type { Entry } from './index.ts'

// 시안 12개 4단계 — 폰 화면에만 있는 글 (나머지는 PC와 같은 글귀를 그대로 쓴다)
export default {
  // 7번: 폰 빈 오늘 화면 — 설명을 한 줄로 줄여 예시 3개가 첫 화면에 보이게
  'today.empty.descPhone': { ko: '아래 칸에 적거나 예시를 눌러 보세요.', en: 'Type below or tap an example.', ja: '下の欄に書くか、例を押してみてください。', zh: '在下方输入，或点一个示例。' },
  'today.try.hintPhone': { ko: '눌러서 시작해 보세요', en: 'Tap to get started', ja: '押して始めてみましょう', zh: '点一下开始' },
  // 6번: 첫 화면 '마지막 확인 · 새로고침'과 쉬는 동안 기다리는 일
  'phoneSync.last': { ko: '마지막 확인 {time}', en: 'Last checked {time}', ja: '最終確認 {time}', zh: '上次确认 {time}' },
  'phoneSync.old': { ko: '마지막 확인 {time} · 새 내용이 있을 수 있어요', en: 'Last checked {time} · there may be updates', ja: '最終確認 {time}・新しい内容があるかもしれません', zh: '上次确认 {time} · 可能有新内容' },
  'phoneSync.fail': { ko: 'PC에 연결하지 못했어요 · 마지막 확인 {time}', en: "Couldn't reach the PC · last checked {time}", ja: 'PCに接続できませんでした・最終確認 {time}', zh: '未能连接电脑 · 上次确认 {time}' },
  'phoneSync.failNever': { ko: 'PC에 연결하지 못했어요', en: "Couldn't reach the PC", ja: 'PCに接続できませんでした', zh: '未能连接电脑' },
  'phoneSync.first': { ko: '아직 확인한 적 없어요', en: 'Not checked yet', ja: 'まだ確認していません', zh: '尚未确认' },
  'phoneSync.refresh': { ko: '새로고침', en: 'Refresh', ja: '更新', zh: '刷新' },
  'phoneSync.refreshing': { ko: '확인하는 중…', en: 'Checking…', ja: '確認中…', zh: '正在确认…' },
  'phoneQuiet.title': { ko: '쉬는 동안 기다리는 일 {n}건', en: '{n} waiting from quiet hours', ja: '休んでいる間に待っている用件 {n}件', zh: '免打扰期间等待的事项 {n} 件' },
  'phoneQuiet.was': { ko: '{start}~{end} 알림 받지 않는 시간이었어요', en: 'Quiet hours were {start}–{end}', ja: '{start}〜{end} は通知を受け取らない時間でした', zh: '{start}~{end} 为免打扰时段' },
  'phoneQuiet.now': { ko: '지금은 알림 받지 않는 시간이에요 ({start}~{end})', en: "It's quiet hours now ({start}–{end})", ja: '今は通知を受け取らない時間です（{start}〜{end}）', zh: '现在是免打扰时段（{start}~{end}）' },
} satisfies Record<string, Entry>
