import { open } from './nav.mjs';
const { b, p } = await open(1400);
const sel = process.argv[2]; if (process.argv[5]) { const { view } = await import('./nav.mjs'); await view(p, process.argv[5]); }
const out = await p.evaluate(([sel, D]) => { window.__D = D;
  const el = (0,eval)(sel);
  if (!el) return 'NOTFOUND';
  const walk = (n, d) => { if (d > +window.__D) return ''; let s=''; for (const c of n.children) { const t = [...c.childNodes].filter(x=>x.nodeType===3).map(x=>x.textContent.trim()).join(' ').slice(0,40); s += '  '.repeat(d) + '<' + c.tagName.toLowerCase() + (c.id?'#'+c.id:'') + ' class="' + (c.getAttribute('class')||'').slice(0,160) + '"' + [...c.attributes].filter(a=>a.name.startsWith('data-')||a.name==='role').map(a=>` ${a.name}=${a.value}`).join('') + '> ' + t + '\n' + walk(c, d+1); } return s; };
  return walk(el, 0);
}, [sel, +(process.argv[3]||6)]);
console.log(out.slice(0, +(process.argv[4]||9000)));
await b.close().catch(()=>{});
