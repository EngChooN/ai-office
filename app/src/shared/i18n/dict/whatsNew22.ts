import type { Entry } from './index.ts'

// 2.2 새 기능 안내 — 비서가 하나씩 보여 준다 (항목: renderer/lib/newsTour.ts)
export default {
  'wn22.label': { ko: '비서가 알려 주는 새 기능', en: "What's new, from your assistant", ja: '秘書が紹介する新機能', zh: '秘书介绍的新功能' },
  'wn22.ask': { ko: '대표님, 새로 할 수 있는 일이 생겼어요. {n}가지만 보여 드릴까요?', en: 'There are some new things you can do. Shall I show you just {n}?', ja: '代表、新しくできることが増えました。{n}つだけご紹介しましょうか？', zh: '老板，有新功能了。给您介绍{n}个，好吗？' },
  'wn22.show': { ko: '보여 줘', en: 'Show me', ja: '見せて', zh: '看看吧' },
  'wn22.later': { ko: '나중에', en: 'Later', ja: 'あとで', zh: '以后再说' },
  'wn22.next': { ko: '다음', en: 'Next', ja: '次へ', zh: '下一个' },
  'wn22.end': { ko: '끝', en: 'Done', ja: '終わり', zh: '结束' },
  'wn22.stop': { ko: '그만 보기', en: 'Stop here', ja: 'ここでやめる', zh: '不看了' },
  'wn22.rest': { ko: '나머지는 ‘업데이트 소식’에 있어요.', en: 'The rest is in “What’s new”.', ja: '残りは「アップデート情報」にあります。', zh: '其余内容在“更新动态”里。' },
  'wn22.again': { ko: '2.2 새 기능 다시 보기', en: 'See what’s new in 2.2 again', ja: '2.2の新機能をもう一度見る', zh: '再看一次 2.2 新功能' },

  'wn22.say.title': { ko: '말로 적으면 제가 준비해요', en: 'Just tell me, and I’ll set it up', ja: '言葉で書けば、私が準備します', zh: '您写一句话，我来准备' },
  'wn22.say.desc': { ko: '“인스타 홍보를 맡기고 싶어요”처럼 적으면 필요한 직원까지 준비해 드려요.', en: 'Write something like “I want help with Instagram” and I’ll prepare the staff you need.', ja: '「インスタの宣伝を任せたい」のように書くと、必要なスタッフまで準備します。', zh: '比如写“想找人做 Instagram 宣传”，我会连需要的员工一起准备好。' },
  'wn22.say.go': { ko: '해 보기', en: 'Try it', ja: '試してみる', zh: '试一试' },
  'wn22.care.title': { ko: '제가 먼저 챙겨 드려요', en: 'I’ll look after things first', ja: '私が先に気を配ります', zh: '我会主动帮您照看' },
  'wn22.care.desc': { ko: '자주 시키는 일은 앞으로 맡길지 여쭤보고, 연결 문제로 멈춘 일은 다시 시작해 둬요.', en: 'I’ll offer to take over work you often ask for, and restart work that stopped because of a connection problem.', ja: 'よく頼む仕事はこれから任せるか伺い、接続の問題で止まった仕事は再開しておきます。', zh: '常安排的工作，我会问您以后要不要交给我；因连接问题停下的工作，我会重新开始。' },
  'wn22.care.go': { ko: '비서 화면 보기', en: 'Open assistant', ja: '秘書の画面を見る', zh: '打开秘书页面' },
  'wn22.mood.title': { ko: '직원마다 성격이 생겼어요', en: 'Every staff member has a personality', ja: 'スタッフそれぞれに性格ができました', zh: '每位员工都有了性格' },
  'wn22.mood.desc': { ko: '쉬는 직원들이 서로 이야기를 나눠요. 말풍선을 누르면 무슨 이야기인지 볼 수 있어요.', en: 'Staff chat with each other on their breaks. Click a speech bubble to see what they’re saying.', ja: '休憩中のスタッフ同士がおしゃべりします。吹き出しを押すと話の内容が見られます。', zh: '休息的员工会互相聊天。点一下对话气泡，就能看到他们在聊什么。' },
  'wn22.mood.go': { ko: '보러 가기', en: 'Go see', ja: '見に行く', zh: '去看看' },
  'wn22.stage.title': { ko: '데모데이 발표장이 생겼어요', en: 'Demo Day has a real stage', ja: 'デモデーの発表会場ができました', zh: '演示日有了发布会场' },
  'wn22.stage.desc': { ko: '직원들이 끝낸 일을 무대에서 발표해요. 회사가 커지면 발표장도 커져요.', en: 'Staff present finished work on stage. The venue grows as your company grows.', ja: 'スタッフが終えた仕事をステージで発表します。会社が大きくなると会場も大きくなります。', zh: '员工会在舞台上展示完成的工作。公司越大，会场也越大。' },
  'wn22.stage.go': { ko: '데모데이 열기', en: 'Hold demo day', ja: 'デモデーを開く', zh: '举行演示日' },
} satisfies Record<string, Entry>
