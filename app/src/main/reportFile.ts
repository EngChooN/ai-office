// report_file 점검 — 직원이 올리려는 파일이 (1) 그 직원의 작업 폴더 안의 일반 파일이고 (2) 겉이 아니라 속도 그 형식인지 (electron 없음, scripts/backendReviewR5.test.mts)
import fs from 'node:fs'
import { docKindOf } from '../shared/docKinds.ts'
import { OoxmlZip } from './ooxmlZip.ts'
import { realPathInside } from './docPreview.ts'

/** report_file로 올릴 수 있는 파일 크기 (첨부와 같은 20MB) */
export const REPORT_FILE_MAX = 20 * 1024 * 1024

export type ReportFileFail = 'missing' | 'outside' | 'notFile' | 'tooLarge' | 'badFormat' | 'macro'

/** 올리기 전 점검: 확장자·작업 폴더 안(realpath)·일반 파일·크기. 통과하면 실제 경로를 돌려준다 */
export function checkReportPath(file: string, roots: string[]): { ok: true; real: string } | { ok: false; reason: ReportFileFail } {
  const ext = file.toLowerCase().slice(file.lastIndexOf('.'))
  if (!file.startsWith('/') && !/^[a-zA-Z]:[\\/]/.test(file)) return { ok: false, reason: 'missing' }
  if (!(docKindOf(file) || ext === '.pdf' || ext === '.csv') || !fs.existsSync(file)) return { ok: false, reason: 'missing' }
  const real = realPathInside(file, roots)
  if (!real) return { ok: false, reason: 'outside' }
  const st = fs.statSync(real)
  if (!st.isFile()) return { ok: false, reason: 'notFile' }
  if (st.size > REPORT_FILE_MAX) return { ok: false, reason: 'tooLarge' }
  return { ok: true, real }
}

/** 복사해 둔 파일의 속을 본다: docx·xlsx·pptx = 진짜 zip이고 매크로(vbaProject.bin) 없음, pdf = 머리가 %PDF, csv = 글자 파일(NUL 없음) */
export async function checkReportContent(name: string, file: string): Promise<ReportFileFail | null> {
  const ext = name.toLowerCase().slice(name.lastIndexOf('.'))
  const buf = await fs.promises.readFile(file)
  if (docKindOf(name)) {
    try {
      const zip = new OoxmlZip(buf)
      if (zip.names().some((n) => /(^|\/)vbaProject\.bin$/i.test(n))) return 'macro'
    } catch {
      return 'badFormat'
    }
    return null
  }
  if (ext === '.pdf') return buf.subarray(0, 1024).includes('%PDF') ? null : 'badFormat'
  if (buf.subarray(0, 8192).includes(0)) return 'badFormat'
  return null
}
