import type { Entry } from './index.ts'

/** 비개발자 UX 개선 D·C5 (12-09) — uxdTools */
export default {
  'trust.ask': { ko: '매번 물어보기', en: 'Ask every time', ja: '毎回確認する', zh: '每次都问' },
  'trust.ask.desc': { ko: '파일을 고치거나 검색할 때도 먼저 물어봐요', en: 'Asks first, even for editing files or searching', ja: 'ファイルの修正や検索でも先に確認します', zh: '修改文件或搜索时也会先问' },
  'trust.normal': { ko: '보통', en: 'Normal', ja: 'ふつう', zh: '普通' },
  'trust.normal.desc': { ko: '파일·검색은 알아서, 프로그램 실행은 물어봐요', en: 'Handles files and searches; asks before running programs', ja: 'ファイル・検索は自分で、プログラムの実行は確認します', zh: '文件和搜索自行处理，运行程序前会问' },
  'trust.free': { ko: '많이 맡기기', en: 'Hand over a lot', ja: 'たくさん任せる', zh: '多交给员工' },
  'trust.free.desc': { ko: '지우기·설치·돈·외부로 보내기, 처음 보는 프로그램만 물어봐요', en: 'Asks only before deleting, installing, spending, sending outside, or running unfamiliar programs', ja: '削除・インストール・お金・外部への送信、見慣れないプログラムだけ確認します', zh: '只在删除、安装、花钱、对外发送或运行陌生程序时询问' },
  'trust.recommended': { ko: '추천', en: 'Recommended', ja: 'おすすめ', zh: '推荐' },
  'trust.now': { ko: '지금은 {facts}', en: 'Right now: {facts}', ja: '今は {facts}', zh: '目前：{facts}' },
  'trust.row.edit': { ko: '파일 고치기', en: 'Editing files', ja: 'ファイルの修正', zh: '修改文件' },
  'trust.row.web': { ko: '검색', en: 'Searching', ja: '検索', zh: '搜索' },
  'trust.row.shell': { ko: '프로그램 실행', en: 'Running programs', ja: 'プログラムの実行', zh: '运行程序' },
  'trust.level.auto': { ko: '알아서', en: 'on its own', ja: '自分で', zh: '自行处理' },
  'trust.level.ask': { ko: '물어보기', en: 'asks', ja: '確認', zh: '会问' },
  'trust.level.block': { ko: '막음', en: 'blocked', ja: '禁止', zh: '禁止' },
  'trust.saved': { ko: '맡기는 정도를 바꿨어요', en: 'Changed how much is handed over', ja: '任せる範囲を変えました', zh: '已更改委托程度' },
  'trust.savedDesc': { ko: '{name} · {level} — 지금 하는 일이 끝나면 바뀌어요', en: '{name} · {level} — applies after the current work', ja: '{name} · {level} — 今の仕事が終わったら変わります', zh: '{name} · {level} — 当前工作完成后生效' },
  'trust.saveFail': { ko: '바꾸지 못했어요', en: 'Couldn’t change it', ja: '変更できませんでした', zh: '未能更改' },
  'trust.custom': { ko: '직접 정함', en: 'Custom', ja: '個別設定', zh: '自定义' },
  'trust.advNote': { ko: '이름·모습·팀·도구 — 나머지는 앱이 알아서 정해요', en: 'Name, look, team, tools — the app handles the rest', ja: '名前・見た目・チーム・道具 — 残りはアプリにおまかせ', zh: '名字、形象、团队、工具 — 其余由应用自动决定' },
  'trust.title': { ko: '어디까지 맡길까요?', en: 'How much do you want to hand over?', ja: 'どこまで任せますか？', zh: '交给员工做到什么程度？' },
} satisfies Record<string, Entry>
