import { connect, size, store } from './lib.mjs';
export async function open(w=1400) {
  const c = await connect();
  await size(c.cdp, c.p, w, w===1400?900:768);
  for (let i=0;i<3;i++){ await c.p.keyboard.press('Escape'); await c.p.waitForTimeout(250); }
  return c;
}
export async function view(p, v) { await store(p, `(S)=>S.getState().setView('${v}')`); await p.waitForTimeout(700); }
export async function shot(p, path) { await p.screenshot({ path }); console.log('saved', path); }
