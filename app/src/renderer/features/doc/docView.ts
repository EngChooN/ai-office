// 문서로 받기 화면 계산 — 업무에서 문서(워드·엑셀·PPT) 모으기, 크기 표기, 미리보기 iframe 문서 만들기. 시험: scripts/docView.test.mts
import { collectDocArtifacts, type DocArtifact } from '../../../shared/docKinds.ts'
import type { Attachment, Task } from '../../../shared/types.ts'

export type DocFile = DocArtifact<Attachment> & { /** 지시 때 붙인 첨부 (직원이 만든 결과 파일이 아님) */ isInput: boolean }

/** 업무의 문서 파일: 직원이 올린 결과 파일 + 지시 때 붙인 첨부 중 docx·xlsx·pptx (같은 파일은 한 번, 결과 파일과 겹치면 결과 파일) */
export function docFilesOf(task: Pick<Task, 'attachments' | 'resultFiles'>): DocFile[] {
  const resultIds = new Set((task.resultFiles ?? []).map((f) => f.id))
  return collectDocArtifacts([...(task.resultFiles ?? []), ...(task.attachments ?? [])]).map((f) => ({ ...f, isInput: !resultIds.has(f.id) }))
}

/** 문서 줄 묶음: 직원이 만든 문서('…개를 만들었어요') → 지시에 붙인 문서 (빈 묶음은 뺀다, 리뷰 R1-4) */
export function docGroups<F extends { isInput?: boolean }>(files: F[]): { kind: 'made' | 'input'; files: F[] }[] {
  return [
    { kind: 'made' as const, files: files.filter((f) => !f.isInput) },
    { kind: 'input' as const, files: files.filter((f) => f.isInput) },
  ].filter((g) => g.files.length > 0)
}

/** 48KB · 2.4MB */
export function sizeLabel(bytes: number | undefined): string {
  if (!bytes || bytes < 0) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))}KB`
  return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)}MB`
}

/** 미리보기 html(백엔드 docPreview — 정적 태그만, 글은 이스케이프됨)을 감싸는 문서. 스크립트 없이 샌드박스 iframe에 넣는다.
 *  밝은·어두운 화면 색과 표·시트 목록·슬라이드 모양만 입힌다 */
export function previewDocument(html: string, isDark: boolean): string {
  const c = isDark
    ? { bg: '#1c1e24', text: '#eef0f4', sub: '#a7adba', line: '#3a3e48', head: '#262a33', pill: '#2c303a', on: '#eef0f4', onText: '#111216' }
    : { bg: '#ffffff', text: '#1c1c1e', sub: '#6b6f78', line: '#e3e3e8', head: '#f4f5f7', pill: '#eeeff2', on: '#1c1c1e', onText: '#ffffff' }
  const css = `
  :root{color-scheme:${isDark ? 'dark' : 'light'}}
  *{box-sizing:border-box}
  body{margin:0;padding:20px 24px;background:${c.bg};color:${c.text};font:15px/1.6 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard","Noto Sans KR","Segoe UI",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
  h1{font-size:22px;margin:.6em 0 .4em}h2{font-size:19px;margin:.6em 0 .4em}h3{font-size:17px;margin:.5em 0 .3em}
  p{margin:.4em 0}ul,ol{margin:.4em 0;padding-left:1.4em}
  table{border-collapse:collapse;width:100%;margin:.6em 0;font-size:14px}
  td,th{border:1px solid ${c.line};padding:6px 10px;text-align:left;vertical-align:top}
  tr:first-child td{background:${c.head};font-weight:600}
  .doc-xlsx td{white-space:nowrap}
  ul.sheets{list-style:none;padding:0;margin:0 0 12px;display:flex;gap:6px;flex-wrap:wrap}
  ul.sheets li{padding:4px 12px;border-radius:999px;background:${c.pill};color:${c.sub};font-size:13px;font-weight:600}
  ul.sheets li.active{background:${c.on};color:${c.onText}}
  .doc-pptx section{border:1px solid ${c.line};border-radius:14px;padding:12px 16px;margin:0 0 12px}
  .doc-pptx section h3{margin-top:0}
  `
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>${css}</style></head><body>${html}</body></html>`
}
