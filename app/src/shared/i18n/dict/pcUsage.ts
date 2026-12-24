import type { Entry } from './index.ts'

// 시안 12개 9번 — 사용량 카드·80% 알림에 붙는 쉬운 말 (가안: 상태를 말로, 남은 건수 추정은 넣지 않는다)
export default {
  'planUsage.ease.ok': { ko: '아직 여유가 있어요', en: 'Still plenty left', ja: 'まだ余裕があります', zh: '还很充足' },
  'planUsage.ease.save': { ko: '아껴 쓰세요', en: 'Use it sparingly', ja: '節約して使いましょう', zh: '请省着用' },
  'planUsage.ease.out': { ko: '다 썼어요. {time}에 다시 채워져요', en: 'Used up. Refills at {time}', ja: '使い切りました。{time}にまた回復します', zh: '已用完。{time} 恢复' },
  'planUsage.ease.outNoTime': { ko: '다 썼어요', en: 'Used up', ja: '使い切りました', zh: '已用完' },
  'v3onb.alert.planTitleSave': { ko: 'AI 요금제를 {n}% 썼어요. 아껴 쓰세요', en: "You've used {n}% of your AI plan. Use it sparingly", ja: 'AIプランを{n}%使いました。節約して使いましょう', zh: 'AI 套餐已用 {n}%。请省着用' },
  'v3onb.alert.planTitleOut': { ko: 'AI 요금제를 다 썼어요', en: "You've used up your AI plan", ja: 'AIプランを使い切りました', zh: 'AI 套餐已用完' },
  'v3onb.alert.planDescOut': { ko: '{time}에 다시 채워져요. 그때까지 직원이 잠깐 쉬어요.', en: 'It refills at {time}. Until then, staff take a short break.', ja: '{time}にまた回復します。それまで社員は少し休みます。', zh: '{time} 恢复。在此之前员工会暂时休息。' },
  'v3onb.alert.planDescOutNoTime': { ko: '다시 채워질 때까지 직원이 잠깐 쉬어요.', en: 'Staff take a short break until it refills.', ja: '回復するまで社員は少し休みます。', zh: '恢复之前员工会暂时休息。' },
  'planUsage.resetAtPast': { ko: '{time}에 다시 채워졌어요', en: 'Refilled at {time}', ja: '{time}に回復しました', zh: '{time} 已恢复' },
} satisfies Record<string, Entry>
