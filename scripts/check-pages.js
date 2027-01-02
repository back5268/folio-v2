import assert from 'node:assert/strict'
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { sep } from 'node:path'

const base = '/folio-v2/'
const files = new Set()
for (const entry of readdirSync('dist', { recursive: true })) {
  const path = entry.split(sep).join('/')
  const stat = lstatSync('dist/' + path)
  if (path === 'assets' && stat.isDirectory()) continue
  // The TSV and grammar files are bundled. A standalone JSON export must never be published.
  assert(
    stat.isFile() &&
      stat.size > 0 &&
      /^(index\.html|folio\.svg|ipa-license\.txt|assets\/[\w.-]+\.(js|css|woff2|webp))$/.test(path),
    'Tệp trống hoặc nằm ngoài danh sách xuất bản: ' + path,
  )
  files.add(path)
}

function checkUrl(url, source) {
  assert(url.startsWith(base) && files.has(url.slice(base.length)), source + ' → ' + url)
}
assert(files.has('ipa-license.txt'))
const html = readFileSync('dist/index.html', 'utf8')
const links = Array.from(html.matchAll(/(?:href|src)="([^"]+)"/g), (m) => m[1])
for (const link of links) checkUrl(link, 'index.html')
assert(links.includes(base + 'folio.svg'))
for (const ext of ['.js', '.css'])
  assert(
    links.some((link) => link.endsWith(ext)),
    'Thiếu ' + ext,
  )
for (const file of files) {
  if (!file.endsWith('.css')) continue
  const css = readFileSync('dist/' + file, 'utf8')
  for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    if (!url.startsWith('data:')) checkUrl(url, file)
  }
}
console.log('Pages', base, '·', files.size, 'tệp hợp lệ')
