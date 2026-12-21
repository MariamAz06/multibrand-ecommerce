/**
 * Liste les URLs d'images du seed API qui ne répondent pas en 2xx.
 * Usage: node scripts/check-image-urls.mjs
 */
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const seedPath = resolve(root, 'api/src/scripts/seed.ts')
const source = readFileSync(seedPath, 'utf8')
const urls = [...source.matchAll(/https:\/\/images\.unsplash\.com\/[^'"\s]+/g)].map(
  (m) => m[0],
)
const unique = [...new Set(urls)]

console.log(`Checking ${unique.length} unique Unsplash URLs from seed…\n`)

const broken = []
for (const url of unique) {
  try {
    const res = await fetch(url, { method: 'HEAD' })
    const ok = res.ok
    console.log(`${ok ? 'OK ' : 'BAD'} ${res.status} ${url}`)
    if (!ok) broken.push({ url, status: res.status })
  } catch (err) {
    console.log(`ERR 000 ${url}`)
    broken.push({ url, status: 0, error: String(err) })
  }
}

console.log(`\nBroken: ${broken.length}/${unique.length}`)
if (broken.length) {
  for (const b of broken) console.log(` - ${b.status} ${b.url}`)
  process.exitCode = 1
}
