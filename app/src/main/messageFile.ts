// 메시지 속 파일 경로 링크를 열어도 되는지 (docs/plans/message-links/cases.md §9) — electron 없음 (scripts/messageFile.test.mts)
// 경로는 직원·외부가 쓴 글에서 온다: 실제 위치(realpath)가 허용 폴더 안일 때만, 보는 형식만 연다.
// 프로그램·코드·폴더는 폴더에서 보여 주기만 하고 실행하지 않는다. HTML은 안전 사본으로 연다 (main/messageLinks)

import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { isNetworkPath } from '../shared/messageLink.ts'
import { canOpenName, isHiddenName, isInside, isSecretName } from './fileFinder.ts'

export interface FileScope {
  /** 절대 경로가 있어도 되는 폴더 */
  roots: string[]
  /** 상대 경로를 찾아볼 폴더 (프로젝트·직원 작업 폴더) */
  bases: string[]
  home: string
}

/** 검사한 그 파일인지 알아보는 표 */
export type FileId = Record<'dev' | 'ino' | 'size' | 'mtimeNs', bigint>

export type FileTarget =
  | { how: 'open' | 'html'; path: string; id: FileId }
  | { how: 'reveal'; path: string }
  | { how: 'none'; why: 'gone' | 'outside' | 'many' | 'blocked' }

/** 찾은 파일이 든 허용 폴더 아래에 숨김 폴더(.claude 등)가 끼어 있는지 */
const isUnderHidden = (root: string, target: string) => path.relative(root, target).split(path.sep).some((d) => d.startsWith('.'))

const SECRET_DIRS = new Set(['.ssh', '.aws', '.gnupg'])
const HTML = new Set(['.html', '.htm'])

/** native: 디스크에 적힌 진짜 이름으로 돌려준다 — 비슷한 글자(.ſsh)·윈도우 짧은 이름(CREDEN~1)으로 이름 검사를 비켜 가지 못하게 */
const real = (p: string): string | null => {
  try {
    return fs.realpathSync.native(p)
  } catch {
    return null
  }
}

