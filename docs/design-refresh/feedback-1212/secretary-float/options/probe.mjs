import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import fs from 'fs';
const live = await chromium.connectOverCDP('http://localhost:9333');
const main = live.contexts()[0].pages().find(x=>x.url()==='http://localhost:5173/');
const snap = await main.evaluate(()=>window.office.snapshot());
const chatH=await main.evaluate(()=>window.office.chatHistory()); const autoL=await main.evaluate(()=>window.office.autoApproveLog()); await live.close();
fs.writeFileSync('out/snap.json', JSON.stringify({s:snap,__D:{chat:chatH,auto:autoL}}));
