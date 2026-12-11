import { expect, test } from '@playwright/test';

test('front desk can book a room and check in a demo guest', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Data source').selectOption('demo');
  await expect(page.getByRole('heading', { name: 'Front desk overview' })).toBeVisible();
  await page.getByRole('button', { name: 'New reservation' }).click();
  await page.getByLabel('Guest name').fill('Jordan Ellis');
  await page.getByRole('dialog').getByRole('button', { name: 'Check availability' }).click();
  await page.getByRole('radio', { name: /Classic King/ }).check();
  await page.getByRole('button', { name: 'Confirm reservation' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Reservation confirmed' })).toBeVisible();
  await page.getByLabel('Search reservations').fill('Jordan');
  await page.getByRole('button', { name: 'View Jordan Ellis' }).click();
  await page.getByRole('button', { name: 'Mark checked in' }).click();
  await expect(page.getByRole('row', { name: /Jordan Ellis/ })).toContainText('Checked in');
  await page.reload();
  await page.getByRole('button', { name: 'View arrivals', exact: true }).click();
  await expect(page.getByRole('row', { name: /Jordan Ellis/ })).toContainText('Checked in');
});

test('mobile navigation opens the facility directory without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Front desk overview' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Hotel services' }).click();
  await page.getByRole('button', { name: /Swimming pool/ }).click();
  await expect(page.getByRole('dialog')).toContainText('7:00 AM–9:00 PM');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('live reservation travels through Kafka to the arrivals screen', async ({ page }) => {
  test.skip(process.env.HOTEL_TEST_LIVE !== '1', 'Requires a running seeded backend');
  await page.goto('/');
  await page.getByLabel('Data source').selectOption('live');
  await page.getByRole('button', { name: 'New reservation' }).click();
  const modal = page.getByRole('dialog');
  await modal.getByRole('button', { name: 'Check availability' }).click();
  await modal.getByRole('radio', { name: /Classic King/ }).check();
  await modal.getByRole('button', { name: 'Confirm reservation' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Reservation confirmed' })).toBeVisible();
  const booking = await page.getByRole('row').filter({ hasText: 'Reservation ' }).first().getByRole('button').getAttribute('aria-label');
  expect(booking).toBeTruthy();
  await page.reload();
  await page.getByLabel('Data source').selectOption('live');
  await page.getByRole('button', { name: 'View arrivals', exact: true }).click();
  await expect(async () => {
    await page.getByRole('button', { name: 'Refresh arrivals' }).click();
    await expect(page.getByRole('button', { name: booking! })).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
});
