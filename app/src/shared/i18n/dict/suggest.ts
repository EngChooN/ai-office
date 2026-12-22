import type { Entry } from './index.ts'

// 기록에서 뽑은 제안 (shared/suggest.ts): 버튼 이름(*.label)과 누르면 입력칸에 채워지는 글(*.ask)
export default {
  'suggest.head': { ko: '최근 기록에서 골랐어요. 누르면 입력칸에 채워져요', en: 'Picked from your recent work. Tap to fill the box', ja: '最近の記録から選びました。押すと入力欄に入ります', zh: '根据最近的记录挑选。点一下会填入输入框' },
  'suggest.stuck.label': { ko: '‘{title}’ 이어서 하기', en: 'Continue “{title}”', ja: '「{title}」を続ける', zh: '继续“{title}”' },
  'suggest.stuck.ask': { ko: '‘{title}’ 업무가 멈춰 있어요. 왜 멈췄는지 확인하고 이어서 끝내 주세요', en: '“{title}” has stalled. Find out why it stopped, then pick it up and finish it', ja: '「{title}」の業務が止まっています。止まった理由を確認し、続きから終わらせてください', zh: '“{title}”这项工作停住了。请查明停下的原因，然后接着做完' },
  'suggest.repeat.label': { ko: '‘{title}’ 다시 맡기기', en: 'Hand off “{title}” again', ja: '「{title}」をもう一度任せる', zh: '再次交办“{title}”' },
  'suggest.repeat.ask': { ko: '지난번 ‘{title}’ 업무처럼 이번에도 해 주세요', en: 'Please do “{title}” again, the same way as last time', ja: '前回の「{title}」と同じように今回もお願いします', zh: '请像上次的“{title}”那样再做一次' },
  'suggest.next.label': { ko: '‘{title}’ 다음 단계', en: 'Next step after “{title}”', ja: '「{title}」の次のステップ', zh: '“{title}”的下一步' },
  'suggest.next.ask': { ko: '‘{title}’ 결과를 보고 다음에 할 일을 정리해 주세요', en: 'Look at the result of “{title}” and lay out what to do next', ja: '「{title}」の結果を見て、次にやることを整理してください', zh: '请查看“{title}”的结果，并整理接下来要做的事' },
  'suggest.toSecretary': { ko: '직원에게 이 일을 맡겨 줘: {text}', en: 'Hand this off to a staff member: {text}', ja: 'スタッフにこの仕事を任せて: {text}', zh: '请把这件事交给员工：{text}' },
} satisfies Record<string, Entry>
