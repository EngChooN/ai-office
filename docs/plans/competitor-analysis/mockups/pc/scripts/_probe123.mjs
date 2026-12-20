// 임시: 1·2·3번 담당 조사용 (끝나면 삭제)
import { open, view } from './nav.mjs';
import { store } from './lib.mjs';
const id = process.argv[2], w = +(process.argv[3]||1024), scene = process.argv[4];
const mod = await import(`./items/${id}.mjs`);
const { b, p } = await open(w);
await p.reload(); await p.waitForTimeout(2500); for (let i=0;i<3;i++){ await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
const ctx = { view, store, wait: (p, ms) => p.waitForTimeout(ms) };
if (scene) await mod.shots[scene](p, w, ctx);
const fn = (await import(process.argv[5])).default;
console.log(JSON.stringify(await fn(p), null, 1));
await p.reload(); await p.waitForTimeout(1500);
await b.close().catch(()=>{});
