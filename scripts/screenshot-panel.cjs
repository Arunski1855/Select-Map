const { chromium } = require('playwright')
const http = require('http')
const fs = require('fs')
const path = require('path')

const OUT_DIR = path.join(__dirname, '../screenshots-brand')

function mimeFor(ext) {
  return { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html',
           '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
           '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf' }[ext] || 'application/octet-stream'
}

function startServer(distDir, port) {
  const server = http.createServer((req, res) => {
    let p = req.url.split('?')[0]
    let filePath = path.join(distDir, p)
    if (p === '/' || !fs.existsSync(filePath)) filePath = path.join(distDir, 'test.html')
    if (!fs.existsSync(filePath)) filePath = path.join(distDir, 'test-app.html')
    try {
      const data = fs.readFileSync(filePath)
      res.writeHead(200, { 'Content-Type': mimeFor(path.extname(filePath)) })
      res.end(data)
    } catch {
      res.writeHead(404); res.end()
    }
  })
  return new Promise((resolve, reject) => {
    server.listen(port)
    server.on('listening', () => resolve(server))
    server.on('error', reject)
  })
}

async function shoot(browser, url, label, w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 })
  const page = await ctx.newPage()
  page.on('console', msg => { if (msg.type() === 'error') console.log(`[${label}/${w}] err:`, msg.text().slice(0, 100)) })

  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2000)

  // Full page (shows detail panel + test harness)
  await page.screenshot({ path: path.join(OUT_DIR, `${label}-${w}-panel.png`), fullPage: false })

  // Click "Detail Panel" button to make sure it's open, then crop just the panel area
  const detailBtn = page.locator('#open-panel-btn')
  if (await detailBtn.count() > 0) await detailBtn.click()
  await page.waitForTimeout(400)

  // Find the detail panel element and screenshot it
  const panel = page.locator('.target-detail-panel, .detail-panel, [class*="detail-panel"]').first()
  if (await panel.count() > 0) {
    await panel.screenshot({ path: path.join(OUT_DIR, `${label}-${w}-panel-crop.png`) })
  }

  await ctx.close()
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const mainServer = await startServer(path.join(__dirname, '../dist'), 7794)
  const prServer = await startServer(path.join(__dirname, '../dist-pr49'), 7795)
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })

  for (const w of [390, 1024]) {
    await shoot(browser, 'http://localhost:7794/', 'before', w)
    await shoot(browser, 'http://localhost:7795/', 'after', w)
  }

  await browser.close()
  mainServer.close()
  prServer.close()
  console.log('Panel screenshots done.')
}

main().catch(err => { console.error(err); process.exit(1) })
