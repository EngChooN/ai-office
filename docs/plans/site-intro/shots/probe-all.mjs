// node probe-all.mjs [lang] [mode] [q1,q2..] — 카드 12장 화면 자리 보기(배율 1, 1400×885)
import { open, done } from '../../landing-readme-2.0/shots/tools/lib.mjs'
const lang = process.argv[2] || 'ko', mode = process.argv[3] || 'light'
const Q = { secretary: 'view=secretary', meeting: 'view=meeting', org: 'view=org', schedule: 'view=schedule', manuals: 'view=manuals', knowledge: 'view=knowledge', services: 'view=services', hire: 'view=org&hire=1', chat: 'view=chat', report: 'view=report', payroll: 'view=payroll', shop: 'view=shop' }
const only = process.argv[4]?.split(',')
await Promise.all(Object.entries(Q).filter(([n]) => !only || only.includes(n)).map(async ([n, q]) => {
  const p = await open({ build: 'pc', lang, mode, q, dpr: 1 })
  await p.mouse.move(2, 2); await p.waitForTimeout(500)
  await p.screenshot({ path: `/tmp/site2-shots/probe/more/${n}.${lang}.png` })
  if (p.errors.length) console.log(n, p.errors.slice(0, 2))
  await p.context().close()
}))
await done()
