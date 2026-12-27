const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = '/home/user/Select-Map/screenshots';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

const BASE = 'http://localhost:5174';

async function shot(page, name) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: false });
  console.log('Saved', name);
}

async function waitForApp(page) {
  // Wait for the tab bar to appear (splash screen dismissed)
  await page.waitForSelector('button:has-text("BASKETBALL")', { timeout: 15000 });
  await page.waitForTimeout(500);
}

async function clickTab(page, text) {
  const btn = page.locator(`button:has-text("${text}")`).first();
  await btn.waitFor({ timeout: 8000 });
  await btn.click();
  await page.waitForTimeout(1000);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--no-sandbox', '--headless']
  });

  // --- DESKTOP 1280x900 ---
  const desktop = await browser.newPage();
  await desktop.setViewportSize({ width: 1280, height: 900 });
  await desktop.goto(BASE, { waitUntil: 'networkidle' });
  await waitForApp(desktop);

  await shot(desktop, 'D01_basketball');

  for (const [tabText, tabName] of [
    ['MAHOMES', 'D02_mahomes'],
    ['STERLING', 'D03_sterling'],
    ['ALL FOOTBALL', 'D04_all_football'],
    ['3SSB', 'D05_3ssb'],
    ['EVENTS', 'D06_events'],
    ['TARGETS', 'D07_targets'],
  ]) {
    try {
      await clickTab(desktop, tabText);
      await shot(desktop, tabName);
    } catch (e) {
      console.log(`Could not click tab "${tabText}":`, e.message.split('\n')[0]);
      await shot(desktop, tabName + '_FAILED');
    }
  }

  // Open Add Target form - look for "Add Target" text in the targets panel
  try {
    // Click TARGETS tab fresh page
    const desktop2 = await browser.newPage();
    await desktop2.setViewportSize({ width: 1280, height: 900 });
    await desktop2.goto(BASE, { waitUntil: 'networkidle' });
    await waitForApp(desktop2);
    await clickTab(desktop2, 'TARGETS');
    await desktop2.waitForTimeout(1500);

    // Look for Add Target button with various selectors
    const addBtnSelectors = [
      'button:has-text("Add Target")',
      'button:has-text("ADD TARGET")',
      'button:has(span:has-text("Add Target"))',
    ];
    let addBtn;
    for (const sel of addBtnSelectors) {
      try {
        const el = desktop2.locator(sel).first();
        await el.waitFor({ timeout: 3000 });
        addBtn = el;
        break;
      } catch {}
    }

    if (!addBtn) {
      // Log all buttons visible
      const btns = await desktop2.locator('button').allInnerTexts();
      console.log('Buttons on TARGETS:', btns);
      await shot(desktop2, 'D08_form_FAILED');
    } else {
      await addBtn.click();
      await desktop2.waitForTimeout(1200);
      await shot(desktop2, 'D08_form_basic');

      for (const [sec, name] of [
        ['Contact', 'D09_form_contact'],
        ['Specs', 'D10_form_specs'],
        ['Pipeline', 'D11_form_pipeline'],
        ['Intel', 'D12_form_intel'],
        ['Actions', 'D13_form_actions'],
      ]) {
        try {
          // Scope to the form modal to avoid matching background elements
          const secBtn = desktop2.locator(`.form-section-tabs button:has-text("${sec}")`).first();
          await secBtn.waitFor({ timeout: 5000 });
          await secBtn.click();
          await desktop2.waitForTimeout(600);
          await shot(desktop2, name);
        } catch (e) {
          console.log(`Could not click form section "${sec}":`, e.message.split('\n')[0]);
          await shot(desktop2, name + '_FAILED');
        }
      }
    }
    await desktop2.close();
  } catch (e) {
    console.log('Add Target form error:', e.message.split('\n')[0]);
  }

  // Open inbox - button has title="Inbox"
  try {
    const desktop3 = await browser.newPage();
    await desktop3.setViewportSize({ width: 1280, height: 900 });
    await desktop3.goto(BASE, { waitUntil: 'networkidle' });
    await waitForApp(desktop3);

    const inboxBtn = desktop3.locator('button[title="Inbox"]').first();
    await inboxBtn.waitFor({ timeout: 5000 });
    await inboxBtn.click();
    await desktop3.waitForTimeout(1000);
    await shot(desktop3, 'D14_inbox');
    await desktop3.close();
  } catch (e) {
    console.log('Could not open inbox:', e.message.split('\n')[0]);
  }

  // --- MOBILE 390x844 ---
  const mobile = await browser.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(BASE, { waitUntil: 'networkidle' });
  await waitForApp(mobile);

  await shot(mobile, 'M01_basketball');

  for (const [tabText, tabName] of [
    ['MAHOMES', 'M02_mahomes'],
    ['STERLING', 'M03_sterling'],
    ['ALL FOOTBALL', 'M04_all_football'],
    ['3SSB', 'M05_3ssb'],
    ['TARGETS', 'M06_targets'],
  ]) {
    try {
      await clickTab(mobile, tabText);
      await shot(mobile, tabName);
    } catch (e) {
      console.log(`Mobile: Could not click tab "${tabText}":`, e.message.split('\n')[0]);
      await shot(mobile, tabName + '_FAILED');
    }
  }

  await browser.close();
  console.log('\nDone! Screenshots saved to', OUT);
}

run().catch(e => { console.error(e); process.exit(1); });
