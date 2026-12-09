// OOXML(zip) 최소 읽기 — 내장 zlib만 쓴다. 디스크에 풀지 않고 메모리로만 읽으며, 크기·개수·압축비 상한으로 zip 폭탄을 막는다.
// 지원: 저장(0)·deflate(8), 중앙 디렉터리. 지원 안 함: zip64·암호(zip 자체 암호)·다중 디스크 → ZipError
import zlib from 'node:zlib'

export type ZipFailCode = 'broken' | 'too-large' | 'encrypted'
export class ZipError extends Error {
  code: ZipFailCode
  constructor(code: ZipFailCode, message: string = code) {
    super(message)
    this.code = code
  }
}

export interface ZipLimits {
  /** 항목 개수 상한 */
  maxEntries: number
  /** 한 항목을 푼 크기 상한 (바이트) */
  maxEntryBytes: number
  /** 이번에 푼 크기 합계 상한 */
  maxTotalBytes: number
}
export const DEFAULT_ZIP_LIMITS: ZipLimits = { maxEntries: 5000, maxEntryBytes: 16 * 1024 * 1024, maxTotalBytes: 48 * 1024 * 1024 }

export interface ZipEntry {
  name: string
  method: number
  csize: number
  usize: number
  offset: number
  flags: number
}

/** 항목 이름 안전 검사 (zip-slip): 절대 경로·드라이브·`..`·역슬래시·NUL·빈 이름은 거절 */
export function isSafeZipName(name: string): boolean {
  if (!name || name.includes('\0') || name.includes('\\') || name.startsWith('/') || /^[a-zA-Z]:/.test(name)) return false
  return !name.split('/').some((seg) => seg === '..')
}

export class OoxmlZip {
  readonly entries = new Map<string, ZipEntry>()
  private total = 0
  private buf: Buffer
  private limits: ZipLimits

  constructor(buf: Buffer, limits: ZipLimits = DEFAULT_ZIP_LIMITS) {
    this.buf = buf
    this.limits = limits
    this.readDirectory()
  }

  private readDirectory() {
    const b = this.buf
    if (b.length < 22 || b.readUInt32LE(0) !== 0x04034b50) throw new ZipError('broken', 'not a zip')
    // 끝에서 EOCD(0x06054b50)를 찾는다 (주석 최대 65535)
    let eocd = -1
    for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
      if (b.readUInt32LE(i) === 0x06054b50) {
        eocd = i
        break
      }
    }
    if (eocd < 0) throw new ZipError('broken', 'no eocd')
    const disk = b.readUInt16LE(eocd + 4)
    const count = b.readUInt16LE(eocd + 10)
    const cdSize = b.readUInt32LE(eocd + 12)
    const cdOff = b.readUInt32LE(eocd + 16)
    if (disk !== 0 || count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) throw new ZipError('broken', 'zip64/multi-disk')
    if (count > this.limits.maxEntries) throw new ZipError('too-large', 'too many entries')
    if (cdOff + cdSize > eocd) throw new ZipError('broken', 'bad directory')
    let p = cdOff
    for (let n = 0; n < count; n++) {
      if (p + 46 > b.length || b.readUInt32LE(p) !== 0x02014b50) throw new ZipError('broken', 'bad central header')
      const flags = b.readUInt16LE(p + 8)
      const method = b.readUInt16LE(p + 10)
      const csize = b.readUInt32LE(p + 20)
      const usize = b.readUInt32LE(p + 24)
      const nameLen = b.readUInt16LE(p + 28)
      const extraLen = b.readUInt16LE(p + 30)
      const commentLen = b.readUInt16LE(p + 32)
      const offset = b.readUInt32LE(p + 42)
      if (p + 46 + nameLen > b.length) throw new ZipError('broken', 'bad name')
      const name = b.toString('utf8', p + 46, p + 46 + nameLen)
      p += 46 + nameLen + extraLen + commentLen
      if (!isSafeZipName(name)) throw new ZipError('broken', 'unsafe entry name')
      if (name.endsWith('/')) continue // 폴더
      if (this.entries.has(name)) throw new ZipError('broken', 'duplicate entry')
      this.entries.set(name, { name, method, csize, usize, offset, flags })
    }
  }

  has(name: string) {
    return this.entries.has(name)
  }

  names(): string[] {
    return [...this.entries.keys()]
  }

  /** 항목을 푼다. maxBytes보다 크면 거기서 멈추고 truncated=true (앞부분만 필요할 때). 스트림으로 풀어 상한에서 끊으니 폭탄이어도 메모리를 안 먹는다 */
  async read(name: string, maxBytes = this.limits.maxEntryBytes): Promise<{ data: Buffer; truncated: boolean } | null> {
    const e = this.entries.get(name)
    if (!e) return null
    if (e.flags & 1) throw new ZipError('encrypted')
    if (e.method !== 0 && e.method !== 8) throw new ZipError('broken', 'unsupported method')
    const b = this.buf
    if (e.offset + 30 > b.length || b.readUInt32LE(e.offset) !== 0x04034b50) throw new ZipError('broken', 'bad local header')
    const start = e.offset + 30 + b.readUInt16LE(e.offset + 26) + b.readUInt16LE(e.offset + 28)
    if (start + e.csize > b.length) throw new ZipError('broken', 'truncated entry')
    const raw = b.subarray(start, start + e.csize)
    const left = this.limits.maxTotalBytes - this.total
    if (left <= 0) throw new ZipError('too-large', 'total limit')
    const limit = Math.min(maxBytes, this.limits.maxEntryBytes, left)
    let out: Buffer
    let truncated = false
    if (e.method === 0) {
      out = raw.subarray(0, limit)
      truncated = raw.length > limit
    } else {
      const r = await inflateLimited(raw, limit)
      out = r.data
      truncated = r.truncated
    }
    this.total += out.length
    return { data: out, truncated }
  }

  async readText(name: string, maxBytes?: number): Promise<{ text: string; truncated: boolean } | null> {
    const r = await this.read(name, maxBytes)
    if (!r) return null
    const text = r.data.toString('utf8').replace(/^\uFEFF/, '')
    // XML 부분인데 XML이 아니면 빈 내용으로 넘기지 않고 깨진 문서로 본다
    if (/\.(xml|rels)$/i.test(name)) {
      const bad = xmlProblem(text, r.truncated)
      if (bad) throw new ZipError('broken', `${bad}: ${name}`)
    }
    return { text, truncated: r.truncated }
  }
}

