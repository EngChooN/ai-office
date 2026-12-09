// 문서 결과물(워드·엑셀·PPT) 인식 — 파일을 만지지 않는 순수 함수 (scripts/docPreview.test.mts)
export type DocKind = 'docx' | 'xlsx' | 'pptx'

export const DOC_KINDS: readonly DocKind[] = ['docx', 'xlsx', 'pptx']

export const DOC_MIME: Record<DocKind, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

/** 화면 라벨 사전 키 (src/shared/i18n/dict/doc.ts) */
export const DOC_LABEL_KEY: Record<DocKind, string> = { docx: 'doc.kind.docx', xlsx: 'doc.kind.xlsx', pptx: 'doc.kind.pptx' }

/** 미리보기를 못 하는 까닭 → 문구 키 */
export type DocFailReason = 'encrypted' | 'too-large' | 'broken' | 'not-found' | 'unsupported'
export const DOC_FAIL_KEY: Record<DocFailReason, string> = {
  encrypted: 'doc.fail.encrypted',
  'too-large': 'doc.fail.tooLarge',
  broken: 'doc.fail.broken',
  'not-found': 'doc.fail.notFound',
  unsupported: 'doc.fail.broken',
}
export const DOC_NOTICE_KEY = 'doc.notice'

/** 파일 이름 → 문서 종류. 매크로 문서(.docm·.xlsm·.pptm)와 옛 형식(.doc·.xls·.ppt)은 null */
export function docKindOf(fileName: string): DocKind | null {
  const i = fileName.lastIndexOf('.')
  if (i < 0) return null
  const ext = fileName.slice(i + 1).trim().toLowerCase()
  return (DOC_KINDS as readonly string[]).includes(ext) ? (ext as DocKind) : null
}

export const mimeOfDoc = (fileName: string): string | null => {
  const k = docKindOf(fileName)
  return k ? DOC_MIME[k] : null
}

/** 결과물로 모을 수 있는 파일 한 줄 (Attachment의 부분) */
export interface DocFileLike {
  id?: string
  name: string
  path?: string
  size?: number
  mime?: string
  artifact?: unknown
}
export type DocArtifact<T extends DocFileLike = DocFileLike> = T & { docKind: DocKind }

/** 업무 결과·첨부 목록에서 docx·xlsx·pptx만 '문서 결과물'로 모은다. 같은 path(없으면 id·이름+크기)는 한 번만, 순서 유지 */
export function collectDocArtifacts<T extends DocFileLike>(files: readonly T[] | null | undefined): DocArtifact<T>[] {
  const seen = new Set<string>()
  const out: DocArtifact<T>[] = []
  for (const f of files ?? []) {
    if (!f || typeof f.name !== 'string' || f.artifact) continue // html·md 아티팩트는 기존 카드가 맡는다
    const docKind = docKindOf(f.name)
    if (!docKind) continue
    const key = f.path ?? f.id ?? `${f.name}:${f.size ?? 0}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ...f, docKind })
  }
  return out
}
