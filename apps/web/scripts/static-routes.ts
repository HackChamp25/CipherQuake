/**
 * Turns the single built page into one HTML file per route, so any static host
 * can serve deep links, and adds a strict Content-Security-Policy.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pages } from '../src/routes.ts'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const csp =
  "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'"
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

const template = readFileSync(`${dist}index.html`, 'utf8')
  .replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`)
if (!template.includes('Content-Security-Policy')) throw new Error('Could not insert the Content-Security-Policy')

const render = (title: string, description: string) =>
  template
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace(/(<meta (?:name="|property="og:)description" content=").*?(")/g, (_, a: string, b: string) => a + escape(description) + b)
    .replace(/(<meta property="og:title" content=").*?(")/, (_, a: string, b: string) => a + escape(title) + b)

for (const page of pages) {
  const folder = `${dist}${page.path.slice(1)}`
  mkdirSync(folder, { recursive: true })
  writeFileSync(`${folder}/index.html`, render(page.title, page.description))
}
writeFileSync(`${dist}404.html`, render('Page not found | CipherQuake', 'No station at this address.'))
console.log(`Wrote ${pages.length} pages and 404.html`)
