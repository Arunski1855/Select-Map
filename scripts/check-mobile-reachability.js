#!/usr/bin/env node
/**
 * Mobile reachability CI check.
 *
 * Verifies that bottom-bar buttons are not covered at 390px,
 * that the Contracts Layer legend clears the bottom bar,
 * and that every desktop action button is reachable at 390px and 1024px.
 *
 * Usage:
 *   node scripts/check-mobile-reachability.js
 *
 * Expects the test app to be served on http://localhost:5174.
 * Start it first with: npx vite --config vite.test.config.js --port 5174
 */
import { chromium } from 'playwright';

const BASE_URL = process.env.CHECK_URL || 'http://localhost:5174/test-app.html';
const PASS = '\x1b[32m✓\x1b[0m';
const FAIL = '\x1b[31m✗\x1b[0m';

let failures = 0;

function assert(ok, label) {
  if (ok) {
    console.log(`  ${PASS} ${label}`);
  } else {
    console.log(`  ${FAIL} ${label}`);
    failures++;
  }
}

/**
 * Wait for the splash screen to clear (tab strip appears).
 */
async function waitForApp(page, timeout = 15000) {
  await page.waitForSelector('.cs-tab, .mobile-bottom-nav', { timeout });
  await page.waitForTimeout(500);
}

/**
 * Returns true if the element at (x, y) is el or a descendant of el.
 */
async function isReachable(page, selector, x, y) {
  return page.evaluate(({ sel, px, py }) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const hit = document.elementFromPoint(px, py);
    return !!(hit && (hit === el || el.contains(hit)));
  }, { sel: selector, px: x, py: y });
}

/**
 * Returns the center coordinates of an element, or null if not found/visible.
 */
async function center(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, selector);
}

async function run390(browser) {
  console.log('\n── 390 × 844 (iPhone) ──────────────────────────────────────────');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(BASE_URL);
  await waitForApp(page);

  // --- Bottom bar buttons must not be covered ---
  console.log('\n  Bottom bar reachability (layer off):');
  const bottomBarSelectors = [
    ['.mobile-nav-btn:first-child',       'Search button'],
    ['.mobile-nav-btn-primary',            'Add (+) button'],
    ['.mobile-nav-btn:last-child',         'More button'],
  ];
  for (const [sel, label] of bottomBarSelectors) {
    const c = await center(page, sel);
    if (!c) { assert(false, `${label} — element not found`); continue; }
    const ok = await isReachable(page, sel, c.x, c.y);
    assert(ok, `${label} not covered`);
  }

  // --- Inject a legend at the default (bottom: 28px) position to simulate ---
  // Contracts Layer on WITHOUT the mobile fix, to ensure our fix lifts it.
  console.log('\n  Contracts Layer legend clears bottom bar:');
  const legendBottom = await page.evaluate(() => {
    // Inject a fake legend at the same position contract-map-legend would use
    const fake = document.createElement('div');
    fake.id = 'fake-cml';
    fake.style.cssText = [
      'position:fixed',
      'right:10px',
      'width:160px',
      'height:120px',
      'background:rgba(0,0,0,0.9)',
      'z-index:9999',
      'pointer-events:all',
      // Use the COMPUTED bottom for .contract-map-legend to reflect our CSS
      '',
    ].join(';');

    // Read the computed bottom of a real .contract-map-legend if it exists
    const real = document.querySelector('.contract-map-legend');
    if (real) {
      const style = window.getComputedStyle(real);
      fake.style.bottom = style.bottom;
    } else {
      // If not visible yet, create one and read its style
      const temp = document.createElement('div');
      temp.className = 'contract-map-legend';
      temp.style.visibility = 'hidden';
      document.body.appendChild(temp);
      const style = window.getComputedStyle(temp);
      fake.style.bottom = style.bottom;
      document.body.removeChild(temp);
    }

    document.body.appendChild(fake);
    const r = fake.getBoundingClientRect();
    document.body.removeChild(fake);
    // Return the bottom edge position (distance from bottom of viewport)
    return window.innerHeight - r.bottom;
  });

  // The bottom bar is 68px tall; legend must clear it plus safe area (approximate 34px for home indicator)
  assert(legendBottom >= 68, `Legend bottom edge is ${Math.round(legendBottom)}px above viewport bottom (need ≥ 68px)`);

  // --- With a real legend injected, More button must still be reachable ---
  const moreStillReachable = await page.evaluate(() => {
    const fake = document.createElement('div');
    fake.id = 'fake-cml-cover';
    fake.style.cssText = 'position:fixed;right:10px;width:160px;height:120px;background:red;z-index:9999;pointer-events:all;';
    // Position per the computed style of contract-map-legend
    const temp = document.createElement('div');
    temp.className = 'contract-map-legend';
    temp.style.visibility = 'hidden';
    document.body.appendChild(temp);
    const computedBottom = window.getComputedStyle(temp).bottom;
    document.body.removeChild(temp);
    fake.style.bottom = computedBottom;
    document.body.appendChild(fake);

    const moreBtn = document.querySelector('.mobile-nav-btn:last-child');
    if (!moreBtn) { document.body.removeChild(fake); return false; }
    const r = moreBtn.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    document.body.removeChild(fake);
    return !!(hit && (hit === moreBtn || moreBtn.contains(hit)));
  });
  assert(moreStillReachable, 'More button reachable with Contracts Layer legend shown');

  // --- Desktop action buttons must be in More sheet ---
  console.log('\n  Desktop actions reachable at 390px (via More sheet):');
  const desktopActions = [
    ['Analytics',       '.mobile-nav-sheet-item',       'Analytics'],
    ['Contracts Layer', '.mobile-nav-sheet-item',       'Contracts Layer'],
    ['Bulk Edit',       '.mobile-nav-sheet-item',       'Bulk Edit'],
    ['Directory',       '.mobile-nav-sheet-item',       'Directory'],
    ['Labels',          '.mobile-nav-sheet-item',       'Labels'],
    ['Export',          '.mobile-nav-sheet-item',       'Export'],
  ];

  // Open the More sheet
  await page.click('.mobile-nav-btn:last-child', { force: true });
  await page.waitForTimeout(400);

  for (const [name] of desktopActions) {
    const found = await page.evaluate((n) => {
      const items = [...document.querySelectorAll('.mobile-nav-sheet-item, .mobile-nav-sheet-display-btn')];
      return items.some(el => el.textContent.includes(n));
    }, name);
    assert(found, `"${name}" present in More sheet`);
  }

  // Close sheet
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  await ctx.close();
}

