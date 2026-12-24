import type { Entry } from './index.ts'

/** 비개발자 UX 개선 D·C5 (12-09) — uxdManual: D5 매뉴얼 편집 · D6 빠른 대화 시작 창 */
export default {
  // ── D5 매뉴얼 편집
  'uxd.manual.moreTag': { ko: '고급 · 안 건드려도 돼요', en: "Advanced · fine to leave as is", ja: '詳細設定 · 触らなくて大丈夫', zh: '高级 · 不改也没关系' },
  'uxd.manual.nameKoreanNote': {
    ko: '한글 이름은 파일 이름으로 못 써요. 저장할 때 영문 이름(예: manual-a1b2c3)으로 자동으로 정해요.',
    en: "Non-English letters can't be used in file names. A name in English letters (e.g. manual-a1b2c3) is set automatically when saving.",
    ja: '英字以外はファイル名に使えません。保存時に英字の名前(例: manual-a1b2c3)を自動で付けます。',
    zh: '文件名不能使用非英文字符。保存时会自动改为英文名称(例如 manual-a1b2c3)。',
  },
  'uxd.manual.example.fill': { ko: '예시로 채우기', en: 'Fill with an example', ja: '例で埋める', zh: '用示例填写' },
  'uxd.manual.example.note': {
    ko: '어떻게 쓸지 막막하면 예시를 채워 보고 내 일에 맞게 고쳐 써도 돼요.',
    en: "Not sure what to write? Fill in an example and adjust it to your work.",
    ja: '何を書けばいいか迷ったら、例を入れて自分の仕事に合わせて直しても大丈夫です。',
    zh: '不知道怎么写时,可以先填入示例,再按自己的工作修改。',
  },
  'uxd.manual.example.askTitle': { ko: '지금 쓴 내용을 예시로 바꿀까요?', en: 'Replace what you wrote with the example?', ja: '今の内容を例に置き換えますか?', zh: '要用示例替换当前内容吗?' },
  'uxd.manual.example.askDesc': {
    ko: '지금 적은 절차·단계는 지워지고 예시로 채워져요. 이름과 언제 쓰나요는 그대로예요.',
    en: 'The steps you wrote will be replaced by the example. The name and "when to use" stay as they are.',
    ja: '今書いた手順・ステップは消えて、例に置き換わります。名前と「いつ使うか」はそのままです。',
    zh: '当前填写的流程/步骤会被示例替换。名称和"何时使用"保持不变。',
  },
  'uxd.manual.example.askOk': { ko: '예시로 바꾸기', en: 'Replace with example', ja: '例に置き換える', zh: '替换为示例' },
  'uxd.manual.loops.n': { ko: '{n}번', en: '{n} times', ja: '{n}回', zh: '{n}次' },

  // ── D6 빠른 대화 시작 창
  'uxd.quick.folderDesc': {
    ko: '폴더를 고르면 AI가 그 안의 파일을 읽을 수 있어요. 안 골라도 괜찮아요.',
    en: "If you choose a folder, the AI can read the files in it. It's fine to skip this.",
    ja: 'フォルダーを選ぶと、AIがその中のファイルを読めます。選ばなくても大丈夫です。',
    zh: '选择文件夹后,AI 可以读取其中的文件。不选也没关系。',
  },
} satisfies Record<string, Entry>
