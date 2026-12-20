export async function openAssign(p, ctx) {
  await ctx.view(p, 'memo'); await p.waitForTimeout(800);
  await p.locator('text=휴무 준비').first().click(); await p.waitForTimeout(900);
  const line = p.locator('text=금요일 휴무 공지').last(); const bb = await line.boundingBox();
  for (const dx of [5, 40, 80]) { await p.mouse.move(bb.x + dx, bb.y + bb.height / 2); await p.waitForTimeout(400); if (await p.locator('[data-memo-send]').count()) break; }
  const n = await p.locator('[data-memo-send]').count();
  if (n) await p.locator('[data-memo-send]').first().click({ force: true });
  else { await line.click({ clickCount: 3 }); await p.waitForTimeout(500); console.log('btns', await p.evaluate(() => [...document.querySelectorAll('button')].map(b => b.textContent.trim()).filter(t => /시키/.test(t)).join('|'))); await p.getByRole('button', { name: '1줄 일 시키기' }).first().click(); }
  await p.waitForTimeout(900);
}
