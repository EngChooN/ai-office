import type { Entry } from './index.ts'

// 워크스페이스(내 PC 여러 대 오가며 보기): 상단 PC 전환·원격 창 띠·연결한 PC 관리
export default {
  'workspace.switcher.label': { ko: 'PC 바꾸기', en: 'Switch PC', ja: 'PC を切り替え', zh: '切换电脑' },
  'workspace.self': { ko: '이 PC', en: 'This PC', ja: 'この PC', zh: '这台电脑' },
  'workspace.add': { ko: 'PC 추가', en: 'Add PC', ja: 'PC を追加', zh: '添加电脑' },
  'workspace.manage': { ko: '연결한 PC 관리', en: 'Manage connected PCs', ja: '接続した PC を管理', zh: '管理已连接的电脑' },
  'workspace.remote.pcOnly': {
    ko: '폴더와 파일은 그 PC에서 직접 골라 주세요',
    en: 'Please choose folders and files on that PC itself',
    ja: 'フォルダとファイルはその PC で直接選んでください',
    zh: '请在那台电脑上直接选择文件夹和文件',
  },
  'workspace.remote.saved': {
    ko: '지금 쓰는 PC의 다운로드 폴더에 저장했어요',
    en: 'Saved to the Downloads folder on the PC you’re using now',
    ja: '今お使いの PC のダウンロードフォルダに保存しました',
    zh: '已保存到您当前使用的电脑的下载文件夹',
  },

  // ── 원격 화면 안내 (휴대폰·다른 PC 공통): 이유 + 대신 할 일 한 줄 ──
  'remote.pcOnly.generic': {
    ko: '이 기능은 PC의 파일·프로그램을 직접 다루는 일이라 원격 화면에서는 쓸 수 없어요. 그 PC 앞에서 해 주세요.',
    en: 'This works directly with the PC’s files and programs, so it is not available on a remote screen. Please do it at that PC.',
    ja: 'この機能は PC のファイルやプログラムを直接扱うため、リモート画面では使えません。その PC の前で行ってください。',
    zh: '此功能需要直接操作电脑里的文件和程序，远程画面无法使用。请在那台电脑前操作。',
  },
  'remote.pcOnly.terminal': {
    ko: '터미널은 PC 화면을 직접 띄우는 기능이라 원격 화면에서는 못 열어요. 그 PC 앞에서 열어 주세요.',
    en: 'The terminal opens a window on the PC itself, so it cannot be opened from a remote screen. Please open it at that PC.',
    ja: 'ターミナルは PC の画面に直接開くため、リモート画面からは開けません。その PC の前で開いてください。',
    zh: '终端会在电脑屏幕上直接打开，远程画面无法打开。请在那台电脑前打开。',
  },
  'remote.pcOnly.codexLogin': {
    ko: 'Codex 로그인은 그 PC의 브라우저에서 이어져서 원격 화면에서는 못 해요. PC의 AI Office 설정에서 연결해 주세요.',
    en: 'Codex sign-in continues in that PC’s browser, so it cannot be done on a remote screen. Connect it in AI Office settings on the PC.',
    ja: 'Codex のログインはその PC のブラウザで続くため、リモート画面では行えません。PC の AI Office 設定で接続してください。',
    zh: 'Codex 登录需要在那台电脑的浏览器中继续，远程画面无法完成。请在电脑的 AI Office 设置中连接。',
  },
  'remote.pcOnly.claudeLogin': {
    ko: 'Claude 로그인은 그 PC의 브라우저에서 이어져서 원격 화면에서는 못 해요. PC의 AI Office 첫 실행 안내를 따라 주세요.',
    en: 'Claude sign-in continues in that PC’s browser, so it cannot be done on a remote screen. Follow the first-run guide of AI Office on the PC.',
    ja: 'Claude のログインはその PC のブラウザで続くため、リモート画面では行えません。PC の AI Office の初回案内に従ってください。',
    zh: 'Claude 登录需要在那台电脑的浏览器中继续，远程画面无法完成。请按电脑上 AI Office 的首次运行指引操作。',
  },
  'remote.pcOnly.qr': {
    ko: '연결 QR은 안전을 위해 PC 화면에서만 보여 줘요. 그 PC 앞에서 확인해 주세요.',
    en: 'For safety, the connection QR is shown only on the PC screen. Please check it at that PC.',
    ja: '安全のため、接続 QR は PC の画面にだけ表示されます。その PC の前でご確認ください。',
    zh: '为了安全，连接二维码只在电脑屏幕上显示。请在那台电脑前查看。',
  },
  'remote.saved': {
    ko: '다운로드 폴더에 저장했어요.',
    en: 'Saved to the Downloads folder.',
    ja: 'ダウンロードフォルダに保存しました。',
    zh: '已保存到下载文件夹。',
  },

  'workspace.status.connecting': { ko: '연결하는 중', en: 'Connecting', ja: '接続中', zh: '正在连接' },
  'workspace.status.ready': { ko: '연결됨', en: 'Connected', ja: '接続済み', zh: '已连接' },
  'workspace.status.reconnecting': { ko: '다시 연결하는 중', en: 'Reconnecting', ja: '再接続中', zh: '正在重新连接' },
  'workspace.status.offline': { ko: '꺼져 있거나 연결이 끊겼어요', en: 'Off or disconnected', ja: '電源オフか接続が切れています', zh: '已关机或连接断开' },
  'workspace.status.grantNone': { ko: '아직 허락을 요청하지 않았어요', en: "You haven't asked for access yet", ja: 'まだ許可を依頼していません', zh: '尚未请求许可' },
  'workspace.status.grantPending': { ko: '그 PC에서 허락해 주세요', en: 'Allow it on that PC', ja: 'その PC で許可してください', zh: '请在那台电脑上允许' },
  'workspace.status.grantDenied': { ko: '그 PC에서 거절했어요', en: 'That PC declined', ja: 'その PC で拒否されました', zh: '那台电脑拒绝了' },
  'workspace.status.peerOutdated': { ko: '그 PC를 업데이트해 주세요', en: 'Please update that PC', ja: 'その PC をアップデートしてください', zh: '请更新那台电脑' },
  'workspace.status.selfOutdated': { ko: '이 PC를 업데이트해 주세요', en: 'Please update this PC', ja: 'この PC をアップデートしてください', zh: '请更新这台电脑' },
  'workspace.status.unpaired': { ko: '다시 연결해 주세요', en: 'Please connect again', ja: 'もう一度接続してください', zh: '请重新连接' },
  'workspace.status.peerFull': {
    ko: '그 PC에 연결된 기기가 꽉 찼어요. 그 PC의 연결된 기기에서 하나를 끊어 주세요',
    en: 'That PC has too many devices. Disconnect one under its connected devices',
    ja: 'その PC の接続機器がいっぱいです。その PC の接続機器から一つ切断してください',
    zh: '那台电脑连接的设备已满。请在那台电脑的已连接设备中断开一个',
  },

  'workspace.grant.ask': { ko: '허락 요청', en: 'Ask for access', ja: '許可を依頼', zh: '请求许可' },
  'workspace.grant.retry': { ko: '다시 요청', en: 'Ask again', ja: 'もう一度依頼', zh: '再次请求' },
  'workspace.grant.sent': { ko: '그 PC에 다시 물어봤어요', en: 'Asked that PC again', ja: 'その PC にもう一度確認しました', zh: '已再次询问那台电脑' },

  // 다른 PC 창 맨 위 아일랜드 (52절 A안, features/PcIsland)
  'workspace.island.offline': { ko: '연결 끊김', en: 'Disconnected', ja: '接続切れ', zh: '连接已断开' },
  'workspace.island.offlineHint': {
    ko: '연결이 끊겼어요. 다시 연결되면 저절로 이어져요. 그동안 보내기와 결재는 막혀 있어요',
    en: "Disconnected. It will pick up again on its own. Sending and approvals are paused until then",
    ja: '接続が切れました。再接続すると自動で続きます。その間は送信と決裁ができません',
    zh: '连接已断开。重新连接后会自动继续。在此期间无法发送和审批',
  },
  'workspace.island.back': { ko: '이 PC로', en: 'This PC', ja: 'この PC へ', zh: '回到本机' },
  'workspace.island.goHome': { ko: '이 PC로 돌아가기', en: 'Back to this PC', ja: 'この PC に戻る', zh: '回到这台电脑' },

  'workspace.error.full': { ko: '연결한 PC가 꽉 찼어요', en: 'Too many PCs connected', ja: '接続した PC がいっぱいです', zh: '已连接的电脑已满' },
  'workspace.error.duplicate': { ko: '이미 목록에 있는 PC예요', en: 'That PC is already in the list', ja: 'すでにリストにある PC です', zh: '这台电脑已在列表中' },
  'workspace.error.unknown_peer': { ko: '그 PC와 연결된 기록을 찾지 못했어요. 다시 연결해 주세요', en: "Couldn't find that PC's connection. Please connect again", ja: 'その PC との接続記録が見つかりません。もう一度接続してください', zh: '找不到与那台电脑的连接记录。请重新连接' },

  'workspace.field.name': { ko: '이름', en: 'Name', ja: '名前', zh: '名称' },
  'workspace.field.color': { ko: '색', en: 'Color', ja: '色', zh: '颜色' },
  'workspace.color.teal': { ko: '청록', en: 'Teal', ja: 'ティール', zh: '青绿' },
  'workspace.color.orange': { ko: '주황', en: 'Orange', ja: 'オレンジ', zh: '橙色' },
  'workspace.color.blue': { ko: '파랑', en: 'Blue', ja: '青', zh: '蓝色' },

  'workspace.manage.open': { ko: '열기', en: 'Open', ja: '開く', zh: '打开' },
  'workspace.manage.edit': { ko: '이름·색 바꾸기', en: 'Rename / color', ja: '名前・色を変更', zh: '改名称/颜色' },
  'workspace.manage.save': { ko: '저장', en: 'Save', ja: '保存', zh: '保存' },
} satisfies Record<string, Entry>
