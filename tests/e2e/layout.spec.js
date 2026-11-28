import { test, expect } from '@playwright/test';

test('fits the screen without horizontal scrolling and keeps the cube visible', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('./#przypadek-19');
  await expect(page.locator('#caseNo')).toHaveText('Przypadek 19 z 41');
  const box = await page.locator('#stage').boundingBox();
  expect(box.height).toBeGreaterThan(250);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
