import type { Entry } from './index.ts'

// 단계 카드 · 보낸 말 취소 · 하는 일 중지
export default {
  'steps.title': { ko: '업무 단계', en: 'Steps', ja: '作業ステップ', zh: '工作步骤' },
  'steps.count': { ko: '{done} / {total} 완료', en: '{done} / {total} done', ja: '{done} / {total} 完了', zh: '{done} / {total} 已完成' },
  'steps.log': { ko: '업무 단계 · {done}/{total} 완료', en: 'Steps · {done}/{total} done', ja: '作業ステップ · {done}/{total} 完了', zh: '工作步骤 · 已完成 {done}/{total}' },
  'steps.state.done': { ko: '완료', en: 'Done', ja: '完了', zh: '已完成' },
  'steps.state.doing': { ko: '진행 중', en: 'In progress', ja: '進行中', zh: '进行中' },
  'steps.state.todo': { ko: '대기', en: 'To do', ja: '待機', zh: '待处理' },
  'steps.state.paused': { ko: '멈춤', en: 'Stopped', ja: '停止', zh: '已停止' },
  'sent.cancel': { ko: '취소', en: 'Cancel', ja: '取り消す', zh: '取消' },
  'sent.cancelAll': { ko: '모두 취소', en: 'Cancel for all', ja: 'すべて取り消す', zh: '全部取消' },
  'sent.canceled': { ko: '취소됨', en: 'Canceled', ja: '取り消し済み', zh: '已取消' },
  'sent.canceledBy': { ko: '{name} 취소됨', en: 'Canceled for {name}', ja: '{name} 取り消し済み', zh: '{name} 已取消' },
  'sent.cancelTitle': { ko: '아직 시작하지 않은 말이라 보내지 않은 것으로 해요', en: 'Not started yet — takes this message back', ja: 'まだ始まっていないので、送らなかったことにします', zh: '尚未开始，将撤回这条消息' },
  'sent.cancelStartedTitle': { ko: '이 말만 멈추고, 그전에 하던 일은 이어서 해요', en: 'Stops only this message; earlier work continues', ja: 'この依頼だけ止めて、前からの作業は続けます', zh: '只停止这条消息，之前的工作会继续' },
  'sent.gone': { ko: '이미 끝난 말이라 취소할 수 없어요', en: 'This one has already finished, so it can’t be canceled', ja: 'すでに終わっているため取り消せません', zh: '这条已处理完，无法取消' },
  'sent.unknown': { ko: '취소를 확인하는 중이에요. 그대로 남아 있으면 잠시 뒤 다시 눌러 주세요', en: 'Still checking the cancellation. If the message stays, try again in a moment', ja: '取り消しを確認しています。そのまま残っていたら、少ししてからもう一度押してください', zh: '正在确认取消。如果消息仍在，请稍后再试' },
  'stop.button': { ko: '중지', en: 'Stop', ja: '中止', zh: '停止' },
  'stop.title': { ko: '지금 하는 일 멈추기', en: 'Stop the current work', ja: '今の作業を止める', zh: '停止当前工作' },
  'stop.staffTitle': { ko: '{name} 님이 하는 일 멈추기', en: 'Stop what {name} is doing', ja: '{name}さんの作業を止める', zh: '停止 {name} 的工作' },
  'stop.working': { ko: '{name} 일하는 중', en: '{name} is working', ja: '{name} 作業中', zh: '{name} 工作中' },
  'stop.workingCount': { ko: '{count}명 일하는 중', en: '{count} working', ja: '{count}人が作業中', zh: '{count} 人工作中' },
  'stop.failed': { ko: '멈추지 못했어요. 잠시 뒤 다시 눌러 주세요', en: 'Couldn’t stop it. Please try again in a moment', ja: '止められませんでした。少ししてからもう一度押してください', zh: '未能停止，请稍后再试' },
  'secretary.stopped': { ko: '답하던 것을 멈췄어요. 이어서 물어보세요.', en: 'I stopped answering. Go ahead and ask again.', ja: '回答を止めました。続けて聞いてください。', zh: '已停止回答。可以继续提问。' },
  'staff.stepsGuide': {
    ko: '[단계 카드] 할 일이 3단계 이상이면 시작할 때 TodoWrite로 단계를 적고, 단계가 바뀔 때마다 고치세요. 대표 화면에 단계 카드로 보입니다. 짧은 일·대화에는 쓰지 마세요.',
    en: '[Step card] If the work has three or more steps, list them with TodoWrite when you start and update it whenever a step changes. The owner sees it as a step card. Do not use it for short tasks or chatting.',
    ja: '[ステップカード] 作業が3段階以上なら、始めるときにTodoWriteで手順を書き、段階が変わるたびに更新してください。代表の画面にカードで表示されます。短い作業や会話には使わないでください。',
    zh: '[步骤卡] 如果工作有 3 个以上步骤，开始时用 TodoWrite 列出步骤，并在步骤变化时更新。老板会在界面上看到步骤卡。简短的任务或聊天不要使用。',
  },
  'staff.msg.sentCanceled': {
    ko: '[보낸 말 취소] 대표가 보낸 말 하나를 취소했습니다: "{text}" 이 말은 더 하지 마세요. 이미 고친 것은 되돌리지 말고, 그전에 하던 일을 이어서 하세요. 취소에 대한 답이나 보고는 필요 없습니다.',
    en: '[Message canceled] The owner canceled one message: "{text}" Do not continue with it. Do not undo changes already made; carry on with the work you were doing before. No reply or report about the cancellation is needed.',
    ja: '[送信取り消し] 代表が送った依頼を一つ取り消しました:「{text}」この依頼はこれ以上進めないでください。すでに変更したものは戻さず、その前にしていた作業を続けてください。取り消しへの返事や報告は不要です。',
    zh: '[已取消消息] 老板取消了一条消息：“{text}” 请不要继续处理它。已做的修改不要撤销，继续之前的工作。无需就取消作出回复或汇报。',
  },
} satisfies Record<string, Entry>
