// 결재 카드 "결과 한 줄" 중 브라우저·컴퓨터 조작 도구 (electron 없이 테스트한다)
// 이름 표에 있는 도구만 문장으로, 모르는 도구·애매한 입력은 null — 원칙은 approvalEffect.ts와 같다

import { tk, type I18nText } from './i18n/index.ts'
import { BROWSER_TOOL_PREFIX } from './browserTools.ts'
import { COMPUTER_TOOL_PREFIX } from './computerTools.ts'
import { MASK, maskSecrets } from './redact.ts'
import type { Approval } from './types'

/** 문장에 그대로 넣는 입력 글자 상한 (넘으면 글자 수만 말한다) */
const TYPED_MAX = 30
/** 화면 요소 설명(모델이 적은 글) 상한 — 넘으면 문장으로 만들지 않는다 */
const ELEMENT_MAX = 40
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/

const short = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() && v.length <= max && !HIDDEN.test(v) ? maskSecrets(v.trim()) : null)
const count = (v: unknown) => (Array.isArray(v) ? v.length : 0)

function hostOf(url: unknown): string | null {
  if (typeof url !== 'string') return null
  try {
    const u = new URL(url)
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname ? u.hostname : null
  } catch {
    return null
  }
}

/** 비밀번호·인증번호 칸 이름 — 짧은 한 줄이거나, 길어도 공백 없는 영문·숫자·기호뿐이면 비밀번호로 보고 가린다 ('비밀번호 재설정 문의' 같은 긴 글은 읽어야 하므로 보인다) */
const PASSWORD_FIELD = /pass(word|wd|code)|\bpin\b|\botp\b|\bcvc\b|\bcvv\b|비밀\s*번호|비번|암호|인증\s*번호|보안\s*코드|パスワード|暗証|密码|口令|验证码/i
const PASSWORD_MAX = 64
function isPasswordInput(field: unknown, value: string) {
  if (typeof field !== 'string' || !PASSWORD_FIELD.test(field)) return false
  const v = value.trim() // 끝에 붙은 줄바꿈(입력 뒤 엔터)은 여러 줄 글이 아니다
  return (v.length <= PASSWORD_MAX && !/[\r\n]/.test(v)) || /^[\x21-\x7e]+$/.test(v)
}
const isTypeTool = (name: string) => name === 'browser_type' || name === 'browser_press_sequentially'
const fieldValue = (v: unknown) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))
/** 폼 칸의 이름·설명 어느 쪽에 적혀도 비밀번호 칸으로 본다 */
const isPasswordField = (f: Record<string, unknown>) => fieldValue(f.value) !== '' && [f.name, f.element].some((label) => isPasswordInput(label, fieldValue(f.value)))

/** 브라우저 입력에서 비밀번호 칸 값만 ***로 바꾼 사본 — 기록·알림에 남길 요약용. 가릴 게 없으면 받은 입력을 그대로 돌려준다 */
export function maskPasswordInput(toolName: string, input: Record<string, unknown>): Record<string, unknown> {
  if (!toolName.startsWith(BROWSER_TOOL_PREFIX)) return input
  const name = toolName.slice(BROWSER_TOOL_PREFIX.length)
  if (isTypeTool(name)) return typeof input.text === 'string' && input.text && isPasswordInput(input.element, input.text) ? { ...input, text: MASK } : input
  if (name !== 'browser_fill_form' || !Array.isArray(input.fields)) return input
  const isSecret = (f: unknown): f is Record<string, unknown> => !!f && typeof f === 'object' && isPasswordField(f as Record<string, unknown>)
  return input.fields.some(isSecret) ? { ...input, fields: input.fields.map((f) => (isSecret(f) ? { ...f, value: MASK } : f)) } : input
}

/** 안 보이거나 글 순서를 바꾸는 글자는 [U+202E]처럼 드러낸다 (줄바꿈·탭·이모지를 잇는 글자는 그대로) */
const reveal = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, (c, at: number, all: string) =>
      c === '\u200d' && isEmojiJoin(all, at) ? c : `[U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}]`,
    )
const isEmojiJoin = (s: string, at: number) => /[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f]$/u.test(s.slice(Math.max(0, at - 2), at)) && /^\p{Extended_Pictographic}/u.test(s.slice(at + 1, at + 3))

