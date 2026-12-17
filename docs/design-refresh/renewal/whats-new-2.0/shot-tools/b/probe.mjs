import {open,end,dismiss,boxes,L} from './lib.mjs'
let p=await open('after-pc',1330,860,'&view=schedule&demo='+L,1);await dismiss(p);await p.screenshot({path:'x/p.png'});console.log(await boxes(p,'button'))
for(const w of [801,850]){p=await open('after-pc',w,860,'&view=updates&examples=all',1);await dismiss(p);await p.getByRole('tab').nth(3).click();await p.waitForTimeout(500);console.log(w,(await boxes(p,'[role=dialog],[role=dialog] button')).slice(0,15).join(' / '))}
await p.screenshot({path:'x/p2.png'})
await end()
