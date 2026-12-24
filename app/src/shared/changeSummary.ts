// 바뀐 파일 쉬운 요약 — 비개발자용 '쉬운 이름'·'바뀐 점 한 줄'·맨 위 요약 문장 (AI 없이 규칙만, electron 없음 — scripts/changeSummary.test.mts)
// 문장은 i18n 사전(dict/changeSummary.ts)에서. 한국어 조사: 이름·종류 같은 바뀌는 낱말 바로 뒤에는 조사를 두지 않는다
// ("파일 3개를 …", "문서 1개" 처럼 조사는 늘 고정 낱말 뒤에) — 받침에 따라 틀릴 일이 없다

import { getLang, t, type Lang, type TKey } from './i18n/index.ts'
import type { ChangeFile } from './types.ts'

/** 파일 종류 (확장자·이름으로 정한다) */
export type ChangeFileKind = 'image' | 'video' | 'audio' | 'doc' | 'pdf' | 'sheet' | 'slides' | 'web' | 'code' | 'config' | 'data' | 'archive' | 'font' | 'folder' | 'other'
/** 바뀐 모양 */
export type ChangeAction = 'added' | 'deleted' | 'modified' | 'renamed'
/** 'changes' = 바뀐 파일 보기, 'revert' = 되돌리기 확인 창(되돌리면 어떻게 되는지) */
export type ChangeSummaryMode = 'changes' | 'revert'

export interface ChangeFileEasy {
  /** 원래 경로 (이름이 바뀐 파일은 새 경로) */
  path: string
  /** 파일 이름만 (폴더 빼고) */
  name: string
  /** 들어 있는 폴더 (맨 위면 빈 글) */
  folder: string
  kind: ChangeFileKind
  /** 종류 이름 ('사진', '문서', '코드' …) */
  kindLabel: string
  /** 쉬운 이름 = '종류 · 파일 이름' (예: '문서 · 회의록.md') */
  easyName: string
  action: ChangeAction
  /** 바뀐 점 한 줄 ('새로 만들었어요', '12줄 고쳤어요' / 되돌리기면 '새 파일 → 지워요') */
  line: string
  additions: number
  deletions: number
}

export interface ChangeSummary {
  /** 파일 수 */
  count: number
  /** 맨 위 요약 문장 ('파일 3개를 바꿨어요: 코드 2개, 문서 1개') */
  headline: string
  /** 바뀐 모양별 문장 ('새로 만든 파일 1개, 고친 파일 2개' / 되돌리기: '고친 파일 2개는 원래 내용으로 돌아가요, …'). 없으면 빈 글 */
  detail: string
  /** 종류별 수 (많은 것부터) */
  kinds: { kind: ChangeFileKind; label: string; count: number }[]
  /** 바뀐 모양별 수 */
  actions: Record<ChangeAction, number>
  files: ChangeFileEasy[]
}

const EXT_KIND: Record<string, ChangeFileKind> = {}
const add = (kind: ChangeFileKind, exts: string) => exts.split(' ').forEach((e) => (EXT_KIND[e] = kind))
add('image', 'png jpg jpeg gif webp svg bmp ico icns heic heif tif tiff avif psd ai sketch fig')
add('video', 'mp4 mov webm avi mkv m4v wmv')
add('audio', 'mp3 wav m4a aac ogg flac aiff')
add('doc', 'md markdown txt rtf doc docx pages hwp hwpx odt tex rst')
add('pdf', 'pdf')
add('sheet', 'csv tsv xls xlsx numbers ods')
add('slides', 'ppt pptx key odp')
add('web', 'html htm')
add('code', 'ts tsx js jsx mjs cjs mts cts py rb go rs java kt kts swift c h cc cpp hpp cs php sh bash zsh fish ps1 bat cmd sql vue svelte css scss sass less lua dart r scala m mm pl ex exs clj hs ipynb')
add('config', 'json json5 jsonc yaml yml toml ini cfg conf env plist properties lock editorconfig xml')
add('data', 'db sqlite sqlite3 parquet jsonl ndjson log')
add('archive', 'zip tar gz tgz bz2 xz 7z rar dmg pkg')
add('font', 'ttf otf woff woff2')