/**
 * 브라우저로 보낼 글 전문 (결재 카드의 '보낼 글' 블록). 폼은 '칸 이름: 값'을 줄마다.
 * 줄이지 않는다 — 길면 화면이 접는다(foldSendText). 짧은 한 줄 입력은 효과 문장에 이미 다 보이므로 없음
 */
export function sendTextOf(toolName: string, input: Record<string, unknown>): string | undefined {
  if (!toolName.startsWith(BROWSER_TOOL_PREFIX)) return undefined
  const name = toolName.slice(BROWSER_TOOL_PREFIX.length)
  if (isTypeTool(name)) {
    const { text } = input
    if (typeof text !== 'string' || !text) return undefined
    // 비밀번호 칸은 짧아도 전문(***)을 준다 — 전문이 있으면 화면이 가리지 않은 원문을 보이지 않는다
    if (isPasswordInput(input.element, text)) return MASK
    return short(text, TYPED_MAX) ? undefined : maskSecrets(reveal(text))
  }
  if (name === 'browser_fill_form' && count(input.fields)) {
    const lines = (input.fields as unknown[]).map((raw, i) => {
      const f = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
      const label = [f.name, f.element].find((v): v is string => typeof v === 'string' && !!v.trim())
      // 여러 줄 값은 들여 써서 다른 칸처럼 읽히지 않게 한다
      return `${label ? reveal(label.trim()).replace(/\s+/g, ' ') : `#${i + 1}`}: ${isPasswordField(f) ? MASK : reveal(fieldValue(f.value)).replace(/\n/g, '\n    ')}`
    })
    return maskSecrets(lines.join('\n'))
  }
  return undefined
}

/** 보낼 글 전문이 있는 결재인지 — 전문이 보이는 화면에서만 승인한다. 전문을 안 보이는 화면(바탕화면 비서·메뉴 막대·한꺼번에 승인 등)은 승인 대신 '열기'를 둔다 */
export const hasSendText = (a: Pick<Approval, 'sendText'>) => !!a.sendText

/**
 * 요약(summary)만 보이는 곳(휴대폰 앱·비서 제안)에서 브라우저로 입력할 글이 다 보이지 않는지.
 * 짧은 글은 전문이 따로 없는데, 칸 설명이 길면 글이 잘린 요약 밖으로 밀린다 — 요약이 온전한 JSON이고 입력할 글이 들어 있을 때만 다 보인다고 본다
 */
export function isTypedTextCut(a: Pick<Approval, 'toolName' | 'summary' | 'sendText'>): boolean {
  if (hasSendText(a) || !a.toolName.startsWith(BROWSER_TOOL_PREFIX)) return false
  const name = a.toolName.slice(BROWSER_TOOL_PREFIX.length)
  if (!isTypeTool(name) && name !== 'browser_fill_form') return false
  try {
    const input = JSON.parse(a.summary) as Record<string, unknown> | null
    return isTypeTool(name) ? typeof input?.text !== 'string' : !Array.isArray(input?.fields)
  } catch {
    return true
  }
}

/** 보낼 글을 접는 길이 */
export const SEND_TEXT_FOLD = 2000
/** 접힌 글과 뒤에 남은 글자 수 (짧으면 rest 0). 이모지 한가운데를 자르지 않는다 */
export function foldSendText(text: string, max = SEND_TEXT_FOLD): { head: string; rest: number } {
  if (text.length <= max) return { head: text, rest: 0 }
  const head = text.slice(0, /[\ud800-\udbff]/.test(text[max - 1]) ? max - 1 : max)
  return { head, rest: text.length - head.length }
}

/** 전문 블록이 바로 아래 붙는 카드의 제목: '글자 n자를 입력해요' → '아래 글을 입력해요' (블록이 없는 알림·기록은 글자 수 문장 그대로) */
export function headlineWithSendText(e: I18nText): I18nText {
  if (e.key === 'approval.effect.browserTypeLong') return tk('approval.effect.browserTypeBelow')
  const what = e.params?.what
  return e.key === 'approval.effect.thenEnter' && what && typeof what === 'object' ? tk('approval.effect.thenEnter', { what: headlineWithSendText(what as I18nText) }) : e
}

