import type { Entry } from './index.ts'

/** 아티팩트 카드·크게 보기 창 */
export default {
  'artifact.link.confirm': { ko: '결과물 안의 링크를 열까요?', en: 'Open the link in this result?', ja: '成果物内のリンクを開きますか？', zh: '要打开结果物中的链接吗？' },
  'artifact.link.open': { ko: '브라우저에서 열기', en: 'Open in browser', ja: 'ブラウザで開く', zh: '在浏览器中打开' },
  'artifact.link.cancel': { ko: '취소', en: 'Cancel', ja: 'キャンセル', zh: '取消' },
  'artifact.actionFailed': {
    ko: '처리하지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요. 계속되면 \'피드백 보내기\'로 알려 주세요.',
    en: 'That didn’t work. Check your internet connection, then try again. If it keeps happening, let us know with “Send feedback”.',
    ja: '処理できませんでした。 インターネット接続を確認してから、もう一度お試しください。 続く場合は「フィードバックを送る」でお知らせください。',
    zh: '操作失败。 请检查网络连接后再试。 如果仍然失败，请通过“发送反馈”告诉我们。',
  },
  'artifact.kind.html': { ko: 'HTML', en: 'HTML', ja: 'HTML', zh: 'HTML' },
  'artifact.kind.md': { ko: '문서', en: 'Document', ja: '文書', zh: '文档' },
  'artifact.open': { ko: '열기', en: 'Open', ja: '開く', zh: '打开' },
  'artifact.preview': { ko: '보기', en: 'View', ja: '見る', zh: '查看' },
  'artifact.view': {
    ko: '보기 방식',
    en: 'View',
    ja: '表示方法',
    zh: '查看方式',
  },
  'artifact.tab.live': {
    ko: '실제 화면',
    en: 'Preview',
    ja: '実際の画面',
    zh: '实际画面',
  },
  'artifact.tab.source': { ko: '원본 파일', en: 'Source file', ja: '元のファイル', zh: '源文件' },
  'artifact.version': { ko: '판', en: 'Version', ja: '版', zh: '版本' },
  // 판 고르기 한 줄 — date는 오늘이면 시각만, 아니면 날짜+시각 (work/parts clockLabel)
  'artifact.versionOption': {
    ko: '{version}번째 판 · {date}',
    en: 'Version {version} · {date}',
    ja: '第{version}版 · {date}',
    zh: '第 {version} 版 · {date}',
  },
  'artifact.openExternal': {
    ko: '브라우저로 열기',
    en: 'Open in browser',
    ja: 'ブラウザで開く',
    zh: '在浏览器中打开',
  },
  'artifact.reveal': {
    ko: '파일 위치 열기',
    en: 'Show file location',
    ja: 'ファイルの場所を開く',
    zh: '打开文件位置',
  },
  // 불러오는 중 뒤에 붙는 말 — name은 결과물이 있는 원격 PC 이름
  'artifact.loadingFrom': { ko: '{name}에서 받는 중이에요', en: 'Getting it from {name}', ja: '{name}から受け取っています', zh: '正在从 {name} 获取' },
  'artifact.connectionStatus': { ko: '연결 상태 보기', en: 'See connection status', ja: '接続状態を見る', zh: '查看连接状态' },
  'artifact.deviceLink': { ko: '기기 연결', en: 'Device connection', ja: '機器の接続', zh: '设备连接' },
  'artifact.reportBody': { ko: '보고 본문', en: 'Report', ja: '報告の本文', zh: '报告正文' },
  // 결과물 상세 사실 칸: 결과물이 있는 기기
  'artifact.where': { ko: '있는 곳', en: 'Location', ja: '保存場所', zh: '所在位置' },
  'artifact.missing': {
    ko: '이 버전을 찾지 못했어요. 파일이 지워졌을 수 있어요.',
    en: 'Could not find this version. The file may have been deleted.',
    ja: 'このバージョンが見つかりませんでした。ファイルが削除された可能性があります。',
    zh: '找不到此版本，文件可能已被删除。',
  },
  /** 화면을 그리다 난 오류 (받지 못한 것과 구분 — 인터넷과 상관없다) */
  'loadError.render': {
    ko: '화면을 보여 주는 중에 문제가 생겼어요. 다시 시도해 주세요. 계속되면 \'피드백 보내기\'로 알려 주세요.',
    en: 'Something went wrong while showing this screen. Try again. If it keeps happening, let us know with “Send feedback”.',
    ja: '画面の表示中に問題が発生しました。もう一度お試しください。続く場合は「フィードバックを送る」でお知らせください。',
    zh: '显示此画面时出了问题。请重试。如果仍然出现，请通过“发送反馈”告诉我们。',
  },
  'artifact.error': {
    ko: '열지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.',
    en: 'Could not open it. Check your internet connection, then try again.',
    ja: '開けませんでした。 インターネット接続を確認してから、もう一度お試しください。',
    zh: '无法打开。 请检查网络连接后再试。',
  },
  'artifact.download': {
    ko: '내려받기',
    en: 'Download',
    ja: 'ダウンロード',
    zh: '下载',
  },
  'artifact.tooBig': {
    ko: '파일이 5MB보다 커서 미리 볼 수 없어요. 그 PC 앱에서 열어 주세요.',
    en: 'This file is over 5 MB, so it cannot be previewed. Open it in that PC’s app.',
    ja: 'ファイルが 5MB を超えるためプレビューできません。その PC のアプリで開いてください。',
    zh: '文件超过 5MB，无法预览。请在那台电脑的应用中打开。',
  },
  'artifact.downloadTooBig': {
    ko: '파일이 5MB보다 커서 내려받을 수 없어요. 그 PC 앱에서 열어 주세요.',
    en: 'This file is over 5 MB, so it cannot be downloaded. Open it in that PC’s app.',
    ja: 'ファイルが 5MB を超えるためダウンロードできません。その PC のアプリで開いてください。',
    zh: '文件超过 5MB，无法下载。请在那台电脑的应用中打开。',
  },
  'artifact.downloadFailed': {
    ko: '내려받지 못했어요. 파일이 지워졌거나 연결이 끊겼거나, 그 PC 앱이 옛 버전(1.4.5 미만)일 수 있어요.',
    en: 'Could not download it. The file may be gone, the connection lost, or that PC’s app older than 1.4.5.',
    ja: 'ダウンロードできませんでした。ファイルの削除、接続切れ、またはその PC のアプリが 1.4.5 より古い可能性があります。',
    zh: '无法下载，文件可能已被删除、连接已断开，或那台电脑的应用低于 1.4.5。',
  },
  'artifact.gone': {
    ko: '이 결과물은 이미 없어졌어요. 그 PC에서 지워졌을 수 있어요.',
    en: 'This result no longer exists. It may have been deleted on that PC.',
    ja: 'この結果物はすでにありません。その PC で削除された可能性があります。',
    zh: '此结果物已不存在，可能已在那台电脑上被删除。',
  },
  'artifact.downloadOffline': {
    ko: '그 PC와 연결이 끊겨서 내려받지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
    en: 'The connection to that PC was lost, so it could not be downloaded. Check the connection and try again.',
    ja: 'その PC との接続が切れたためダウンロードできませんでした。接続を確認してもう一度お試しください。',
    zh: '与那台电脑的连接已断开，无法下载。请检查连接后重试。',
  },
  'artifact.link.warn': { ko: '기본 브라우저에서 열려요. 모르는 주소면 열지 마세요.', en: 'It opens in your default browser. Don’t open it if you don’t know the address.', ja: '既定のブラウザで開きます。知らないアドレスなら開かないでください。', zh: '会在默认浏览器中打开。如果不认识这个地址，请不要打开。' },
} satisfies Record<string, Entry>
