import crypto from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Duplex } from 'node:stream'

// 직원 도구(Playwright MCP)가 크롬에 붙는 문: 이 PC(127.0.0.1)의 빈 포트 + 직원마다 다른 비밀 열쇠 길.
// 열쇠가 틀리거나, 웹 페이지가 보냈거나(Origin), 같은 열쇠로 이미 붙어 있으면 거절한다

export interface WsPeer {
  send(text: string): void
  close(): void
}

export interface WsHandlers {
  onText(text: string): void
  onClose(): void
}

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const MAX_MESSAGE = 256 * 1024 * 1024

function frame(opcode: number, data: Buffer): Buffer {
  const n = data.length
  const head = n < 126 ? Buffer.from([0x80 | opcode, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10)
  if (n >= 126) {
    head[0] = 0x80 | opcode
    if (n < 65536) {
      head[1] = 126
      head.writeUInt16BE(n, 2)
    } else {
      head[1] = 127
      head.writeBigUInt64BE(BigInt(n), 2)
    }
  }
  return Buffer.concat([head, data])
}

/** 손님이 보내는 프레임 읽기 (마스크·이어 보내기·큰 메시지) */
export function createFrameReader(on: { text: (s: string) => void; ping: (b: Buffer) => void; close: () => void }) {
  let buf: Buffer = Buffer.alloc(0)
  let message: Buffer[] = []
  let size = 0
  return (chunk: Buffer) => {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk
    for (;;) {
      if (buf.length < 2) return
      const isFinal = (buf[0] & 0x80) !== 0
      const opcode = buf[0] & 0x0f
      const isMasked = (buf[1] & 0x80) !== 0
      let length = buf[1] & 0x7f
      let at = 2
      if (length === 126) {
        if (buf.length < 4) return
        length = buf.readUInt16BE(2)
        at = 4
      } else if (length === 127) {
        if (buf.length < 10) return
        length = Number(buf.readBigUInt64BE(2))
        at = 10
      }
      // 규격상 손님 프레임은 늘 마스크가 있다
      if (!isMasked || length + size > MAX_MESSAGE) return on.close()
      if (buf.length < at + 4 + length) return
      const mask = buf.subarray(at, at + 4)
      const data = Buffer.from(buf.subarray(at + 4, at + 4 + length))
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3]
      buf = buf.subarray(at + 4 + length)
      if (opcode === 8) return on.close()
      if (opcode === 9) on.ping(data)
      if (opcode > 2) continue
      message.push(data)
      size += data.length
      if (!isFinal) continue
      const text = Buffer.concat(message).toString('utf8')
      message = []
      size = 0
      on.text(text)
    }
  }
}

export interface WsGate {
  /** 이 열쇠로 붙는 주소. 아직 문이 안 열렸으면 null */
  url(token: string): string | null
  close(): void
}

/** open: 열쇠를 보고 받을지 정한다. null이면 거절. 크롬을 띄우느라 늦게 답해도 된다 */
export function createWsGate(open: (token: string) => Promise<((peer: WsPeer) => WsHandlers) | null>): WsGate {
  let port = 0
  const server = http.createServer((_req, res) => res.writeHead(404).end())
  server.on('upgrade', (req, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy())
    const refuse = () => socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    const key = req.headers['sec-websocket-key']
    if (!key || req.headers.origin !== undefined || req.headers.host !== `127.0.0.1:${port}`) return refuse()
    void open((req.url ?? '').slice(1)).then(
      (accept) => {
        if (!accept) return refuse()
        const hash = crypto.createHash('sha1').update(key + WS_GUID).digest('base64')
        socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${hash}\r\n\r\n`)
        const handlers = accept({
          send: (text) => void (socket.writable && socket.write(frame(1, Buffer.from(text, 'utf8')))),
          close: () => void socket.end(frame(8, Buffer.alloc(0)), () => socket.destroy()),
        })
        const read = createFrameReader({ text: handlers.onText, ping: (b) => socket.write(frame(10, b)), close: () => socket.end(frame(8, Buffer.alloc(0)), () => socket.destroy()) })
        socket.once('close', handlers.onClose)
        // 이미 끊긴 뒤에 크롬이 준비됐으면 바로 놓는다
        if (socket.destroyed) return handlers.onClose()
        if (head.length) read(head)
        socket.on('data', read)
      },
      () => socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'),
    )
  })
  server.on('error', () => {})
  server.listen(0, '127.0.0.1', () => {
    port = (server.address() as AddressInfo).port
  })
  server.unref()
  return { url: (token) => (port ? `ws://127.0.0.1:${port}/${token}` : null), close: () => server.close() }
}
