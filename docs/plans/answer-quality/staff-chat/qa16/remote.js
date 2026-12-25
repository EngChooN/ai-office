const {connect}=require('./c.js');const mode=process.argv[2];(async()=>{const p=await connect()
const s=await p.context().newCDPSession(p)
if(mode==='phone') await s.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:false}); else {await s.send('Emulation.clearDeviceMetricsOverride'); await p.reload(); await p.waitForTimeout(6000)}
await p.waitForTimeout(1500)
const skip=p.getByRole('button',{name:/^나중에 하기$/}); if(await skip.count()){await skip.first().click();await p.waitForTimeout(1500)}
const nav=p.getByRole('button',{name:/^사무실 보기/}); if(await nav.count()){await nav.first().click();await p.waitForTimeout(2000)}
const x=p.locator('button[aria-label="닫기"]:visible').first(); if(await x.count()){await x.click();await p.waitForTimeout(700)}
await p.getByText('한리더',{exact:true}).filter({visible:true}).last().click(); await p.waitForTimeout(3000)
const res=await p.evaluate(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms)); const all=[...document.querySelectorAll('div,p,span,button')].filter(e=>e.offsetParent&&!e.children.length&&/원격|로그인|버튼 색|첫 화면|원격 예시|다 되면/.test(e.textContent)); 
 const rows=[...new Set(all.map(e=>e.closest('[data-log-id]')||e.closest('.min-w-0.flex-1')?.parentElement||e.parentElement))]
 const out=[]; for(const r of rows){r.scrollIntoView(); await sleep(400); out.push({id:r.dataset.logId||null,bubble:r.classList.contains('ml-auto'),text:r.innerText.slice(0,220)})} return out})
for(const r of res) console.log(JSON.stringify(r))
const b=p.locator('button[title^="앱이 보낸 안내"]:visible'); const n=await b.count(); for(let i=Math.max(0,n-3);i<n;i++){const e=b.nth(i); await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); console.log('안내줄',JSON.stringify(await e.innerText()))}
await p.locator('button[title^="앱이 보낸 안내"]:visible').last().evaluate(e=>e.scrollIntoView({block:'center'})); await p.waitForTimeout(900)
await p.screenshot({path:`/tmp/qa15b/shots/${mode}-remote.png`,scale:'css'}); process.exit(0)})().catch(e=>{console.error(e.message);process.exit(1)})
