import fs from 'node:fs'
import path from 'node:path'
import { PACK_MAX_BYTES, type PackReason } from '../shared/staffPack.ts'

// 직원 파일 읽기·쓰기 (Electron 없이 쓰도록 분리). 크기는 읽기 전에 먼저 본다

export function readPackFile(file: string): { ok: true; text: string } | { ok: false; reason: PackReason } {
  let size: number
  try {
    const st = fs.statSync(file)
    if (!st.isFile()) return { ok: false, reason: { key: 'pack.err.read' } }
    size = st.size
  } catch {
    return { ok: false, reason: { key: 'pack.err.read' } }
  }
  if (size > PACK_MAX_BYTES) return { ok: false, reason: { key: 'pack.err.size' } }
  try {
    return { ok: true, text: fs.readFileSync(file, 'utf8') }
  } catch {
    return { ok: false, reason: { key: 'pack.err.read' } }
  }
}

/** 실패하면 이유를, 성공하면 null을 돌려준다 */
export function writePackFile(file: string, text: string): PackReason | null {
  try {
    fs.writeFileSync(file, text, 'utf8')
    return null
  } catch {
    return { key: 'pack.err.write' }
  }
}

/** 렌더러가 저장 위치를 이름으로 고를 때 쓰는 폴더 칩 (바탕화면·문서·다운로드) */
export const PACK_FOLDER_KEYS = ['desktop', 'documents', 'downloads'] as const
export type PackFolderKey = (typeof PACK_FOLDER_KEYS)[number]

/** 파일 이름에 못 쓰는 글자를 _로 바꾼다. 비면 staff */
export const safePackName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'staff'

type StatLike = (p: string) => { isDirectory(): boolean } | null

const statOrNull: StatLike = (p) => {
  try {
    return fs.statSync(p)
  } catch {
    return null
  }
}

/** 저장 위치(폴더 또는 .json 파일 경로)에서 실제로 쓸 파일 경로를 정한다.
 * 폴더면 '이름.json', 이미 있으면 덮지 않고 '이름 (2).json', '이름 (3).json' … 파일 경로도 이미 있으면 같은 방식으로 번호를 붙인다.
 * 상대 경로·없는 폴더·.json이 아닌 파일은 거절 (pack.err.target) */
export function resolvePackTarget(target: string, baseName: string, stat: StatLike = statOrNull): { ok: true; file: string } | { ok: false; reason: PackReason } {
  if (typeof target !== 'string' || !target || !path.isAbsolute(target)) return { ok: false, reason: { key: 'pack.err.target' } }
  const st = stat(target)
  let dir: string
  let stem: string
  if (st?.isDirectory()) {
    dir = target
    stem = safePackName(baseName)
  } else if (path.extname(target).toLowerCase() === '.json' && stat(path.dirname(target))?.isDirectory()) {
    dir = path.dirname(target)
    stem = safePackName(path.basename(target, path.extname(target)))
  } else {
    return { ok: false, reason: { key: 'pack.err.target' } }
  }
  for (let i = 1; i < 1000; i++) {
    const file = path.join(dir, `${stem}${i === 1 ? '' : ` (${i})`}.json`)
    if (!stat(file)) return { ok: true, file }
  }
  return { ok: false, reason: { key: 'pack.err.write' } }
}

/** 정한 경로에 새 파일로만 쓴다(덮어쓰기 없음). 그 사이 같은 이름이 생기면 다음 번호로 다시 */
export function writePackFileAt(target: string, baseName: string, text: string): { ok: true; file: string } | { ok: false; reason: PackReason } {
  for (let attempt = 0; attempt < 5; attempt++) {
    const r = resolvePackTarget(target, baseName)
    if (!r.ok) return r
    try {
      fs.writeFileSync(r.file, text, { encoding: 'utf8', flag: 'wx' })
      return r
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'EEXIST') continue
      return { ok: false, reason: { key: 'pack.err.write' } }
    }
  }
  return { ok: false, reason: { key: 'pack.err.write' } }
}