async function run1024(browser) {
  console.log('\n── 1024 × 768 (tablet) ─────────────────────────────────────────');
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await ctx.newPage();
  await page.goto(BASE_URL);
  await waitForApp(page);

  console.log('\n  Desktop action buttons reachable at 1024px:');
  const actionSelectors = [
    ['.cs-action-btn',      'cs-action-btn (action buttons row)'],
  ];

  for (const [sel, label] of actionSelectors) {
    const result = await page.evaluate((s) => {
      const els = [...document.querySelectorAll(s)];
      if (els.length === 0) return { found: false, reason: 'no elements' };
      const visible = els.filter(el => {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
      });
      if (visible.length === 0) return { found: false, reason: 'all hidden or off-screen' };
      // Check elementFromPoint for first visible one
      const r = visible[0].getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const reachable = !!(hit && (hit === visible[0] || visible[0].contains(hit)));
      return { found: true, visibleCount: visible.length, reachable };
    }, sel);

    if (!result.found) {
      assert(false, `${label} — ${result.reason}`);
    } else {
      assert(result.visibleCount > 0, `${result.visibleCount} ${label} visible`);
      assert(result.reachable, `First ${label} reachable via elementFromPoint`);
    }
  }

  // Bottom nav must NOT appear at 1024px
  const hasBottomNav = await page.evaluate(() => {
    const nav = document.querySelector('.mobile-bottom-nav');
    if (!nav) return false;
    const style = window.getComputedStyle(nav);
    return style.display !== 'none';
  });
  assert(!hasBottomNav, 'Bottom nav hidden at 1024px (desktop layout active)');

  await ctx.close();
}

(async () => {
  // Use pre-installed Chromium when available (cloud container), fall back to Playwright's own
  const preinstalled = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
  const { existsSync } = await import('fs');
  const executablePath = existsSync(preinstalled) ? preinstalled : undefined;
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    await run390(browser);
    await run1024(browser);
  } finally {
    await browser.close();
  }

  console.log('');
  if (failures > 0) {
    console.log(`\x1b[31m${failures} check(s) failed.\x1b[0m`);
    process.exit(1);
  } else {
    console.log('\x1b[32mAll mobile reachability checks passed.\x1b[0m');
  }
})();
