import type { Entry } from './index.ts'

// 시안 12개 PC 화면 B — pcConnectPlace (5번 폰 연결 안내를 장소별로)
// 폰 화면(임안드)도 같은 말을 쓰도록 키를 PC/폰으로 나누지 않는다 — 'place.'
export default {
  'place.title': { ko: '어디에서 쓰실 건가요?', en: 'Where will you use it?', ja: 'どこで使いますか？', zh: '您打算在哪里使用？' },
  'place.desc': { ko: '고른 곳에 맞춰 준비할 일만 보여 드려요. 나중에 바꿀 수 있어요.', en: "We'll show only what you need to prepare. You can change it later.", ja: '選んだ場所に合わせて、準備することだけを表示します。あとで変えられます。', zh: '只显示所选场所需要准备的事项。之后可以更改。' },
  'place.wifi': { ko: '지금 같은 와이파이에 있어요', en: "I'm on the same Wi-Fi now", ja: '今、同じWi-Fiにいます', zh: '现在在同一个 Wi-Fi 下' },
  'place.wifiDesc': { ko: '집·사무실처럼 PC와 폰이 같은 와이파이일 때. 따로 설치할 것 없어요.', en: 'When your PC and phone share Wi-Fi, like at home or the office. Nothing to install.', ja: '自宅やオフィスのように、PCとスマホが同じWi-Fiのとき。追加のインストールは不要です。', zh: '像家里或办公室那样，电脑和手机连同一个 Wi-Fi 时。无需额外安装。' },
  'place.outside': { ko: '밖에서도 쓸래요', en: 'I want to use it outside too', ja: '外でも使いたい', zh: '在外面也想用' },
  'place.outsideDesc': { ko: '카페·지하철에서도 결재하고 싶을 때. 연결 도구를 하나 더 깔아요.', en: 'To approve work from a café or the subway. You install one more connection tool.', ja: 'カフェや電車でも承認したいとき。接続ツールをもう一つ入れます。', zh: '想在咖啡店或地铁里也能审批时。需要再安装一个连接工具。' },
  'place.router': { ko: '공유기를 직접 설정할게요 (잘 아는 분만)', en: "I'll set up my router myself (experts only)", ja: 'ルーターを自分で設定する（詳しい方のみ）', zh: '我自己设置路由器（仅限熟悉的人）' },
  'place.routerDesc': { ko: '설정 › 연결 방식에서 공유기 안내를 이어서 해요.', en: 'Continue with the router guide in Settings › Connection method.', ja: '設定 › 接続方法でルーターの案内を続けます。', zh: '在“设置 › 连接方式”中继续路由器指引。' },
  'place.routerGo': { ko: '설정에서 이어 하기', en: 'Continue in Settings', ja: '設定で続ける', zh: '在设置中继续' },
  'place.picked': { ko: '고름', en: 'Selected', ja: '選択中', zh: '已选' },
  // 고른 뒤 아래에 보이는 준비 단계
  'place.wifi.1': { ko: '폰으로 QR 찍기 · QR은 5분 안에 찍어 주세요', en: 'Scan the QR with your phone · within 5 minutes', ja: 'スマホでQRを読み取る · 5分以内に読み取ってください', zh: '用手机扫二维码 · 请在 5 分钟内扫描' },
  'place.allow': { ko: 'PC에서 새 폰 허락 · 2분 안에 허락해 주세요', en: 'Allow the new phone on the PC · within 2 minutes', ja: 'PCで新しいスマホを許可 · 2分以内に許可してください', zh: '在电脑上允许新手机 · 请在 2 分钟内允许' },
  'place.check': { ko: '폰에서 사무실 이름 확인', en: 'Check the office name on your phone', ja: 'スマホでオフィス名を確認', zh: '在手机上确认办公室名称' },
  'place.wifiNote': { ko: 'PC는 켜 두세요. 와이파이를 벗어나면 폰에서 사무실이 안 보여요.', en: "Keep your PC on. Outside this Wi-Fi, your phone can't see the office.", ja: 'PCはつけたままにしてください。Wi-Fiを離れるとスマホからオフィスが見えません。', zh: '请保持电脑开机。离开这个 Wi-Fi 后，手机就看不到办公室。' },
  'place.outsideTool': { ko: '연결 도구가 하나 더 필요해요. PC와 폰에 Tailscale을 설치하고 같은 계정으로 로그인해 주세요. 설치 시간은 환경에 따라 달라요.', en: 'You need one more connection tool. Install Tailscale on your PC and phone and sign in with the same account. Install time depends on your setup.', ja: '接続ツールがもう一つ必要です。PCとスマホにTailscaleを入れ、同じアカウントでログインしてください。インストール時間は環境によって異なります。', zh: '还需要一个连接工具。请在电脑和手机上安装 Tailscale，并用同一账号登录。安装时间因环境而异。' },
  'place.outside.1': { ko: 'PC와 폰에 Tailscale 설치', en: 'Install Tailscale on your PC and phone', ja: 'PCとスマホにTailscaleをインストール', zh: '在电脑和手机上安装 Tailscale' },
  'place.outside.2': { ko: '두 기기에서 같은 계정으로 로그인', en: 'Sign in with the same account on both', ja: '両方の機器で同じアカウントにログイン', zh: '两台设备用同一账号登录' },
  'place.outside.3': { ko: '폰으로 QR 찍기', en: 'Scan the QR with your phone', ja: 'スマホでQRを読み取る', zh: '用手机扫二维码' },
  'place.outsideNote': { ko: 'PC는 켜 두세요. 카페·지하철에서도 폰으로 사무실을 볼 수 있어요.', en: 'Keep your PC on. You can see the office from a café or the subway.', ja: 'PCはつけたままにしてください。カフェや電車でもスマホでオフィスを見られます。', zh: '请保持电脑开机。在咖啡店或地铁里也能用手机查看办公室。' },
  // 이미 연결된 폰
  'place.none': { ko: '연결된 폰이 없어요', en: 'No phone connected', ja: '接続されたスマホはありません', zh: '没有已连接的手机' },
  'place.connected': { ko: '연결된 폰 {n}대', en: '{n} phone(s) connected', ja: '接続中のスマホ {n}台', zh: '已连接手机 {n} 台' },
  'place.addPhone': { ko: '새 폰 연결', en: 'Connect a new phone', ja: '新しいスマホを接続', zh: '连接新手机' },
  'place.addNote': { ko: '[새 폰 연결]을 누르면 어디에서 쓸지 고르는 화면으로 넘어가요.', en: 'Press [Connect a new phone] to choose where you will use it.', ja: '[新しいスマホを接続]を押すと、どこで使うかを選ぶ画面に進みます。', zh: '按下[连接新手机]后，将进入选择使用场所的画面。' },
  // 폰 연결 실패 (폰 화면도 같이 쓴다) — PC가 꺼졌다고 단정하지 않는다
  'place.fail.title': { ko: 'PC에 연결하지 못했어요', en: "Couldn't connect to the PC", ja: 'PCに接続できませんでした', zh: '无法连接到电脑' },
  'place.fail.app': { ko: 'PC 앱이 열려 있는지 확인해 주세요', en: 'Check that the app is open on your PC', ja: 'PCのアプリが開いているか確認してください', zh: '请确认电脑上的应用已打开' },
  'place.fail.wifi': { ko: 'PC와 폰이 같은 와이파이인지 확인해 주세요. 회사·카페 와이파이는 기기끼리 막혀 있을 수 있어요.', en: 'Check that your PC and phone are on the same Wi-Fi. Company or café Wi-Fi may block devices from each other.', ja: 'PCとスマホが同じWi-Fiか確認してください。会社やカフェのWi-Fiは機器どうしが遮断されていることがあります。', zh: '请确认电脑和手机连的是同一个 Wi-Fi。公司或咖啡店的 Wi-Fi 可能会阻止设备互连。' },
  'place.fail.outside': { ko: 'PC와 폰에서 Tailscale이 켜져 있고 같은 계정인지 확인해 주세요.', en: 'Check that Tailscale is on and signed in with the same account on both.', ja: 'PCとスマホでTailscaleがオンになっていて、同じアカウントか確認してください。', zh: '请确认电脑和手机上的 Tailscale 已开启且为同一账号。' },
  'place.fail.retry': { ko: '다시 시도', en: 'Try again', ja: 'もう一度', zh: '重试' },
} satisfies Record<string, Entry>
