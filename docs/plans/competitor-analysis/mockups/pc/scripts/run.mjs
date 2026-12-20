// 사용: node run.mjs 01 [1400,1024]
import { open, view, shot } from './nav.mjs';
import { store } from './lib.mjs';
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const OUT = '/Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/pc';
const id = process.argv[2];
const mod = await import(`./items/${id}.mjs`);
const widths = (process.argv[3] || '1400,1024').split(',').map(Number);
const dir = `${OUT}/${id.slice(0,2)}-${mod.slug}`; fs.mkdirSync(dir, { recursive: true });
const ctx = { view, store, wait: (p, ms) => p.waitForTimeout(ms) };
for (const w of widths) {
  const { b, p } = await open(w);
  for (const [name, fn] of Object.entries(mod.shots)) {
    if (!fn) continue;
    await p.reload(); await p.waitForTimeout(2500); for (let i=0;i<3;i++){ await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
    await fn(p, w, ctx);
    await p.evaluate(() => document.querySelectorAll('div').forEach(d => { const r = d.getBoundingClientRect(); if (/허락을 물어요|외 1건/.test(d.textContent) && r.top < 60 && r.height < 60 && r.width < 700) d.style.visibility = 'hidden'; }));
    await p.evaluate(async () => { if (!document.querySelector('canvas')) return; try { const m = await import('/src/renderer/map/officeStage.ts'); const g = m.officeStage.game; if (g) for (let i = 0; i < 4; i++) { g.step(performance.now(), 16); await new Promise(r => setTimeout(r, 30)); } } catch {} });
    await p.evaluate(() => { window.dispatchEvent(new Event('resize')); document.querySelectorAll('*').forEach(e => { if (e.scrollHeight > e.clientHeight + 5) e.dispatchEvent(new Event('scroll')); }); });
    await p.waitForTimeout(700);
    const out = `${dir}/${name}-${w}.png`;
    for (let t = 0; t < 6; t++) { await shot(p, out); if (!mod.canvasBox) break; const r = execSync(`python3 /Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/pc/scripts/black.py "${out}" ${mod.canvasBox(w).join(' ')}`).toString().trim(); if (r === 'ok') break; console.log('black, retry'); await p.mouse.move(10 + t, 400); await p.waitForTimeout(1500); }
  }
  await p.reload(); await p.waitForTimeout(2500);
  await b.close().catch(()=>{});
}
