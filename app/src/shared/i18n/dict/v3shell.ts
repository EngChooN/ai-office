// 2.0 3단계 화면 문구 (v3shell)
export default {
  // 자동 승인 켜짐 배지 (시안 shell auto-on): PC 메뉴판 아래 · 폰 본문 첫 줄. 누르면 설정 › AI·업무 › 자동 승인
  'v3shell.auto.on': { ko: '자동 승인 켜짐 · {until}', en: 'Auto-approve on · {until}', ja: '自動承認オン · {until}', zh: '自动审批已开启 · {until}' },
  'v3shell.auto.fullOn': { ko: '완전 자율 켜짐 · {until}', en: 'Full autonomy on · {until}', ja: '完全自律オン · {until}', zh: '完全自主已开启 · {until}' },
  'v3shell.auto.until': { ko: '{time}까지', en: 'until {time}', ja: '{time}まで', zh: '至 {time}' },
  'v3shell.auto.untilOff': { ko: '끌 때까지', en: 'until turned off', ja: 'オフにするまで', zh: '直到关闭' },
  'v3shell.auto.open': { ko: '{label} · 눌러서 설정 보기', en: '{label} · open settings', ja: '{label} · 押して設定を開く', zh: '{label} · 点按查看设置' },
  'v3shell.auto.phoneDesc': { ko: '안전한 일만 대신 승인해요 · 누르면 설정', en: 'Approves only safe work for you · tap for settings', ja: '安全な作業だけ代わりに承認します · 押すと設定', zh: '只代为审批安全的工作 · 点按打开设置' },
  // 메뉴판 아래 코인 칩 (게임 돈은 코인, ₩는 진짜 돈에만)
  'v3shell.coin': { ko: '가진 코인 {n} · 상점에서 써요', en: 'Coins {n} · spend them in the shop', ja: '所持コイン {n} · ショップで使えます', zh: '持有金币 {n} · 可在商店使用' },
  // 일하는 중 표시 (시안 shell progress)
  'v3shell.working': { ko: '일하는 중 {n}', en: 'Working {n}', ja: '作業中 {n}', zh: '工作中 {n}' },
  'v3shell.workingTitle': { ko: '직원 {n}명이 일하는 중 · 누르면 오늘의 업무', en: '{n} staff working · opens Today', ja: 'スタッフ{n}人が作業中 · 押すと今日の業務', zh: '{n} 名员工正在工作 · 点按打开今日工作' },
} satisfies Record<string, { ko: string; en: string; ja: string; zh: string }>
