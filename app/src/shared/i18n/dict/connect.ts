import type { Entry } from './index.ts'

// 설정 › 다른 기기 연결 카드(상태·기기 목록·고급 설정·휴대폰 모두 끊기) · 연결 방식 문구 (연결 안내 창은 connectGuide.ts)
export default {
  // 연결 방식
  'connect.mode.lan': { ko: '같은 와이파이 안에서만', en: 'Same Wi-Fi only', ja: '同じWi-Fiの中だけ', zh: '仅限同一 Wi-Fi' },
  'connect.mode.lanDesc': { ko: '집·사무실 안에서만 써요. 따로 설치할 것이 없어요. 회사·카페 와이파이는 기기끼리 막혀 있을 수 있어요.', en: 'Use it only at home or in the office. Nothing to install. Company or café Wi-Fi may block devices from reaching each other.', ja: '家やオフィスの中だけで使います。インストールは不要です。会社やカフェのWi-Fiは機器どうしの通信が止められていることがあります。', zh: '只在家里或办公室使用，无需安装任何东西。公司或咖啡馆的 Wi-Fi 可能会阻止设备互连。' },
  'connect.mode.lanShort': { ko: '같은 와이파이 안에서만', en: 'Same Wi-Fi only', ja: '同じWi-Fiの中だけ', zh: '仅限同一 Wi-Fi' },
  'connect.mode.tailscale': { ko: '밖에서도 (추천)', en: 'Anywhere (recommended)', ja: '外でも（おすすめ）', zh: '在外面也能用（推荐）' },
  'connect.mode.tailscaleDesc': { ko: "내 기기끼리 잇는 무료 앱 'Tailscale'을 PC와 휴대폰에 깔아요.", en: "Install 'Tailscale', a free app that links your own devices, on your PC and phone.", ja: '自分の機器どうしをつなぐ無料アプリ「Tailscale」をPCとスマホに入れます。', zh: '在电脑和手机上安装连接自己设备的免费应用"Tailscale"。' },
  'connect.mode.tailscaleShort': { ko: '밖에서도 쓰기 (Tailscale)', en: 'Anywhere (Tailscale)', ja: '外でも使う（Tailscale）', zh: '在外面也能用（Tailscale）' },
  'connect.mode.router': { ko: '고급: 공유기를 직접 설정할게요', en: 'Advanced: I will set up my router', ja: '上級: ルーターを自分で設定する', zh: '高级：我自己设置路由器' },
  'connect.mode.routerDesc': { ko: '공유기 설정을 아는 분만 고르세요.', en: 'Choose this only if you know router settings.', ja: 'ルーターの設定がわかる方だけ選んでください。', zh: '仅限了解路由器设置的人选择。' },
  'connect.mode.routerShort': { ko: '공유기 직접 설정', en: 'Router set up manually', ja: 'ルーターを直接設定', zh: '手动设置路由器' },
  'connect.mode.changeConfirm': { ko: '방식을 바꾸면 지금 연결된 휴대폰이 끊겨요. 새 QR을 다시 찍어야 해요. 바꿀까요?', en: 'Changing the method disconnects your current phone. You will need to scan a new QR code. Change it?', ja: '方式を変えると、いまつながっているスマホが切れます。新しいQRを読み取り直す必要があります。変えますか？', zh: '更改方式会断开当前连接的手机，需要重新扫描新的二维码。要更改吗？' },
  'connect.change': { ko: '바꾸기', en: 'Change', ja: '変更', zh: '更改' },

  // ② 준비물 확인
  'connect.step2': { ko: '준비물 확인', en: 'Check what you need', ja: '準備の確認', zh: '检查准备事项' },

  // ③ 무엇을 연결할까요?
  'connect.safety': { ko: '연결한 기기는 이 PC의 AI Office를 모두 쓸 수 있어요(직원 추가·설정·결재 포함). 내 기기만 연결하세요.', en: 'A connected device can use everything in AI Office on this PC (including hiring, settings, and approvals). Connect only your own devices.', ja: 'つないだ機器はこのPCのAI Officeをすべて使えます（採用・設定・承認を含む）。自分の機器だけをつないでください。', zh: '已连接的设备可以使用本机 AI Office 的全部功能（包括雇用、设置、审批）。请只连接自己的设备。' },
  'connect.qr.waiting': { ko: '휴대폰을 기다리는 중…', en: 'Waiting for your phone…', ja: 'スマホを待っています…', zh: '正在等待手机…' },
  'connect.qr.oneTime': { ko: 'QR과 코드는 한 번 쓰면 사라져요. 사진으로 남기지 마세요.', en: 'The QR code and code disappear after one use. Do not save them as photos.', ja: 'QRとコードは一度使うと消えます。写真に残さないでください。', zh: '二维码和验证码使用一次后即失效。请勿拍照保存。' },

  // 평소 화면
  'connect.onLine': { ko: '연결 켜짐', en: 'Connection on', ja: '接続オン', zh: '连接已开启' },
  'connect.on.tailscale': { ko: '밖에서도 쓸 수 있어요', en: 'Works from anywhere', ja: '外でも使えます', zh: '在外面也能使用' },
  'connect.on.lan': { ko: '같은 와이파이에서 쓸 수 있어요', en: 'Works on the same Wi-Fi', ja: '同じWi-Fiで使えます', zh: '可在同一 Wi-Fi 下使用' },
  'connect.on.router': { ko: '공유기 설정으로 연결돼요', en: 'Connects through your router setup', ja: 'ルーター設定でつながります', zh: '通过路由器设置连接' },
  'connect.on.hint': { ko: '쓰지 않을 땐 꺼 두면 안전해요.', en: 'Turn it off when you are not using it to stay safe.', ja: '使わないときはオフにしておくと安全です。', zh: '不用时关闭更安全。' },
  'connect.off': { ko: '끄기', en: 'Turn off', ja: 'オフ', zh: '关闭' },
  'connect.offConfirm': { ko: '연결을 끌까요? 휴대폰과 다른 PC에서 이 사무실을 쓸 수 없게 돼요. 다시 켜면 그대로 이어져요.', en: 'Turn off the connection? Your phone and other PCs will not be able to use this office. Turning it back on picks up where you left off.', ja: '接続をオフにしますか？スマホや別のPCからこのオフィスを使えなくなります。オンに戻せばそのまま続きます。', zh: '要关闭连接吗？手机和其他电脑将无法使用此办公室。重新开启后会照常继续。' },
  'connect.offLine': { ko: '연결 꺼짐', en: 'Connection off', ja: '接続オフ', zh: '连接已关闭' },
  'connect.offLineDesc': { ko: '휴대폰과 다른 PC에서 쓸 수 없어요', en: 'Your phone and other PCs cannot use it', ja: 'スマホや別のPCから使えません', zh: '手机和其他电脑无法使用' },
  'connect.changePort': { ko: '연결 번호 바꾸기', en: 'Change port', ja: '接続番号を変更', zh: '更改端口' },
  'connect.turnOnShort': { ko: '켜기', en: 'Turn on', ja: 'オン', zh: '开启' },
  'connect.devices': { ko: '연결된 기기 {n}대', en: 'Connected devices: {n}', ja: '接続した機器 {n}台', zh: '已连接设备 {n} 台' },
  'connect.device.listFull': { ko: 'PC는 {n}대까지 목록에 둘 수 있어요. 다른 PC를 빼면 추가할 수 있어요.', en: 'Up to {n} PCs can be in the list. Remove one to add this PC.', ja: 'PCは{n}台まで一覧に追加できます。別のPCを外すと追加できます。', zh: '列表最多可放 {n} 台电脑。移除一台后即可添加。' },
  'connect.devices.none': { ko: "아직 연결된 기기가 없어요. '기기 추가'로 휴대폰이나 다른 PC를 연결해 보세요.", en: 'No devices yet. Use "Add device" to connect a phone or another PC.', ja: 'まだ接続した機器はありません。「機器を追加」でスマホや別のPCをつなぎましょう。', zh: '还没有已连接的设备。用“添加设备”连接手机或另一台电脑。' },
  'connect.mode.unsure': { ko: "모르겠으면 '밖에서도'를 고르세요. 나중에 설정 › 모두 보기 › 연결 방식에서 바꿀 수 있어요.", en: 'Not sure? Choose "Anywhere". You can change it later in Settings › Show all › Connection method.', ja: '迷ったら「外でも」を選んでください。あとで設定 › すべて表示 › 接続方式から変えられます。', zh: '不确定的话请选“在外面也能用”。之后可以在设置 › 全部显示 › 连接方式中更改。' },
  'connect.advanced.mode': { ko: '연결 방식 · {mode}', en: 'Connection type · {mode}', ja: '接続方式 · {mode}', zh: '连接方式 · {mode}' },
  'connect.device.phone': { ko: '휴대폰', en: 'Phone', ja: 'スマホ', zh: '手机' },
  'connect.seen.online': { ko: '지금 연결됨', en: 'Connected now', ja: 'いま接続中', zh: '当前已连接' },
  'connect.seen.never': { ko: '이 PC를 켠 뒤 아직 접속 안 함', en: 'Not connected since this PC started', ja: 'このPCを起動してからまだ接続なし', zh: '本机启动后尚未连接' },
  'connect.seen.now': { ko: '방금 접속', en: 'Connected just now', ja: 'たったいま接続', zh: '刚刚连接' },
  'connect.seen.min': { ko: '{n}분 전 접속', en: 'Connected {n} min ago', ja: '{n}分前に接続', zh: '{n} 分钟前连接' },
  'connect.seen.hour': { ko: '{n}시간 전 접속', en: 'Connected {n} hr ago', ja: '{n}時間前に接続', zh: '{n} 小时前连接' },
  'connect.seen.date': { ko: '{month}월 {day}일 접속', en: 'Connected {month}/{day}', ja: '{month}月{day}日に接続', zh: '{month}月{day}日连接' },
  'connect.unpair': { ko: '끊기', en: 'Disconnect', ja: '切断', zh: '断开' },
  'connect.unpairConfirm': { ko: '{name} 연결을 끊을까요? 그 PC에도 알리고 PC 목록에서도 빠져요. 다시 쓰려면 처음부터 연결해야 해요.', en: 'Disconnect {name}? That PC is told too, and it leaves your PC list. To use it again you must connect from the start.', ja: '{name}との接続を切りますか？相手のPCにも知らせ、PC一覧からも外れます。もう一度使うには最初から接続が必要です。', zh: '要断开与 {name} 的连接吗？也会通知对方并从电脑列表中移除。如需再次使用，需要从头连接。' },
  'connect.revokeConfirm': { ko: '{name}의 연결을 끊을까요? 그 PC는 더 이상 이 PC를 볼 수 없어요. 다시 쓰려면 처음부터 연결해야 해요.', en: 'Disconnect {name}? It will no longer be able to view this PC. To use it again you must connect from the start.', ja: '{name}の接続を切りますか？そのPCはもうこのPCを見られません。もう一度使うには最初から接続が必要です。', zh: '要断开 {name} 吗？它将无法再查看本机。如需再次使用，需要从头连接。' },
  'connect.device.from': { ko: '이 PC에서 보는 PC', en: 'PC you view from here', ja: 'このPCから見るPC', zh: '本机查看的电脑' },
  'connect.device.to': { ko: '이 PC를 보는 PC', en: 'PC viewing this PC', ja: 'このPCを見ているPC', zh: '查看本机的电脑' },
  'connect.device.notListed': { ko: 'PC 목록에 없음', en: 'Not in your PC list', ja: 'PC一覧にありません', zh: '不在电脑列表中' },
  'connect.device.addToList': { ko: '목록에 추가', en: 'Add to list', ja: '一覧に追加', zh: '加入列表' },
  'connect.addDevice': { ko: '＋ 기기 추가', en: '+ Add device', ja: '＋ 機器を追加', zh: '＋ 添加设备' },

  // 고급 설정
  'connect.advanced': { ko: '고급 설정', en: 'Advanced settings', ja: '詳細設定', zh: '高级设置' },
  'connect.advanced.summary': { ko: '연결 번호 {port} · 공유기 직접 설정 · 보안 확인 글자 · 최근 접속', en: 'Port {port} · router setup · security check code · recent access', ja: '接続番号 {port}・ルーター直接設定・セキュリティ確認文字・最近の接続', zh: '端口 {port} · 手动设置路由器 · 安全校验码 · 最近访问' },
  'connect.advanced.port': { ko: '연결 번호(포트) {port}', en: 'Port {port}', ja: '接続番号（ポート）{port}', zh: '端口 {port}' },
  'connect.advanced.router': { ko: '공유기 직접 설정 안내 열기', en: 'Open the router setup guide', ja: 'ルーター直接設定の案内を開く', zh: '打开手动设置路由器的引导' },

  // 휴대폰 모두 끊기
  'connect.dropAll.title': { ko: '휴대폰 모두 끊기', en: 'Disconnect all phones', ja: 'スマホをすべて切断', zh: '断开所有手机' },
  'connect.dropAll.summary': { ko: '새 QR을 만들고 지금 휴대폰 연결을 끊어요 · 휴대폰을 잃어버렸을 때', en: 'Make a new QR code and disconnect the current phone · if you lose your phone', ja: '新しいQRを作り、いまのスマホの接続を切ります・スマホをなくしたとき', zh: '生成新二维码并断开当前手机 · 手机丢失时使用' },
  'connect.dropAll.desc': { ko: '지금 연결된 휴대폰이 바로 끊기고, 예전 QR과 코드는 더는 쓸 수 없어요. 다시 쓰려면 새 QR을 찍어 주세요. 다른 PC 연결은 그대로예요.', en: 'The connected phone is disconnected right away, and old QR codes and codes stop working. Scan a new QR code to use it again. Connections to other PCs stay as they are.', ja: 'いまつながっているスマホはすぐに切れ、以前のQRとコードは使えなくなります。また使うには新しいQRを読み取ってください。別のPCとの接続はそのままです。', zh: '当前连接的手机会立即断开，旧的二维码和验证码将无法再使用。要再次使用请扫描新的二维码。与其他电脑的连接保持不变。' },
  'connect.dropAll.button': { ko: '휴대폰 모두 끊기', en: 'Disconnect all phones', ja: 'スマホをすべて切断', zh: '断开所有手机' },
  'connect.dropAll.confirm': { ko: '휴대폰 연결을 모두 끊고 새 QR을 만들까요?', en: 'Disconnect all phones and make a new QR code?', ja: 'スマホの接続をすべて切り、新しいQRを作りますか？', zh: '要断开所有手机并生成新的二维码吗？' },

  // 새 휴대폰 연결 승인 (PC 알림·승인 창) · 연결 실패 띠 · 통로 자동 고치기
  'connect.device.askTitle': { ko: '새 휴대폰이 연결하려고 해요', en: 'A new phone wants to connect', ja: '新しいスマホが接続しようとしています', zh: '有新手机想要连接' },
  'connect.device.askBody': { ko: '내 휴대폰이 맞으면 AI Office에서 [허락]을 눌러 주세요. {sec}초 안에 고르지 않으면 거절돼요.', en: 'If this is your phone, click [Allow] in AI Office. It is refused if you do not choose within {sec} seconds.', ja: '自分のスマホならAI Officeで[許可]を押してください。{sec}秒以内に選ばないと拒否されます。', zh: '如果是你的手机，请在 AI Office 中点击[允许]。{sec} 秒内未选择将自动拒绝。' },
  'connect.fail.wrong_code': { ko: '연결 코드가 맞지 않아 휴대폰을 연결하지 못했어요.', en: 'The phone could not connect because the code was wrong.', ja: '接続コードが違うため、スマホを接続できませんでした。', zh: '连接码不正确，手机未能连接。' },
  'connect.fail.qr_expired': { ko: 'QR 유효 시간(5분)이 지나 휴대폰을 연결하지 못했어요. 새 QR을 만들어 주세요.', en: 'The QR code expired (5 minutes), so the phone could not connect. Make a new QR code.', ja: 'QRの有効時間(5分)が過ぎたため、スマホを接続できませんでした。新しいQRを作ってください。', zh: '二维码已过期（5 分钟），手机未能连接。请生成新的二维码。' },
  'connect.fail.denied': { ko: '새 휴대폰 연결을 거절했어요.', en: 'You refused the new phone connection.', ja: '新しいスマホの接続を拒否しました。', zh: '已拒绝新手机的连接。' },
  'connect.fail.approval_timeout': { ko: '허락을 기다리다 시간이 지나 새 휴대폰 연결을 멈췄어요.', en: 'The new phone connection stopped because no one allowed it in time.', ja: '許可を待つ間に時間が過ぎたため、新しいスマホの接続を止めました。', zh: '等待允许超时，已停止新手机的连接。' },
  // PC 승인 창 (어디서든 뜸) · 연결 실패 띠 · QR 남은 시간
  'connect.device.askDesc': { ko: '내 휴대폰이 맞을 때만 [허락]을 눌러 주세요. 모르는 기기면 [거절]하면 돼요.', en: 'Click [Allow] only if this is your phone. If you do not know the device, click [Refuse].', ja: '自分のスマホのときだけ[許可]を押してください。知らない機器なら[拒否]してください。', zh: '只有确认是你自己的手机时才点击[允许]。不认识的设备请点击[拒绝]。' },
  'connect.device.who': { ko: '기기', en: 'Device', ja: '機器', zh: '设备' },
  'connect.device.how': { ko: '연결 방법', en: 'How', ja: '接続方法', zh: '连接方式' },
  'connect.device.viaQr': { ko: 'QR을 찍어 연결을 요청했어요', en: 'Asked to connect by scanning the QR code', ja: 'QRを読み取って接続を求めています', zh: '扫描二维码请求连接' },
  'connect.device.viaCode': { ko: '연결 코드를 넣어 연결을 요청했어요', en: 'Asked to connect with the connection code', ja: '接続コードを入れて接続を求めています', zh: '输入连接码请求连接' },
  'connect.device.left': { ko: '{time} 안에 고르지 않으면 거절돼요', en: 'Refused if you do not choose within {time}', ja: '{time}以内に選ばないと拒否されます', zh: '{time} 内未选择将自动拒绝' },
  'connect.device.allow': { ko: '허락', en: 'Allow', ja: '許可', zh: '允许' },
  'connect.device.deny': { ko: '거절', en: 'Refuse', ja: '拒否', zh: '拒绝' },
  'connect.device.allowed': { ko: '새 휴대폰 연결을 허락했어요', en: 'You allowed the new phone', ja: '新しいスマホの接続を許可しました', zh: '已允许新手机连接' },
  'connect.device.ended': { ko: '이미 끝난 요청이에요', en: 'This request has already ended', ja: 'すでに終わった要求です', zh: '该请求已结束' },
  'connect.device.endedDesc': { ko: '시간이 지났거나 휴대폰이 요청을 멈췄어요. 다시 연결하려면 휴대폰에서 한 번 더 시도해 주세요.', en: 'Time ran out or the phone stopped asking. To connect, try again on the phone.', ja: '時間が過ぎたか、スマホが要求をやめました。接続するにはスマホでもう一度お試しください。', zh: '已超时或手机停止了请求。要连接，请在手机上再试一次。' },
  'connect.fail.title': { ko: '휴대폰을 연결하지 못했어요', en: 'The phone could not connect', ja: 'スマホを接続できませんでした', zh: '手机未能连接' },
  'connect.fail.remaining': { ko: '{n}번 더 틀리면 코드가 새로 바뀌어요.', en: 'After {n} more wrong tries, the code changes.', ja: 'あと{n}回間違えるとコードが新しくなります。', zh: '再错 {n} 次，连接码就会更换。' },
  'connect.fail.at': { ko: '{time} · {ip}', en: '{time} · {ip}', ja: '{time} · {ip}', zh: '{time} · {ip}' },
  'connect.qr.left': { ko: '{time} 남음', en: '{time} left', ja: '残り{time}', zh: '剩余 {time}' },
  'connect.qr.expired': { ko: 'QR 유효 시간(5분)이 지났어요. 새 QR을 만들어 찍어 주세요.', en: 'This QR code expired (5 minutes). Make a new one and scan it.', ja: 'QRの有効時間(5分)が過ぎました。新しいQRを作って読み取ってください。', zh: '二维码已过期（5 分钟）。请生成新的二维码再扫描。' },
  'connect.qr.expiredBadge': { ko: '! 만료됨', en: '! Expired', ja: '! 期限切れ', zh: '! 已过期' },
  'connect.qr.renew': { ko: 'QR 새로 만들기', en: 'Make a new QR code', ja: 'QRを作り直す', zh: '重新生成二维码' },
} satisfies Record<string, Entry>
