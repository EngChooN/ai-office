import type { Entry } from './index.ts'
import { MISSED_TEXT } from '../../scheduleResultQueue.ts'

// 시안 12개 PC 화면 A — pcScheduleResult (8. 예약 업무 결과를 처리 대기에 올리기)
export default {
  // ── 줄 제목·상태 (shared/scheduleResultUi.ts) ──
  'scheduleResult.status.done': { ko: '{time} 끝남', en: 'Finished {time}', ja: '{time} 完了', zh: '{time} 完成' },
  'scheduleResult.status.failed': { ko: '{time} 실패', en: 'Failed {time}', ja: '{time} 失敗', zh: '{time} 失败' },
  'scheduleResult.status.missed': { ko: '{time} 놓침', en: 'Missed {time}', ja: '{time} 未実行', zh: '{time} 错过' },
  'scheduleResult.badge.done': { ko: '끝남', en: 'Done', ja: '完了', zh: '完成' },
  'scheduleResult.badge.failed': { ko: '실패', en: 'Failed', ja: '失敗', zh: '失败' },
  'scheduleResult.badge.missed': { ko: '놓침', en: 'Missed', ja: '未実行', zh: '错过' },
  // 놓침 — PC가 꺼졌다고 단정하지 않는다 (폰·뒤쪽과 같은 MISSED_TEXT)
  'scheduleResult.missed': { ko: MISSED_TEXT, en: "It couldn't run at that time", ja: 'その時刻に実行できませんでした', zh: '未能在那个时间执行' },
  'scheduleResult.kind.see': { ko: '결과 보기', en: 'See result', ja: '結果を見る', zh: '查看结果' },
  // ── 여러 건 묶음 ──
  'scheduleResult.group.title': { ko: '예약 결과 {n}건 · {summary}', en: '{n} scheduled results · {summary}', ja: '予約の結果 {n}件 · {summary}', zh: '预约结果 {n} 项 · {summary}' },
  'scheduleResult.group.overnight': { ko: '밤사이 끝남', en: 'finished overnight', ja: '夜のうちに完了', zh: '夜间完成' },
  'scheduleResult.group.allDone': { ko: '모두 끝남', en: 'all finished', ja: 'すべて完了', zh: '全部完成' },
  'scheduleResult.group.allFailed': { ko: '모두 실패', en: 'all failed', ja: 'すべて失敗', zh: '全部失败' },
  'scheduleResult.group.allMissed': { ko: '모두 놓침', en: 'all missed', ja: 'すべて未実行', zh: '全部错过' },
  'scheduleResult.group.n.done': { ko: '끝남 {n}', en: 'Done {n}', ja: '完了 {n}', zh: '完成 {n}' },
  'scheduleResult.group.n.failed': { ko: '실패 {n}', en: 'Failed {n}', ja: '失敗 {n}', zh: '失败 {n}' },
  'scheduleResult.group.n.missed': { ko: '놓침 {n}', en: 'Missed {n}', ja: '未実行 {n}', zh: '错过 {n}' },
  'scheduleResult.group.range': { ko: '{from} ~ {to}', en: '{from} – {to}', ja: '{from}〜{to}', zh: '{from}～{to}' },
  'scheduleResult.group.open': { ko: '펼치기', en: 'Show', ja: '開く', zh: '展开' },
  'scheduleResult.group.close': { ko: '접기', en: 'Hide', ja: '閉じる', zh: '收起' },
  'scheduleResult.group.detailTitle': { ko: '예약 결과 {n}건', en: '{n} scheduled results', ja: '予約の結果 {n}件', zh: '预约结果 {n} 项' },
  'scheduleResult.group.list': { ko: '결과 목록', en: 'Results', ja: '結果の一覧', zh: '结果列表' },
  'scheduleResult.group.listHint': { ko: '하나씩 열어 보려면 줄을 눌러 주세요', en: 'Click a row to open it', ja: '行を押すと一件ずつ開けます', zh: '点击一行可逐个查看' },
  // ── 상세 ──
  'scheduleResult.detail.status': { ko: '상태', en: 'Status', ja: '状態', zh: '状态' },
  'scheduleResult.detail.result': { ko: '결과', en: 'Result', ja: '結果', zh: '结果' },
  'scheduleResult.detail.loading': { ko: '보고를 불러오는 중이에요…', en: 'Loading the report…', ja: '報告を読み込んでいます…', zh: '正在加载报告…' },
  'scheduleResult.detail.loadFailed': { ko: '보고를 불러오지 못했어요. [결과 보기]를 누르면 대화에서 볼 수 있어요.', en: "Couldn't load the report. Press [See result] to read it in the chat.", ja: '報告を読み込めませんでした。[結果を見る]を押すと会話で見られます。', zh: '无法加载报告。点击 [查看结果] 可在对话中查看。' },
  'scheduleResult.detail.noReport': { ko: '이번 실행은 따로 남긴 보고가 없어요.', en: 'This run left no separate report.', ja: '今回の実行には別の報告がありません。', zh: '这次执行没有单独的报告。' },
  'scheduleResult.detail.failedNoText': { ko: '실패한 까닭이 남아 있지 않아요. 담당 직원 대화에서 확인해 주세요.', en: 'No reason was recorded. Check the chat with the staff member.', ja: '失敗の理由は残っていません。担当スタッフとの会話で確認してください。', zh: '没有记录失败原因。请在与负责员工的对话中确认。' },
  'scheduleResult.open': { ko: '결과 보기', en: 'See result', ja: '結果を見る', zh: '查看结果' },
  'scheduleResult.ack': { ko: '확인했어요', en: 'Got it', ja: '確認しました', zh: '已确认' },
  'scheduleResult.ackAll': { ko: '모두 확인했어요', en: 'Got them all', ja: 'すべて確認しました', zh: '全部已确认' },
  'scheduleResult.acking': { ko: '확인 처리 중…', en: 'Marking as checked…', ja: '確認を記録しています…', zh: '正在标记为已确认…' },
  'scheduleResult.ackNote': { ko: "[확인했어요]를 누르면 처리 대기에서만 빠져요. 기록은 '일정'에 그대로 남아요.", en: "[Got it] only removes it from your to-do list. The record stays in 'Schedule'.", ja: '[確認しました]を押すと処理待ちから外れるだけです。記録は「予定」にそのまま残ります。', zh: '点击 [已确认] 只会从待处理中移除，记录仍保留在“日程”里。' },
  'scheduleResult.ackFailed': { ko: '확인 처리를 하지 못했어요', en: "Couldn't mark it as checked", ja: '確認を記録できませんでした', zh: '未能标记为已确认' },
  'scheduleResult.ackFailedDesc': { ko: '잠시 뒤 다시 눌러 주세요.', en: 'Please try again in a moment.', ja: '少し待ってからもう一度押してください。', zh: '请稍后再试。' },
  'scheduleResult.toast.lastDone': { ko: "확인했어요. 기록은 '일정'에 남아요", en: "Got it. The record stays in 'Schedule'", ja: '確認しました。記録は「予定」に残ります', zh: '已确认。记录保留在“日程”里' },
} satisfies Record<string, Entry>
