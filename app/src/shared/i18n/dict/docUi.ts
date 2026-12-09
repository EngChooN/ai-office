import type { Entry } from './index.ts'

// 문서로 받기 화면 글자 (종류 이름·미리보기 실패·간단 보기 안내는 doc.* — 백엔드). 업무 카드 파일 줄·미리보기 창
export default {
  'docUi.made': { ko: '문서 {n}개를 만들었어요', en: '{n} document(s) made', ja: '文書を{n}件作りました', zh: '制作了 {n} 个文档' },
  'docUi.inputs': { ko: '지시에 붙인 문서 {n}개', en: '{n} document(s) attached to the request', ja: '指示に添付した文書 {n}件', zh: '指示中附带的文档 {n} 个' },
  'docUi.preview': { ko: '미리보기', en: 'Preview', ja: 'プレビュー', zh: '预览' },
  'docUi.open': { ko: '열기', en: 'Open', ja: '開く', zh: '打开' },
  'docUi.download': { ko: '내려받기', en: 'Download', ja: 'ダウンロード', zh: '下载' },
  'docUi.openNote': {
    ko: '열기를 누르면 이 컴퓨터의 워드·엑셀·파워포인트로 열려요.',
    en: 'Open uses Word, Excel or PowerPoint on this computer.',
    ja: '開くを押すと、このパソコンのWord・Excel・PowerPointで開きます。',
    zh: '点打开会用这台电脑上的Word、Excel、PowerPoint打开。',
  },
  'docUi.phoneNote': {
    ko: '내려받은 파일은 이 기기의 문서 앱으로 열 수 있어요. 열 앱이 없으면 컴퓨터에서 열어 보세요.',
    en: "Downloaded files open in this device's document app. If there's none, open it on your computer.",
    ja: 'ダウンロードしたファイルはこの端末の文書アプリで開けます。アプリがなければパソコンで開いてください。',
    zh: '下载的文件可以用本机的文档应用打开。没有的话请在电脑上打开。',
  },
  'docUi.saved': { ko: '저장했어요', en: 'Saved', ja: '保存しました', zh: '已保存' },
  'docUi.openFail': { ko: '열지 못했어요. 내려받기로 저장한 뒤 열어 보세요.', en: "Couldn't open it. Download it and open the saved file.", ja: '開けませんでした。ダウンロードしてから開いてください。', zh: '没能打开。请下载后再打开。' },
  'docUi.loading': { ko: '미리보기를 만드는 중…', en: 'Making the preview…', ja: 'プレビューを作成中…', zh: '正在生成预览…' },
  'docUi.fixRequest': { ko: '고칠 점이 있으면 이 파일 수정 요청을 보내세요', en: 'Need changes? Send a fix request for this file', ja: '直したい点があれば、このファイルの修正依頼を送りましょう', zh: '需要修改就发送这个文件的修改请求' },
  'docUi.fixButton': { ko: '수정 요청', en: 'Request changes', ja: '修正依頼', zh: '请求修改' },
  'docUi.close': { ko: '닫기', en: 'Close', ja: '閉じる', zh: '关闭' },
} satisfies Record<string, Entry>
