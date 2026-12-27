const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = '/home/user/Select-Map/screenshots';

async function shot(page, name) {
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: false });
  console.log('Saved', name);
}

async function waitForApp(page) {
  await page.waitForSelector('button:has-text("BASKETBALL")', { timeout: 15000 });
  await page.waitForTimeout(500);
}

async function clickTab(page, text) {
  await page.locator(`button:has-text("${text}")`).first().click();
  await page.waitForTimeout(1000);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--no-sandbox', '--headless']
  });

  // --- Desktop: Targets tab (check export menu) and Sterling tab ---
  const desktop = await browser.newPage();
  await desktop.setViewportSize({ width: 1280, height: 900 });
  await desktop.goto('http://localhost:5174', { waitUntil: 'networkidle' });
  await waitForApp(desktop);

  // Sterling tab (now should show 1 program)
  await clickTab(desktop, 'STERLING');
  await shot(desktop, 'D03_sterling_updated');

  // Mahomes tab (should still show 2 programs, NOT include Gold)
  await clickTab(desktop, 'MAHOMES');
  await shot(desktop, 'D02_mahomes_updated');

  // All Football tab (should show 3 programs)
  await clickTab(desktop, 'ALL FOOTBALL');
  await shot(desktop, 'D04_all_football_updated');

  // Targets tab + open export menu
  await clickTab(desktop, 'TARGETS');
  await desktop.waitForTimeout(1200);
  await shot(desktop, 'D07_targets_updated');

  // Open export dropdown
  try {
    const exportBtn = desktop.locator('button:has-text("Export")').first();
    await exportBtn.waitFor({ timeout: 5000 });
    await exportBtn.click();
    await desktop.waitForTimeout(600);
    await shot(desktop, 'D07_targets_export_menu');
  } catch (e) {
    console.log('Export menu error:', e.message.split('\n')[0]);
  }

  await desktop.close();

  // --- Mobile: Targets tab (check overlap) ---
  const mobile = await browser.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto('http://localhost:5174', { waitUntil: 'networkidle' });
  await waitForApp(mobile);
  await clickTab(mobile, 'TARGETS');
  await mobile.waitForTimeout(1500);
  await shot(mobile, 'M06_targets_updated');

  // Scroll down to see more of targets
  await mobile.evaluate(() => window.scrollBy(0, 400));
  await mobile.waitForTimeout(500);
  await shot(mobile, 'M06_targets_scrolled');

  await mobile.close();
  await browser.close();
  console.log('Done!');
}

run().catch(e => { console.error(e); process.exit(1); });
