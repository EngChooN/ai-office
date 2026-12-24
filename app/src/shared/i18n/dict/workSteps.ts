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
  'sent.stopped': { ko: '답을 멈춤', en: 'Reply stopped', ja: '回答を停止', zh: '已停止回答' },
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
  'secretary.interrupted': { ko: '하던 답을 멈추고, 새로 보낸 말에 먼저 답할게요.', en: 'I stopped my reply to answer your new message first.', ja: '回答を止めて、新しいメッセージに先に答えます。', zh: '已停下当前回答，先回答你的新消息。' },
  'staff.stepsGuide': {
    ko: '[단계 카드] 할 일이 3단계 이상이면 시작할 때 TodoWrite로 단계를 적고, 단계가 바뀔 때마다 고치세요. 대표 화면에 단계 카드로 보입니다. 짧은 일·대화에는 쓰지 마세요.',
    en: '[Step card] If the work has three or more steps, list them with TodoWrite when you start and update it whenever a step changes. The owner sees it as a step card. Do not use it for short tasks or chatting.',
    ja: '[ステップカード] 作業が3段階以上なら、始めるときにTodoWriteで手順を書き、段階が変わるたびに更新してください。代表の画面にカードで表示されます。短い作業や会話には使わないでください。',
    zh: '[步骤卡] 如果工作有 3 个以上步骤，开始时用 TodoWrite 列出步骤，并在步骤变化时更新。老板会在界面上看到步骤卡。简短的任务或聊天不要使用。',
  },
  // GPT는 계획 도구가 functions.exec 안에 들어 있어 위치를 알려 주지 않으면 없는 도구로 여기고 안 부를 때가 많다 (실제 Codex 0.178로 확인)
  'staff.stepsGuide.codex': {
    ko: '[단계 카드] 할 일이 3단계 이상이면 시작할 때 update_plan 도구로 단계를 등록하고, 단계가 바뀔 때마다 다시 불러 상태를 고치세요. 도구 목록에 따로 안 보이면 functions.exec 안에서 tools.update_plan으로 부릅니다. 이 도구를 불러야만 대표 화면에 단계 카드가 뜨니, 착수 보고나 진행 메모에 단계를 글로 쓰는 것으로 대신하지 마세요. 1~2단계 일이나 대화에는 쓰지 마세요.',
    en: '[Step card] If the work has three or more steps, register them with the update_plan tool when you start, and call it again to update the status whenever a step changes. If it is not listed as its own tool, call it as tools.update_plan inside functions.exec. The owner sees the step card only when you call this tool, so do not replace it by writing the steps in your start report or progress notes. Do not use it for one- or two-step work or chatting.',
    ja: '[ステップカード] 作業が3段階以上なら、始めるときにupdate_planツールで手順を登録し、段階が変わるたびに再度呼び出して状態を更新してください。ツール一覧に単独で見えない場合は、functions.execの中でtools.update_planとして呼び出します。このツールを呼び出したときだけ代表の画面にカードが表示されるので、着手報告や進行メモに手順を書くだけで済ませないでください。1〜2段階の作業や会話には使わないでください。',
    zh: '[步骤卡] 如果工作有 3 个以上步骤，开始时用 update_plan 工具登记步骤，并在步骤变化时再次调用以更新状态。如果工具列表中没有单独显示，请在 functions.exec 中以 tools.update_plan 调用。只有调用此工具，老板的界面上才会出现步骤卡，因此不要只在开工汇报或进度说明里用文字写步骤来代替。1～2 个步骤的工作或聊天不要使用。',
  },
  // 지시마다 붙는 한 줄 (Codex 전용) — 위 안내만으로는 가벼운 모델이 자주 빠뜨린다
  'staff.stepsTurn.codex': {
    ko: '(단계 카드: 3단계 이상 일이면 다른 도구보다 먼저 functions.exec 안의 tools.update_plan을 불러 단계를 등록하고, 단계가 바뀔 때마다 다시 불러 갱신. 1~2단계 일·대화에는 안 씀)',
    en: '(Step card: for work with three or more steps, call tools.update_plan inside functions.exec before any other tool to register the steps, and call it again whenever a step changes. Not for one- or two-step work or chatting)',
    ja: '(ステップカード: 3段階以上の作業なら、他のツールより先にfunctions.exec内のtools.update_planを呼び出して手順を登録し、段階が変わるたびに再度呼び出して更新。1〜2段階の作業や会話には使わない)',
    zh: '(步骤卡：3 个以上步骤的工作，请先于其他工具在 functions.exec 中调用 tools.update_plan 登记步骤，并在步骤变化时再次调用以更新。1～2 个步骤的工作或聊天不使用)',
  },
  'staff.msg.sentCanceled': {
    ko: '[보낸 말 취소] 대표가 보낸 말 하나를 취소했습니다: "{text}" 이 말은 더 하지 마세요. 이미 고친 것은 되돌리지 말고, 그전에 하던 일을 이어서 하세요. 취소에 대한 답이나 보고는 필요 없습니다.',
    en: '[Message canceled] The owner canceled one message: "{text}" Do not continue with it. Do not undo changes already made; carry on with the work you were doing before. No reply or report about the cancellation is needed.',
    ja: '[送信取り消し] 代表が送った依頼を一つ取り消しました:「{text}」この依頼はこれ以上進めないでください。すでに変更したものは戻さず、その前にしていた作業を続けてください。取り消しへの返事や報告は不要です。',
    zh: '[已取消消息] 老板取消了一条消息：“{text}” 请不要继续处理它。已做的修改不要撤销，继续之前的工作。无需就取消作出回复或汇报。',
  },
} satisfies Record<string, Entry>
