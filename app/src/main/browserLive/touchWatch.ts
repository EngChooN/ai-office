// 바깥 크롬 창을 대표가 만지는지 알아차리기: 페이지마다(남의 틀 안까지) 누르기·글쓰기를 듣고 앱에 알린다. 무엇을 썼는지는 담지 않는다.
// 페이지와 떨어진 자리(따로 된 실행 세계)에서 들어 페이지가 보거나 흉내 낼 수 없다. 주소칸·탭 줄은 페이지 밖이라 들리지 않는다 — 바뀐 결과로 안다 (outsideWatch)

const WORLD = 'office-touch'
const TELL = '__officeTouched'

/** 글을 썼다 / 그 밖의 누르기 / 이 탭이 보이기 시작했다 (탭을 바꿨거나 새로 열었다) */
export type Touch = 'type' | 'press' | 'shown'

// inputType이 없는 input은 자동 완성이나 파일 넣기처럼 손으로 쓴 것이 아니다
const SCRIPT = `(() => {
  const tell = (kind) => globalThis.${TELL}?.(kind)
  const on = (type, kind, isOk = () => true) => addEventListener(type, (e) => { if (e.isTrusted && isOk(e)) tell(kind) }, { capture: true, passive: true })
  on('pointerdown', 'press')
  on('keydown', 'press')
  on('compositionstart', 'type')
  on('input', 'type', (e) => !!e.inputType)
  if (parent !== self) return
  const tellShown = () => document.visibilityState === 'visible' && tell('shown')
  addEventListener('visibilitychange', tellShown, { capture: true })
  tellShown()
})()`

/** 새로 붙은 탭·틀 하나에 보낼 명령들 */
export const watchCommands: [string, object][] = [
  ['Page.enable', {}],
  ['Runtime.enable', {}],
  ['Runtime.addBinding', { name: TELL, executionContextName: WORLD }],
  ['Page.addScriptToEvaluateOnNewDocument', { source: SCRIPT, worldName: WORLD, runImmediately: true }],
  // 다른 프로세스에서 도는 틀(결제 틀 등)도 붙는다
  ['Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }],
]

export const readTouch = (params: { name?: string; payload?: string }): Touch | null => (params.name !== TELL ? null : params.payload === 'type' || params.payload === 'shown' ? params.payload : 'press')