/** 적힌 그대로 → 줄 번호(:12 · :12:3 · #L12)를 뗀 것 → #제목을 뗀 것 순서로 찾는다 */
export function pathCandidates(raw: string): string[] {
  const noLine = raw.replace(/(?::\d+(?::\d+)?|#L\d+(?:C\d+)?(?:-L?\d+(?:C\d+)?)?)$/i, '')
  return [...new Set([raw, noLine, noLine.replace(/#[^/\\]*$/, '')])].filter(Boolean)
}

const isAbsolute = (p: string) => path.isAbsolute(p) || /^[a-z]:[\\/]/i.test(p)

export function resolveMessageFile(raw: string, scope: FileScope): FileTarget {
  const roots = [...new Set(scope.roots.map(real).filter((r): r is string => !!r))]
  // 허용 폴더는 서로 겹칠 수 있다(직원 작업 폴더 ⊂ 프로젝트) — 품은 폴더를 모두 봐야 등록 순서에 따라 결과가 달라지지 않는다
  const rootsOf = (target: string) => roots.filter((r) => r === target || isInside(r, target))
  for (const written of pathCandidates(raw)) {
    const p = written.startsWith('~/') ? path.join(scope.home, written.slice(2)) : written
    if (p.includes('\0') || isNetworkPath(p) || isNetworkPath(path.normalize(p))) return { how: 'none', why: 'blocked' }
    const found = isAbsolute(p) ? [real(p)] : scope.bases.map((base) => real(path.join(base, p))).filter((f) => f && rootsOf(f).length)
    const targets = [...new Set(found.filter((f): f is string => !!f))]
    if (!targets.length) continue
    if (targets.length > 1) return { how: 'none', why: 'many' }
    const target = targets[0]
    const holding = rootsOf(target)
    if (!holding.length || isHiddenName(target) || isSecretName(target) || target.split(path.sep).some((d) => SECRET_DIRS.has(d.toLowerCase()))) return { how: 'none', why: 'outside' }
    let stat: fs.BigIntStats
    try {
      stat = fs.statSync(target, { bigint: true })
    } catch {
      continue
    }
    // 숨김 폴더 속 파일은 열지 않고 어디 있는지만 보여 준다 (비서 파일 찾기도 숨김 폴더는 보지 않는다)
    if (!stat.isFile() || holding.some((root) => isUnderHidden(root, target))) return { how: 'reveal', path: target }
    // 이름 속 ':'(윈도우 숨은 데이터 칸)는 확장자를 속일 수 있어 열지 않는다
    if (canOpenName(target) && !path.basename(target).includes(':')) return { how: 'open', path: target, id: idOf(stat) }
    if (HTML.has(path.extname(target).toLowerCase())) return { how: 'html', path: target, id: idOf(stat) }
    return { how: 'reveal', path: target }
  }
  return { how: 'none', why: 'gone' }
}

const idOf = ({ dev, ino, size, mtimeNs }: fs.BigIntStats): FileId => ({ dev, ino, size, mtimeNs })
const isSameId = (stat: fs.BigIntStats, id: FileId) =>
  stat.isFile() && stat.dev === id.dev && stat.ino === id.ino && stat.size === id.size && stat.mtimeNs === id.mtimeNs

/** 열기 바로 전: 검사한 뒤 바로가기나 다른 파일로 바뀌지 않았는지 */
export function isUnchanged(file: string, id: FileId): boolean {
  try {
    return real(file) === file && isSameId(fs.lstatSync(file, { bigint: true }), id)
  } catch {
    return false
  }
}

/** 한 번 연 파일에서 확인과 읽기를 모두 한다 — 그 사이 이름이 다른 파일로 바뀌어도 검사한 내용만 읽는다. 바뀌었으면 null */
export function readUnchanged(file: string, id: FileId): string | null {
  let fd: number
  try {
    // 바로가기는 따라가지 않고, 파이프로 바뀌었어도 멈춰 기다리지 않는다 (둘 다 윈도우에는 없다)
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0))
  } catch {
    return null
  }
  try {
    return isSameId(fs.fstatSync(fd, { bigint: true }), id) ? fs.readFileSync(fd, 'utf8') : null
  } finally {
    fs.closeSync(fd)
  }
}

const xattr = (...args: string[]) =>
  new Promise<string>((resolve, reject) => execFile('/usr/bin/xattr', args, { timeout: 3000 }, (err, out) => (err ? reject(err) : resolve(out))))

/**
 * 맥: 이름은 문서인데 다른 것을 여는 파일이 아닌지. Finder 가상본(다른 앱·파일을 대신 연다)과
 * '다음으로 열기'가 따로 지정된 파일(터미널로 열리게 할 수 있다)은 열지 않는다. 확인하지 못해도 열지 않는다
 */
export async function opensAsItself(file: string): Promise<boolean> {
  if (process.platform !== 'darwin') return true
  try {
    const names = (await xattr(file)).split('\n')
    if (names.includes('com.apple.LaunchServices.OpenWith')) return false
    if (!names.includes('com.apple.FinderInfo')) return true
    const info = Buffer.from((await xattr('-px', 'com.apple.FinderInfo', file)).replace(/\s/g, ''), 'hex')
    // 9번째 바이트부터 Finder 표시 — 0x8000이 가상본
    return info.length >= 10 && (info.readUInt16BE(8) & 0x8000) === 0
  } catch {
    return false
  }
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** 직원이 만든 웹 문서를 가두는 껍데기: 안쪽(sandbox)은 다른 문서·사이트로 옮겨 가거나 새 창을 열 수 없다. 바깥 통신은 부르는 쪽이 CSP로 막는다 */
export const sandboxedHtml = (title: string, html: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${attr(title)}</title><style>html,body{margin:0;height:100%}iframe{display:block;border:0;width:100%;height:100%}</style></head><body><iframe sandbox="allow-scripts allow-forms" srcdoc="${attr(html)}"></iframe></body></html>`
