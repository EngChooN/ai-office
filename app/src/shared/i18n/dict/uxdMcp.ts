import type { Entry } from './index.ts'

/** 비개발자 UX 개선 D·C5 (12-09) — uxdMcp: 연결 도구 추가 창 추천 카드·접속 키·고급 */
export default {
  'uxd.mcp.cards.title': { ko: '자주 쓰는 서비스', en: 'Popular services', ja: 'よく使うサービス', zh: '常用服务' },
  'uxd.mcp.cards.hint': { ko: '누르면 주소가 채워져요. 접속 키만 넣으면 돼요.', en: 'Tap one to fill in the address. Then just add the access key.', ja: '押すとアドレスが入ります。あとは接続キーを入れるだけです。', zh: '点一下即可填好地址，之后只需填入访问密钥。' },
  'uxd.mcp.card.github.title': { ko: 'GitHub', en: 'GitHub', ja: 'GitHub', zh: 'GitHub' },
  'uxd.mcp.card.github.desc': { ko: '코드 저장소의 이슈·검토 요청·파일을 직원이 읽고 정리해요.', en: 'Staff read and sort issues, pull requests and files in your code repositories.', ja: 'コードリポジトリのイシュー・レビュー依頼・ファイルをスタッフが読んで整理します。', zh: '员工可以读取并整理代码仓库中的议题、审查请求和文件。' },
  'uxd.mcp.card.linear.title': { ko: 'Linear', en: 'Linear', ja: 'Linear', zh: 'Linear' },
  'uxd.mcp.card.linear.desc': { ko: '할 일(이슈)과 프로젝트를 직원이 보고 만들고 갱신해요.', en: 'Staff view, create and update your issues and projects.', ja: 'タスク（イシュー）とプロジェクトをスタッフが見て、作って、更新します。', zh: '员工可以查看、创建并更新任务（议题）和项目。' },
  'uxd.mcp.keyLabel': { ko: '접속 키', en: 'Access key', ja: '接続キー', zh: '访问密钥' },
  'uxd.mcp.keyOptional': { ko: '(서비스가 요구할 때만)', en: '(only if the service asks for one)', ja: '（サービスが求める場合のみ）', zh: '（仅在服务要求时）' },
  'uxd.mcp.keyHelp': { ko: '서비스에서 받은 접속 키를 붙여 넣어 주세요.', en: 'Paste the access key you got from the service.', ja: 'サービスで発行された接続キーを貼り付けてください。', zh: '请粘贴从服务获取的访问密钥。' },
  'uxd.mcp.keySafe': { ko: '접속 키는 이 PC에 암호로 보관돼요.', en: 'The access key is stored encrypted on this PC.', ja: '接続キーはこのPCに暗号化して保管されます。', zh: '访问密钥会加密保存在这台电脑上。' },
  'uxd.mcp.keyGet': { ko: '{name}에서 접속 키 받기', en: 'Get an access key from {name}', ja: '{name}で接続キーを発行', zh: '在 {name} 获取访问密钥' },
  'uxd.mcp.keyGetTip.github': { ko: '필요한 권한만 골라 주세요. 읽기 전용이면 더 안전해요.', en: 'Choose only the permissions you need. Read-only is safer.', ja: '必要な権限だけ選んでください。読み取り専用ならより安全です。', zh: '只选择需要的权限，只读更安全。' },
  'uxd.mcp.keyWhere.linear': { ko: 'Linear 설정의 개인 API 키 화면에서 만들 수 있어요.', en: 'You can create one on the personal API key screen in Linear settings.', ja: 'Linear の設定にある個人 API キーの画面で作成できます。', zh: '可在 Linear 设置中的个人 API 密钥页面创建。' },
  'uxd.mcp.nameAuto': { ko: '이름: {name} (자동)', en: 'Name: {name} (automatic)', ja: '名前: {name}（自動）', zh: '名称：{name}（自动）' },
  'uxd.mcp.advanced': { ko: '고급 (개발자용)', en: 'Advanced (for developers)', ja: '詳細設定（開発者向け）', zh: '高级（面向开发者）' },
  'uxd.mcp.advancedTitle': { ko: '보통은 열지 않아도 돼요', en: "You usually don't need this", ja: '通常は開かなくて大丈夫です', zh: '一般无需打开' },
  'uxd.mcp.advancedNote': { ko: '이름 바꾸기, 프로그램 실행, 설정 글 붙여넣기, 추가 정보(헤더) 직접 넣기는 여기서 해요.', en: 'Rename it, run a program, paste settings, or enter extra info (headers) by hand here.', ja: '名前の変更、プログラムの実行、設定の貼り付け、追加情報（ヘッダー）の直接入力はここで行います。', zh: '在这里修改名称、运行程序、粘贴设置或手动填写附加信息（请求头）。' },
  'uxd.mcp.nameAutoHint': { ko: '비워 두면 주소에서 자동으로 정해요.', en: 'Leave it empty to set it from the address automatically.', ja: '空欄のままならアドレスから自動で決まります。', zh: '留空则根据地址自动设定。' },
  'uxd.mcp.notion': { ko: 'Notion은 추천 카드에 넣지 않았어요. 연결하려면 이 PC에 Node.js가 있어야 하고(‘프로그램 실행’ 방식), 공식 연결 도구의 관리가 중단된 상태예요.', en: "Notion isn't among the suggested cards. Connecting it needs Node.js on this PC (the ‘Run a program’ method), and its official connector is no longer maintained.", ja: 'Notion はおすすめカードに入れていません。連携にはこのPCに Node.js が必要で（「プログラムを実行」方式）、公式の接続ツールは保守が終了しています。', zh: 'Notion 未放入推荐卡片。连接它需要这台电脑装有 Node.js（“运行程序”方式），且官方连接工具已停止维护。' },
} satisfies Record<string, Entry>
