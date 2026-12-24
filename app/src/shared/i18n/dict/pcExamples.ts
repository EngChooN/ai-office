import type { Entry } from './index.ts'

// 시안 12개 7번 — 오늘의 업무 '첫 일 맡기기' 예시를 누르면 채워지는 글과 '초안만 작성' 표시
export default {
  'today.try.fill1': { ko: '금요일 하루 쉽니다. 고객에게 보여 줄 안내문을 세 줄로 써 주세요', en: "We're closed this Friday. Write a three-line notice for customers", ja: '金曜日は1日お休みです。お客様向けのお知らせを3行で書いてください', zh: '本周五休息一天。请写一段给客户看的三行通知' },
  'today.try.fill2': { ko: '금요일 휴무 메일 제목 세 개를 써 주세요', en: 'Write three subject lines for the Friday holiday email', ja: '金曜日の休業メールの件名を3つ書いてください', zh: '请写三个周五休息日邮件的标题' },
  'today.try.fill3': { ko: '아래 휴무 안내문을 세 줄로 줄여 주세요', en: 'Shorten the holiday notice below to three lines', ja: '下の休業のお知らせを3行に縮めてください', zh: '请把下面的休息日通知精简成三行' },
  'today.try.draftOnly': { ko: '초안만 작성', en: 'Draft only', ja: '下書きのみ', zh: '仅起草' },
  'today.try.draftOnlyNote': { ko: '보내거나 올리지 않아요. 맡기기를 눌러야 시작해요', en: "Nothing is sent or posted. It starts only when you hand it off", ja: '送信や投稿はしません。任せるを押すと始まります', zh: '不会发送或发布。点交办后才开始' },
} satisfies Record<string, Entry>
