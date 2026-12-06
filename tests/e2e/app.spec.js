import { test, expect } from '@playwright/test';

// ?debug exposes the player (window.__f2l) so the 3D cube can be compared with the cube model
async function open(page, hash = '') {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`./?debug${hash}`);
  await page.waitForFunction(() => window.__f2l);
  return errors;
}
const idle = page => page.waitForFunction(() => !window.__f2l.P.playing && !window.__f2l.anim, null, { timeout: 60_000 });

test('opens on case 1 without errors', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('#caseNo')).toHaveText('Przypadek 1 z 41');
  await expect(page.locator('#title')).toContainText('Narożnik poprawnie w slocie');
  await expect(page.locator('.tab[aria-selected="true"] b')).toHaveText('Rozwiąż: z tabeli');
  await expect(page.locator('#roL')).toContainText('Następny ruch');
  await expect(page.locator('.ci')).toHaveCount(41);
  expect(await page.evaluate(() => window.__f2l.mismatches())).toBe(0);
  expect(errors).toEqual([]);
});

test('the 3D cube matches the cube model in every case, tab and step', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(() => {
    const F = window.__f2l, bad = [];
    let checked = 0;
    for (const n of Object.keys(F.CASES)) {
      F.loadCase(+n);
      F.info(+n).tabs.forEach((_, a) => {
        F.loadAlg(a);
        for (let k = 0; k <= F.P.N; k++) {
          F.setPos(k);
          checked++;
          if (F.mismatches() !== 0) bad.push(`${n}/${a}/${k}`);
        }
      });
    }
    return { checked, bad };
  });
  expect(result.checked).toBeGreaterThan(500);
  expect(result.bad).toEqual([]);
});

test('the setup ends exactly where the solution starts', async ({ page }) => {
  await open(page, '#przypadek-19');
  const diff = await page.evaluate(() => {
    const F = window.__f2l, out = [];
    for (const n of Object.keys(F.CASES)) {
      F.loadCase(+n);
      F.loadAlg(0); F.setPos(F.P.N);
      const a = F.C.applyAll(F.C.solved(), F.P.toks);
      F.loadAlg(1); F.setPos(0);
      const b = F.C.applyAll(F.C.solved(), F.P.setup);
      const f2l = h => h[1] <= 0 && Math.abs(h[0]) + Math.abs(h[1]) + Math.abs(h[2]) > 1;
      const same = a.filter(p => f2l(p.home)).every(p => {
        const q = b.find(x => F.C.eq(x.home, p.home));
        return F.C.eq(p.pos, q.pos) && p.ori.every((v, i) => F.C.eq(v, q.ori[i]));
      });
      if (!same) out.push(n);
    }
    return out;
  });
  expect(diff).toEqual([]);

  await page.locator('.tab').first().click();
  await expect(page.locator('#roL')).toContainText('Przygotowanie');
  await page.locator('#bEnd').click();
  await expect(page.locator('#goSolve')).toBeVisible();
  await page.locator('#goSolve').click();
  await expect(page.locator('.tab[aria-selected="true"] b')).toHaveText('Rozwiąż: z tabeli');
  await expect(page.locator('#goSolve')).toBeHidden();
});

test('practice mode hides the solution but not the setup', async ({ page }) => {
  await open(page, '#przypadek-19');
  await page.locator('#optQuiz').check();
  const moves = () => page.locator('#tl .tk').allTextContents();
  const blurred = sel => page.locator(sel).first().evaluate(el => getComputedStyle(el).filter !== 'none');
  expect((await moves()).every(t => t === '?')).toBe(true);
  await expect(page.locator('#roM')).toHaveText('?');
  expect(await blurred('#phases .phase p')).toBe(true);
  expect(await blurred('.ci small')).toBe(true);
  expect(await blurred('#setupLine')).toBe(false);

  await page.locator('#openSetup').click();
  await expect(page.locator('.tab[aria-selected="true"] b')).toHaveText('Przygotuj układ');
  const setup = await page.evaluate(() => window.__f2l.P.toks.map(t => t.text));
  expect(await moves()).toEqual(setup);
  await expect(page.locator('#roM')).toHaveText(setup[0]);
  await expect(page.locator('#phases .mini i').first()).toHaveText(setup[0]);
  expect(await blurred('#phases .phase p')).toBe(false);
  expect(await blurred('.ci small')).toBe(true);

  await page.locator('#bEnd').click();
  await page.locator('#goSolve').click();
  expect((await moves()).every(t => t === '?')).toBe(true);
  await expect(page.locator('#roM')).toHaveText('?');
});

test('animated playback stays in sync with the model (rotations and wide moves)', async ({ page }) => {
  await open(page);
  await page.locator('#speed button[data-s="2"]').click();
  for (const [n, tab] of [[28, 1], [33, 1], [29, 2], [19, 0]]) {
    await page.evaluate(([n, tab]) => { window.__f2l.loadCase(n); window.__f2l.loadAlg(tab); }, [n, tab]);
    await page.locator('#bPlay').click();
    await idle(page);
    const s = await page.evaluate(() => [window.__f2l.P.pos, window.__f2l.P.N, window.__f2l.mismatches()]);
    expect(s[0], `case ${n}`).toBe(s[1]);
    expect(s[2], `case ${n}`).toBe(0);
  }
  // step back and forth with the keyboard
  await page.evaluate(() => { window.__f2l.loadCase(4); window.__f2l.loadAlg(1); });
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await idle(page); }
  await page.keyboard.press('ArrowLeft'); await idle(page);
  expect(await page.evaluate(() => [window.__f2l.P.pos, window.__f2l.mismatches()])).toEqual([2, 0]);
});

test('navigation: address, chart, links between cases, keyboard, learned cases', async ({ page }) => {
  await open(page, '#przypadek-4');
  await expect(page.locator('#caseNo')).toHaveText('Przypadek 4 z 41');
  await page.locator('#phases .clink').first().click();
  await expect(page).toHaveURL(/#przypadek-21$/);
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('n');
  await expect(page.locator('#caseNo')).toHaveText('Przypadek 22 z 41');
  await page.locator('#known').click();
  await expect(page.locator('#known')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#filter button[data-f="known"]').click();
  await expect(page.locator('.ci')).toHaveCount(1);
  await page.locator('#filter button[data-f="all"]').click();
  await page.locator('.ci[data-n="40"]').click();
  await expect(page).toHaveURL(/#przypadek-40$/);
  await expect(page.locator('#title')).toContainText('Biała naklejka z prawej');
  // learned cases survive a reload (localStorage)
  await page.reload();
  await page.waitForFunction(() => window.__f2l);
  await expect(page.locator('.ci[data-n="22"] .ok')).toHaveCount(1);
});
