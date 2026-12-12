import {chromium} from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import {open} from './lib.mjs';
import * as V from './variants.mjs';
const only=process.argv[2]; const br=await chromium.launch();
const sets={now:'',A:V.A,B:V.B,C:V.C};
for (const [name,css] of Object.entries(sets)) { if(only&&only!==name) continue;
 for (const mode of ['dark','light']) {
  const {ctx,pg}=await open(br,mode,css);
  await pg.screenshot({path:`out/${name}-${mode}.png`});
  if(mode==='dark'){ // 스크롤: 내용이 머리·입력줄 뒤를 지나가는 장면
    await pg.evaluate(()=>{const s=document.querySelector('#pet-tab-ask [data-pet-scroll]');s.scrollTop=Math.max(0,s.scrollHeight/2-s.clientHeight/2);});
    await pg.waitForTimeout(400); await pg.screenshot({path:`out/${name}-scroll.png`});
    for (const [tab,f] of [['맡기기','work'],['결재','approvals']]){
      await pg.getByRole('tab',{name:new RegExp(tab)}).click(); await pg.waitForTimeout(500);
      await pg.screenshot({path:`out/${name}-tab-${f}.png`});}
  }
  await ctx.close(); }}
await br.close();
