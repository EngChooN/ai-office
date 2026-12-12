import {chromium} from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import {open} from './lib.mjs';
import * as V from './variants.mjs';
const br=await chromium.launch();
const jobs=[['now','','dark'],['now','','light'],['A',V.A,'dark'],['A',V.A,'light'],['B',V.B,'dark'],['C',V.C,'dark']];
for (const [name,css,mode] of jobs){
  const {ctx,pg}=await open(br,mode,css);
  await pg.screenshot({path:`shots/${name}-${mode}-start.png`});
  await pg.evaluate(()=>{const s=document.querySelector('#pet-tab-ask [data-pet-scroll]');s.scrollTop=Math.max(0,s.scrollHeight/2-s.clientHeight/2);});
  await pg.waitForTimeout(400);
  await pg.screenshot({path:`shots/${name}-${mode}-scroll.png`});
  if(name==='C'){await pg.getByRole('tab',{name:/맡기기/}).click();await pg.waitForTimeout(500);await pg.screenshot({path:`shots/C-dark-work.png`});}
  await ctx.close();}
await br.close();
