const { chromium } = require('playwright')
const http = require('http')
const fs = require('fs')
const path = require('path')

const OUT_DIR = path.join(__dirname, '../screenshots-brand')
const MAIN_DIST = path.join(__dirname, '../dist')       // main branch
const PR_DIST = path.join(__dirname, '../dist-pr49')    // PR 49 branch

function mimeFor(ext) {
  return { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html',
           '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
           '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf' }[ext] || 'application/octet-stream'
}

function startServer(distDir, port) {
  const server = http.createServer((req, res) => {
    let p = req.url.split('?')[0]
    let filePath = path.join(distDir, p === '/' ? '/test-app.html' : p)
    if (!fs.existsSync(filePath)) filePath = path.join(distDir, 'test-app.html')
    const data = fs.readFileSync(filePath)
    res.writeHead(200, { 'Content-Type': mimeFor(path.extname(filePath)) })
    res.end(data)
  })
  return new Promise((resolve, reject) => {
    server.listen(port)
    server.on('listening', () => resolve(server))
    server.on('error', reject)
  })
}

async function screenshotApp(browser, url, label, w) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: 850 },
    deviceScaleFactor: 2,
  })
  const page = await ctx.newPage()
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(7500)

  // Full screenshot
  await page.screenshot({ path: path.join(OUT_DIR, `${label}-${w}-full.png`) })

  // Header + controls crop (shows font + button corners most clearly)
  await page.screenshot({
    path: path.join(OUT_DIR, `${label}-${w}-header.png`),
    clip: { x: 0, y: 0, width: w, height: w <= 400 ? 300 : 230 },
  })

  await ctx.close()
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const mainServer = await startServer(MAIN_DIST, 7792)
  const prServer = await startServer(PR_DIST, 7793)
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })

  for (const w of [390, 1024, 1280]) {
    console.log(`Screenshotting ${w}px...`)
    await Promise.all([
      screenshotApp(browser, 'http://localhost:7792/', 'before', w),
      screenshotApp(browser, 'http://localhost:7793/', 'after', w),
    ])
  }

  await browser.close()
  mainServer.close()
  prServer.close()
  console.log('Done. Screenshots in', OUT_DIR)
}

main().catch(err => { console.error(err); process.exit(1) })
