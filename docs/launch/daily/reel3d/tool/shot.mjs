import { connect, D } from './c.mjs'
const p = await connect()
await p.screenshot({ path: `${D}/work/${process.argv[2] ?? 'look'}.png`, scale: 'css' })
console.log(await p.evaluate(() => [innerWidth, innerHeight, devicePixelRatio, document.body.innerText.slice(0, 700)].join(' | ')))
process.exit(0)
