import { chromium } from '@playwright/test';

const shots = 'C:\\Users\\imuhi\\OneDrive\\Desktop\\muhikira-project\\muhikira-project\\hotel-frontend\\.shots';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
console.log('TITLE:', await page.title());
console.log('H1/HEADING:', (await page.locator('body').innerText()).split('\n').slice(0, 6).join(' | '));
await page.screenshot({ path: shots + '\\01-dashboard.png', fullPage: true });

// Try to open "New reservation"
const newBtn = page.getByText(/new reservation/i).first();
if (await newBtn.count()) {
  await newBtn.click().catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: shots + '\\02-new-reservation.png', fullPage: true });
  console.log('OPENED new reservation panel');

  // Try to check availability (demo mode)
  const checkBtn = page.getByText(/check availability|availability/i).first();
  if (await checkBtn.count()) {
    await checkBtn.click().catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: shots + '\\03-availability.png', fullPage: true });
    console.log('CLICKED availability');
  }
}

console.log('CONSOLE_ERRORS:', errors.length ? JSON.stringify(errors) : 'none');
await browser.close();
