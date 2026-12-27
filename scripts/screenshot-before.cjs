const { chromium } = require('playwright')
const http = require('http')
const fs = require('fs')
const path = require('path')

const WIDTHS = [390, 1024, 1280]
const DIST_DIR = path.join(__dirname, '../dist')
const OUT_DIR = path.join(__dirname, '../screenshots-brand')

function mimeFor(ext) {
  return { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html',
           '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
           '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf' }[ext] || 'application/octet-stream'
}

function startServer(port) {
  const server = http.createServer((req, res) => {
    let p = req.url.split('?')[0]
    let filePath = path.join(DIST_DIR, p === '/' ? '/test-app.html' : p)
    if (!fs.existsSync(filePath)) filePath = path.join(DIST_DIR, 'test-app.html')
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

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const server = await startServer(7789)
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })

  for (const w of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 850 }, deviceScaleFactor: 2 })
    const page = await ctx.newPage()
    await page.goto('http://localhost:7789/', { waitUntil: 'networkidle' })
    await page.waitForTimeout(7000)
    await page.screenshot({ path: path.join(OUT_DIR, `before-${w}-main.png`), fullPage: false })
    console.log(`[${w}] done`)
    await ctx.close()
  }

  await browser.close()
  server.close()
  console.log('Before screenshots saved.')
}

main().catch(err => { console.error(err); process.exit(1) })
