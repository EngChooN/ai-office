// 메시지 속 파일·메일·이 PC 주소 링크를 연다 (window.officeLinks → link:open). 웹 주소는 externalLinks가 연다.
// OfficeApi 밖의 통로라 휴대폰·원격 호출(v2)로는 부를 수 없다. 누른 창이 다른 PC의 글을 보여 주는 중이면 이 PC의 파일을 열지 않는다

import os from 'node:os'
import path from 'node:path'
import { app, ipcMain, shell, type WebContents } from 'electron'
import { ARTIFACT_MAX_BYTES, withCspMeta } from '../shared/artifact.ts'
import { messageLink, type LinkResult } from '../shared/messageLink.ts'
import type { OfficeSnapshot } from '../shared/types'
import { artifactsRoot } from './artifacts'
import { writeBrowserCopy } from './artifactStore.ts'
import { attachmentsRoot } from './attachments'
import { projectRoots } from './fileScope'
import { isUnchanged, opensAsItself, readUnchanged, resolveMessageFile, sandboxedHtml } from './messageFile.ts'

export interface MessageLinkDeps {
  /** 보낸 창이 보여 주는 글의 출처: 이 PC · 다른 PC · 우리 창이 아님(null) */
  sourceOf(sender: WebContents): 'self' | 'other' | null
  snapshot(): Pick<OfficeSnapshot, 'staff' | 'labs'>
}

async function openFile(raw: string, snap: Pick<OfficeSnapshot, 'staff' | 'labs'>): Promise<LinkResult> {
  const bases = projectRoots(snap)
  const temp = process.platform === 'win32' ? [] : ['/tmp']
  const target = resolveMessageFile(raw, { roots: [artifactsRoot(), attachmentsRoot(), ...bases, ...temp], bases, home: os.homedir() })
  if (target.how === 'none') return target.why
  if (target.how === 'open' && (await opensAsItself(target.path))) {
    // 위 확인을 기다리는 사이 파일이 바뀌었을 수 있다 — 이 줄과 openPath 사이에 기다리는 일을 넣지 않는다
    if (!isUnchanged(target.path, target.id)) return 'failed'
    return (await shell.openPath(target.path)) ? 'failed' : 'opened'
  }
  // 직원이 만든 웹 문서는 바깥 통신을 막고 다른 문서로 옮겨 가지 못하게 가둔 사본으로 연다. 너무 크면 폴더에서 보여 준다
  if (target.how === 'html' && target.id.size <= ARTIFACT_MAX_BYTES) {
    const html = readUnchanged(target.path, target.id)
    if (html === null) return 'failed'
    const copy = writeBrowserCopy(os.tmpdir(), path.basename(target.path), withCspMeta(sandboxedHtml(path.basename(target.path), html)))
    if (!(await shell.openPath(copy))) return 'opened'
  }
  shell.showItemInFolder(target.path)
  return 'opened'
}

async function openMail(address: string): Promise<LinkResult> {
  const url = `mailto:${encodeURIComponent(address).replace('%40', '@')}`
  if (!app.getApplicationNameForProtocol(url)) return 'noMailApp'
  return shell.openExternal(url).then(
    () => 'opened' as const,
    () => 'noMailApp' as const,
  )
}

export function registerMessageLinks(deps: MessageLinkDeps) {
  ipcMain.handle('link:open', async (e, href: unknown): Promise<LinkResult> => {
    const source = deps.sourceOf(e.sender)
    if (!source || typeof href !== 'string' || href.length > 4096) return 'blocked'
    const link = messageLink(href)
    try {
      if (link.kind === 'mail') return await openMail(link.address)
      if (link.kind !== 'file' && link.kind !== 'local') return 'blocked'
      if (source === 'other') return 'otherPc'
      if (link.kind === 'file') return await openFile(link.path, deps.snapshot())
      await shell.openExternal(link.url)
      return 'opened'
    } catch (err) {
      console.error('[link] open', err)
      return 'failed'
    }
  })
}
