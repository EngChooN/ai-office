// node srv.mjs <미리보기 폴더의 부모>  → http://127.0.0.1:5498/pc/…
import http from 'node:http';import fs from 'node:fs';import path from 'node:path'
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'}
http.createServer((q,r)=>{const f=path.join(process.argv[2],decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(5498,'127.0.0.1')
