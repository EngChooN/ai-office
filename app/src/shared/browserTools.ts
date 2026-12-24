// 브라우저 장비(Playwright MCP): 장비 이름과 도구 판정 — 결재·자동결재가 같은 기준을 쓴다 (electron 없이 테스트한다)
// 대표 결정(2026-10-25): 직원 전용 브라우저를 따로 띄운다. 조회는 결재 없이, 이동·클릭·입력·업로드·제출은 결재함으로

/** 장비 목록에 늘 보이는 앱 기본 장비 이름 = 세션 mcpServers 키 (도구 이름은 mcp__office-browser__browser_*) */
export const BROWSER_EQUIPMENT = 'office-browser'
export const BROWSER_TOOL_PREFIX = `mcp__${BROWSER_EQUIPMENT}__`
/** 직원이 대표 말을 받아 브라우저 자동 허용을 켜고 끄는 사무실 도구 — 켜기는 늘 결재함에서 대표가 승인한다 */
export const BROWSER_AUTO_TOOL = 'mcp__office__browser_auto'

/** 화면을 바꾸지 않고 보기만 하는 도구 — 결재 없이 허용 */
const READ_TOOLS = new Set([
  'browser_snapshot',
  'browser_take_screenshot',
  'browser_console_messages',
  'browser_network_requests',
  'browser_wait_for',
  'browser_generate_locator',
  'browser_resize',
  'browser_close',
])

/**
 * 브라우저 도구 판정: 'allow' = 결재 없이, 'wait' = 결재함(자동결재 중에도 대표를 기다린다), null = 브라우저 도구가 아님.
 * 모르는 도구(새 버전에서 생긴 것)는 기다린다
 */
export function browserVerdict(tool: string, input: Record<string, unknown>): 'allow' | 'wait' | null {
  if (!tool.startsWith(BROWSER_TOOL_PREFIX)) return null
  const name = tool.slice(BROWSER_TOOL_PREFIX.length)
  if (READ_TOOLS.has(name) || name.startsWith('browser_verify_')) return 'allow'
  // 탭은 목록 보기만 조회 — 새 탭·닫기·고르기는 이동과 같다
  if (name === 'browser_tabs') return input.action === 'list' ? 'allow' : 'wait'
  return 'wait'
}

/** 결재는 필요 없지만 대표가 보던 화면을 바꾸는 것 — 새 화면을 보기 전에는 이것도 막는다 */
const CHANGES_VIEW = new Set(['browser_resize', 'browser_close'])

/** 대표가 화면을 바꾼 뒤, 새 화면을 보고 나서야 해도 되는 도구인가. 결재가 필요한지(browserVerdict)와는 따로 본다 */
export function needsFreshLook(tool: string, input: Record<string, unknown>): boolean {
  const verdict = browserVerdict(tool, input)
  return verdict === 'wait' || (verdict === 'allow' && CHANGES_VIEW.has(tool.slice(BROWSER_TOOL_PREFIX.length)))
}

/**
 * 브라우저 자동 허용(장비 설정 browserAuto)을 켠 직원이 자동결재·자율 진행 중 결재 없이 하는 조작.
 * 대표 결정(2026-11-09): 이동·클릭·입력·게시·전송·파일 올리기까지 허용. 페이지 코드 실행·쿠키·저장소·네트워크 가로채기·파일로 남기기는 계속 기다린다
 */
const AUTO_TOOLS = new Set([
  'browser_navigate',
  'browser_navigate_back',
  'browser_navigate_forward',
  'browser_reload',
  'browser_tabs',
  'browser_click',
  'browser_hover',
  'browser_drag',
  'browser_drop',
  'browser_type',
  'browser_press_key',
  'browser_press_sequentially',
  'browser_keydown',
  'browser_keyup',
  'browser_fill_form',
  'browser_select_option',
  'browser_check',
  'browser_uncheck',
  'browser_file_upload',
  'browser_handle_dialog',
  'browser_mouse_click_xy',
  'browser_mouse_down',
  'browser_mouse_up',
  'browser_mouse_move_xy',
  'browser_mouse_drag_xy',
  'browser_mouse_wheel',
  'browser_find',
  'browser_highlight',
  'browser_hide_highlight',
])

