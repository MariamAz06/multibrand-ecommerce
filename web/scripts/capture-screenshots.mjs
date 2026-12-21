import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer'

const base = process.argv[2] || 'http://localhost:5173'
const outDir = join(dirname(fileURLToPath(import.meta.url)), '../docs/screenshots')
await mkdir(outDir, { recursive: true })

const routes = [
  ['home', '/fr'],
  ['category', '/fr/homme/vetements'],
  ['brands', '/fr/marques'],
  ['login', '/fr/connexion'],
]
const widths = [375, 768, 1280]

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
})

try {
  for (const w of widths) {
    const page = await browser.newPage()
    await page.setViewport({
      width: w,
      height: w === 375 ? 812 : 900,
      deviceScaleFactor: 1,
    })

    for (const [name, path] of routes) {
      await page.goto(`${base}${path}`, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      })
      await new Promise((r) => setTimeout(r, 1200))
      const file = join(outDir, `after-${name}-${w}.png`)
      await page.screenshot({ path: file })
      console.log('saved', file)
    }

    await page.goto(`${base}/fr`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    })
    await new Promise((r) => setTimeout(r, 800))
    await page.click('button.bag-link')
    await new Promise((r) => setTimeout(r, 600))
    const cartFile = join(outDir, `after-cart-empty-${w}.png`)
    await page.screenshot({ path: cartFile })
    console.log('saved', cartFile)
    await page.close()
  }
} finally {
  await browser.close()
}

console.log('DONE')
