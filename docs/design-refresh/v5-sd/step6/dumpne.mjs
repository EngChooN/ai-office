import { fig } from '../look4.mjs'
import { CAND, parse } from '../hair7.mjs'
const d=process.argv[2]||'NE', s=process.argv[3]
const c={d,k:0,top:4}; if(s!=null){ const C=CAND[+s]; if(C[d]) c.T=parse(C[d]); c.hair=+s }
const F=fig(c)
console.log('   '+[...Array(32)].map((_,x)=>x%10).join(''))
for(let y=0;y<30;y++){let r='';for(let x=0;x<32;x++){const g=F[y*32+x];r+=!g?'.':g.p==='o'?'#':g.p==='skin'?'s':g.p==='hair'?'h':g.p==='top'?'t':g.p[0]}console.log(String(y).padStart(2)+' '+r)}
