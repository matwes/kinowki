import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

async function fixSnapshotFont(page: Page) {
  // Playwright's Linux dependencies include Liberation Sans. Pin only the font for pixel comparisons.
  await page.addStyleTag({ content: 'html { font-family: "Liberation Sans", Arial, sans-serif }' });
  await page.evaluate(() => document.fonts.ready);
}

for (const path of ['ulotki', 'wymiana']) {
  test(path + ' keeps the borderless paginator fully visible', async ({ page }) => {
    await page.goto('/' + path);
    if (path === 'wymiana') {
      await page.getByRole('button', { name: 'Ulotki w kolekcji Olek: 7' }).click();
    }
    const paginator = page.locator('.p-dataview-paginator-bottom');
    await expect(paginator).toContainText('1-1 z 1');
    await expect(paginator).toBeInViewport({ ratio: 0.99 });
    await expect(paginator).toHaveCSS('border-top-width', '0px');
    if (path === 'ulotki') {
      await expect(page.locator('.p-dataview-header')).toHaveCSS('padding-top', '0px');
    }
  });
}

test('calendar keeps the year at heading size', async ({ page }) => {
  await page.goto('/premiery?r=2026&m=12');
  const year = page.locator('#release-year .p-select-label');
  await expect(year).toHaveText('2026');
  await expect(year).toHaveCSS('font-size', '32px');
  await fixSnapshotFont(page);
  await expect(page.locator('.releases-header')).toHaveScreenshot('calendar.png', { maxDiffPixelRatio: 0.005 });
});

test('mobile flyer list fits the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto('/ulotki');
  await expect(page.locator('app-big-flyer img').first()).toBeVisible();
  await expect(page.locator('.p-dataview-paginator-bottom')).toBeInViewport({ ratio: 0.99 });
  await fixSnapshotFont(page);
  await expect(page).toHaveScreenshot('mobile-flyers.png', { maxDiffPixelRatio: 0.005 });
});
