// 문서 미리보기 창 상태 — 대화 첨부(components/attachments)도 부르므로 창 화면(DocFiles)과 떼어 둔다
import { create } from 'zustand'
import { previewKindOf, type PreviewKind } from '@shared/docKinds'
import type { Attachment } from '@shared/types'

/** 앱 안에서 미리 볼 수 있는 파일 (워드·엑셀·PPT·PDF) */
export type DocFile = Attachment & { docKind: PreviewKind; isInput?: boolean }

interface DocViewerUi {
  open: { files: DocFile[]; index: number; sub?: string; nonce: number } | null
}
export const useDocViewer = create<DocViewerUi>(() => ({ open: null }))
export const openDocViewer = (files: DocFile[], index: number, sub?: string) => useDocViewer.setState((s) => ({ open: { files, index, sub, nonce: (s.open?.nonce ?? 0) + 1 } }))
export const closeDocViewer = () => useDocViewer.setState({ open: null })

/** 대화 첨부를 누름: 미리 볼 수 있으면 같은 메시지의 문서끼리 넘겨 보는 창을 열고 true, 아니면 false (부른 쪽이 기본 프로그램으로 연다) */
export function previewAttachment(a: Attachment, siblings: Attachment[]): boolean {
  const files = siblings.flatMap((x): DocFile[] => {
    const docKind = previewKindOf(x.name)
    return docKind ? [{ ...x, docKind }] : []
  })
  const index = files.findIndex((f) => f.id === a.id)
  if (index < 0) return false
  openDocViewer(files, index)
  return true
}
