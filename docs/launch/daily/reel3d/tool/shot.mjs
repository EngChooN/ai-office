// 지금 화면 한 장: node shot.mjs 이름
import { p } from './act.mjs'
import { pcSize } from './pc.mjs'
await pcSize(2.6); await p.waitForTimeout(600); await p.screenshot({ path: `/tmp/reel-3d/work/${process.argv[2]}.png`, scale: 'css' }); process.exit(0)
