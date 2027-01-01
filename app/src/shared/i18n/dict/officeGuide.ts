// 사무실 모드의 안내 한 벌 — 둘러보기·연습·처음 안내·도움말. 업무 모드 문구(coachTour·tutorial·v3onb)와 짝이고, 화면이 모드에 맞는 쪽을 고른다
export default {
  // 둘러보기 — 장 이름
  'og.chapter.grow': { ko: '회사 키우기', en: 'Growing the company', ja: '会社を育てる', zh: '发展公司' },
  // 둘러보기 — 사무실
  'og.map.title': { ko: '여기가 사무실이에요', en: 'This is your office', ja: 'ここがオフィスです', zh: '这里就是办公室' },
  'og.map.body': {
    ko: '일을 맡기면 직원이 자리에서 일하고, 일이 없으면 휴게실에서 쉬어요. 큰 일은 확인 담당이 와서 써 보고, 찾은 문제를 고친 뒤 끝나요. 끌면 옮겨지고 스크롤하면 커지거나 작아져요.',
    en: 'Give staff a job and they work at their desks. When there is nothing to do, they rest in the lounge. For big jobs a checker comes to try the result, and any issues are fixed before it is done. Drag to move around and scroll to zoom.',
    ja: '仕事を任せるとスタッフは席で働き、仕事がないときは休憩室で休みます。大きな仕事は確認担当が来て試し、見つかった問題を直してから終わります。ドラッグで移動、スクロールで拡大・縮小できます。',
    zh: '分配工作后，员工会在座位上工作；没有工作时会去休息室休息。大任务会有检查员来试用，修好发现的问题后才算完成。拖动可移动画面，滚动可放大或缩小。',
  },
  'og.staff.title': { ko: '직원 누르기', en: 'Click a staff member', ja: 'スタッフをクリック', zh: '点击员工' },
  'og.staff.body': {
    ko: '직원을 누르면 바로 말을 걸고 일을 시킬 수 있어요. 이름 앞의 ?는 대표님의 답을 기다린다는 뜻이고, !는 문제가 생겼다는 뜻이에요.',
    en: 'Click a staff member to talk to them or give them work. A ? before the name means they are waiting for your answer, and a ! means something went wrong.',
    ja: 'スタッフをクリックすると、すぐに話しかけて仕事を頼めます。名前の前の?は返事待ち、!は問題が起きたという意味です。',
    zh: '点击员工即可与其对话并分配工作。名字前的 ? 表示正在等您答复，! 表示出了问题。',
  },
  'og.props.title': { ko: '물건 누르기', en: 'Click an object', ja: '物をクリック', zh: '点击物品' },
  'og.props.body': {
    ko: '파란 이름표가 붙은 물건을 누르면 그 기능이 열려요. 상황판은 오늘의 업무, 대표실 책상은 결재함, 안내대는 비서예요.',
    en: 'Click an object with a blue label to open that feature. The status board opens Today, the desk in your room opens approvals, and the front desk opens the secretary.',
    ja: '青い名札の付いた物をクリックすると、その機能が開きます。状況ボードは今日の業務、社長室の机は決裁箱、受付は秘書です。',
    zh: '点击带蓝色标签的物品即可打开对应功能。状态板是今日工作，总裁室的桌子是审批箱，前台是秘书。',
  },
  'og.dock.title': { ko: '아래 메뉴', en: 'Bottom menu', ja: '下のメニュー', zh: '底部菜单' },
  'og.dock.body': {
    ko: '모든 기능은 아래 메뉴에도 있어요. 누르면 사무실 옆에 창이 열려요. 창 왼쪽 끝을 끌어 폭을 바꾸거나 넓게 볼 수 있어요.',
    en: 'Every feature is also in the bottom menu. It opens in a pane beside the office. Drag the left edge to resize it, or switch to the wide view.',
    ja: 'すべての機能は下のメニューにもあります。クリックするとオフィスの横に画面が開きます。左端をドラッグして幅を変えたり、広く表示したりできます。',
    zh: '所有功能也都在底部菜单中。点击后会在办公室旁边打开窗口。拖动左边缘可调整宽度，也可以宽屏显示。',
  },
  'og.floors.title': { ko: '층과 바깥', en: 'Floors and outside', ja: '階と外', zh: '楼层与室外' },
  'og.floors.body': {
    ko: '층 번호를 누르면 그 층으로 가요. [밖으로]를 누르면 건물과 동네가 보여요. 회사가 크면 층이 늘어나요.',
    en: 'Click a floor number to go there. Click [Outside] to see the building and the neighborhood. You get more floors as the company grows.',
    ja: '階の番号をクリックするとその階へ移動します。[外へ]を押すと建物と街が見えます。会社が大きくなると階が増えます。',
    zh: '点击楼层号即可前往该楼层。点击[到外面]可以看到大楼和街区。公司变大后楼层会增加。',
  },
  'og.heat.title': { ko: '색 지도', en: 'Color map', ja: '色マップ', zh: '彩色地图' },
  'og.heat.body': {
    ko: '일이 몰린 방, 대표님의 답을 기다리는 방, 비용을 많이 쓴 방을 색으로 보여 줘요.',
    en: 'Colors show which rooms are busy, which are waiting for your answer, and which have cost the most.',
    ja: '仕事が集中している部屋、返事を待っている部屋、費用の多い部屋を色で示します。',
    zh: '用颜色显示哪些房间最忙、哪些在等您答复、哪些花费最多。',
  },
  // 둘러보기 — 창으로 여는 기능
  'og.today.body': {
    ko: '상황판을 누르면 열려요. 위쪽 칸에 일을 적어 맡기고, 처리 대기 → 진행 중 → 완료 순서로 확인해요. 새 업무에서 빠르게·꼼꼼하게도 고를 수 있어요. [보드]로 바꾸면 카드로 볼 수 있어요.',
    en: 'Opens from the status board. Write a job at the top to hand it out, then follow it from ‘Needs you’ to in progress to done. A new task can be set to Fast or Careful. Switch to [Board] to see cards.',
    ja: '状況ボードをクリックすると開きます。上の欄に仕事を書いて任せ、処理待ち → 進行中 → 完了の順に確認します。新しい業務では「早く」「丁寧に」も選べます。[ボード]に切り替えるとカードで見られます。',
    zh: '点击状态板即可打开。在上方填写工作并分配，然后按待处理 → 进行中 → 已完成的顺序查看。新建工作时还可选择快速或仔细。切换到[看板]可按卡片查看。',
  },
  'og.meeting.body': {
    ko: '회의실 화면을 누르면 열려요. 직원 여럿을 불러 한 주제로 의견을 듣고, 나온 결정을 할 일 카드로 바꿔요.',
    en: 'Opens from the meeting room screen. Bring several staff together on one topic, then turn the decisions into task cards.',
    ja: '会議室の画面をクリックすると開きます。複数のスタッフを集めて一つのテーマで意見を聞き、決まったことをやることカードに変えます。',
    zh: '点击会议室屏幕即可打开。召集多名员工就一个主题讨论，并把决定变成待办卡片。',
  },
  'og.secretary.body': {
    ko: '로비 안내대에 있어요. 하고 싶은 일을 말로 하면 알맞은 직원에게 맡기거나 바로 알려 줘요. 어디서나 {modKey}+K로도 부를 수 있어요.',
    en: 'Waiting at the front desk in the lobby. Say what you need and the secretary passes it to the right person or answers right away. You can also press {modKey}+K anywhere.',
    ja: 'ロビーの受付にいます。やりたいことを話すと、合うスタッフに任せたり、すぐに答えたりします。どこでも{modKey}+Kで呼べます。',
    zh: '秘书在大厅前台。说出您想做的事，秘书会交给合适的员工或直接回答。在任何地方都可以按 {modKey}+K 呼叫。',
  },
  'og.inbox.body': {
    ko: '대표실 책상을 누르면 열려요. 직원이 허락이나 답을 기다리면 대표실로 와서 서 있어요. 읽고 승인하면 일이 이어져요.',
    en: 'Opens from the desk in your room. Staff who need permission or an answer come and stand there. Read it and approve, and the work goes on.',
    ja: '社長室の机をクリックすると開きます。許可や返事が必要なスタッフは社長室に来て待ちます。読んで承認すると仕事が続きます。',
    zh: '点击总裁室的桌子即可打开。需要许可或答复的员工会来总裁室等候。阅读并批准后，工作会继续。',
  },
  'og.gallery.body': {
    ko: '로비 진열대예요. 직원이 끝낸 결과물이 하나씩 놓이고, 누르면 바로 열려요. 고칠 점이 있으면 여기서 다시 요청해요.',
    en: 'The display shelf in the lobby. Each finished result is placed there; click one to open it. If something needs fixing, ask again from here.',
    ja: 'ロビーの陳列棚です。終わった成果物が一つずつ並び、クリックするとすぐ開きます。直したい点があればここから再依頼できます。',
    zh: '这是大厅的陈列架。完成的成果会逐一摆上，点击即可打开。需要修改时可以在此重新提出。',
  },
  // 둘러보기 — 회사 키우기
  'og.level.title': { ko: '회사 레벨', en: 'Company level', ja: '会社レベル', zh: '公司等级' },
  'og.level.body': {
    ko: '직원이 일을 끝낼수록 회사가 커져요. 차고에서 시작해 벽돌 작업실, 2층 상가, 캠퍼스까지 일곱 가지 건물로 이사해요. 새 건물이 다 되면 덮어 둔 천을 걷고, 사진은 앨범에 남아요. 누르면 다음 건물과 [우리 거리]가 보여요.',
    en: 'The company grows as staff finish work. It starts as a garage and moves through seven different buildings, up to a campus. When a new one is ready the cover comes off, and the photo is kept in the album. Click to see the next building and [Our street].',
    ja: 'スタッフが仕事を終えるほど会社が大きくなります。ガレージから始まり、レンガの工房や2階建ての店舗ビル、キャンパスまで7つの建物に引っ越します。新しい建物が完成すると布が外れ、写真はアルバムに残ります。クリックすると次の建物と[わたしたちの通り]が見えます。',
    zh: '员工完成的工作越多，公司就越大。从车库开始，经过砖砌工作室、两层商铺，直到园区，会搬进七种不同的建筑。新楼建好后会揭开盖布，照片留在相册里。点击可查看下一座建筑和[我们的街道]。',
  },
  'og.street.title': { ko: '목표와 프로젝트 건물', en: 'Goals and project buildings', ja: '目標とプロジェクトの建物', zh: '目标与项目建筑' },
  'og.street.body': {
    ko: '[우리 거리]에서 목표를 고르면 담당 직원과 할 일이 준비돼요. 할 일을 끝낼 때마다 회사 옆 건물이 한 단계씩 자라요. 건물을 누르면 지금까지 나온 결과물이 보여요.',
    en: 'Pick a goal in [Our street] and the staff and to-dos are set up for you. Each to-do you finish grows a building next to the company. Click a building to see its results.',
    ja: '[わたしたちの通り]で目標を選ぶと、担当スタッフとやることが用意されます。やることを終えるたびに会社の隣の建物が一段階ずつ育ちます。建物を押すとこれまでの成果物が見えます。',
    zh: '在[我们的街道]选择目标后，会备好负责员工和待办。每完成一项待办，公司旁边的建筑就会成长一级。点击建筑可查看已有的成果。',
  },
  'og.biz.title': { ko: '경영 현황', en: 'Company overview', ja: '経営状況', zh: '经营概况' },
  'og.biz.body': {
    ko: '오늘의 목표와 도전 과제, 회사 평판, 직원들의 바람을 봐요. 방을 잘 꾸미면 별이 늘고 평판이 올라가요. 일의 결과에는 영향을 주지 않아요.',
    en: 'See today’s goals, challenges, your reputation, and what staff wish for. Well-furnished rooms earn stars and raise your reputation. None of this affects the work itself.',
    ja: '今日の目標とチャレンジ、会社の評判、スタッフの願いを確認します。部屋を整えると星が増え、評判が上がります。仕事の結果には影響しません。',
    zh: '查看今日目标、挑战、公司声誉和员工的愿望。布置好房间可以获得星星并提升声誉。不会影响工作结果。',
  },
  'og.decor.title': { ko: '꾸미기', en: 'Decorate', ja: '模様替え', zh: '装饰' },
  'og.decor.body': {
    ko: '가구를 놓고, 빈 땅에 방을 짓고, 벽지와 바닥을 바꿔요. 방을 누르면 이름을 짓고, 지은 방은 크기도 바꿀 수 있어요. 놓은 가구는 쉬는 직원이 직접 써요.',
    en: 'Place furniture, build rooms on empty land, and change walls and floors. Click a room to rename it, or resize the ones you built. Staff on a break will use what you place.',
    ja: '家具を置き、空き地に部屋を建て、壁紙と床を変えます。部屋を押すと名前を付けられ、建てた部屋は大きさも変えられます。置いた家具は休憩中のスタッフが使います。',
    zh: '摆放家具、在空地上建房间、更换壁纸和地板。点击房间可以命名，自己建的房间还能调整大小。休息中的员工会使用您摆放的家具。',
  },
  'og.shop.body': {
    ko: '일을 끝내서 모은 코인으로 가구와 벽지를 사요. 손님이나 택배 상자에서 상점에 없는 가구가 나오기도 해요.',
    en: 'Buy furniture and wallpaper with the coins you earn from finished work. Guests and parcels sometimes bring furniture the shop doesn’t sell.',
    ja: '仕事を終えて集めたコインで家具や壁紙を買います。お客さんや宅配の箱から、店にない家具が出ることもあります。',
    zh: '用完成工作获得的金币购买家具和壁纸。客人或包裹有时会带来商店里没有的家具。',
  },
  'og.old.title': { ko: '예전 사무실로 돌아가기', en: 'Going back to the previous office', ja: '以前のオフィスに戻す', zh: '换回原来的办公室' },
  'og.old.body': {
    ko: '새 사무실이 아직 낯설면 [사무실 설정]에서 ‘예전 사무실로 보기’를 켜요. 익숙해질 때까지 당분간 함께 둘게요. 직원과 업무는 그대로이고, 언제든 다시 바꿀 수 있어요.',
    en: 'If the new office still feels unfamiliar, turn on “Use the previous office” in [Office settings]. We’re keeping it for now while you settle in. Your staff and tasks stay the same, and you can switch back anytime.',
    ja: '新しいオフィスにまだ慣れないときは、[オフィス設定]で「以前のオフィスで見る」をオンにします。慣れるまで当面は残しておきます。スタッフと業務はそのままで、いつでも戻せます。',
    zh: '如果还不习惯新办公室，请在[办公室设置]里打开“使用原来的办公室”。在您习惯之前会暂时保留。员工和工作保持不变，随时可以换回来。',
  },
  // 둘러보기 — 회사 운영
  'og.mode.title': { ko: '업무 모드로 바꾸기', en: 'Switch to work mode', ja: '業務モードに切り替え', zh: '切换到工作模式' },
  'og.mode.body': {
    ko: '사무실 그림 없이 목록과 표로만 일하고 싶으면 [업무]를 눌러요. 직원과 업무는 그대로이고, 언제든 다시 바꿀 수 있어요.',
    en: 'If you would rather work with lists and tables only, click [Work]. Your staff and tasks stay the same, and you can switch back anytime.',
    ja: 'オフィスの絵なしで一覧と表だけで働きたいときは[業務]を押します。スタッフと業務はそのままで、いつでも戻せます。',
    zh: '如果只想用列表和表格工作，请点击[工作]。员工和工作保持不变，随时可以切换回来。',
  },

  // 연습
  'og.tut.x1': {
    ko: '상황판(오늘의 업무)을 열었어요. 연습 직원 {lead}에게 일을 맡겨 볼게요. 예시 ‘{example}’를 누르고 [{lead}에게 맡기기]를 눌러 보세요.',
    en: 'The status board (Today) is open. Let’s give {lead}, a practice staff member, a job. Click the example ‘{example}’, then click [Hand off to {lead}].',
    ja: '状況ボード(今日の業務)を開きました。練習スタッフの{lead}さんに仕事を任せてみましょう。例の「{example}」を押し、[{lead}に任せる]を押してください。',
    zh: '已打开状态板（今日工作）。来给练习员工{lead}分配一项工作吧。点击示例“{example}”，再点击[交给 {lead}]。',
  },
  'og.tut.x2': {
    ko: '{lead} 이름 앞에 ?가 떴어요. 대표님의 허락을 기다린다는 뜻이에요. 화면 위 알림이나 직원을 눌러 허락해 보세요.',
    en: 'A ? appeared before {lead}’s name. It means they are waiting for your permission. Click the alert at the top or the staff member and give permission.',
    ja: '{lead}さんの名前の前に?が出ました。許可を待っているという意味です。画面上の通知かスタッフをクリックして許可してください。',
    zh: '{lead}的名字前出现了 ?，表示正在等您许可。点击顶部通知或该员工，给予许可。',
  },
  'og.tut.x2wait': {
    ko: '허용했어요. 직원이 자리로 돌아가 일을 시작했어요. ‘착수 보고’도 보냈어요.',
    en: 'You allowed it. The staff member went back to their desk and started working. They also sent a start report.',
    ja: '許可しました。スタッフが席に戻って仕事を始めました。「着手報告」も送りました。',
    zh: '已允许。员工回到座位开始工作，并发送了“开工报告”。',
  },
  'og.tut.x3wait': {
    ko: '직원이 자리에서 일하는 중이에요. 중간에 ‘중간 보고’가 오고, 끝나면 ‘완료 보고’가 와요.',
    en: 'The staff member is working at their desk. A progress report comes partway through, and a final report when it’s done.',
    ja: 'スタッフが席で仕事をしています。途中で「中間報告」が、終わると「完了報告」が届きます。',
    zh: '员工正在座位上工作。中途会收到“中期报告”，完成后会收到“完成报告”。',
  },
  'og.tut.x4': {
    ko: '일이 끝났어요. 상황판의 ‘처리 대기’에 온 완료 보고를 눌러 결과를 확인해 보세요. 나중에는 진열대(보고·결과물)에도 모여요.',
    en: 'The work is done. Click the final report under ‘Needs you’ on the status board to check the result. Later it is also kept on the display shelf (Reports & results).',
    ja: '仕事が終わりました。状況ボードの「処理待ち」に届いた完了報告を押して結果を確認してください。あとで陳列棚(報告・成果物)にも集まります。',
    zh: '工作完成了。点击状态板“待处理”中的完成报告查看结果。之后也会收录到陈列架（报告与成果）中。',
  },
  'og.tut.b1': {
    ko: '여러 직원의 생각이 필요하면 회의를 열어요. ‘회의실’ 이름표를 눌러 보세요.',
    en: 'Hold a meeting when you need ideas from several staff. Click the meeting room label.',
    ja: '複数のスタッフの考えが必要なときは会議を開きます。「会議室」の名札を押してみてください。',
    zh: '需要多名员工的想法时可以开会。请点击“会议室”标签。',
  },
  'og.tut.b4': {
    ko: '상황판을 열고 위쪽 [보드]를 눌러, 회의 결과로 만든 카드를 확인해요.',
    en: 'Open the status board and click [Board] at the top to see the cards made from the meeting.',
    ja: '状況ボードを開き、上の[ボード]を押して、会議の結果からできたカードを確認します。',
    zh: '打开状态板，点击上方的[看板]，查看根据会议结果生成的卡片。',
  },
  'og.tut.b5': {
    ko: '회의록은 회의실에 남아요. 회의실을 누르면 언제든 다시 볼 수 있어요. 마무리할까요?',
    en: 'The minutes stay in the meeting room. Click the room to read them again anytime. Shall we wrap up?',
    ja: '議事録は会議室に残ります。会議室をクリックすればいつでも見返せます。終わりにしますか?',
    zh: '会议纪要会保留在会议室中，点击会议室随时可以查看。要结束吗？',
  },

  // 처음 안내
  'og.onb.desc': {
    ko: 'AI 직원들이 일하는 내 사무실이에요. 직원을 눌러 일을 맡기고, 허락할 일만 확인하고, 결과를 받아요.',
    en: 'Your own office, staffed by AI. Click a staff member to give them work, approve only what matters, and get the results.',
    ja: 'AIスタッフが働く、あなたのオフィスです。スタッフをクリックして仕事を任せ、必要なことだけ許可し、結果を受け取ります。',
    zh: '这是由 AI 员工工作的您的办公室。点击员工分配工作，只确认需要许可的事，然后收取结果。',
  },
  'og.onb.taskDesc': { ko: '직원이나 상황판을 눌러 할 일을 적어요', en: 'Click a staff member or the status board and write the job', ja: 'スタッフか状況ボードを押して仕事を書きます', zh: '点击员工或状态板，填写工作' },
  'og.onb.approveDesc': { ko: '이름 앞에 ?가 뜬 직원을 눌러 허락해요', en: 'Click the staff member with a ? and allow it', ja: '名前の前に?が出たスタッフを押して許可します', zh: '点击名字前有 ? 的员工并许可' },
  'og.onb.resultDesc': { ko: '상황판과 진열대에 모여요', en: 'Kept on the status board and display shelf', ja: '状況ボードと陳列棚に集まります', zh: '汇总在状态板和陈列架上' },
  'og.onb.laterNote': {
    ko: '나중에 하기를 누르면 안내를 닫고 사무실로 가요. 도움말이나 설정 › 안내의 ‘처음 안내 다시 보기’에서 언제든 다시 열 수 있어요.',
    en: 'If you choose Later, the guide closes and you go to the office. You can open it again anytime from Help or Settings › Guide.',
    ja: '「あとで」を押すと案内を閉じてオフィスへ移動します。ヘルプや設定 › 案内からいつでも開き直せます。',
    zh: '选择“稍后”会关闭引导并进入办公室。随时可以从帮助或 设置 › 引导 重新打开。',
  },
  'og.onb.mode.title': { ko: '어느 화면으로 시작할까요?', en: 'Which screen would you like to start with?', ja: 'どの画面から始めますか?', zh: '从哪个界面开始？' },
  'og.onb.mode.desc': {
    ko: '하는 일은 똑같고 보이는 모습만 달라요. 화면 위쪽에서 언제든 바꿀 수 있어요.',
    en: 'Both do the same work and only look different. You can switch anytime at the top of the screen.',
    ja: 'できることは同じで、見た目だけが違います。画面の上でいつでも切り替えられます。',
    zh: '功能完全相同，只是外观不同。随时可以在屏幕上方切换。',
  },
  'og.onb.mode.office': { ko: '사무실 모드 · 추천', en: 'Office mode · Recommended', ja: 'オフィスモード · おすすめ', zh: '办公室模式 · 推荐' },
  'og.onb.mode.officeDesc': { ko: '사무실에서 직원을 눌러 일을 시켜요', en: 'Click staff in the office to give them work', ja: 'オフィスでスタッフをクリックして仕事を頼みます', zh: '在办公室点击员工分配工作' },
  'og.onb.mode.work': { ko: '업무 모드', en: 'Work mode', ja: '業務モード', zh: '工作模式' },
  'og.onb.mode.workDesc': { ko: '그림 없이 목록과 표로만 일해요', en: 'Lists and tables only, no graphics', ja: '絵なしで一覧と表だけで働きます', zh: '没有图画，只用列表和表格' },

  // 이런 방법도 있어요
  'og.way.staff.title': { ko: '사무실에서 직원을 눌러 시키기', en: 'Click staff in the office', ja: 'オフィスでスタッフを押して頼む', zh: '在办公室点击员工' },
  'og.way.staff.body': {
    ko: '직원을 누르면 바로 말을 걸 수 있어요. 상황판이나 회의실처럼 파란 이름표가 붙은 물건을 누르면 그 기능이 열려요.',
    en: 'Click a staff member to talk to them right away. Click an object with a blue label, such as the status board or meeting room, to open that feature.',
    ja: 'スタッフを押すとすぐに話しかけられます。状況ボードや会議室など、青い名札の付いた物を押すとその機能が開きます。',
    zh: '点击员工即可直接对话。点击状态板、会议室等带蓝色标签的物品，即可打开对应功能。',
  },

  // 도움말 — 사무실 조작
  'og.ctrl.title': { ko: '사무실 조작', en: 'Office controls', ja: 'オフィスの操作', zh: '办公室操作' },
  'og.ctrl.drag': { ko: '끌기', en: 'Drag', ja: 'ドラッグ', zh: '拖动' },
  'og.ctrl.dragDo': { ko: '화면 옮기기', en: 'Move around', ja: '画面を動かす', zh: '移动画面' },
  'og.ctrl.scroll': { ko: '스크롤', en: 'Scroll', ja: 'スクロール', zh: '滚动' },
  'og.ctrl.scrollDo': { ko: '크게 보기, 작게 보기', en: 'Zoom in and out', ja: '拡大・縮小', zh: '放大、缩小' },
  'og.ctrl.click': { ko: '누르기', en: 'Click', ja: 'クリック', zh: '点击' },
  'og.ctrl.clickDo': { ko: '직원과 이야기하기, 물건의 기능 열기', en: 'Talk to staff, open an object’s feature', ja: 'スタッフと話す、物の機能を開く', zh: '与员工对话、打开物品的功能' },
  'og.ctrl.escDo': { ko: '열린 창 닫기', en: 'Close the open pane', ja: '開いている画面を閉じる', zh: '关闭已打开的窗口' },
  'og.ctrl.rotateDo': { ko: '꾸미는 중에 가구 돌리기', en: 'Turn furniture while decorating', ja: '模様替え中に家具を回す', zh: '装饰时旋转家具' },
  'og.ctrl.undoDo': { ko: '꾸민 것 되돌리기', en: 'Undo decorating', ja: '模様替えを元に戻す', zh: '撤销装饰' },

  // 처음 힌트
  'og.hint.office': {
    ko: '직원을 누르면 말을 걸 수 있고, 파란 이름표가 붙은 물건을 누르면 그 기능이 열려요.',
    en: 'Click a staff member to talk to them, or click an object with a blue label to open that feature.',
    ja: 'スタッフを押すと話しかけられ、青い名札の付いた物を押すとその機能が開きます。',
    zh: '点击员工可以对话，点击带蓝色标签的物品可以打开对应功能。',
  },
} satisfies Record<string, { ko: string; en: string; ja: string; zh: string }>
