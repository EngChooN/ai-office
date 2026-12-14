// 비서창(?view=panel) 실제 앱 코드 그대로 찍기 — CSS 주입 없음.
// 데이터 주입·테마 전환·창 크기는 ../before-after/lib.mjs와 같은 방식.
// 사용: node capture.mjs            (BASE_URL 기본 http://localhost:5191, GLASS 기본 1)
//       GLASS=0 node capture.mjs    (맥 아닌 불투명 창)
//       MODES=dark node capture.mjs (한 모드만)
// 출력: shots/{glass|solid}-{dark|light}-{1-ask-bottom|2-ask-mid|3-ask-top|4-work|5-approvals}.png
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const BASE_URL = (process.env.BASE_URL || 'http://localhost:5191').replace(/\/$/, '');
const HAS_GLASS = process.env.GLASS !== '0';
const MODES = (process.env.MODES || 'dark,light').split(',');
// 앱 스냅샷 사본(직원·대화·자동결재 기록). 다른 사본을 쓰려면 SNAP=경로
const SNAP = process.env.SNAP || path.join(here, '../options/out/snap.json');
const OUT = path.join(here, 'shots');
const data = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
fs.mkdirSync(OUT, { recursive: true });

async function open(br, mode) {
  const ctx = await br.newContext({ viewport: { width: 400, height: 760 }, deviceScaleFactor: 2, colorScheme: mode, locale: 'ko-KR' });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 150)));
  await pg.addInitScript(({ snap, hasGlass, mode }) => {
    const SNAP = snap.s, D = snap.__D;
    // 없는 함수는 on*이면 구독 해제 함수, 나머지는 null 돌려주는 빈 함수
    const mk = (base) => new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && k.startsWith('on') ? () => () => {} : async () => null) });
    window.office = mk({ snapshot: async () => SNAP, onSnapshot: () => () => {}, onChat: () => () => {}, chatHistory: async () => D.chat, autoApproveLog: async () => D.auto, getRecord: async () => ({ logs: [] }) });
    // hasGlass: 맥 유리 창이면 PetPanel이 pet-panel-glass(판 색 58% 반투명)를 쓴다
    window.officePet = mk({ view: 'panel', hasGlass, onPanelShown: () => () => {}, onPanelVisible: () => () => {}, setPanelHeight: () => {}, closePanel: () => {} });
    localStorage.setItem('office.lang', 'ko');
    // 첫 페인트 전 테마(index.html ui-theme-boot가 이 캐시를 읽음)
    localStorage.setItem('office.uiTheme', JSON.stringify({ mode }));
  }, { snap: data, hasGlass: HAS_GLASS, mode });
  await pg.goto(`${BASE_URL}/?view=panel`);
  await pg.waitForSelector('.pet-panel', { timeout: 20000 });
  await pg.waitForTimeout(2500);
  // 창 뒤 바탕화면 흉내: 유리면 비치고, 불투명 창이면 둥근 모서리 밖으로 보인다
  await pg.evaluate((m) => {
    const r = document.documentElement;
    r.dataset.mode = m;
    r.style.colorScheme = m;
    r.style.background = m === 'dark' ? 'linear-gradient(135deg,#3a4a6b,#1b2236 60%,#2d2a44)' : 'linear-gradient(135deg,#bcd0f0,#e9eef8 55%,#f3dfe8)';
    document.body.style.background = 'transparent';
  }, mode);
  await pg.waitForTimeout(500);
  return { ctx, pg };
}

const scrollAsk = (pg, where) =>
  pg.evaluate((where) => {
    const s = document.querySelector('#pet-tab-ask [data-pet-scroll]');
    s.scrollTop = where === 'top' ? 0 : where === 'bottom' ? s.scrollHeight : Math.max(0, s.scrollHeight / 2 - s.clientHeight / 2);
    return { top: s.scrollTop, h: s.scrollHeight, ch: s.clientHeight };
  }, where);

async function toTop(pg) {
  // 위로 올리면 옛 대화를 더 불러올 수 있어서 높이가 멈출 때까지 반복
  let last = -1;
  for (let i = 0; i < 15; i++) {
    const r = await scrollAsk(pg, 'top');
    await pg.waitForTimeout(400);
    if (r.h === last) break;
    last = r.h;
  }
}

const shot = async (pg, name) => {
  await pg.evaluate(() => document.activeElement?.blur?.());
  await pg.mouse.move(399, 1); // 마우스 올림 효과 없게
  await pg.waitForTimeout(300);
  const file = path.join(OUT, name);
  await pg.screenshot({ path: file });
  console.log('saved', path.relative(here, file));
};

const tag = HAS_GLASS ? 'glass' : 'solid';
const br = await chromium.launch();
const info = {};
for (const mode of MODES) {
  const { ctx, pg } = await open(br, mode);
  const pre = `${tag}-${mode}`;
  await shot(pg, `${pre}-1-ask-bottom.png`);
  const mid = await scrollAsk(pg, 'mid');
  await pg.waitForTimeout(500);
  await shot(pg, `${pre}-2-ask-mid.png`);
  await toTop(pg);
  await shot(pg, `${pre}-3-ask-top.png`);
  await pg.getByRole('tab', { name: /맡기기/ }).click();
  await pg.waitForTimeout(600);
  await shot(pg, `${pre}-4-work.png`);
  await pg.getByRole('tab', { name: /결재/ }).click();
  await pg.waitForTimeout(600);
  await shot(pg, `${pre}-5-approvals.png`);
  info[mode] = await pg.evaluate((mid) => ({
    glass: document.querySelector('.pet-panel')?.classList.contains('pet-panel-glass'),
    mode: document.documentElement.dataset.mode,
    askScroll: mid,
    cards: document.querySelectorAll('#pet-tab-approvals [data-deck-top]').length,
  }), mid);
  await ctx.close();
}
await br.close();
console.log(JSON.stringify(info));
