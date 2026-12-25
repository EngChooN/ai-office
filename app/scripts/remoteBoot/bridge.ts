// 셸·미리 불러오기가 넣어 주는 통로 흉내 — 앱 코드보다 먼저 불린다. 보낸 말은 bootSent에, 난 오류는 bootErrors에 모은다
const w = window as unknown as Record<string, unknown>
const errors: string[] = (w.bootErrors = [])
const sent: string[] = (w.bootSent = [])
window.addEventListener('error', (e) => errors.push(e.error?.stack ?? e.message))
window.addEventListener('unhandledrejection', (e) => errors.push(e.reason?.stack ?? String(e.reason)))

const postMessage = (text: string) => void sent.push(text)
if (__OFFICE_SHELL__ === 'remote') {
  window.officeRemoteBridge = { postMessage, setOnMessage: () => {} }
  window.officeRemoteShell = { platform: 'win32' }
} else window.OfficeBridge = { postMessage, onmessage: null }
