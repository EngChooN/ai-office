// 2.0 새 기능 4가지(고장 도우미·능력 추가·서비스 연결·문서 받기)의 화면용 통로 — Office와 officeHandlers가 이 함수들을 부른다
// 실제 일은 각 모듈(faultDiagnose·skillImport·serviceConnect·docPreview)이 하고, 여기서는 직원·첨부·창 같은 앱 쪽 재료만 이어 준다

import { app, BrowserWindow, dialog } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { InvalidArgsError } from '../shared/errors.ts'
import { t } from '../shared/i18n/index.ts'
import { redactLog } from '../shared/faultTriage.ts'
import { docKindOf, previewKindOf } from '../shared/docKinds.ts'
import type { OfficeSnapshot, ProvidersStatus, Staff } from '../shared/types.ts'
import { attachmentFileName, findById } from './attachments'
import { claudeBinaryPath } from './ai/claude'
import { codexBinaryPath } from './ai/codex'
import { runConnectionCheck, type CheckStep } from './faultDiagnose'
import { releaseBrowserLockOf, type BrowserLock } from './browser'
import { fileRegistry, projectRoots } from './fileScope'
import { checkOpen } from './fileFinder'
import { attachmentsRoot } from './attachments'
import { isRoomBrowser } from '../shared/browserView'
import { previewDocument, realPathInside, type PreviewResult } from './docPreview'
import { listBuiltinSkills } from './builtinSkills'
import { approveSkillImport, grantSkillImport, cancelSkillImport, listImportedSkills, prepareSkillImport, removeImportedSkill } from './skillImport'
import type { ApproveRequest, GrantRequest, ImportedSkill, PrepareResult, SkillImportSource } from '../shared/skillImport.ts'

/** 앱 쪽에서 넘겨 받는 재료 (Office가 채운다) */
export interface FeatureCtx {
  staff(id: string): Pick<Staff, 'name' | 'provider' | 'fault'> | undefined
  snapshot(): Pick<OfficeSnapshot, 'staff' | 'labs'>
  providerStatus(): Promise<ProvidersStatus>
  browserLock: Pick<BrowserLock, 'holder' | 'releaseIfIdle'>
  /** 지시를 받아 일하는 중 (세션이 열려 있어도 결과를 낸 뒤면 쉬는 중) */
  isWorking(id: string): boolean
  retryFailed(id: string): void
  clearFault(id: string): void
  projectDirs(): string[]
  /** 번들 안 기본 제공 능력 폴더 (개발 때와 설치본이 다르다) */
  builtinDir(): string
}

const probeInternet = async (url: string): Promise<boolean> => {
  try {
    await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(6000) })
    return true
  } catch {
    return false
  }
}

export function faultCheck(ctx: FeatureCtx, staffId: string): Promise<CheckStep[]> {
  const s = ctx.staff(staffId)
  if (!s) throw new InvalidArgsError(t('fault.none'))
  const isCodex = s.provider === 'codex'
  const status = () => ctx.providerStatus().then((p) => (isCodex ? p.codex : p.claude))
  return runConnectionCheck({
    fetchOk: () => probeInternet(isCodex ? 'https://chatgpt.com' : 'https://api.anthropic.com'),
    findBinary: () => {
      const bin = isCodex ? codexBinaryPath() : claudeBinaryPath()
      return fs.existsSync(bin) ? bin : null
    },
    loginStatus: async () => {
      const p = await status()
      return { ok: p.state === 'ready' || p.state === 'unknown', detail: p.state }
    },
    // 짧은 시험: 직원 프로그램을 실제로 한 번 띄워 계정까지 확인한다 (providerStatus가 그렇게 한다 — 대화를 보내지는 않아 한도를 쓰지 않는다)
    trialRun: async () => {
      const p = await status()
      return { ok: p.state === 'ready', detail: p.state }
    },
    lockHolder: () => {
      const id = ctx.browserLock.holder()
      // 대표가 방 브라우저로 쓰는 중이면 고장이 아니다
      if (!id || isRoomBrowser(id)) return null
      const h = ctx.staff(id)
      return { staffId: id, name: h?.name ?? id, idle: !ctx.isWorking(id) }
    },
  })
}

export function faultRestart(ctx: FeatureCtx, staffId: string) {
  ctx.clearFault(staffId)
  ctx.retryFailed(staffId)
}

export const faultReleaseBrowserLock = (ctx: FeatureCtx, staffId: string) => releaseBrowserLockOf(ctx.browserLock, staffId)

/** 이슈 글 초안 — 비밀·사용자 폴더명은 이미 가려진 마지막 줄만 담는다 */
export function faultReportDraft(ctx: FeatureCtx, staffId: string): { title: string; body: string } {
  const s = ctx.staff(staffId)
  const f = s?.fault
  if (!s || !f) throw new InvalidArgsError(t('fault.none'))
  const title = `[고장] ${f.kind} ${f.code}${f.params.exitCode ? ` (${f.params.exitCode})` : ''}`
  const body = [`- 분류: ${f.kind} / ${f.code}`, `- 직원 종류: ${s.provider}`, `- 반복 횟수: ${f.count}`, `- 시각: ${new Date(f.at).toISOString()}`, `- 종료 코드: ${f.params.exitCode ?? '-'} / 신호: ${f.params.signal ?? '-'}`, '', '마지막 오류 줄:', '```', redactLog(f.lastLines), '```'].join('\n')
  return { title, body }
}