/** 입력할 글자: 짧으면 그대로, 길거나 안 보이는 글자가 있으면 글자 수만 */
function typed(key: 'approval.effect.browserType' | 'approval.effect.computerType', text: unknown, submit = false, field?: unknown): I18nText | null {
  if (typeof text !== 'string' || !text) return null
  const shown = short(text, TYPED_MAX) && (isPasswordInput(field, text) ? MASK : short(text, TYPED_MAX))
  const base = shown ? tk(key, { text: shown }) : tk(`${key}Long`, { n: text.length })
  return submit ? tk('approval.effect.thenEnter', { what: base }) : base
}

function browserEffect(name: string, input: Record<string, unknown>): I18nText | null {
  const element = short(input.element, ELEMENT_MAX)
  switch (name) {
    case 'browser_navigate': {
      const host = hostOf(input.url)
      return host ? tk('approval.effect.browserOpen', { host }) : null
    }
    case 'browser_navigate_back':
      return tk('approval.effect.browserBack')
    case 'browser_navigate_forward':
      return tk('approval.effect.browserForward')
    case 'browser_reload':
      return tk('approval.effect.browserReload')
    case 'browser_click':
      return element ? tk('approval.effect.browserClick', { element }) : tk('approval.effect.browserClickSome')
    case 'browser_type':
    case 'browser_press_sequentially':
      return typed('approval.effect.browserType', input.text, input.submit === true, input.element)
    case 'browser_fill_form':
      return count(input.fields) ? tk('approval.effect.browserFill', { n: count(input.fields) }) : null
    case 'browser_select_option':
      return tk('approval.effect.browserSelect')
    case 'browser_press_key': {
      const key = short(input.key, 20)
      return key ? tk('approval.effect.pressKey', { key }) : null
    }
    case 'browser_file_upload': {
      const paths = Array.isArray(input.paths) ? input.paths : []
      const first = paths.length ? short(String(paths[0]).split('/').pop(), 80) : null
      return first ? tk('approval.effect.browserUpload', { name: first, n: paths.length }) : null
    }
    case 'browser_tabs':
      return input.action === 'new' ? tk('approval.effect.tabNew') : input.action === 'close' ? tk('approval.effect.tabClose') : input.action === 'select' ? tk('approval.effect.tabSelect') : null
    case 'browser_handle_dialog':
      return tk(input.accept === false ? 'approval.effect.dialogDismiss' : 'approval.effect.dialogAccept')
    case 'browser_evaluate':
    case 'browser_run_code':
      return tk('approval.effect.unknown.pageCode')
    default:
      return null
  }
}

const CLICKS = new Set(['left_click', 'right_click', 'middle_click', 'double_click', 'triple_click'])

function computerEffect(input: Record<string, unknown>): I18nText | null {
  const action = input.action
  const c = input.coordinate
  const at = Array.isArray(c) && c.length >= 2 && typeof c[0] === 'number' && typeof c[1] === 'number' ? { x: c[0], y: c[1] } : null
  if (typeof action !== 'string') return null
  if (CLICKS.has(action)) return at ? tk('approval.effect.computerClick', at) : tk('approval.effect.computerClickHere')
  switch (action) {
    case 'type':
      return typed('approval.effect.computerType', input.text)
    case 'key': {
      const key = short(input.text, 30)
      return key ? tk('approval.effect.pressKey', { key }) : null
    }
    case 'scroll':
      return tk('approval.effect.computerScroll')
    case 'mouse_move':
      return at ? tk('approval.effect.computerMove', at) : null
    case 'left_click_drag':
      return tk('approval.effect.computerDrag')
    default:
      return null
  }
}

/** 브라우저·컴퓨터 조작 도구의 효과 문장. 이 장비의 도구가 아니거나 풀 수 없으면 null */
export function uiEffect(toolName: string, input: Record<string, unknown>): I18nText | null {
  if (toolName.startsWith(BROWSER_TOOL_PREFIX)) return browserEffect(toolName.slice(BROWSER_TOOL_PREFIX.length), input)
  if (toolName === `${COMPUTER_TOOL_PREFIX}computer`) return computerEffect(input)
  return null
}
