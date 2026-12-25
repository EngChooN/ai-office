import { macCommands, type BrowserInput, type ZoomStep } from '../../../shared/browserView.ts'

export const isMac = () => window.office?.platform === 'darwin'

const ZOOM_KEYS: Record<string, ZoomStep> = { '+': 'in', '=': 'in', '-': 'out', _: 'out', '0': 'reset' }
/** 화면 배율 단축키 (맥 ⌘, 윈도우 Ctrl) — 아니면 null */
export const zoomKey = (e: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>, isMac: boolean): ZoomStep | null => ((isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey) && !e.altKey ? (ZOOM_KEYS[e.key] ?? null) : null)

/** CDP 조합키 값 */
export const modifiersOf = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0)

type KeyLike = Pick<KeyboardEvent, 'key' | 'code' | 'keyCode' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>

export function keyInput(e: KeyLike, type: 'down' | 'up', isMac: boolean): BrowserInput {
  const isShortcut = e.ctrlKey || e.metaKey
  const text = type === 'up' || isShortcut ? '' : e.key === 'Enter' ? '\r' : e.key.length === 1 ? e.key : ''
  const modifiers = modifiersOf(e)
  const commands = isMac && type === 'down' ? macCommands(e.key, modifiers) : []
  return { kind: 'key', type, key: e.key, code: e.code, keyCode: e.keyCode, text, modifiers, commands }
}