/** 확장자가 없어도 설정 파일인 이름 */
const CONFIG_NAMES = new Set(['dockerfile', 'makefile', 'procfile', 'gemfile', 'license', 'codeowners'])

/** 바뀐 모양 순서 (요약 문장도 이 순서) */
const ACTION_ORDER: ChangeAction[] = ['modified', 'added', 'deleted', 'renamed']
/** 같은 수일 때 종류 순서 */
const KIND_ORDER: ChangeFileKind[] = ['doc', 'pdf', 'sheet', 'slides', 'image', 'video', 'audio', 'web', 'code', 'config', 'data', 'archive', 'font', 'folder', 'other']
/** 요약 문장에 이름을 적는 종류 수 (나머지는 '그 밖 n개') */
export const HEADLINE_KINDS = 3

/** git 경로 → 실제 경로 (이름 바꿈 'a -> b'면 새 이름, 따옴표 벗기기) */
export function cleanPath(raw: string): string {
  const p = raw.includes(' -> ') ? raw.slice(raw.lastIndexOf(' -> ') + 4) : raw
  return p.replace(/^"|"$/g, '')
}

/** 경로 → 파일 종류 */
export function fileKind(rawPath: string): ChangeFileKind {
  const p = cleanPath(rawPath)
  if (p.endsWith('/')) return 'folder'
  const name = p.split('/').pop()!.toLowerCase()
  if (CONFIG_NAMES.has(name)) return 'config'
  const dot = name.lastIndexOf('.')
  // 점으로 시작하는 이름(.gitignore·.env.local)은 설정 파일
  if (dot === 0) return 'config'
  if (dot < 0) return 'other'
  const byExt = EXT_KIND[name.slice(dot + 1)]
  // .env.local·.prettierrc.cjs 같은 점 이름: 모르는 확장자면 설정 파일
  return byExt ?? (name.startsWith('.') ? 'config' : 'other')
}

/** git 상태 글자(porcelain 'XY'·'??', 트리 비교 'A'/'D'/'M') → 바뀐 모양 */
export function changeAction(status: string, rawPath = ''): ChangeAction {
  const s = status.trim().toUpperCase()
  if (s === '??' || s.startsWith('A') || s.startsWith('C')) return 'added'
  if (s.includes('R') || rawPath.includes(' -> ')) return 'renamed'
  if (s.includes('D')) return 'deleted'
  return 'modified'
}

const kindLabel = (kind: ChangeFileKind, lang: Lang) => t(`cs.kind.${kind}` as TKey, undefined, lang)

function changeLine(f: ChangeFile, action: ChangeAction, kind: ChangeFileKind, mode: ChangeSummaryMode, lang: Lang): string {
  if (mode === 'revert') return t(`cs.revert.${action}` as TKey, undefined, lang)
  if (kind === 'folder') return t('cs.line.folder', undefined, lang)
  if (action !== 'modified') return t(`cs.line.${action}` as TKey, undefined, lang)
  const a = Math.max(0, f.additions || 0)
  const d = Math.max(0, f.deletions || 0)
  // 줄 수를 모르는 파일(사진 같은 바이너리 — git이 '-'로 준다)
  if (a === 0 && d === 0) return t('cs.line.changed', undefined, lang)
  if (d === 0) return t('cs.line.addedLines', { n: a }, lang)
  if (a === 0) return t('cs.line.removedLines', { n: d }, lang)
  // 고친 줄 = 더한 줄·뺀 줄 중 큰 쪽 (한 줄을 고치면 git은 +1 −1로 센다)
  return t('cs.line.edited', { n: Math.max(a, d) }, lang)
}

