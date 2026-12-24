import type { Entry } from './index.ts'

/** 비개발자 UX 개선 D·C5 (12-09) — uxdAuto */
export default {
  // D7 자동결재 켜기 전 확인 창 (shared/autoConfirm planConfirmText)
  'uxd.auto.confirm.fullLabel': { ko: '위험해도 모두 승인하기', en: 'Approve everything', ja: '危険でもすべて承認する', zh: '全部批准（含危险操作）' },
  'uxd.auto.confirm.fullDesc': { ko: '위험한 작업도 모두 승인됩니다. 켜 두면 직원별 승인 설정을 무시하고 모든 결재를 대신 승인해요. 끌 때까지 계속 켜져 있어요.', en: "Risky actions are approved too. While on, every approval is granted whatever each employee's setting says. It stays on until you turn it off.", ja: '危険な作業もすべて承認されます。オンの間は、スタッフごとの承認設定を無視してすべての決裁を代わりに承認します。オフにするまでオンのままです。', zh: '危险操作也会全部批准。开启后会忽略每位员工的审批设置，代你批准所有审批。直到你关闭为止一直保持开启。' },
  'uxd.auto.confirm.fullDoes1': { ko: '알아서: 파일 고치기·명령 실행·삭제·코드 올리기·배포·외부 전송을 모두 승인해요', en: 'Handled: file edits, commands, deletions, code uploads, deploys and sending things out are all approved', ja: 'おまかせ：ファイル修正・コマンド実行・削除・コードのアップロード・デプロイ・外部送信をすべて承認します', zh: '自动：修改文件、运行命令、删除、上传代码、部署和对外发送都会批准' },
  'uxd.auto.confirm.fullDoes2': { ko: '알아서: 직원이 물으면 비서가 대신 답하고, 기획안도 승인해요', en: 'Handled: the assistant answers staff questions and plans are approved', ja: 'おまかせ：スタッフの質問には秘書が答え、企画案も承認します', zh: '自动：员工提问由秘书代答，计划也会批准' },
  'uxd.auto.confirm.fullDoesnt': { ko: '주의: 되돌릴 수 없는 일도 확인 없이 진행돼요. 자동으로 처리한 내역은 결재함에서 볼 수 있어요', en: "Careful: things that can't be undone go ahead without asking. What was handled is listed in Approvals", ja: '注意：取り消せない作業も確認なしで進みます。処理した内容は決裁箱で確認できます', zh: '注意：无法撤销的操作也会在不询问的情况下执行。处理记录可在审批箱查看' },
  // C5 설정 '간단히' — 모두 보기에만 있는 칸의 이름·한 줄 설명 줄 (settingsSections SIMPLE_HIDDEN_ROWS)
  'uxd.settings.hidden.quickDesc': { ko: '빠른 대화에서 파일을 고칠 때 물어볼지 정해요', en: 'Choose whether quick chat asks before editing files', ja: 'クイック会話でファイルを直すとき、確認するかを決めます', zh: '决定快速对话修改文件前是否先询问' },
  'uxd.settings.hidden.open': { ko: '모두 보기에서 열기', en: 'Open in Show all', ja: '「すべて表示」で開く', zh: '在“全部显示”中打开' },
} satisfies Record<string, Entry>
