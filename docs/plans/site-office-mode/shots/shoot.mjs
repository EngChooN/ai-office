// 소개 페이지의 사무실 모드 사진. node shoot.mjs <저장 폴더> [ko,en,ja,zh] [light,dark] [장면,...]
// 먼저: app에서 PC_SHELL=1 npx vite build -c vite.mobile.config.mts --mode preview --outDir <폴더>/pc --emptyOutDir, 그리고 node srv.mjs <폴더>
import { browser, page, wait } from './cdp.mjs'
const [, , OUT, langs = 'ko,en,ja,zh', modes = 'light,dark', only] = process.argv
const NAME = { d5: { ko: '나회계', en: 'Alex Account', ja: '金田ケイリ', zh: '钱会计' } }
const press = (sel) => (p) => p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e?.click();return !!e})()`)
// 위 알림 줄을 닫아 장면을 가리지 않게
const hush = (p) => p.js(`[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().top<40&&b.closest('[class*=isl]')).at(-1)?.click()`).then(() => wait(700))
const SMALL = { w: 1000, h: 625, dpr: 1.6 }
// 멈춰 둔 움직임을 풀고 그 자리를 비춘다
const look = (p, x, z, zoom) => p.js(`(()=>{const o=window.office3d;o.goal=null;o.zoomTo=null;o.zoom=${zoom};o.center.set(${x},0,${z})})()`)
const until = async (p, ok, n = 40) => { for (let i = 0; i < n && !(await p.js(ok)); i++) await wait(400) }
// 쉬는 직원들을 놀이 기구로 보낸다: [기구, 사람 수]
const PLAY = [['karaoke', 2], ['miniTramp', 1], ['boardGame', 2]]
const play = (p) => p.js(`(()=>{const o=window.office3d,q=o.people;o.options.isCalm=false;q.playToy=()=>{};const free=[...q.actors.values()].filter(a=>a.p.act==='rest');for(const [m,n] of ${JSON.stringify(PLAY)}){const t=o.place.toys.find(t=>t.model===m);t?.spots.slice(0,n).forEach((_,i)=>{const at=free.findIndex(a=>q.sendToToy(a,t,i,60));if(at>=0)free.splice(at,1)})}})()`)
const SCENES = {
  'o-main': { w: 1440, h: 900, dpr: 1.7, q: 'view=map&inside=1' },
  'o-chat': { w: 1200, h: 750, dpr: 1.4, q: 'view=map&inside=1', act: press('[data-tour=nav-talk]') },
  'o-ask': { ...SMALL, q: 'view=map&inside=1', act: (p, l) => p.js(`[...document.querySelectorAll('[data-tour=office-staff]')].find(x=>x.textContent.includes(${JSON.stringify(NAME.d5[l])}))?.click()`) },
  'o-today': { ...SMALL, q: 'view=map&inside=1', act: press('[data-tour=nav-today]') },
  'o-meet': { ...SMALL, q: 'view=map&inside=1', act: async (p) => { await press('[data-tour=office-prop-meeting]')(p); await wait(1800); await p.js(`[...document.querySelectorAll('[data-tour=office-window] button')].find(b=>/2\\/2/.test(b.textContent))?.click()`) } },
  'o-decor': { ...SMALL, q: 'view=map&inside=1', act: press('[data-tour=office-decor]') },
  // 자란 회사(grow=레벨): 길가의 프로젝트 건물 · 월요일 신문 · 새 건물의 천을 걷는 순간
  'o-goal': { ...SMALL, q: 'view=map&grow=7', act: async (p) => { await hush(p); await p.js(`(()=>{const o=window.office3d;o.focusProject('gl-books');o.goal&&(o.center.copy(o.goal),o.goal=null);o.zoomTo=null;o.zoomBy(0.85);o.pan(110,60)})()`); await wait(1500) } },
  'o-paper': { w: 1120, h: 700, dpr: 1.43, q: 'view=map&inside=1&grow=7&paper=1', act: async (p) => { await hush(p); await p.js('document.activeElement?.blur()') } },
  'o-move': { ...SMALL, q: 'view=map&grow=10', act: (p) => hush(p).then(() => p.js(`(async()=>{const o=window.office3d;o.options.isCalm=false;void o.unveil();const m=o.moving,f=m.step.bind(m);while(m.t<${process.env.MOVE_T ?? 2.6}&&f(0.05)!=='end');m.step=()=>null})()`)) },
  // 쉬는 직원(fun=1): 함께 놀고 떠드는 휴게실 · 견학단과 손님이 온 가을 축제 날 · 가구 도감
  'o-fun': { ...SMALL, q: 'view=map&inside=1&grow=7&fun=1', act: async (p) => { await hush(p); await play(p); await look(p, 4.5, 1.5, 2); await until(p, `[...office3d.people.actors.values()].filter(a=>a.trip?.play?.isOn).length>=5`); await until(p, `office3d.people.chats.some(c=>c.t<2)`, 12) } },
  'o-guest': { ...SMALL, day: '2026-10-17', q: 'view=map&inside=1&grow=7&fun=1', act: async (p) => { await hush(p); await p.js(`office3d.options.isCalm=false`); await look(p, -2, 3, 2); await until(p, `(()=>{const h=office3d.visitors.headOf('tour');const ok=!!h&&h.z<2.2;if(ok)office3d.visitors.step=()=>{};return ok})()`) } },
  'o-dex': { ...SMALL, q: 'view=map&inside=1&grow=7&fun=1', act: async (p) => { await hush(p); await p.js(`document.querySelector('[data-tour=office-biz]')?.click()`); await wait(900); await p.js(`[...document.querySelectorAll('button')].find(b=>/9\\/20/.test(b.textContent))?.click()`); await wait(3000); await p.js(`(()=>{const e=[...document.querySelectorAll('[data-tour=office-window] *')].find(e=>!e.children.length&&e.textContent==='4/6');e.parentElement.parentElement.scrollIntoView()})()`); await wait(800) } },
  today: { w: 1400, h: 885, dpr: 2, q: 'view=today&work=1', act: press('[data-tour=nav-today]') },
}
const port = 9500 + (process.pid % 90) * 4
const jobs = langs.split(',').flatMap((lang) => modes.split(',').flatMap((mode) => Object.entries(SCENES).filter(([n]) => !only || only.split(',').includes(n)).map(([n, s]) => ({ lang, mode, n, s }))))
// 브라우저 하나에 쪽 하나 — 뒤에 가려진 탭은 움직임이 멈춰 이름표 자리가 틀어진다
const work = async (i) => {
  const b = await browser(port + i)
  for (let j; (j = jobs.shift()); ) {
    const { lang, mode, n, s } = j
    const p = await page(b, { lang, mode, w: s.w, h: s.h, dpr: s.dpr, day: s.day, q: 'office3d=1&' + s.q })
    for (let i = 0; i < 100 && !(await p.js(`[...document.querySelectorAll('[data-tour=office-staff],.sidebar')].some(e=>e.matches('.sidebar')||e.getBoundingClientRect().left>40)`)); i++) await wait(200)
    await wait(2000)
    await s.act?.(p, lang)
    await wait(n === 'o-decor' ? 6000 : 2500)
    // 휴대폰용 '마지막 확인' 줄은 PC 앱에는 없다
    await p.js(`document.querySelectorAll('[data-tour=office-window] [role=status]').forEach(e=>{if(e.querySelector('button'))e.parentElement.remove()})`)
    const korean = lang === 'ko' ? '' : await p.js(`(()=>{const o=new Set(),w=document.createTreeWalker(document.body,4);while(w.nextNode()){const n=w.currentNode;if(!/[가-힣]/.test(n.data))continue;const r=document.createRange();r.selectNode(n);const b=r.getBoundingClientRect();if(b.width&&b.right>0&&b.left<innerWidth&&b.bottom>0&&b.top<innerHeight)o.add(n.data.trim().slice(0,40))}return [...o].join(' | ')})()`)
    await p.shot(`${OUT}/${n}${mode === 'dark' ? '-dark' : ''}.${lang}.png`)
    if (korean || p.logs.length) console.log(n, lang, mode, korean && '한글: ' + korean, p.logs.join(' '))
    await p.close()
  }
  await b.close()
}
await Promise.all([0, 1, 2].map(work))
