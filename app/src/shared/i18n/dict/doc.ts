import type { Entry } from './index.ts'

/** 문서(워드·엑셀·PPT) 간단 미리보기 문구 */
export default {
  'doc.kind.docx': { ko: '워드', en: 'Word', ja: 'Word', zh: 'Word' },
  'doc.kind.xlsx': { ko: '엑셀', en: 'Excel', ja: 'Excel', zh: 'Excel' },
  'doc.kind.pptx': { ko: 'PPT', en: 'PowerPoint', ja: 'PowerPoint', zh: 'PowerPoint' },
  'doc.kind.pdf': { ko: 'PDF', en: 'PDF', ja: 'PDF', zh: 'PDF' },
  'doc.fail.notFound': {
    ko: '파일을 찾을 수 없어요. 직원에게 다시 만들어 달라고 할까요?',
    en: 'We can’t find the file. Want to ask the employee to make it again?',
    ja: 'ファイルが見つかりません。 スタッフに作り直してもらいますか？',
    zh: '找不到该文件。 要让员工重新做一份吗？',
  },
  'doc.fail.encrypted': {
    ko: '암호가 걸려 있어 미리볼 수 없어요.',
    en: 'This file is password-protected, so it can’t be previewed.',
    ja: 'パスワードが設定されているため、プレビューできません。',
    zh: '该文件设有密码，无法预览。',
  },
  'doc.fail.tooLarge': {
    ko: '파일이 너무 커서 미리볼 수 없어요. 열기나 내려받기를 눌러 주세요.',
    en: 'This file is too large to preview. Use Open or Download instead.',
    ja: 'ファイルが大きすぎてプレビューできません。 「開く」か「ダウンロード」をお使いください。',
    zh: '文件太大，无法预览。 请使用“打开”或“下载”。',
  },
  'doc.fail.broken': {
    ko: '미리볼 수 없는 파일이에요. 열기나 내려받기를 눌러 주세요.',
    en: 'This file can’t be previewed. Use Open or Download instead.',
    ja: 'このファイルはプレビューできません。 「開く」か「ダウンロード」をお使いください。',
    zh: '无法预览该文件。 请使用“打开”或“下载”。',
  },
  // 폰(원격 화면)엔 [열기]가 없다 — [내려받기]만 안내
  'doc.fail.tooLargePhone': {
    ko: '파일이 너무 커서 미리볼 수 없어요. [내려받기]한 뒤 문서 앱에서 열어 주세요.',
    en: 'This file is too large to preview. Tap [Download] and open it in a document app.',
    ja: 'ファイルが大きすぎてプレビューできません。 ［ダウンロード］して文書アプリで開いてください。',
    zh: '文件太大，无法预览。 请点击［下载］后用文档应用查看。',
  },
  'doc.fail.brokenPhone': {
    ko: '미리볼 수 없는 파일이에요. [내려받기]한 뒤 문서 앱에서 열어 주세요.',
    en: 'This file can’t be previewed. Tap [Download] and open it in a document app.',
    ja: 'このファイルはプレビューできません。 ［ダウンロード］して文書アプリで開いてください。',
    zh: '无法预览该文件。 请点击［下载］后用文档应用查看。',
  },
  'doc.notice': {
    ko: '미리보기는 간단히 보여 드려요. 정확한 모양은 [열기]로 확인하세요.',
    en: 'This is a simple preview. Use [Open] to see the exact layout.',
    ja: 'プレビューは簡易表示です。 正確なレイアウトは［開く］でご確認ください。',
    zh: '预览仅为简易显示。 请点击［打开］查看准确样式。',
  },
  // 폰(원격 화면)엔 [열기]가 없다 — [내려받기] 뒤 문서 앱으로
  'doc.noticePhone': {
    ko: '미리보기는 간단히 보여 드려요. 정확한 모양은 [내려받기]한 뒤 문서 앱에서 확인하세요.',
    en: 'This is a simple preview. Tap [Download] and open it in a document app to see the exact layout.',
    ja: 'プレビューは簡易表示です。 正確なレイアウトは［ダウンロード］して文書アプリでご確認ください。',
    zh: '预览仅为简易显示。 请点击［下载］后用文档应用查看准确样式。',
  },
  'doc.truncated': {
    ko: '앞부분만 보여 드려요.',
    en: 'Showing only the beginning.',
    ja: '最初の部分のみ表示しています。',
    zh: '仅显示开头部分。',
  },
} satisfies Record<string, Entry>
