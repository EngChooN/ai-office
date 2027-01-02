// 1-8 폰 편: 바탕화면 비서를 켜고 작은 창(휴대폰과 같은 화면)을 연다
import { p, wait } from './act.mjs'
await p.evaluate(() => window.office.updateSettings({ isDeskPetOn: true })); await wait(3000)
const urls = async () => (await (await fetch('http://127.0.0.1:9334/json')).json()).map((x) => x.url)
console.log(await urls()); const pet = p.context().pages().find((x) => /view=pet|pet/.test(x.url()) && x !== p); console.log(!!pet)
if (pet) { await pet.evaluate(() => window.officePet.togglePanel()); await wait(3500); console.log(await urls()); const q = p.context().pages().find((x) => /panel/.test(x.url())); if (q) { console.log(await q.evaluate(() => [innerWidth, innerHeight])); await q.screenshot({ path: '/tmp/reel-3d/work/q0.png' }) } }
process.exit(0)
