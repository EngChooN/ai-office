import type { Entry } from './index.ts'

// 시안 12개 PC 화면 A — pcRefine
// 4번 '지시문으로 다듬기'(refine.) · 10번 '이 파일로 계획 만들기'(filePlan.). {start}는 그 자리 시작 버튼 이름 — 화면이 [ ]와 한국어 '을/를'까지 붙여 넣는다
export default {
  // ── 4. 지시문으로 다듬기
  'refine.btn': { ko: '지시문으로 다듬기', en: 'Polish into instructions', ja: '指示文に整える', zh: '润色成指令' },
  'refine.busy': { ko: '다듬는 중이에요', en: 'Polishing…', ja: '整えています', zh: '正在润色' },
  'refine.costNote': { ko: '누를 때만 AI를 써요', en: 'Uses AI only when you press it', ja: '押したときだけAIを使います', zh: '只有按下时才使用 AI' },
  // 같은 도구 줄에 다른 도구가 있을 때(10번) 버튼 아래 안내 줄 — 어느 버튼 얘기인지 앞에 붙인다
  'refine.costNoteTagged': { ko: '다듬기: 누를 때만 AI를 써요', en: 'Polish: uses AI only when you press it', ja: '整える: 押したときだけAIを使います', zh: '润色：只有按下时才使用 AI' },
  'refine.tooLong': { ko: '글이 너무 길어요. {n}자 안쪽으로 줄여야 다듬을 수 있어요.', en: 'Too long to polish. Keep it under {n} characters.', ja: '長すぎて整えられません。{n}字以内にしてください。', zh: '文字太长，缩短到 {n} 字以内才能润色。' },
  'refine.lockMany': { ko: '여러 업무로 나눠 보낼 땐 다듬을 수 없어요. 「{bundle}」를 고르면 다듬을 수 있어요.', en: "Can't polish when sending as separate tasks. Choose “{bundle}” to polish.", ja: '別々の仕事として送るときは整えられません。「{bundle}」を選ぶと整えられます。', zh: '拆成多项任务发送时无法润色。选择“{bundle}”即可润色。' },
  'refine.draft': { ko: '초안 · 원문은 위에 그대로 있어요', en: 'Draft · your original is still above', ja: '下書き · 元の文は上にそのまま', zh: '草稿 · 原文仍在上方' },
  'refine.draftMemo': { ko: '초안 · 메모 원문은 그대로 있어요', en: 'Draft · your memo stays as it is', ja: '下書き · メモの元の文はそのまま', zh: '草稿 · 备忘录原文保持不变' },
  'refine.keep': { ko: '그대로 두기', en: 'Keep mine', ja: 'そのままにする', zh: '保持原样' },
  'refine.apply': { ko: '이걸로 바꾸기', en: 'Use this', ja: 'これに変える', zh: '换成这个' },
  'refine.applyNote': { ko: '바꿔도 바로 보내지 않아요. {start} 눌러야 시작돼요.', en: "Using it won't send anything. It starts only when you press {start}.", ja: '変えてもすぐには送りません。{start}を押すと始まります。', zh: '换了也不会马上发送。按下 {start} 才会开始。' },
  'refine.same': { ko: '이미 충분히 또렷해요. 그대로 보내도 돼요.', en: "It's already clear enough. You can send it as is.", ja: 'もう十分はっきりしています。そのまま送って大丈夫です。', zh: '已经足够清楚了，可以直接发送。' },
  'refine.fail': { ko: '다듬지 못했어요. 원문은 그대로예요.', en: "Couldn't polish it. Your original is unchanged.", ja: '整えられませんでした。元の文はそのままです。', zh: '没能润色。原文保持不变。' },
  'refine.cancel': { ko: '그만두기', en: 'Stop', ja: 'やめる', zh: '取消' },
  'refine.timeout': { ko: '너무 오래 걸려서 멈췄어요. 원문은 그대로예요.', en: 'It took too long, so we stopped. Your original is unchanged.', ja: '時間がかかりすぎたので止めました。元の文はそのままです。', zh: '耗时太久，已停止。原文保持不变。' },
  'refine.retry': { ko: '다시 시도', en: 'Try again', ja: 'もう一度', zh: '重试' },
  'refine.sendingRefined': { ko: '다듬은 글로 보내요', en: 'Sending the polished text', ja: '整えた文で送ります', zh: '将发送润色后的文字' },
  'refine.undo': { ko: '원문으로 되돌리기', en: 'Back to original', ja: '元の文に戻す', zh: '恢复原文' },
  // ── 10. 이 파일로 계획 만들기
  'filePlan.btn.one': { ko: '이 파일로 계획 만들기', en: 'Make a plan from this file', ja: 'このファイルで計画を作る', zh: '用这个文件做计划' },
  'filePlan.btn.many': { ko: '파일 {n}개로 계획 만들기', en: 'Make a plan from {n} files', ja: 'ファイル{n}個で計画を作る', zh: '用 {n} 个文件做计划' },
  'filePlan.noteTagged': { ko: '계획 만들기: 위 칸에 요청이 들어가요. {start} 눌러야 시작해요', en: 'Plan: the request goes in the box above. It starts only when you press {start}', ja: '計画: 上の欄に依頼が入ります。{start}を押すと始まります', zh: '做计划：请求会填进上方的框里。按下 {start} 才会开始' },
  'filePlan.fill.one': { ko: '이 파일을 읽고 할 일을 계획으로 나눠 주세요', en: 'Read this file and break the work into a plan', ja: 'このファイルを読んで、やることを計画に分けてください', zh: '请阅读这个文件，把要做的事拆成计划' },
  'filePlan.fill.many': { ko: '이 파일들을 읽고 할 일을 계획으로 나눠 주세요', en: 'Read these files and break the work into a plan', ja: 'これらのファイルを読んで、やることを計画に分けてください', zh: '请阅读这些文件，把要做的事拆成计划' },
  'filePlan.ask': { ko: '위 칸에 이미 글이 있어요. 요청을 그 뒤에 붙일까요?', en: 'The box above already has text. Add the request after it?', ja: '上の欄にもう文があります。依頼をその後ろに付けますか?', zh: '上方的框里已有文字。要把请求加在后面吗？' },
  'filePlan.append': { ko: '뒤에 추가', en: 'Add after', ja: '後ろに追加', zh: '加在后面' },
  'filePlan.big': { ko: '큰 파일은 AI를 더 많이 써요', en: 'Large files use more AI', ja: '大きいファイルはAIを多く使います', zh: '大文件会使用更多 AI' },
} satisfies Record<string, Entry>
