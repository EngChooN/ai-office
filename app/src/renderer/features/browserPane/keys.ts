import type { BrowserInput } from '@shared/browserView'

/** CDP 조합키 값 */
export const modifiersOf = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0)

/** 맥 크롬은 편집 키를 명령 이름으로 받아야 움직인다 (윈도우는 키만으로 된다) */
const MAC_COMMANDS: Record<string, string> = {
  Backspace: 'deleteBackward',
  Delete: 'deleteForward',
  ArrowLeft: 'moveLeft',
  ArrowRight: 'moveRight',
  ArrowUp: 'moveUp',
  ArrowDown: 'moveDown',
  'Alt+Backspace': 'deleteWordBackward',
  'Alt+ArrowLeft': 'moveWordLeft',
  'Alt+ArrowRight': 'moveWordRight',
  'Meta+Backspace': 'deleteToBeginningOfLine',
  'Meta+ArrowLeft': 'moveToLeftEndOfLine',
  'Meta+ArrowRight': 'moveToRightEndOfLine',
  'Meta+ArrowUp': 'moveToBeginningOfDocument',
  'Meta+ArrowDown': 'moveToEndOfDocument',
  'Meta+a': 'selectAll',
  'Meta+x': 'cut',
  'Meta+z': 'undo',
}

type KeyLike = Pick<KeyboardEvent, 'key' | 'code' | 'keyCode' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>

export function keyInput(e: KeyLike, type: 'down' | 'up', isMac: boolean): BrowserInput {
  const isShortcut = e.ctrlKey || e.metaKey
  const text = type === 'up' || isShortcut ? '' : e.key === 'Enter' ? '\r' : e.key.length === 1 ? e.key : ''
  const commands: string[] = []
  if (isMac && type === 'down') {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const name = MAC_COMMANDS[`${e.metaKey ? 'Meta+' : e.altKey ? 'Alt+' : ''}${key}`]
    if (name) commands.push(e.shiftKey && name.startsWith('move') ? `${name}AndModifySelection` : e.shiftKey && name === 'undo' ? 'redo' : name)
  }
  return { kind: 'key', type, key: e.key, code: e.code, keyCode: e.keyCode, text, modifiers: modifiersOf(e), commands }
}
