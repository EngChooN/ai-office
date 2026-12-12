import {chromium} from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import {open} from './lib.mjs';
const br=await chromium.launch();const {pg}=await open(br,'dark');
const dump=await pg.evaluate(()=>{const r=(e)=>{const b=e.getBoundingClientRect();return `${e.tagName.toLowerCase()}${e.id?'#'+e.id:''}.${[...e.classList].slice(0,3).join('.')} h=${Math.round(b.height)} y=${Math.round(b.y)}`};
 const p=document.querySelector('.pet-panel');return [...p.children].map(c=>r(c)+'\n  '+[...c.children].map(r).join('\n  ')).join('\n')});
console.log(dump);
for (const tab of ['맡기기','결재']){await pg.getByRole('tab',{name:new RegExp(tab)}).click().catch(e=>console.log('noclick',tab));await pg.waitForTimeout(600);
 console.log('---',tab,await pg.evaluate(()=>[...document.querySelectorAll('.pet-panel [role=tabpanel]:not([hidden])')].map(p=>p.outerHTML.slice(0,700)).join('\n')));}
await pg.screenshot({path:'out/probe-last.png'});
await br.close();
