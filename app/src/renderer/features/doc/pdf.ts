// PDF 읽기 부품(pdf.js) 붙이기 — PC·원격 창·폰이 같은 방식으로 그린다. 무거워서 PDF를 처음 볼 때만 불러온다 (PdfPages가 그때 import)
// 안전: 문서 속 스크립트·링크·양식 동작은 켜지 않고 그림으로만 그린다
import { getDocument, PDFWorker, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&inline'
import jpxUrl from 'pdfjs-dist/wasm/openjpeg_nowasm_fallback.js?url&no-inline'
import { attachmentUrl, type Attachment } from '@shared/types'
import type { DocFailReason } from '@shared/docKinds'

export type { PDFDocumentProxy }

// 글꼴이 안 든 한·중·일 문서의 글자표와 기호 글꼴(나머지 기본 글꼴은 기기 것) — 필요한 것만 그때 읽는다
const urls = {
  ...import.meta.glob<string>('/node_modules/pdfjs-dist/cmaps/*.bcmap', { query: '?url&no-inline', import: 'default', eager: true }),
  ...import.meta.glob<string>('/node_modules/pdfjs-dist/standard_fonts/Foxit{Symbol,Dingbats}.pfb', { query: '?url&no-inline', import: 'default', eager: true }),
}
const readAsset = async (file: string) => {
  const url = urls[`/node_modules/pdfjs-dist/${file}`]
  if (!url) throw new Error(`no pdf asset: ${file}`)
  return new Uint8Array(await (await fetch(url)).arrayBuffer())
}
class CMapReaderFactory {
  async fetch({ name }: { name: string }) {
    return { cMapData: await readAsset(`cmaps/${name}.bcmap`), isCompressed: true }
  }
}
class StandardFontDataFactory {
  fetch({ filename }: { filename: string }) {
    return readAsset(`standard_fonts/${filename}`)
  }
}

export interface OpenPdf {
  doc: PDFDocumentProxy
  close: () => void
}
export type OpenPdfResult = ({ ok: true } & OpenPdf) | { ok: false; reason: DocFailReason }

/** 첨부 PDF를 연다. 다 봤으면 close()로 작업 창구까지 정리한다 */
export async function openPdf(a: Attachment, signal: AbortSignal): Promise<OpenPdfResult> {
  const res = await fetch(attachmentUrl(a), { signal })
  if (!res.ok) return { ok: false, reason: 'not-found' }
  const data = new Uint8Array(await res.arrayBuffer())
  const port = new PdfWorker()
  const worker = PDFWorker.create({ port })
  const task = getDocument({
    data,
    worker,
    CMapReaderFactory,
    StandardFontDataFactory,
    useWorkerFetch: false,
    // 폰 보안 규칙이 wasm을 막아 모든 기기에서 자바스크립트 쪽 풀이를 쓴다. 부품이 주소 뒤에 파일 이름을 붙이므로 '#' 뒤로 보낸다
    useWasm: false,
    wasmUrl: `${new URL(jpxUrl, location.href).href}#/`,
    isEvalSupported: false,
    enableXfa: false,
  })
  const close = () => void task.destroy().finally(() => (worker.destroy(), port.terminate()))
  try {
    return { ok: true, doc: await task.promise, close }
  } catch (e) {
    close()
    return { ok: false, reason: e instanceof Error && e.name === 'PasswordException' ? 'encrypted' : 'broken' }
  }
}
