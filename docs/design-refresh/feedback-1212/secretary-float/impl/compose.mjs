// shots/ 의 5장면을 모드별 한 장으로 모은다 (CSS 주입 없음, 그냥 나란히 놓기)
// 사용: node compose.mjs              → dark-sheet.png, light-sheet.png (유리 창이 있으면 윗줄, 불투명 창이 있으면 아랫줄)
//       KINDS=glass node compose.mjs  → 한 종류만
import { chromium } from '/Users/joonyoung/gwanak-hiking/node_modules/playwright/index.mjs';
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const SCENES = [
  ['1-ask-bottom', '① 묻기 · 처음 연 화면(맨 아래)'],
  ['2-ask-mid', '② 묻기 · 중간 스크롤'],
  ['3-ask-top', '③ 묻기 · 맨 위'],
  ['4-work', '④ 맡기기'],
  ['5-approvals', '⑤ 결재'],
];
const KIND_LABEL = { glass: '맥 유리 창 (pet-panel-glass)', solid: '불투명 창 (맥 아님)' };
const KINDS = (process.env.KINDS || 'glass,solid').split(',');
const W = 360, H = Math.round((W * 760) / 400);

const br = await chromium.launch();
for (const mode of ['dark', 'light']) {
  const rows = KINDS.filter((k) => SCENES.some(([s]) => fs.existsSync(path.join(here, `shots/${k}-${mode}-${s}.png`))));
  if (!rows.length) continue;
  const dark = mode === 'dark';
  const html = `<html><body><style>
  body{margin:0;padding:24px 28px;font-family:-apple-system,'Apple SD Gothic Neo',sans-serif;background:${dark ? '#0c0d10' : '#e9ebf0'};color:${dark ? '#f2f3f5' : '#16181d'};display:inline-block}
  h1{font-size:26px;margin:0 0 14px}.kind{font-size:19px;font-weight:700;margin:14px 0 8px;opacity:.9}
  .row{display:flex;gap:20px}.lab{font-size:16px;font-weight:600;margin-bottom:6px}
  img{display:block;width:${W}px;height:${H}px;box-shadow:0 0 0 1px #8884}
  </style><h1>비서창 · ${dark ? '어두운' : '밝은'} 화면 (실제 앱 코드, 400×760)</h1>
  ${rows.map((k) => `<div class="kind">${KIND_LABEL[k] || k}</div><div class="row">${SCENES.map(([s, lab]) => {
    const f = path.join(here, `shots/${k}-${mode}-${s}.png`);
    return `<div><div class="lab">${lab}</div>${fs.existsSync(f) ? `<img src="file://${f}">` : `<div style="width:${W}px;height:${H}px;border:1px dashed #888"></div>`}</div>`;
  }).join('')}</div>`).join('')}
  </body></html>`;
  const tmp = path.join(here, `_sheet-${mode}.html`);
  fs.writeFileSync(tmp, html);
  const pg = await br.newPage({ viewport: { width: 1000, height: 600 }, deviceScaleFactor: 1 });
  await pg.goto('file://' + tmp);
  await pg.waitForTimeout(300);
  await pg.locator('body').screenshot({ path: path.join(here, `${mode}-sheet.png`) });
  await pg.close();
  fs.unlinkSync(tmp);
  console.log('saved', `${mode}-sheet.png`);
}
await br.close();