/** XML이 제대로 짜였는지 본다 — 시작 모양만이 아니라 여는·닫는 태그 짝, 뿌리 요소 하나, 따옴표를 끝까지 확인. 문제가 있으면 짧은 이유, 없으면 null.
 *  partial(상한에서 잘린 앞부분)이면 끝이 열려 있는 것은 허용하고, 이미 어긋난 곳만 잡는다 */
export function xmlProblem(text: string, partial = false): string | null {
  const stack: string[] = []
  let i = 0
  let roots = 0
  const n = text.length
  const end = (s: string, from: number) => text.indexOf(s, from)
  while (i < n) {
    const lt = end('<', i)
    if (lt < 0) {
      if (stack.length === 0 && /\S/.test(text.slice(i)) && roots > 0) return 'text after root'
      i = n
      break
    }
    if (stack.length === 0 && /\S/.test(text.slice(i, lt))) return 'text outside root'
    if (text.startsWith('<!--', lt)) {
      const e = end('-->', lt + 4)
      if (e < 0) return partial ? null : 'unclosed comment'
      i = e + 3
    } else if (text.startsWith('<![CDATA[', lt)) {
      const e = end(']]>', lt + 9)
      if (e < 0) return partial ? null : 'unclosed cdata'
      i = e + 3
    } else if (text.startsWith('<?', lt)) {
      const e = end('?>', lt + 2)
      if (e < 0) return partial ? null : 'unclosed pi'
      i = e + 2
    } else if (text.startsWith('<!', lt)) {
      const e = end('>', lt + 2)
      if (e < 0) return partial ? null : 'unclosed doctype'
      i = e + 1
    } else if (text[lt + 1] === '/') {
      const m = /^<\/([A-Za-z_][\w.:-]*)\s*>/.exec(text.slice(lt, lt + 300))
      if (!m) return partial && lt + 300 > n ? null : 'bad close tag'
      if (stack.pop() !== m[1]) return 'mismatched close tag'
      i = lt + m[0].length
    } else {
      const m = /^<([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/.exec(text.slice(lt, lt + 20000))
      if (!m) {
        if (!/^<[A-Za-z_]/.test(text.slice(lt, lt + 2))) return 'bad tag'
        return partial && !text.includes('>', lt) ? null : 'bad tag'
      }
      if (stack.length === 0) {
        if (++roots > 1) return 'multiple roots'
      }
      if (!m[3]) stack.push(m[1])
      i = lt + m[0].length
    }
  }
  if (roots === 0) return partial && text.includes('<') ? null : 'no root'
  if (stack.length && !partial) return 'unclosed tag'
  return null
}

/** deflate를 limit바이트까지만 푼다. 넘으면 스트림을 닫고 truncated */
function inflateLimited(raw: Buffer, limit: number): Promise<{ data: Buffer; truncated: boolean }> {
  return new Promise((resolve, reject) => {
    const z = zlib.createInflateRaw({ chunkSize: 16 * 1024 })
    const chunks: Buffer[] = []
    let got = 0
    let done = false
    const finish = (truncated: boolean) => {
      if (done) return
      done = true
      z.destroy()
      const all = Buffer.concat(chunks)
      resolve({ data: all.subarray(0, limit), truncated })
    }
    z.on('data', (c: Buffer) => {
      chunks.push(c)
      got += c.length
      if (got > limit) finish(true)
    })
    z.on('end', () => finish(got > limit))
    z.on('error', () => {
      if (done) return
      done = true
      reject(new ZipError('broken', 'inflate failed'))
    })
    z.end(raw)
  })
}

export const looksLikeOle = (head: Buffer) => head.length >= 8 && head.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
