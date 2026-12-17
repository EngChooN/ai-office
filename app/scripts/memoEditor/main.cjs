// 메모 편집기 시험용 전자 창 — 보이지 않게 띄우고, 조작은 시험 쪽에서 CDP로 한다 (launch.mts)
const { app, BrowserWindow, Menu } = require('electron')

if (process.platform === 'darwin') {
  app.setActivationPolicy('prohibited') // 독 아이콘·앞으로 나오기 막기
  app.dock?.hide()
}
Menu.setApplicationMenu(null) // 기본 메뉴의 복사·붙이기 단축키가 시스템 클립보드를 건드리지 않게
// 시험 프로세스가 갑자기 죽어도 이 창만 남지 않게 1초마다 확인한다
setInterval(() => { try { process.kill(Number(process.env.MEMO_EDITOR_OWNER), 0) } catch { app.exit(0) } }, 1000)

app.whenReady().then(() => {
  const win = new BrowserWindow({ show: false, width: 1000, height: 900, webPreferences: { backgroundThrottling: false, spellcheck: false } })
  return win.loadFile(process.env.MEMO_EDITOR_PAGE)
}).catch((e) => { console.error(e); app.exit(1) })