/** 파일 하나 → 쉬운 이름·한 줄 */
export function easyFile(f: ChangeFile, mode: ChangeSummaryMode = 'changes', lang: Lang = getLang()): ChangeFileEasy {
  const path = cleanPath(f.path)
  const trimmed = path.replace(/\/+$/, '')
  const cut = trimmed.lastIndexOf('/')
  const name = cut >= 0 ? trimmed.slice(cut + 1) : trimmed
  const folder = cut >= 0 ? trimmed.slice(0, cut) : ''
  const kind = fileKind(path)
  const action = changeAction(f.status, f.path)
  const label = kindLabel(kind, lang)
  return {
    path,
    name,
    folder,
    kind,
    kindLabel: label,
    easyName: t('cs.easyName', { kind: label, name }, lang),
    action,
    line: changeLine(f, action, kind, mode, lang),
    additions: f.additions || 0,
    deletions: f.deletions || 0,
  }
}

/** 바뀐 파일 목록 → 맨 위 요약 문장 + 파일마다 쉬운 이름·한 줄 */
export function summarizeChanges(list: readonly ChangeFile[], mode: ChangeSummaryMode = 'changes', lang: Lang = getLang()): ChangeSummary {
  const files = list.map((f) => easyFile(f, mode, lang))
  const sep = t('cs.sep', undefined, lang)
  const actions: Record<ChangeAction, number> = { added: 0, deleted: 0, modified: 0, renamed: 0 }
  const byKind = new Map<ChangeFileKind, number>()
  for (const f of files) {
    actions[f.action]++
    byKind.set(f.kind, (byKind.get(f.kind) ?? 0) + 1)
  }
  const kinds = [...byKind.entries()]
    .sort((a, b) => b[1] - a[1] || KIND_ORDER.indexOf(a[0]) - KIND_ORDER.indexOf(b[0]))
    .map(([kind, count]) => ({ kind, label: kindLabel(kind, lang), count }))
  const count = files.length
  if (count === 0) return { count, headline: t(mode === 'revert' ? 'cs.revert.none' : 'cs.none', undefined, lang), detail: '', kinds, actions, files }
  const shown = kinds.slice(0, HEADLINE_KINDS).map((k) => t('cs.kindCount', { label: k.label, n: k.count }, lang))
  const rest = kinds.slice(HEADLINE_KINDS).reduce((n, k) => n + k.count, 0)
  if (rest) shown.push(t('cs.kindMore', { n: rest }, lang))
  const head = mode === 'revert' ? (count === 1 ? 'cs.revert.headlineOne' : 'cs.revert.headline') : count === 1 ? 'cs.headlineOne' : 'cs.headline'
  const headline = t(head, { n: count, kinds: shown.join(sep) }, lang)
  const prefix = mode === 'revert' ? 'cs.revert.act' : 'cs.act'
  const detail = ACTION_ORDER.filter((a) => actions[a] > 0)
    .map((a) => t(`${prefix}.${a}` as TKey, { n: actions[a] }, lang))
    .join(sep)
  return { count, headline, detail, kinds, actions, files }
}

/** git 충돌 표시(porcelain 'UU'·'AA'·'DD' 등)인지 */
const isUnmerged = (status: string) => /U/.test(status.toUpperCase()) || ['AA', 'DD'].includes(status.trim().toUpperCase())
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 실패 원문이 겹침(충돌·병합) 때문인지 — 검사 도구(훅) 오류처럼 경로만 적힌 실패는 겹침이 아니다 */
const CONFLICT_TEXT = /conflict|unmerged|overwritten by (merge|checkout)|merging is not possible/i

/** '이대로 두기'(커밋)가 실패했을 때 겹친 파일 경로 (목록 순서): git 충돌 표시가 있는 파일 + 실패 원문이 겹침이면 거기 경로가 따로 적힌 파일 */
export function conflictPaths(files: readonly ChangeFile[], output = ''): string[] {
  const isConflictText = CONFLICT_TEXT.test(output)
  return files
    .filter((f) => {
      if (isUnmerged(f.status)) return true
      if (!isConflictText) return false
      const path = cleanPath(f.path).replace(/\/+$/, '')
      return path !== '' && new RegExp(`(^|\\s)${escapeRe(path)}($|[\\s:])`, 'm').test(output)
    })
    .map((f) => cleanPath(f.path))
}
