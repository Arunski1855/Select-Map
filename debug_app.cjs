const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--no-sandbox', '--headless']
  });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message + '\n' + err.stack));

  await page.goto('http://localhost:5174', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  // Try to expand stack trace
  try {
    await page.locator('summary:has-text("Stack Trace")').click();
    await page.waitForTimeout(500);
    const stackText = await page.locator('pre, code, details').allInnerTexts();
    console.log('Stack:', stackText.join('\n'));
  } catch(e) {}

  console.log('\n=== Console Errors ===');
  errors.forEach(e => console.log(e));

  await browser.close();
}

run().catch(e => { console.error(e); process.exit(1); });
