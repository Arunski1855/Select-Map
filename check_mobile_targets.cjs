const { chromium } = require('playwright');
const path = require('path');

async function run() {
  const browser = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--no-sandbox', '--headless']
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://localhost:5174', { waitUntil: 'networkidle' });
  await page.waitForSelector('button:has-text("BASKETBALL")', { timeout: 15000 });
  await page.waitForTimeout(1000);

  // Click Targets
  await page.locator('button:has-text("TARGETS")').first().click();
  await page.waitForTimeout(2000);

  // Reset horizontal scroll on body/html
  await page.evaluate(() => {
    document.documentElement.scrollLeft = 0;
    document.body.scrollLeft = 0;
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);

  await page.screenshot({ path: '/home/user/Select-Map/screenshots/M_targets_reset.png', fullPage: false });
  console.log('Saved M_targets_reset');

  // Check if any element has overflow-x
  const overflowElements = await page.evaluate(() => {
    const els = document.querySelectorAll('*');
    const wide = [];
    for (const el of els) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 390 && rect.left < 0) {
        wide.push({ tag: el.tagName, class: el.className.toString().slice(0, 60), left: Math.round(rect.left), width: Math.round(rect.width) });
      }
    }
    return wide.slice(0, 10);
  });
  console.log('Elements overflowing:', overflowElements);

  // Also check body scroll width
  const scrollWidth = await page.evaluate(() => ({
    bodyScrollWidth: document.body.scrollWidth,
    htmlScrollWidth: document.documentElement.scrollWidth,
    windowWidth: window.innerWidth,
    scrollX: window.scrollX
  }));
  console.log('Scroll state:', scrollWidth);

  await browser.close();
}

run().catch(e => { console.error(e); process.exit(1); });