// ── 능력 추가 ──
export async function skillPickZip(): Promise<string | null> {
  const win = BrowserWindow.getFocusedWindow()
  const options = { properties: ['openFile' as const], filters: [{ name: 'zip', extensions: ['zip'] }] }
  const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0]
}

const asSource = (x: unknown): SkillImportSource => {
  const o = (x ?? {}) as { kind?: string; url?: unknown; path?: unknown }
  if (o.kind === 'link' && typeof o.url === 'string') return { kind: 'link', url: o.url }
  if ((o.kind === 'zip' || o.kind === 'folder') && typeof o.path === 'string') return { kind: o.kind, path: o.path }
  throw new InvalidArgsError(t('skillImport.error.bad-source'))
}
export const skillPrepare = (source: SkillImportSource): Promise<PrepareResult> => prepareSkillImport(asSource(source))
/** 승인 — 프로젝트 설치 위치도 여기서 한 번 더 본다. PC 창 IPC에서만 도착한다 */
export const skillGrant = (req: GrantRequest) => grantSkillImport({ importId: String(req?.importId ?? ''), names: Array.isArray(req?.names) ? req.names.map(String) : [], acknowledgedRisks: req?.acknowledgedRisks === true })
export const skillApprove = (ctx: FeatureCtx, req: ApproveRequest) => {
  // 프로젝트에 설치하려면 이미 등록된 작업 폴더여야 한다 (아무 폴더에 파일을 만들지 못하게)
  if (req.scope === 'project' && !ctx.projectDirs().some((d) => path.resolve(d) === path.resolve(String(req.projectDir ?? '')))) throw new InvalidArgsError(t('skillImport.error.bad-scope'))
  return approveSkillImport(req)
}
export const skillCancel = (importId: string) => cancelSkillImport(String(importId))
export const skillImported = (ctx: FeatureCtx): ImportedSkill[] => listImportedSkills(ctx.projectDirs())
export const skillRemove = (name: string, where?: { scope?: 'user' | 'project'; projectDir?: string }) => removeImportedSkill(String(name), where)

export function skillBuiltinList(ctx: FeatureCtx) {
  const installed = new Set(listImportedSkills(ctx.projectDirs()).map((x) => x.name))
  return listBuiltinSkills(ctx.builtinDir()).map((b) => ({ name: b.name, description: b.description, installed: installed.has(b.name) }))
}
export function skillBuiltinPrepare(ctx: FeatureCtx, name: string): Promise<PrepareResult> {
  const b = listBuiltinSkills(ctx.builtinDir()).find((x) => x.name === name)
  if (!b) throw new InvalidArgsError(t('skillImport.error.unknown-skill'))
  return prepareSkillImport({ kind: 'folder', path: b.dir })
}

// ── 문서 받기 ──
/** 첨부 id(uuid) 또는 비서가 찾은 파일 id(ff_…) → 열어도 되는 실제 경로. 허용 폴더 밖이면 null */
export function resolveDocRef(ctx: FeatureCtx, id: string): string | null {
  const ref = String(id ?? '')
  if (ref.startsWith('ff_')) {
    const e = fileRegistry.get(ref)
    if (!e || e.kind !== 'file') return null
    const r = checkOpen(e, 'open', [fs.realpathSync(attachmentsRoot()), ...projectRoots(ctx.snapshot())])
    return r.ok ? r.path : null
  }
  // 첨부 id도 실제 위치(realpath)가 첨부 저장소 안인지 본다 — 저장소 밖을 가리키는 심볼릭 링크는 거부
  const hit = findById(ref)
  return hit ? realPathInside(hit, [attachmentsRoot()]) : null
}

export async function docPreview(ctx: FeatureCtx, id: string): Promise<PreviewResult> {
  const p = resolveDocRef(ctx, id)
  if (!p || !docKindOf(p)) return { ok: false, reason: p ? 'unsupported' : 'not-found' }
  return previewDocument(p)
}

/** 저장 창으로 고른 곳에 복사 — 저장한 경로, 취소면 null (PC 전용) */
export async function docSave(ctx: FeatureCtx, id: string): Promise<string | null> {
  const p = resolveDocRef(ctx, id)
  if (!p || !previewKindOf(p)) throw new InvalidArgsError(t('doc.fail.notFound'))
  const win = BrowserWindow.getFocusedWindow()
  const options = { defaultPath: path.join(app.getPath('downloads'), attachmentFileName(p)) }
  const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
  if (r.canceled || !r.filePath) return null
  await fs.promises.copyFile(p, r.filePath)
  return r.filePath
}
