import type { Entry } from './index.ts'

/** 자율 진행(묻지 않고 끝까지): 직원 안내문 · 기록 · 화면 문구 */
export default {
  // ── 직원이 읽는 글 ──
  'staff.ctx.autonomyGuide': {
    ko: '[자율 진행] 대표가 자리에 없습니다. 묻지 말고 합리적인 기본값으로 끝까지 진행하세요(AskUserQuestion도, 답변 글 속 질문도 쓰지 마세요). 정한 가정은 결과 보고의 "가정" 칸에 적으세요. 막히면 다른 방법으로 우회하세요. 삭제·배포·push·외부 전송·스크립트 실행 같은 위험 작업은 하지 말고 결과 보고의 "대표 확인 필요" 목록에 그 명령을 남기세요. 기획안(propose_plan)은 자동으로 승인됩니다.',
    en: '[Autonomous] The owner is away. Do not ask — carry the work through to the end with sensible defaults (no AskUserQuestion and no questions in your reply). Write the assumptions you made under "Assumptions" in your final report. If you get stuck, find another way around. Do not perform risky actions such as deleting, deploying, pushing, sending data out or running scripts — list those commands under "Needs owner check" in your final report instead. Plans (propose_plan) are approved automatically.',
    ja: '[自律進行] 代表は不在です。質問せず、妥当な既定値で最後まで進めてください（AskUserQuestion も返答文中の質問も使わないでください）。置いた前提は結果報告の「前提」欄に書いてください。行き詰まったら別の方法で回避してください。削除・デプロイ・push・外部送信・スクリプト実行などの危険な作業は行わず、そのコマンドを結果報告の「代表の確認が必要」リストに残してください。企画案（propose_plan）は自動で承認されます。',
    zh: '[自主推进] 代表不在。不要提问，请用合理的默认值一直推进到完成（不要使用 AskUserQuestion，回复中也不要提问）。所做的假设请写在结果汇报的“假设”一栏。遇到阻碍时请换个方法绕过。删除、部署、push、对外发送、执行脚本等危险操作不要做，请把这些命令写进结果汇报的“需代表确认”列表。规划方案（propose_plan）会自动批准。',
  },
  'staff.ctx.fullAutonomyGuide': {
    ko: '[완전 자율] 대표가 자리에 없고, 모든 도구 요청이 자동으로 승인됩니다(삭제·배포·push·외부 전송·위험 명령 포함). 묻지 말고 합리적인 기본값으로 끝까지 진행하세요(AskUserQuestion도, 답변 글 속 질문도 쓰지 마세요). 정한 가정은 결과 보고의 "가정" 칸에 적으세요. 막히면 다른 방법으로 우회하세요. 되돌릴 수 없는 일(삭제·강제 push·배포 등)은 일에 꼭 필요할 때만 하고, 실행했다면 무엇을 했는지 결과 보고에 남기세요. 기획안(propose_plan)은 자동으로 승인됩니다.',
    en: '[Full autonomy] The owner is away and every tool request is approved automatically (deleting, deploying, pushing, sending data out and risky commands included). Do not ask — carry the work through to the end with sensible defaults (no AskUserQuestion and no questions in your reply). Write your assumptions under "Assumptions" in the final report. If you get stuck, find another way around. Do irreversible things (deleting, force-pushing, deploying) only when the work truly needs them, and report what you did in the final report. Plans (propose_plan) are approved automatically.',
    ja: '[完全自律] 代表は不在で、すべてのツール要求が自動承認されます（削除・デプロイ・push・外部送信・危険なコマンドも含む）。質問せず、妥当な既定値で最後まで進めてください（AskUserQuestion も返答文中の質問も使わないでください）。置いた前提は結果報告の「前提」欄に書いてください。行き詰まったら別の方法で回避してください。取り消せない作業（削除・強制 push・デプロイなど）は仕事に本当に必要なときだけ行い、行った内容は結果報告に残してください。企画案（propose_plan）は自動で承認されます。',
    zh: '[完全自主] 代表不在，所有工具请求都会自动批准（包括删除、部署、push、对外发送和危险命令）。不要提问，请用合理的默认值一直推进到完成（不要使用 AskUserQuestion，回复中也不要提问）。所做的假设请写在结果汇报的“假设”一栏。遇到阻碍时请换个方法绕过。无法撤销的操作（删除、强制 push、部署等）只在工作确实需要时才做，并在结果汇报中写明做了什么。规划方案（propose_plan）会自动批准。',
  },
  'staff.msg.fullAutonomous': {
    ko: '[완전 자율] 대표가 자리에 없고 모든 요청이 자동 승인돼요. 묻지 말고 합리적인 기본값으로 끝까지 진행하세요. 정한 가정은 결과 보고의 "가정" 칸에 적고, 되돌릴 수 없는 일(삭제·배포·push·외부 전송)은 꼭 필요할 때만 하며 한 일을 보고에 남기세요. 막히면 우회하세요.',
    en: '[Full autonomy] The owner is away and every request is approved automatically. Do not ask — carry on to the end with sensible defaults. Put your assumptions under "Assumptions" in the final report; do irreversible things (delete, deploy, push, sending data out) only when truly needed and report what you did. If you get stuck, go around it.',
    ja: '[完全自律] 代表は不在で、すべての要求が自動承認されます。質問せず、妥当な既定値で最後まで進めてください。置いた前提は結果報告の「前提」欄に書き、取り消せない作業（削除・デプロイ・push・外部送信）は本当に必要なときだけ行い、行った内容を報告に残してください。行き詰まったら回避してください。',
    zh: '[完全自主] 代表不在，所有请求都会自动批准。不要提问，请用合理的默认值推进到完成。所做的假设写在结果汇报的“假设”一栏；无法撤销的操作（删除、部署、push、对外发送）只在确实需要时才做，并在汇报中写明做了什么。遇到阻碍请绕过。',
  },
  'staff.msg.autonomous': {
    ko: '[자율 진행] 대표가 자리에 없어요. 묻지 말고 합리적인 기본값으로 끝까지 진행하세요. 정한 가정은 결과 보고의 "가정" 칸에, 하지 못한 위험 작업(삭제·배포·push·외부 전송·스크립트 실행)은 "대표 확인 필요" 목록에 명령째 적으세요. 막히면 우회하세요.',
    en: '[Autonomous] The owner is away. Do not ask — carry on to the end with sensible defaults. Put your assumptions under "Assumptions" in the final report, and list any risky actions you skipped (delete, deploy, push, sending data out, running scripts) with their commands under "Needs owner check". If you get stuck, go around it.',
    ja: '[自律進行] 代表は不在です。質問せず、妥当な既定値で最後まで進めてください。置いた前提は結果報告の「前提」欄に、行わなかった危険な作業（削除・デプロイ・push・外部送信・スクリプト実行）はコマンドごと「代表の確認が必要」リストに書いてください。行き詰まったら回避してください。',
    zh: '[自主推进] 代表不在。不要提问，请用合理的默认值推进到完成。所做的假设写在结果汇报的“假设”一栏，未执行的危险操作（删除、部署、push、对外发送、执行脚本）连同命令写进“需代表确认”列表。遇到阻碍请绕过。',
  },
  'staff.msg.autonomousContinue': {
    ko: '[자율 진행] 대표가 자리에 없어 답할 수 없어요. 방금 물은 것("{question}")은 추천안대로 스스로 판단해 계속 진행하고, 그렇게 정한 가정은 결과 보고의 "가정" 칸에 적으세요.',
    en: '[Autonomous] The owner is away and cannot answer. For what you just asked ("{question}"), decide for yourself along the recommended option and keep going; note that assumption under "Assumptions" in your final report.',
    ja: '[自律進行] 代表は不在のため回答できません。いま質問したこと（「{question}」）はおすすめ案どおり自分で判断して続けてください。その前提は結果報告の「前提」欄に書いてください。',
    zh: '[自主推进] 代表不在，无法回答。刚才问的问题（“{question}”）请按推荐方案自行判断并继续推进，并把这一假设写在结果汇报的“假设”一栏。',
  },
  'staff.deny.autonomous': {
    ko: '자율 모드: 이 작업은 하지 않음 ({action}). 다른 방법으로 우회하거나 다시 시도하지 말고, 결과 보고의 "대표 확인 필요" 목록에 명령을 남기고 나머지를 계속하라.',
    en: 'Autonomous mode: this action was not performed ({action}). Do not work around it or retry another way; leave the command in the "Needs owner check" list of your final report and continue with the rest.',
    ja: '自律モード: この作業は行いません（{action}）。別の方法で回避したり再試行したりせず、結果報告の「代表の確認が必要」リストにコマンドを残し、残りを続けてください。',
    zh: '自主模式：不执行此操作（{action}）。不要绕过或换方法重试，请把该命令留在结果汇报的“需代表确认”列表中，然后继续其余工作。',
  },
  'staff.tool.plan.autoApproved': {
    ko: '자율 진행이라 기획안이 자동 승인됐어요. 하위 업무 {n}건을 순서대로 진행하고, 모두 끝나면 결과를 모아 보내 드려요. 이번 턴은 여기서 마치세요.{note}',
    en: 'Because this is autonomous work, your plan was approved automatically. The {n} subtasks will run in order, and the results will be sent to you when they are all done. End this turn here.{note}',
    ja: '自律進行のため企画案は自動で承認されました。サブタスク {n} 件を順に進め、すべて終わったら結果をまとめてお送りします。このターンはここで終えてください。{note}',
    zh: '由于是自主推进，规划方案已自动批准。{n} 个子任务将按顺序进行，全部完成后会把结果汇总发给你。本轮请就此结束。{note}',
  },

  // ── 기록 ──
  'log.autonomousSkip': {
    ko: '🤖 자율 진행: 위험 작업이라 건너뜀 — {tool} {summary}',
    en: '🤖 Autonomous: skipped a risky action — {tool} {summary}',
    ja: '🤖 自律進行: 危険な作業のためスキップ — {tool} {summary}',
    zh: '🤖 自主推进：危险操作已跳过 — {tool} {summary}',
  },
  'log.action.command': {
    ko: '프로그램 실행',
    en: 'program run',
    ja: 'プログラム実行',
    zh: '运行程序',
  },
  'log.action.edit': {
    ko: '파일 수정',
    en: 'file edit',
    ja: 'ファイル編集',
    zh: '文件修改',
  },
  'log.action.read': {
    ko: '파일 읽기',
    en: 'file read',
    ja: 'ファイル閲覧',
    zh: '读取文件',
  },
  'log.action.web': {
    ko: '웹 조회',
    en: 'web lookup',
    ja: 'Web検索',
    zh: '网页查询',
  },
  'log.action.other': {
    ko: '기타 작업',
    en: 'other action',
    ja: 'その他の作業',
    zh: '其他操作',
  },
  'log.autonomousAnswer': {
    ko: '🤖 자율 진행: 비서가 답하지 못해 추천(첫 번째) 선택지로 답함 — {text}',
    en: '🤖 Autonomous: the secretary could not answer, so the recommended (first) option was chosen — {text}',
    ja: '🤖 自律進行: 秘書が回答できなかったため、おすすめ（最初の）選択肢で回答 — {text}',
    zh: '🤖 自主推进：秘书未能回答，已按推荐（第一个）选项作答 — {text}',
  },
  'log.autonomousTextAsk': {
    ko: '🤖 자율 진행: 글 질문을 결재함에 올리지 않고 스스로 판단해 계속하라고 다시 지시함 ({n}/{max}) — {question}',
    en: '🤖 Autonomous: instead of filing the written question, told the employee to decide and continue ({n}/{max}) — {question}',
    ja: '🤖 自律進行: 文中の質問を決裁箱に上げず、自分で判断して続けるよう再指示 ({n}/{max}) — {question}',
    zh: '🤖 自主推进：未把文字提问放进审批箱，已重新指示其自行判断并继续 ({n}/{max}) — {question}',
  },

  // ── 화면 ──
  'autonomy.via': { ko: '🤖 자율 진행', en: '🤖 Autonomous', ja: '🤖 自律進行', zh: '🤖 自主推进' },
  'autonomy.label': { ko: '자율 진행', en: 'Autonomous', ja: '自律進行', zh: '自主推进' },
  'autonomy.hint': {
    ko: '묻지 않고 끝까지 진행 · 위험 작업은 건너뛰고 보고',
    en: 'Runs to the end without asking · skips risky actions and reports them',
    ja: '質問せず最後まで進行 · 危険な作業はスキップして報告',
    zh: '不提问、推进到完成 · 跳过危险操作并汇报',
  },
  'autonomy.badge': { ko: '자율 진행 중 — 묻지 않고 끝까지', en: 'Autonomous — runs to the end without asking', ja: '自律進行中 — 質問せず最後まで', zh: '自主推进中 — 不提问、推进到完成' },
  'autonomy.turnOff': { ko: '자율 진행 끄기', en: 'Turn off autonomous', ja: '自律進行をオフ', zh: '关闭自主推进' },
  'autonomy.turnOn': { ko: '자율 진행 켜기', en: 'Turn on autonomous', ja: '自律進行をオン', zh: '开启自主推进' },
  'autonomy.pcOnly': { ko: '자율 진행은 안전을 위해 PC에서만 켤 수 있어요. 그 PC 앞에서 켜 주세요', en: 'For safety, autonomous mode can only be turned on at the PC. Please turn it on there', ja: '自律進行は安全のため PC でのみオンにできます。その PC の前でオンにしてください', zh: '为了安全，自主推进只能在电脑上开启。请在那台电脑前开启' },
  'autonomy.full': { ko: '완전 자율', en: 'Fully autonomous', ja: '完全自律', zh: '完全自主' },
  'autonomy.fullShort': { ko: '모든 결재를 승인 · 위험한 작업 포함', en: 'Approves everything · risky actions included', ja: 'すべての決裁を承認 · 危険な作業も含む', zh: '批准所有审批 · 包括危险操作' },
  'autonomy.fullActive': { ko: '완전 자율 중', en: 'Fully autonomous', ja: '完全自律中', zh: '完全自主中' },
  'autonomy.fullHint': { ko: '켜져 있는 동안 직원별 승인 설정과 상관없이 모든 결재를 승인해요. 위험한 명령·삭제·코드 올리기·배포·외부 전송도 포함돼요. 질문은 비서가(안 되면 추천안으로) 대신 답하고, 기획안도 승인해요. 끌 때까지 계속 켜져 있고, PC에서만 켤 수 있어요.', en: "While on, every approval is granted whatever each employee's setting says — risky commands, deletions, code uploads, deploys and sending things out included. Questions are answered for them (by the secretary, or with the recommended option) and plans are approved. It stays on until you turn it off, and can only be turned on from the PC.", ja: 'オンの間は、スタッフごとの承認設定に関係なくすべての決裁を承認します。危険なコマンド・削除・コードのアップロード・デプロイ・外部送信も含みます。質問は秘書が（無理ならおすすめ案で）代わりに答え、企画案も承認します。オフにするまでオンのままで、PC でのみオンにできます。', zh: '开启期间，无论每位员工的审批设置如何，都会批准所有审批，包括危险命令、删除、上传代码、部署和对外发送。问题由秘书代答（不行则按推荐项），规划方案也会批准。直到你关闭为止一直保持开启，只能在电脑上开启。' },
  'autonomy.fullStart': { ko: '🤖 완전 자율이 켜졌어요 — 직원별 승인 설정과 상관없이 위험한 작업까지 모두 승인하고 끝까지 진행해요.', en: '🤖 Full autonomy is on — every approval is granted, risky actions included, and staff carry on to the end.', ja: '🤖 完全自律がオンになりました — スタッフごとの設定に関係なく、危険な作業も含めすべて承認して最後まで進めます。', zh: '🤖 完全自主已开启 — 无论员工的审批设置如何，包括危险操作在内全部批准并推进到完成。' },
  'autonomy.skipped': { ko: '건너뜀(자율)', en: 'Skipped (autonomous)', ja: 'スキップ（自律）', zh: '已跳过（自主）' },
  'autonomy.planApproved': { ko: '기획안 자동 승인', en: 'Plan auto-approved', ja: '企画案を自動承認', zh: '规划方案已自动批准' },
  'autonomy.reviewPassed': { ko: '🤖 완전 자율이라 "{title}" 검토를 자동으로 넘겼어요.', en: '🤖 Full autonomy is on, so the review of "{title}" was passed automatically.', ja: '🤖 完全自律のため「{title}」のレビューを自動で通しました。', zh: '🤖 完全自主已开启，已自动通过“{title}”的审核。' },
  'autonomy.checkPassed': { ko: '🤖 완전 자율이라 "{name}" {step} 단계 확인을 자동으로 넘겼어요.', en: '🤖 Full autonomy is on, so the check on step "{step}" of "{name}" was passed automatically.', ja: '🤖 完全自律のため「{name}」の{step}段階の確認を自動で通しました。', zh: '🤖 完全自主已开启，已自动通过“{name}”的 {step} 步骤确认。' },
} satisfies Record<string, Entry>
