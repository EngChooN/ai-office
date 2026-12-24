import { app, net, protocol } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import type { Attachment, UploadFile } from '../shared/types'
import { ARTIFACT_SCHEME_PRIVILEGES } from './artifacts.ts'
import { realPathInside } from './docPreview.ts'

// 첨부 저장소: 지시·보고에 붙는 파일을 앱 데이터 폴더에 복사해 두고, 화면에는 office-file:// 로 내어 준다

const SCHEME = 'office-file'
const NAME_MAX = 80
const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.json': 'application/json',
  '.csv': 'text/csv',
  '.apk': 'application/vnd.android.package-archive',
}

const PDF_MIME = 'application/pdf'
/** 화면(파일 주소로 열린 앱 창)이 PDF 내용을 읽을 수 있게 하는 응답 머리글 — 원격 창(main/workspace)도 같이 쓴다 */
export const PDF_HEADERS = { 'content-type': PDF_MIME, 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' }

const dir = () => {
  const d = path.join(app.getPath('userData'), 'attachments')
  fs.mkdirSync(d, { recursive: true })
  return d
}

/** 첨부 저장소 폴더 (비서 파일 찾기가 찾는 곳 중 하나) */
export const attachmentsRoot = dir

const safeName = (name: string) => name.replace(/[/\\:*?"<>|]/g, '_').slice(-NAME_MAX) || 'file'
export const mimeOf = (file: string) => MIME_BY_EXT[path.extname(file).toLowerCase()] ?? 'application/octet-stream'

/** app ready 전에 불러야 한다 */
export function registerAttachmentScheme() {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }, ARTIFACT_SCHEME_PRIVILEGES])
}

export function serveAttachments() {
  protocol.handle(SCHEME, async (req) => {
    const id = new URL(req.url).pathname.replace(/^\//, '')
    const file = findById(id)
    if (!file) return new Response('not found', { status: 404 })
    if (mimeOf(file) !== PDF_MIME) return net.fetch(pathToFileURL(file).toString())
    // PDF 미리보기는 화면이 파일 내용을 읽어 그린다 — 문서 미리보기처럼 저장소 밖을 가리키는 링크는 거부하고, PDF만 읽기를 허락한다
    const real = realPathInside(file, [dir()])
    if (!real) return new Response('not found', { status: 404 })
    return new Response((await net.fetch(pathToFileURL(real).toString())).body, { headers: PDF_HEADERS })
  })
}

/** id → 파일 경로 색인 (폴더를 매번 읽지 않는다). 폴더가 바뀌면 새로 만든다 */
let index: { dir: string; files: Map<string, string> } | null = null

function buildIndex(d: string) {
  const files = new Map<string, string>()
  for (const f of fs.readdirSync(d)) {
    const at = f.indexOf('__')
    if (at > 0) files.set(f.slice(0, at), path.join(d, f))
  }
  index = { dir: d, files }
  return index
}

export function findById(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return null
  const d = dir()
  const idx = index?.dir === d ? index : buildIndex(d)
  const hit = idx.files.get(id)
  // 색인에 있고 파일도 있으면 끝. 없거나 지워졌으면 폴더를 한 번 다시 읽는다 (다른 곳에서 넣은 파일도 찾는다)
  if (hit && fs.existsSync(hit)) return hit
  const next = buildIndex(d).files.get(id)
  return next ?? null
}

/** 저장소 파일 경로 → 원래 파일 이름 (앞에 붙인 'id__'를 뗀다) */
export const attachmentFileName = (file: string) => path.basename(file).replace(/^[a-f0-9-]{36}__/, '')

/** id로 저장소의 첨부 정보를 다시 만든다 (원격 v2: 폰이 보낸 id만 믿고 나머지는 여기서 채운다) */
export function attachmentById(id: string): Attachment | null {
  const file = findById(id)
  if (!file) return null
  const name = path.basename(file).slice(`${id}__`.length)
  return { id, name, path: file, mime: mimeOf(name), size: fs.statSync(file).size }
}

/** 원격 v2 올리기: 종류는 확장자로 정한다 (보낸 쪽 mime은 확장자로 모를 때만) */
export function saveUpload(name: string, mime: string, data: Buffer): Attachment {
  const byExt = mimeOf(name)
  return write(name, byExt !== 'application/octet-stream' ? byExt : mime || byExt, data)
}

function write(name: string, mime: string, data: Buffer): Attachment {
  const id = crypto.randomUUID()
  const file = path.join(dir(), `${id}__${safeName(name)}`)
  fs.writeFileSync(file, data)
  if (index?.dir === path.dirname(file)) index.files.set(id, file)
  return { id, name, path: file, mime, size: data.length }
}

/** 저장소에서 첨부 파일을 지운다 (피어가 올렸지만 일에 쓰이지 않은 파일 정리) */
export function removeAttachment(id: string) {
  const file = findById(id)
  if (file) fs.rmSync(file, { force: true })
  index?.files.delete(id)
}

export function saveUploads(files: UploadFile[]): Attachment[] {
  return files.map((f) => write(f.name, f.mime || mimeOf(f.name), Buffer.from(f.data)))
}

/** 큰 파일용: 읽은 만큼만 비동기로 복사한다. 열어 둔 파일에서 크기를 다시 재고, 상한을 넘으면 만든 사본을 지우고 'too-large'로 던진다 */
export async function importFileAsync(file: string, maxBytes: number): Promise<Attachment> {
  const fh = await fs.promises.open(file, 'r')
  const id = crypto.randomUUID()
  const name = path.basename(file)
  const dest = path.join(dir(), `${id}__${safeName(name)}`)
  try {
    if ((await fh.stat()).size > maxBytes) throw new Error('too-large')
    let size = 0
    const cap = new Transform({
      transform(chunk, _e, cb) {
        size += chunk.length
        cb(size > maxBytes ? new Error('too-large') : null, chunk)
      },
    })
    await pipeline(fh.createReadStream(), cap, fs.createWriteStream(dest))
    if (index?.dir === path.dirname(dest)) index.files.set(id, dest)
    return { id, name, path: dest, mime: mimeOf(file), size }
  } catch (e) {
    fs.rmSync(dest, { force: true })
    throw e
  } finally {
    await fh.close().catch(() => {})
  }
}

/** 직원이 만든 파일(스크린샷 등)을 첨부 저장소로 가져온다 */
export function importFile(file: string): Attachment {
  return write(path.basename(file), mimeOf(file), fs.readFileSync(file))
}
