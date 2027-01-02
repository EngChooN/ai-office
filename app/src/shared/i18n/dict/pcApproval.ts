import type { Entry } from './index.ts'

// 시안 12개 PC 화면 A — pcApproval
// 1. 결재 카드에 받는 사람·본문 풀어 보이기 (today/PendingDetail 결재 상세 · shared/approvalDetailUi)
export default {
  // 제목 한 줄 (메일)
  'approvalDetail.head.mail.subjectTo': { ko: '{subject} · {n}명에게 메일 발송', en: '{subject} · Email to {n} people', ja: '{subject} · {n}人にメール送信', zh: '{subject} · 发邮件给 {n} 人' },
  'approvalDetail.head.mail.subject': { ko: '{subject} · 메일 발송', en: '{subject} · Send email', ja: '{subject} · メール送信', zh: '{subject} · 发送邮件' },
  'approvalDetail.head.mail.to': { ko: '메일 발송 · {n}명', en: 'Send email · {n} people', ja: 'メール送信 · {n}人', zh: '发送邮件 · {n} 人' },
  'approvalDetail.head.mail.bare': { ko: '메일 발송', en: 'Send email', ja: 'メール送信', zh: '发送邮件' },
  // 제목 한 줄 (메일 밖 서비스)
  'approvalDetail.head.other.subjectTo': { ko: '{subject} · {n}명에게 보내기', en: '{subject} · Send to {n} people', ja: '{subject} · {n}人に送る', zh: '{subject} · 发送给 {n} 人' },
  'approvalDetail.head.other.subject': { ko: '{subject} · 보내기', en: '{subject} · Send', ja: '{subject} · 送る', zh: '{subject} · 发送' },
  'approvalDetail.head.other.to': { ko: '보내기 · {n}명', en: 'Send · {n} people', ja: '送る · {n}人', zh: '发送 · {n} 人' },
  'approvalDetail.head.other.bare': { ko: '내용 보내기', en: 'Send content', ja: '内容を送る', zh: '发送内容' },

  // 머리 배지 · 칸 제목
  'approvalDetail.badge.outside': { ko: '밖으로 보내요', en: 'Sends outside', ja: '外部に送ります', zh: '会对外发送' },
  'approvalDetail.section.mail': { ko: '보낼 메일 — 승인하기 전에 확인해 주세요', en: 'Email to send — please check before allowing', ja: '送るメール — 許可する前に確認してください', zh: '要发送的邮件 — 允许前请确认' },
  'approvalDetail.section.other': { ko: '보낼 내용 — 승인하기 전에 확인해 주세요', en: 'What will be sent — please check before allowing', ja: '送る内容 — 許可する前に確認してください', zh: '要发送的内容 — 允许前请确认' },

  // 항목 이름
  'approvalDetail.label.to': { ko: '받는 사람 {n}명', en: 'To · {n}', ja: '宛先 {n}人', zh: '收件人 {n} 人' },
  'approvalDetail.label.toUnknown': { ko: '받는 사람', en: 'To', ja: '宛先', zh: '收件人' },
  'approvalDetail.label.cc': { ko: '참조 {n}명', en: 'Cc · {n}', ja: 'CC {n}人', zh: '抄送 {n} 人' },
  'approvalDetail.label.bcc': { ko: '숨은 참조 {n}명', en: 'Bcc · {n}', ja: 'BCC {n}人', zh: '密送 {n} 人' },
  'approvalDetail.label.subject': { ko: '제목', en: 'Subject', ja: '件名', zh: '主题' },
  'approvalDetail.label.body': { ko: '본문', en: 'Message', ja: '本文', zh: '正文' },
  'approvalDetail.label.attach': { ko: '첨부 {n}개', en: 'Attachments · {n}', ja: '添付 {n}件', zh: '附件 {n} 个' },
  'approvalDetail.label.attachNone': { ko: '첨부', en: 'Attachments', ja: '添付', zh: '附件' },

  // 받는 사람 펼치기
  'approvalDetail.more': { ko: '외 {n}명 펼치기', en: 'Show {n} more', ja: 'ほか{n}人を表示', zh: '展开其余 {n} 人' },
  'approvalDetail.less': { ko: '접기', en: 'Show less', ja: '閉じる', zh: '收起' },
  'approvalDetail.listLabel': { ko: '{label} — 전체 {n}명', en: '{label} — {n} in total', ja: '{label} — 全{n}人', zh: '{label} — 共 {n} 人' },

  // 빈 칸
  'approvalDetail.empty.subject': { ko: '제목 없음', en: 'No subject', ja: '件名なし', zh: '无主题' },
  'approvalDetail.empty.subjectDesc': { ko: '제목 없이 나가요', en: 'It will be sent without a subject', ja: '件名なしで送られます', zh: '将不带主题发送' },
  'approvalDetail.empty.body': { ko: '본문 없음', en: 'No message', ja: '本文なし', zh: '无正文' },
  'approvalDetail.empty.bodyDescMail': { ko: '빈 메일로 나가요', en: 'It will be sent as an empty email', ja: '空のメールとして送られます', zh: '将作为空邮件发送' },
  'approvalDetail.empty.bodyDescOther': { ko: '내용 없이 나가요', en: 'It will be sent with no content', ja: '内容なしで送られます', zh: '将不带内容发送' },
  'approvalDetail.empty.attach': { ko: '첨부 없음', en: 'No attachments', ja: '添付なし', zh: '无附件' },
  'approvalDetail.bodyCut': { ko: '본문이 길어 앞부분만 보여요', en: 'The message is long, so only the beginning is shown', ja: '本文が長いため最初の部分だけ表示しています', zh: '正文较长，只显示开头部分' },

  // 받는 사람을 확인하지 못함
  'approvalDetail.unknown': { ko: '받는 사람을 확인하지 못했어요. 원문을 봐 주세요', en: "Couldn't confirm who will receive this. Please check the original below", ja: '宛先を確認できませんでした。原文を確認してください', zh: '无法确认收件人。请查看原文' },
  // 허락 잠금 까닭 (뒤쪽 approvalBlockReason과 같은 판정 — 버튼 근처·뒤쪽이 막았을 때 같은 글)
  'approvalDetail.block.recipientUnknown': { ko: '받는 사람을 확인하지 못해 승인할 수 없어요. 원문을 확인하거나 고쳐 달라고 요청해 주세요.', en: "Can't allow this because the recipients couldn't be confirmed. Check the original or ask for changes.", ja: '宛先を確認できないため許可できません。原文を確認するか、修正を依頼してください。', zh: '无法确认收件人，因此不能允许。请查看原文或要求修改。' },
  'approvalDetail.block.listCut': { ko: '받는 사람이나 첨부가 너무 많아 전부 보여 드릴 수 없어요. 전부 확인할 수 없는 결재는 승인할 수 없어요. 나눠 보내 달라고 고쳐 달라고 해 주세요.', en: "There are too many recipients or attachments to show them all. A request you can't fully check can't be allowed. Ask for it to be split up.", ja: '宛先や添付が多すぎてすべて表示できません。すべて確認できない決裁は許可できません。分けて送るよう修正を依頼してください。', zh: '收件人或附件太多，无法全部显示。无法完整确认的审批不能允许。请要求分开发送。' },
  'approvalDetail.block.bodyCut': { ko: '본문이 너무 길어 끝까지 보여 드릴 수 없어요. 전부 확인할 수 없는 결재는 승인할 수 없어요. 줄여 달라고 고쳐 달라고 해 주세요.', en: "The message is too long to show in full. A request you can't fully check can't be allowed. Ask for it to be shortened.", ja: '本文が長すぎて最後まで表示できません。すべて確認できない決裁は許可できません。短くするよう修正を依頼してください。', zh: '正文太长，无法完整显示。无法完整确认的审批不能允许。请要求缩短。' },
  'approvalDetail.block.toast': { ko: '승인하지 못했어요', en: "Couldn't allow it", ja: '許可できませんでした', zh: '未能允许' },
  // 목록이 상한에서 잘림
  'approvalDetail.cut.people': { ko: '{shown}명까지만 보여 드려요 (전체 {total}명)', en: 'Showing only {shown} (of {total} in total)', ja: '{shown}人までしか表示できません (全{total}人)', zh: '只显示前 {shown} 人 (共 {total} 人)' },
  'approvalDetail.cut.files': { ko: '{shown}개까지만 보여 드려요 (전체 {total}개)', en: 'Showing only {shown} (of {total} in total)', ja: '{shown}件までしか表示できません (全{total}件)', zh: '只显示前 {shown} 个 (共 {total} 个)' },

  // '실행하면 바뀌는 것' 외부 전송 줄
  'approvalDetail.outsideMail': { ko: '{n}명에게 메일이 나가요. 승인하면 바로 보내져요.', en: 'An email goes to {n} people. It is sent as soon as you allow it.', ja: '{n}人にメールが送られます。許可するとすぐに送信されます。', zh: '将向 {n} 人发送邮件。允许后会立即发送。' },
  'approvalDetail.outsideOther': { ko: '{n}명에게 내용이 나가요. 승인하면 바로 보내져요.', en: 'This goes to {n} people. It is sent as soon as you allow it.', ja: '{n}人に内容が送られます。許可するとすぐに送信されます。', zh: '内容将发送给 {n} 人。允许后会立即发送。' },

  // 버튼
  'approvalDetail.allow': { ko: '승인하고 보내기', en: 'Allow sending', ja: '送信を許可', zh: '允许发送' },
  'approvalDetail.revise': { ko: '고쳐 달라', en: 'Ask for changes', ja: '修正を依頼', zh: '要求修改' },
  'approvalDetail.reject': { ko: '그냥 반려', en: 'Just reject', ja: 'そのまま却下', zh: '直接驳回' },

  // 고칠 점 입력칸
  'approvalDetail.form.label': { ko: '무엇을 고쳐 달라고 할까요?', en: 'What should be changed?', ja: '何を直してもらいますか？', zh: '需要修改什么？' },
  'approvalDetail.form.placeholder': { ko: '예: 박산 님은 받는 사람에서 빼 주세요', en: 'e.g. Please remove Park San from the recipients', ja: '例: パク・サンさんを宛先から外してください', zh: '例如：请把朴山从收件人中删除' },
  'approvalDetail.form.count': { ko: '{n}/{max}자', en: '{n}/{max} characters', ja: '{n}/{max}文字', zh: '{n}/{max} 字' },
  'approvalDetail.form.send': { ko: '고쳐 달라고 보내기', en: 'Send change request', ja: '修正依頼を送る', zh: '发送修改要求' },
  'approvalDetail.form.failed': { ko: '보내지 못했어요', en: "Couldn't send", ja: '送れませんでした', zh: '未能发送' },
  'approvalDetail.form.stale': { ko: '이미 처리된 결재예요', en: 'This request has already been handled', ja: 'この決裁はすでに処理されています', zh: '此审批已被处理' },

  // 고쳐 달라고 보낸 뒤
  'approvalDetail.done.title': { ko: '고쳐 달라고 전했어요', en: 'Change request sent', ja: '修正を依頼しました', zh: '已转达修改要求' },
  'approvalDetail.done.desc': { ko: '{name}에게 고칠 점을 전했어요. 고쳐서 다시 올리면 처리 대기에 다시 나와요.', en: 'Your notes were sent to {name}. Once revised, it will show up again in your to-do list.', ja: '{name}に修正点を伝えました。直して再提出されると、また処理待ちに表示されます。', zh: '已把修改意见转达给 {name}。修改后重新提交时会再次出现在待处理中。' },
  'approvalDetail.done.badge': { ko: '고쳐 달라고 함', en: 'Changes requested', ja: '修正依頼済み', zh: '已要求修改' },
  'approvalDetail.hist.revised': { ko: '고쳐 달라고 요청', en: 'Asked for changes', ja: '修正を依頼', zh: '要求修改' },
} satisfies Record<string, Entry>
