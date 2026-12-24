/**
 * Checks that the built public pages do not contradict each other, the way
 * Search Console would report it. The build runs it (scripts/seo-prerender.mjs)
 * and fails on a problem; on its own:
 *
 *   node client/scripts/seo-check.mjs [dist folder]
 *
 * What must hold:
 *   - every sitemap address is a built page, open to search engines (no noindex,
 *     not a redirect, not blocked in robots.txt), whose canonical is itself
 *   - its hreflang links are the sitemap's, include itself, and are answered by
 *     the pages they name
 *   - every built page that is open to search engines is in the sitemap
 *   - a redirect leads to a page in the sitemap, in one step
 *   - links in the static pages lead to pages in the sitemap, never to a redirect
 *   - spa.html is noindex and spa-public.html is not
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { SITE_URL } from '../src/seo/registry.js'

// Its own page inside /ai-teacher: "noindex, indexifembedded" on purpose.
const NOT_OURS = new Set(['ai-assistant'])

const attr = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) || []

/** Is `pathname` closed to every crawler by robots.txt? (The longest matching rule wins; Allow wins a tie.) */
export function robotsBlocks(robots, pathname) {
  let mine = false
  let inAgents = false
  let best = { length: -1, allow: true }
  for (const raw of robots.split('\n')) {
    const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*$/.exec(raw.replace(/#.*/, ''))
    if (!m) continue
    const key = m[1].toLowerCase()
    const value = m[2]
    if (key === 'user-agent') {
      mine = (inAgents && mine) || value === '*'
      inAgents = true
      continue
    }
    inAgents = false
    if (!mine || !value || (key !== 'allow' && key !== 'disallow')) continue
    const re = new RegExp(`^${value.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}`)
    const allow = key === 'allow'
    if (re.test(pathname) && (value.length > best.length || (value.length === best.length && allow))) best = { length: value.length, allow }
  }
  return !best.allow
}

function readPage(file) {
  const html = fs.readFileSync(file, 'utf8')
  const links = tags(html, 'link')
  const metas = tags(html, 'meta')
  const refresh = metas.find((t) => attr(t, 'http-equiv') === 'refresh')
  return {
    noindex: metas.some((t) => attr(t, 'name') === 'robots' && /noindex/.test(attr(t, 'content') || '')),
    canonicals: links.filter((t) => attr(t, 'rel') === 'canonical').map((t) => attr(t, 'href')),
    alternates: links.filter((t) => attr(t, 'rel') === 'alternate' && attr(t, 'hreflang')).map((t) => `${attr(t, 'hreflang')} ${attr(t, 'href')}`),
    refresh: refresh ? /url=(.*)$/.exec(attr(refresh, 'content') || '')?.[1] : null,
    headings: tags(html, 'h1').length,
    hrefs: tags(html, 'a').map((t) => attr(t, 'href')).filter((h) => h?.startsWith('/')),
  }
}

function pageFiles(dir, rel = '') {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
    const at = path.join(rel, e.name)
    if (e.isDirectory()) return !rel && NOT_OURS.has(e.name) ? [] : pageFiles(dir, at)
    return e.name === 'index.html' ? [rel.split(path.sep).join('/')] : []
  })
}

const keyOf = (pathname) => pathname.split(/[?#]/)[0].replace(/^\/|\/$/g, '')

/** The contradictions in a build folder, one line each (empty: none). */
export function checkBuild(dist) {
  const problems = []
  const read = (name) => {
    const file = path.join(dist, name)
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8')
    problems.push(`${name} is missing`)
    return ''
  }
  const robots = read('robots.txt')
  const pages = new Map(pageFiles(dist).map((key) => [key, readPage(path.join(dist, key, 'index.html'))]))

  const listed = new Map() // page key -> { url, alternates }
  for (const [, block] of read('sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const url = /<loc>(.*?)<\/loc>/.exec(block)?.[1] || ''
    if (!url.startsWith(`${SITE_URL}/`)) { problems.push(`sitemap: ${url} is not on ${SITE_URL}`); continue }
    const key = keyOf(url.slice(SITE_URL.length))
    if (listed.has(key)) problems.push(`sitemap: ${url} is listed twice`)
    listed.set(key, { url, alternates: tags(block, 'xhtml:link').map((t) => `${attr(t, 'hreflang')} ${attr(t, 'href')}`) })
  }
  if (!listed.size) problems.push('sitemap.xml lists no pages')

  for (const [key, { url, alternates }] of listed) {
    const page = pages.get(key)
    if (!page) { problems.push(`${url}: in the sitemap, but no page was built`); continue }
    if (page.noindex) problems.push(`${url}: in the sitemap, but noindex`)
    if (page.refresh) problems.push(`${url}: in the sitemap, but redirects to ${page.refresh}`)
    if (robotsBlocks(robots, url.slice(SITE_URL.length))) problems.push(`${url}: in the sitemap, but blocked in robots.txt`)
    if (page.canonicals.length !== 1 || page.canonicals[0] !== url) problems.push(`${url}: canonical is ${page.canonicals.join(', ') || 'missing'}`)
    if (page.headings !== 1) problems.push(`${url}: ${page.headings} <h1> headings`)
    if ([...page.alternates].sort().join() !== [...alternates].sort().join()) problems.push(`${url}: its hreflang links differ from the sitemap's`)
    if (alternates.length && !alternates.some((a) => a.split(' ')[1] === url)) problems.push(`${url}: its hreflang links leave itself out`)
    for (const a of alternates) {
      const other = a.split(' ')[1]
      const back = listed.get(keyOf(other.slice(SITE_URL.length)))
      if (!back || back.url !== other) problems.push(`${url}: hreflang names ${other}, which is not in the sitemap`)
      else if (!back.alternates.some((b) => b.split(' ')[1] === url)) problems.push(`${url}: ${other} does not name it back`)
    }
    for (const href of new Set(page.hrefs)) {
      const target = listed.get(keyOf(href))
      if (!target) problems.push(`${url}: links to ${href}, which is not a page in the sitemap`)
      else if (`${SITE_URL}${href}` !== target.url) problems.push(`${url}: links to ${href}, but the address is ${target.url}`)
    }
  }

  for (const [key, page] of pages) {
    if (listed.has(key)) continue
    if (page.refresh) {
      const target = listed.get(keyOf(page.refresh))
      if (!target) problems.push(`/${key}: redirects to ${page.refresh}, which is not a page in the sitemap`)
      else if (page.canonicals[0] !== target.url) problems.push(`/${key}: redirects to ${target.url}, but its canonical is ${page.canonicals[0]}`)
      if (page.noindex) problems.push(`/${key}: a redirect that is also noindex`)
    } else if (!page.noindex) problems.push(`/${key}: open to search engines, but not in the sitemap`)
  }

  if (!/<meta name="robots" content="noindex/.test(read('spa.html'))) problems.push('spa.html is not noindex')
  if (/content="noindex/.test(read('spa-public.html'))) problems.push('spa-public.html is noindex')
  return problems
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'))
  const problems = checkBuild(dist)
  console.log(problems.length ? problems.join('\n') : `seo-check: no contradictions in ${dist}`)
  process.exitCode = problems.length ? 1 : 0
}
