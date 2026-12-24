// 정적 서버: node serve.mjs <root> <port>
import http from 'http'; import fs from 'fs'; import path from 'path'
const [,, root='/tmp/ao-sb-www', port='5399'] = process.argv
const T = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml', '.webp':'image/webp', '.woff2':'font/woff2', '.wasm':'application/wasm', '.jpg':'image/jpeg', '.gif':'image/gif', '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.wav':'audio/wav' }
http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d) })
}).listen(+port, () => console.log('listening', port))
