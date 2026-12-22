import { macCommands, type BrowserInput } from '../../../shared/browserView.ts'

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