/** 로그인·결제 칸 이름 — 여기에 입력하면 자동 허용 중에도 대표를 기다린다 (대표 결정 2026-11-09) */
export const SECRET_FIELD =
  /pass(word|wd|code)|\bpass\b|비밀\s*번호|비번|암호|\bpin\b|\botp\b|인증\s*번호|보안\s*코드|card|카드|\bcvc\b|\bcvv\b|security code|expir|유효\s*기간|계좌|account number|iban|routing|결제|payment|billing|credit|신용|주민|ssn|social security|パスワード|暗証|カード|口座|決済|密码|口令|银行卡|卡号|账号|支付|验证码/i
/** 카드번호처럼 보이는 값 (숫자 13~19자리, 빈칸·- 허용) */
const CARD_NUMBER = /(?:\d[ -]?){12,18}\d/

const fieldText = (v: unknown) => (typeof v === 'string' ? v : '')

/** 이 조작이 로그인·결제 칸에 값을 넣는가 (칸 이름 또는 넣는 값으로 가려낸다) */
export function isSecretBrowserInput(name: string, input: Record<string, unknown>): boolean {
  if (name === 'browser_fill_form') {
    const fields = Array.isArray(input.fields) ? (input.fields as Record<string, unknown>[]) : []
    return fields.some((f) => SECRET_FIELD.test(`${fieldText(f?.name)} ${fieldText(f?.type)}`) || CARD_NUMBER.test(fieldText(f?.value)))
  }
  if (name === 'browser_type' || name === 'browser_press_sequentially' || name === 'browser_select_option') {
    const values = Array.isArray(input.values) ? input.values.map(fieldText).join(' ') : ''
    return SECRET_FIELD.test(`${fieldText(input.element)} ${fieldText(input.ref)}`) || CARD_NUMBER.test(`${fieldText(input.text)} ${values}`)
  }
  return false
}

/** 직원이 브라우저 앞에서 기다리는 결재 한 건 — 로그인·결제 칸이 먼저 */
export function browserAsk<T extends { toolName: string; isSecretField?: boolean }>(approvals: T[]): T | undefined {
  const asks = approvals.filter((a) => a.toolName.startsWith(BROWSER_TOOL_PREFIX))
  return asks.find((a) => a.isSecretField) ?? asks[0]
}

/** 그 결재의 종류: 로그인·결제 칸 / 그 밖 / 없음 */
export function browserAskOf(approvals: { toolName: string; isSecretField?: boolean }[]): 'secret' | 'ask' | null {
  const ask = browserAsk(approvals)
  return ask ? (ask.isSecretField ? 'secret' : 'ask') : null
}

/** 성공하면 지금 화면을 본 것으로 치는 도구. 기록 조회·탭 목록·기다리기는 화면을 본 것이 아니다 */
export const isBrowserLook = (tool: string) => tool === `${BROWSER_TOOL_PREFIX}browser_snapshot` || tool === `${BROWSER_TOOL_PREFIX}browser_take_screenshot`

/** 브라우저 도구의 답이 실패면 그 글, 성공이면 null. 실패 표시 없이 '### Error' 글로만 오는 답도 실패로 본다 */
export function browserToolError(result: unknown): string | null {
  const text = JSON.stringify(result ?? null)
  return (result as { isError?: unknown } | null)?.isError === true || /"### Error\b/.test(text) ? text : null
}

/** 알림 창·파일 고르기가 떠 있으면 화면 보기가 이 말로 실패한다 (Playwright MCP) */
export const isModalBlock = (text: string) => text.includes('does not handle the modal state')

/** 떠 있는 알림 창에 답하거나 파일 고르기를 취소하는 것인가 — 이것을 해야 화면을 볼 수 있다 */
export const clearsBrowserModal = (tool: string, input: Record<string, unknown>) =>
  tool === `${BROWSER_TOOL_PREFIX}browser_handle_dialog` || (tool === `${BROWSER_TOOL_PREFIX}browser_file_upload` && !(Array.isArray(input.paths) && input.paths.length))

/**
 * 브라우저 자동 허용을 켠 직원에게 이 조작을 결재 없이 넘겨도 되는가: 'allow' | 'wait', 브라우저 도구가 아니면 null.
 * 조회는 원래 허용, 위 목록의 조작은 로그인·결제 칸 입력만 빼고 허용, 나머지(모르는 새 도구 포함)는 기다린다
 */
export function browserAutoVerdict(tool: string, input: Record<string, unknown>): 'allow' | 'wait' | null {
  const base = browserVerdict(tool, input)
  if (base !== 'wait') return base
  const name = tool.slice(BROWSER_TOOL_PREFIX.length)
  if (!AUTO_TOOLS.has(name)) return 'wait'
  return isSecretBrowserInput(name, input) ? 'wait' : 'allow'
}
