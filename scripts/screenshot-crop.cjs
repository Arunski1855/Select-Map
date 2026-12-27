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
  const ctx = await browser.newContext({ viewport: { width: w, height: 850 }, deviceScaleFactor: 2 })
  const page = await ctx.newPage()
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(7000)

  // Full top area showing header, banner, tabs, search bar
  await page.screenshot({
    path: path.join(OUT_DIR, `${label}-${w}-top.png`),
    clip: { x: 0, y: 0, width: w, height: 220 },
  })

  await ctx.close()
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })

  // We need to build both branches first. Here we serve from pre-built dists.
  // main dist: use port 7789, branch dist: port 7788
  // Both servers need to be running from their respective dist directories.
  // We'll pass different dist dirs.
  const mainDist = path.join(__dirname, '../dist-main')
  const branchDist = path.join(__dirname, '../dist')

  // Check if main dist exists
  if (!fs.existsSync(mainDist)) {
    console.log('No dist-main dir found, using screenshots already taken.')
    await browser.close()
    return
  }

  const mainServer = await startServer(mainDist, 7790)
  const branchServer = await startServer(branchDist, 7791)

  for (const w of [390, 1024, 1280]) {
    await screenshotApp(browser, `http://localhost:7790/`, 'before', w)
    await screenshotApp(browser, `http://localhost:7791/`, 'after', w)
  }

  await browser.close()
  mainServer.close()
  branchServer.close()
  console.log('Crop screenshots saved.')
}

main().catch(err => { console.error(err); process.exit(1) })
