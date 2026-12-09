// 폰(원격 v2)으로 문서 결과물 보내기 — 읽기 전용. 결과물 목록에 올라 있는 파일만 (임의 경로 금지)
// 지금 원격은 첨부(/v2/files/{id}, 내려받기 형식)와 아티팩트(/v2/artifacts/{id})만 보낸다. 문서 파일 받기는 첨부 경로로 이미 되고,
// 폰 미리보기용 HTML만 새로 필요하다 → 이 파일의 prepareDocForRemote 결과(previewHtml)를 v2 호출 하나로 내려 주면 된다 (연결은 대표 쪽).
import fs from 'node:fs'
import path from 'node:path'
import type { Readable } from 'node:stream'
import { DOC_MIME, docKindOf, type DocFailReason, type DocKind } from '../shared/docKinds.ts'
import { previewDocument, type PreviewOptions } from './docPreview.ts'

/** 폰으로 보낼 수 있는 문서 크기 상한 (미리보기 상한과 같게) */
export const DELIVERY_MAX_BYTES = 25 * 1024 * 1024

export interface RemoteDocInfo {
  name: string
  size: number
  mime: string
  kind: DocKind
  /** 미리보기가 되면 정적 HTML (폰은 격리된 틀 안에서만 그린다) */
  previewHtml?: string
  /** 미리보기를 못 했을 때 까닭 — 열기·내려받기는 그대로 가능 */
  previewFail?: DocFailReason
  previewTruncated?: boolean
}

const real = (p: string): string | null => {
  try {
    return fs.realpathSync(p)
  } catch {
    return null
  }
}
const same = (a: string, b: string) => (process.platform === 'darwin' || process.platform === 'win32' ? a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase() : a === b)

/** 결과물 목록(allowed)에 있고 실제 파일(심볼릭 링크 아님)인 문서의 진짜 경로. 아니면 null */
export function resolveAllowedDoc(filePath: string, allowed: Iterable<string>): string | null {
  if (!docKindOf(filePath)) return null
  const rp = real(filePath)
  if (!rp || !path.isAbsolute(rp)) return null
  for (const a of allowed) {
    const ra = real(a)
    if (ra && same(ra, rp)) {
      try {
        const st = fs.lstatSync(filePath)
        if (st.isSymbolicLink() && !same(real(filePath) ?? '', ra)) return null
        return st.isFile() || st.isSymbolicLink() ? rp : null
      } catch {
        return null
      }
    }
  }
  return null
}

export async function prepareDocForRemote(filePath: string, allowed: Iterable<string>, opts?: PreviewOptions): Promise<RemoteDocInfo | null> {
  const rp = resolveAllowedDoc(filePath, allowed)
  if (!rp) return null
  const kind = docKindOf(rp)!
  let size: number
  try {
    size = fs.statSync(rp).size
  } catch {
    return null
  }
  const base: RemoteDocInfo = { name: path.basename(filePath), size, mime: DOC_MIME[kind], kind }
  const r = await previewDocument(rp, opts)
  return r.ok ? { ...base, previewHtml: r.html, previewTruncated: r.truncated } : { ...base, previewFail: r.reason }
}

/** 내려받기용 읽기 스트림 — O_NOFOLLOW로 열고 크기 상한을 넘으면 null */
export function openDocForRemote(filePath: string, allowed: Iterable<string>): { name: string; size: number; mime: string; stream: Readable } | null {
  const rp = resolveAllowedDoc(filePath, allowed)
  if (!rp) return null
  const kind = docKindOf(rp)!
  let fd: number | null = null
  try {
    fd = fs.openSync(rp, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
    const st = fs.fstatSync(fd)
    if (!st.isFile() || st.size > DELIVERY_MAX_BYTES) {
      fs.closeSync(fd)
      return null
    }
    return { name: path.basename(filePath), size: st.size, mime: DOC_MIME[kind], stream: fs.createReadStream('', { fd, autoClose: true }) }
  } catch {
    if (fd !== null) fs.closeSync(fd)
    return null
  }
}

/** 읽기 전용 바이트 (작은 문서·시험용) */
export function readDocBytes(filePath: string, allowed: Iterable<string>): Buffer | null {
  const rp = resolveAllowedDoc(filePath, allowed)
  if (!rp) return null
  try {
    if (fs.statSync(rp).size > DELIVERY_MAX_BYTES) return null
    return fs.readFileSync(rp)
  } catch {
    return null
  }
}
