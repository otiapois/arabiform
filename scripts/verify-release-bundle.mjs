import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { normalizeBasePath } from '../src/core/ux/base-path.mjs'

const project = fileURLToPath(new URL('../', import.meta.url))
const dist = join(project, 'dist')
const base = normalizeBasePath(process.env.VITE_BASE)
const mountedPath = (path) => base + path.slice(1) + (base !== '/' && !path.endsWith('/') ? '/' : '')
const localHost = 'arabiform.example'
const arabicRoute = '/ar/pdf-mail-merge'
const landingDemos = new Map([
  ['/arabic-pdf-bidi-preflight', '/'],
  ['/ar/arabic-pdf-bidi-preflight', arabicRoute],
])
const tafqeetRoute = '/ar/tafqeet-numbers-to-arabic-words'
const invoiceRoute = '/ar/arabic-tax-invoice-quote-pdf'
const eosbRoute = '/ar/saudi-end-of-service-calculator-pdf'
const hijriRoute = '/ar/hijri-gregorian-date-converter-pdf'
const nitaqatRoute = '/ar/saudi-nitaqat-calculator'
const procurementPayrollRoute = '/ar/arabic-purchase-order-payslip-pdf'
const certificateRoute = '/ar/arabic-appreciation-certificate-pdf'
const saudiPayrollRoute = '/ar/saudi-payroll-gosi-payslip-pdf'
const customPdfRoute = '/ar/arabic-custom-pdf-form-builder/'
const certificateLink = base + '?lang=ar&template=ar-certificate-appreciation'
const certificateLinks = [certificateLink, certificateLink + '&tab=batch']
const saudiPayrollLink = base + '?lang=ar&template=ar-payslip'
const customPdfLink = base + '?lang=ar'
const gosiReference = 'https://beta.gosi.gov.sa/en/news/0026062025'
const standaloneTools = new Map([
  [tafqeetRoute, ['src/web/tafqeet-entry.ts', 'src/core/tafqeet/engine.ts', 'data-tafqeet-engine', 'Tafqeet']],
  [eosbRoute, ['src/web/calculator-entry.ts', 'src/core/calculators/saudi-eosb.ts', 'data-calculator-engine', 'Saudi EOSB']],
  [hijriRoute, ['src/web/calculator-entry.ts', 'src/core/calculators/hijri-converter.ts', 'data-calculator-engine', 'Hijri date']],
  [nitaqatRoute, ['src/web/calculator-entry.ts', 'src/core/calculators/saudi-nitaqat.ts', 'data-calculator-engine', 'Saudi Nitaqat']],
])
const prefilledStarters = new Map([
  [eosbRoute, 'eosb-settlement-estimate'],
  [hijriRoute, 'delivery-note-date'],
  [nitaqatRoute, 'saudi-nitaqat-summary'],
])
const menaDemos = new Map([
  [tafqeetRoute, ['receipt-voucher', 'tax-invoice']],
  ['/ar/arabic-receipt-voucher-pdf', ['receipt-voucher']],
  [invoiceRoute, ['tax-invoice', 'quotation']],
  ['/ar/arabic-hr-attendance-leave-pdf', ['attendance-sheet', 'leave-request']],
  [eosbRoute, ['eosb-settlement']],
  [hijriRoute, ['delivery-note']],
  [procurementPayrollRoute, ['purchase-order', 'salary-payslip']],
])
const arabicSelfAlternates = new Set([certificateRoute, saudiPayrollRoute, customPdfRoute])
const landingRoutes = new Set([...landingDemos.keys(), ...menaDemos.keys(), ...standaloneTools.keys(), ...arabicSelfAlternates])
const entryFreeLandings = new Set([...landingRoutes].filter(route => !standaloneTools.has(route)))
const languagePairs = [
  { en: '/arabic-pdf-form-filler', ar: arabicRoute },
  { en: '/arabic-pdf-bidi-preflight', ar: '/ar/arabic-pdf-bidi-preflight' },
]
const routes = ['/', ...Object.values(languagePairs[0]), ...landingRoutes, '/preserve-leading-zeros-pdf', '/privacy-and-proof']
const fontLicenses = ['public/fonts/NotoNaskhArabic-OFL.txt', 'public/fonts/NotoSans-OFL.txt', 'public/fonts/NotoSansSC-OFL.txt']
const scriptPath = /^assets\/[\w.-]+\.m?js$/
const workbenchRuntimeId = 'src/web/WorkbenchApp.tsx'
const simpleHomeRuntimeId = 'src/web/SimpleHomeApp.tsx'

function requireCheck(condition, message) {
  if (!condition) throw new Error(message)
}

// Read start tags in the HTML emitted by prerender, including quoted attribute values.
function tags(html, name) {
  const pattern = new RegExp("<" + name + "(?=\\s|/?>)(?:[^>\"']|\"[^\"]*\"|'[^']*')*>", 'gi')
  return [...html.matchAll(pattern)].map(([tag]) => new Map(
    [...tag.matchAll(/\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)]
      .map(([, key, double, single, bare]) => [key.toLowerCase(), double ?? single ?? bare ?? '']),
  ))
}

function checkRoute(html, route, site, titles, descriptions) {
  const title = [...html.matchAll(/<title>\s*([^<]+?)\s*<\/title>/gi)].map(([, value]) => value.trim())
  const description = tags(html, 'meta').filter(tag => tag.get('name')?.toLowerCase() === 'description')
    .map(tag => tag.get('content')?.trim())
  const canonical = tags(html, 'link').filter(tag => tag.get('rel')?.toLowerCase() === 'canonical')
  requireCheck(title.length === 1 && title[0] && !titles.has(title[0]), route + ' needs a unique title')
  requireCheck(description.length === 1 && description[0] && !descriptions.has(description[0]), route + ' needs a unique description')
  requireCheck(canonical.length === 1 && canonical[0].get('href') === site.origin + mountedPath(route), route + ' has an unexpected canonical')
  const pair = languagePairs.find(({ en, ar }) => route === en || route === ar)
  const alternates = tags(html, 'link').filter(tag => tag.get('rel')?.toLowerCase() === 'alternate')
  const expected = pair ? Object.entries({ ...pair, 'x-default': pair.en }) : arabicSelfAlternates.has(route) ? [['ar', route]] : []
  requireCheck(alternates.length === expected.length && expected.every(([lang, path]) => alternates.some(tag =>
    tag.get('hreflang') === lang && tag.get('href') === site.origin + mountedPath(path))), route + ' has unexpected hreflang alternates')
  titles.add(title[0])
  descriptions.add(description[0])
  requireCheck(!tags(html, 'form').some(tag => tag.has('name')), route + ' contains a named form')
  const lang = route.startsWith('/ar/') ? 'ar' : 'en'
  const dir = lang === 'ar' ? 'rtl' : 'ltr'
  const [document] = tags(html, 'html')
  requireCheck(document?.get('lang') === lang && document.get('dir') === dir, `${route} requires lang="${lang}" and dir="${dir}"`)
  if (entryFreeLandings.has(route)) checkMicrodata(html, route, site, lang, description[0])
  else checkJsonLd(html, route, site, lang)
  if (route === invoiceRoute) {
    requireCheck(html.includes('لا يدعم إصدار الفواتير الإلكترونية') && html.includes('ZATCA'),
      route + ' must state the limits of the invoice template')
  }
  if (route === nitaqatRoute) {
    requireCheck(html.includes('تقدير مستقل') && html.includes('قوى') && html.includes('وزارة الموارد البشرية'),
      route + ' must identify the estimate as independent and point to official verification')
  }
}

function checkMicrodata(html, route, site, lang, description) {
  const ofType = (tag, type) => tags(html, tag).filter(node => node.has('itemscope') && node.get('itemtype') === 'https://schema.org/' + type)
  const properties = tags(html, 'meta').filter(tag => tag.has('itemprop'))
  const prop = (property, content, count = 1) => properties.filter(tag => tag.get('itemprop') === property && tag.get('content') === content).length === count
  const questions = ofType('div', 'Question').filter(tag => tag.get('itemprop') === 'mainEntity')
  const answers = ofType('dd', 'Answer').filter(tag => tag.get('itemprop') === 'acceptedAnswer')
  const names = tags(html, 'dt').filter(tag => tag.get('itemprop') === 'name')
  const answerTexts = tags(html, 'span').filter(tag => tag.get('itemprop') === 'text')
  requireCheck(ofType('div', 'FAQPage').length === 1 && questions.length > 0 &&
    [answers, names, answerTexts].every(nodes => nodes.length === questions.length), route + ' needs one FAQPage with questions')
  const urls = tags(html, 'link').filter(tag => tag.get('itemprop') === 'url')
  requireCheck(ofType('div', 'SoftwareApplication').length === 1 && prop('name', 'ArabiForm') &&
    prop('applicationCategory', 'BusinessApplication') && prop('description', description) &&
    urls.length === 1 && urls[0].get('href') === site.origin + base,
  route + ' needs one SoftwareApplication with the configured origin')
  requireCheck(prop('inLanguage', lang, 2), route + ' has unexpected Microdata language')
  requireCheck(!/\bitemprop\s*=\s*["'][^"']*\b(?:aggregateRating|ratingValue|reviewRating)\b/i.test(html), route + ' has Microdata ratings')
}

function checkJsonLd(html, route, site, lang) {
  const schemas = [...html.matchAll(/(<script\b[^>]*>)\s*([\s\S]*?)<\/script>/gi)]
    .filter(([, tag]) => tags(tag, 'script')[0]?.get('type') === 'application/ld+json')
    .map(([, , json]) => {
      try {
        return JSON.parse(json)
      } catch {
        throw new Error(route + ' contains invalid JSON-LD')
      }
    })
  const faq = schemas.filter(schema => schema?.['@type'] === 'FAQPage')
  const application = schemas.filter(schema => schema?.['@type'] === 'SoftwareApplication')
  requireCheck(faq.length === 1 && Array.isArray(faq[0].mainEntity) && faq[0].mainEntity.length > 0,
    route + ' needs one FAQPage with questions')
  requireCheck(application.length === 1 && application[0].name && application[0].url === site.origin + base,
    route + ' needs one SoftwareApplication with the configured origin')
  requireCheck(schemas.length === 2 && schemas.every(schema => schema['@context'] === 'https://schema.org' && schema.inLanguage === lang),
    route + ' has unexpected JSON-LD schemas or language')
  requireCheck(!/"(?:aggregateRating|ratingValue|reviewRating)":/.test(JSON.stringify(schemas)), route + ' has JSON-LD ratings')
}

function localAsset(asset, route, pattern) {
  const local = asset?.startsWith(base) && asset.slice(base.length)
  requireCheck(local && pattern.test(local), route + ' has a non-local entry asset: ' + asset)
  return local
}

const featureModule = /^(?:pdf|harfbuzz|seal-harfbuzz|shaping|fonts|qr|zh-CN|commercial|WorkbenchRuntime|HrLandingShell|batch-render-worker|mena-hr-starters|saudi-(?:eosb|nitaqat)-engine|hijri-date-engine|tafqeet-engine|ActiveOverlays|ActiveModesHost|UtilityModes|PdfExtractor|ActiveFillPane|FillWorkbenchPane|DeferredFillView|GuidedStart|StarterGallerySlot|LocalCliCommand|WorkbenchStaticCopy|CustomTemplateModal|AdvancedRouteDetails)(?:[.-]|$)|\.worker(?:[.-]|$)/i
const featureSource = /^(?:virtual:arabiform\/fonts(?:-cjk)?$|src\/core\/(?:commercial|pdf|shaping|qr|saudi-payroll|custom-template)\/|src\/web\/p2\/custom-template-library\.ts$)/
const workbenchModule = /^(?:App|WorkbenchApp|SimpleHomeApp|SimpleHomeShell|SimpleDocPreview|SimpleBatchTab|simple-templates|template-query)(?:[.-]|$)/i
const reactSource = /^node_modules\/(?:react|react-dom|scheduler)\//

function entrySize(html, route, manifest, chunksByFile, sourcesByFile) {
  const scriptTags = tags(html, 'script')
  const links = tags(html, 'link')
  const preloads = links.filter(tag => {
    const rel = tag.get('rel')?.toLowerCase().split(/\s+/)
    return rel?.includes('modulepreload') || (rel?.includes('preload') && tag.get('as')?.toLowerCase() === 'script')
  })
  const styles = links.filter(tag => tag.get('rel')?.toLowerCase().split(/\s+/).includes('stylesheet'))
  for (const tag of styles) readFileSync(join(dist, localAsset(tag.get('href'), route, /^assets\/[\w.-]+\.css$/)))
  requireCheck(!tags(html, 'style').length, route + ' must use only the local stylesheet')
  requireCheck(!links.some(tag => tag.get('rel') === 'preload' && /^(?:font|worker)$/.test(tag.get('as'))),
    route + ' must not preload fonts or workers outside its startup script audit')
  const tool = standaloneTools.get(route)
  if (entryFreeLandings.has(route)) {
    requireCheck(!preloads.length, route + ' has script preloads without an entry')
    requireCheck(!links.some(tag => tag.get('rel')?.toLowerCase().split(/\s+/).includes('preload')),
      route + ' must be entry-free with zero preloads')
    requireCheck(!tags(html, '[\\w:-]+').some(tag => tag.has('style')), route + ' must use only the local stylesheet')
    requireCheck(!scriptTags.length, route + ' must be entry-free with zero script elements')
    return { raw: 0, gzip: 0 }
  }
  const scripts = scriptTags.filter(tag => !['application/json', 'application/ld+json'].includes(tag.get('type')) || tag.has('src'))
  if (tool) {
    const [entryId, engineId, marker, label] = tool
    const entry = manifest[entryId]
    const engine = manifest[engineId]
    requireCheck(entry?.isEntry && engine?.isEntry && entry.file !== engine.file && !entry.imports?.length
      && !preloads.length && scripts.length === 1 && scripts[0].get('src') === base + entry.file,
    route + ' needs only the standalone ' + label + ' tool entry at startup')
    const [form, ...additionalForms] = tags(html, 'form')
    requireCheck(!additionalForms.length && form?.get(marker) === base + engine.file,
      route + ' must point to its local ' + label + ' engine')
    readFileSync(join(dist, localAsset(form.get(marker), route, scriptPath)))
    if (prefilledStarters.has(route)) {
      requireCheck(form.get('data-estimate-url') === mountedPath(arabicRoute) + '#mena-starter=' + prefilledStarters.get(route),
        route + ' needs a local calculator handoff without data in the URL')
    }
  } else {
    const labels = tags(html, 'script').filter(tag => tag.has('data-workbench-labels'))
    requireCheck(labels.length === 1 && labels[0].get('type') === 'application/json' &&
      labels[0].get('data-workbench-runtime') === base + manifest[workbenchRuntimeId].file,
    route + ' requires the local WorkbenchApp manifest entry')
    if (route === '/') {
      requireCheck(labels[0].get('data-simple-runtime') === base + manifest[simpleHomeRuntimeId].file,
        route + ' requires the local SimpleHomeApp manifest entry')
      requireCheck(!html.includes('arabiform-scope-checklist.txt'),
        route + ' minimalist home must not expose arabiform-scope-checklist.txt')
    } else {
      const idlePanels = ['queue', 'exports', 'preview', 'glossary', 'quickstart-extract', 'quickstart-verify', 'progress', 'samples']
      for (const panel of idlePanels) {
        const marker = 'data-idle-' + panel
        const templates = tags(html, 'template').filter(tag => tag.has(marker))
        requireCheck(templates.length === 1 && templates[0].get('data-idle') === panel, route + ' needs one ' + marker + ' template')
      }
    }
    const livePickers = tags(html, 'input').filter(tag => ['pdf-upload', 'roster-upload'].includes(tag.get('id')) && tag.get('type') === 'file')
    requireCheck(new Set(livePickers.map(tag => tag.get('id'))).size === 2 && livePickers.length === 2,
      route + ' must prerender both native workbench file inputs')
  }
  requireCheck(scripts.some(tag => tag.get('type') === 'module'), route + ' needs a local entry script')
  const pending = [
    ...scripts.map(tag => localAsset(tag.get('src'), route, scriptPath)),
    ...preloads.map(tag => localAsset(tag.get('href'), route, scriptPath)),
  ]
  return auditScripts(pending, route, manifest, chunksByFile, sourcesByFile)
}

function auditScripts(pending, route, manifest, chunksByFile, sourcesByFile, workbenchRuntime = false) {
  const seen = new Set()
  let raw = 0
  let gzip = 0
  while (pending.length) {
    const file = pending.pop()
    if (seen.has(file)) continue
    seen.add(file)
    const chunk = chunksByFile.get(file)
    requireCheck(chunk, route + ' entry asset is missing from the Vite manifest: ' + file)
    if (workbenchRuntime) requireCheck(!chunk.css?.length, route + ' must have no static CSS dependencies: ' + file)
    const moduleName = file.slice('assets/'.length).replace(/-[\w-]{8}\.[^.]+$/, '')
    const sources = sourcesByFile[file]
    requireCheck(Array.isArray(sources), route + ' entry asset has no source audit: ' + file)
    const blocked = sources.find(source => {
      const name = source.split('/').at(-1)
      return featureSource.test(source) || featureModule.test(name) ||
        (!workbenchRuntime && (reactSource.test(source) || workbenchModule.test(name)))
    })
    requireCheck(!featureModule.test(moduleName) && (workbenchRuntime || !workbenchModule.test(moduleName)) && !blocked,
      route + ' eagerly loads a deferred workbench module: ' + file + (blocked ? ' (' + blocked + ')' : ''))
    for (const id of chunk.imports ?? []) {
      const imported = manifest[id]?.file
      requireCheck(imported && scriptPath.test(imported), route + ' has an invalid static import: ' + id)
      pending.push(imported)
    }
    const bytes = readFileSync(join(dist, file))
    raw += bytes.length
    gzip += gzipSync(bytes).length
  }
  return { raw, gzip }
}

function checkHeaders() {
  const [scope, ...rows] = readFileSync(join(dist, '_headers'), 'utf8').trim().split(/\r?\n/)
  requireCheck(scope === '/*', '_headers must include the global route rule')
  const headers = new Map()
  for (const row of rows.filter(line => line.trim())) {
    const match = /^\s+([\w-]+):\s*(.+)$/.exec(row)
    requireCheck(match && !headers.has(match[1].toLowerCase()), '_headers contains an invalid or repeated header')
    headers.set(match[1].toLowerCase(), match[2].trim())
  }
  const policy = headers.get('content-security-policy') ?? ''
  const directives = policy.split(';').map(value => value.trim().split(/\s+/)).filter(([key]) => key)
  const expected = [['default-src', "'self'"], ['connect-src', "'none'"],
    ['script-src', "'self' 'wasm-unsafe-eval'"], ['style-src', "'self'"], ['worker-src', "'self'"],
    ['font-src', "'self'"], ['img-src', "'self' data: blob:"], ['object-src', "'none'"], ['base-uri', "'none'"],
    ['form-action', "'none'"], ['frame-ancestors', "'none'"]]
  for (const [name, sources] of expected) {
    const matches = directives.filter(([key]) => key.toLowerCase() === name)
    requireCheck(matches.length === 1 && matches[0].slice(1).join(' ') === sources, '_headers requires ' + name + ' ' + sources)
  }
  requireCheck(directives.length === expected.length, '_headers must contain only the approved CSP directives')
  requireCheck(headers.get('x-content-type-options') === 'nosniff', '_headers requires X-Content-Type-Options: nosniff')
  requireCheck(headers.get('referrer-policy') === 'no-referrer', '_headers requires Referrer-Policy: no-referrer')
  return policy.replace(/;\s*frame-ancestors [^;]+/, '')
}

function checkInternalLinks(html, path) {
  const known = new Set(routes.map(mountedPath))
  const links = tags(html, 'a').map(tag => tag.get('href')?.replaceAll('&amp;', '&'))
  for (const href of links) {
    requireCheck(href?.startsWith('#') || known.has(href?.split('#', 1)[0]) ||
      (path === certificateRoute && certificateLinks.includes(href)) ||
      (path === saudiPayrollRoute && [saudiPayrollLink, gosiReference].includes(href)) ||
      (path === customPdfRoute && href === customPdfLink), path + ' has an unexpected internal link: ' + href)
  }
  if (path === certificateRoute) requireCheck(certificateLinks.every(launch => links.filter(href => href === launch).length === 1),
    path + ' needs one local link each to its single and batch templates')
  if (path === saudiPayrollRoute) {
    requireCheck(links.filter(href => href === saudiPayrollLink).length === 1, path + ' needs one local link to its payslip template')
    requireCheck(links.filter(href => href === gosiReference).length === 1, path + ' needs one link to the official GOSI announcement')
  }
  if (path === customPdfRoute) requireCheck(links.filter(href => href === customPdfLink).length === 1,
    path + ' needs one local link to the Arabic workbench')
  if (landingDemos.has(path)) {
    const launch = mountedPath(landingDemos.get(path)) + '#bidi-preflight-demo'
    requireCheck(links.filter(href => href === launch).length === 1, path + ' needs one link to its workbench demo')
  }
  for (const id of menaDemos.get(path) ?? []) {
    const launch = mountedPath(arabicRoute) + '#mena-starter=' + id
    requireCheck(links.filter(href => href === launch).length === 1, path + ' needs one link to its starter: ' + id)
  }
  return links
}

function checkMountedHtml(html, path, policy) {
  const csp = tags(html, 'meta').filter(tag => tag.get('http-equiv')?.toLowerCase() === 'content-security-policy')
  requireCheck(csp.length === 1 && csp[0].get('content') === policy, path + ' must enforce the Pages HTML CSP')
}

function checkLicensesAndCi() {
  const notices = readFileSync(join(project, 'THIRD_PARTY_NOTICES.md'), 'utf8')
  requireCheck(notices.includes('## Bundled fonts') && notices.includes('## JavaScript and CSS'), 'Third-party notices are incomplete')
  for (const path of ['LICENSE', 'THIRD_PARTY_NOTICES.md', ...fontLicenses]) {
    const bytes = readFileSync(join(project, path))
    requireCheck(readFileSync(join(dist, path)).equals(bytes), 'dist/' + path + ' does not match the source')
    if (path === 'LICENSE') {
      const text = bytes.toString('utf8')
      requireCheck(text.includes('MIT License') && text.includes('Permission is hereby granted') &&
        text.includes('THE SOFTWARE IS PROVIDED "AS IS"'), 'LICENSE is missing MIT terms')
    } else if (fontLicenses.includes(path)) {
      const digest = createHash('sha256').update(bytes).digest('hex')
      requireCheck(/SIL OPEN FONT LICENSE Version 1\.1/.test(bytes.toString('utf8')) &&
        notices.includes('(' + path + ')') && notices.includes(digest), path + ' does not match the OFL notice')
    }
  }
  const workflow = readFileSync(join(project, '.github/workflows/ci.yml'), 'utf8').replace(/\r\n/g, '\n')
  requireCheck(/^name: +\S/m.test(workflow) && /^on:/m.test(workflow) && /^jobs:/m.test(workflow) &&
    /^ +runs-on: +\S/m.test(workflow) && /^ +steps:/m.test(workflow) &&
    /^([ ]+)- run: npm run build[ ]*\n\1- run: npm run verify:release[ ]*$/m.test(workflow),
  '.github/workflows/ci.yml needs a build job with verify:release immediately after build')
}

function parseOrigin(value, label) {
  const message = label + ' must be an HTTP(S) origin without credentials, path, query, or fragment'
  requireCheck(!/[\s\x00-\x1f\x7f]/.test(value) && /^https?:\/\/[^/?#@\\]+\/?$/i.test(value) && URL.canParse(value), message)
  const site = new URL(value)
  requireCheck(site.href === site.origin + '/', message)
  return site
}

function verifyRelease() {
  const [flag, origin, ...extra] = process.argv.slice(2)
  const strict = flag === '--strict-origin'
  requireCheck((flag === undefined || strict) && extra.length === 0,
    'Usage: npm run verify:release [-- --strict-origin [ORIGIN]]')
  const envOrigin = process.env.SITE_URL
  requireCheck(!strict || origin !== undefined || envOrigin !== undefined, '--strict-origin requires SITE_URL or an explicit origin')
  const configuredSite = envOrigin === undefined ? undefined : parseOrigin(envOrigin, 'SITE_URL')
  const site = origin === undefined ? configuredSite ?? new URL('https://' + localHost) : parseOrigin(origin, '--strict-origin origin')
  requireCheck(!configuredSite || site.origin === configuredSite.origin, '--strict-origin origin does not match SITE_URL')
  requireCheck(!strict || !site.hostname.includes(localHost), '--strict-origin requires a non-placeholder origin')
  const read = path => {
    const source = readFileSync(join(dist, path), 'utf8')
    requireCheck(!strict || !source.toLowerCase().includes(localHost), 'dist/' + path + ' contains the ' + localHost + ' placeholder')
    return source
  }
  const pages = routes.map(route => route.slice(1) + (route.endsWith('/') ? '' : '/') + 'index.html')
  const actual = readdirSync(dist, { recursive: true, encoding: 'utf8' })
    .filter(path => /\.html$/i.test(path)).map(path => path.split(sep).join('/'))
  const expected = base === '/' ? pages : [...pages, '404.html']
  requireCheck(actual.length === expected.length && expected.every(path => actual.includes(path)),
    `dist must contain exactly ${routes.length} ArabiForm HTML routes and the applicable fallback`)
  const policy = checkHeaders()
  if (base !== '/') {
    requireCheck(read('.nojekyll') === '', 'dist/.nojekyll must be present for Pages')
    const fallback = read('404.html')
    checkMountedHtml(fallback, '404.html', policy)
    requireCheck(tags(fallback, 'meta').some(tag => tag.get('name') === 'robots' && tag.get('content') === 'noindex') &&
      !tags(fallback, 'link').some(tag => tag.get('rel') === 'canonical') &&
      tags(fallback, 'a').map(tag => tag.get('href')).join(' ') === [base, mountedPath(arabicRoute)].join(' '),
    '404.html must link to both locales and stay out of the index')
  }
  const titles = new Set()
  const descriptions = new Set()
  const links = new Map()
  const manifest = JSON.parse(read('.vite/manifest.json'))
  const sourcesByFile = JSON.parse(read('.vite/chunk-sources.json'))
  const chunksByFile = new Map(Object.values(manifest).map(chunk => [chunk.file, chunk]))
  const runtime = manifest[workbenchRuntimeId]
  requireCheck(runtime?.isEntry && scriptPath.test(runtime.file) && runtime.file !== manifest['index.html']?.file,
    'Vite manifest needs a separate local WorkbenchApp entry')
  auditScripts([runtime.file], 'Workbench runtime', manifest, chunksByFile, sourcesByFile, true)
  const simpleRuntime = manifest[simpleHomeRuntimeId]
  requireCheck(simpleRuntime?.isEntry && scriptPath.test(simpleRuntime.file) && simpleRuntime.file !== manifest['index.html']?.file,
    'Vite manifest needs a separate local SimpleHomeApp entry')
  auditScripts([simpleRuntime.file], 'SimpleHome runtime', manifest, chunksByFile, sourcesByFile, true)
  const sizes = []
  for (const [index, route] of routes.entries()) {
    const contents = read(pages[index])
    if (route === nitaqatRoute) {
      const rawShell = Buffer.byteLength(contents)
      requireCheck(rawShell <= 12_000, route + ' standalone HTML exceeds 12000 raw bytes: ' + rawShell)
    }
    const html = contents.replace(/<!--[\s\S]*?-->/g, '')
    checkRoute(html, route, site, titles, descriptions)
    if (base !== '/') checkMountedHtml(html, route, policy)
    links.set(mountedPath(route), checkInternalLinks(html, route))
    sizes.push({ route, ...entrySize(html, route, manifest, chunksByFile, sourcesByFile) })
  }
  const homeLinks = links.get(base)
  const twoClicks = new Set([...homeLinks, ...homeLinks.flatMap(href => links.get(href) ?? [])])
  for (const path of landingRoutes) {
    requireCheck(twoClicks.has(mountedPath(path)), path + ' must be reachable from the home page within two links')
  }
  const sitemap = read('sitemap.xml')
  const urls = [...sitemap.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(([, value]) => value)
  requireCheck(/<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/.test(sitemap) &&
    sitemap.includes('</urlset>') && [...sitemap.matchAll(/<url>/g)].length === routes.length &&
    urls.length === routes.length && routes.every(route => urls.includes(site.origin + mountedPath(route))),
  `sitemap.xml must list the ${routes.length} canonical URLs`)
  const robots = read('robots.txt').replaceAll('\r\n', '\n')
  requireCheck(robots === `User-agent: *\nAllow: ${base}\nSitemap: ${site.origin}${base}sitemap.xml\n`,
    'robots.txt must allow the build mount and point to the canonical sitemap')
  checkLicensesAndCi()
  for (const { route, raw, gzip } of sizes) {
    if (standaloneTools.has(route)) requireCheck(raw <= 12_000, route + ' standalone entry JS exceeds 12000 raw bytes: ' + raw)
    else requireCheck(raw <= 6_500 && gzip <= 2_600, route + ' entry JS exceeds its budget: ' + raw + ' raw / ' + gzip + ' gzip bytes')
  }
  console.log(`Verified ${routes.length} routes, sitemap, response headers, notices and CI for ` + site.origin + (strict ? ' (strict origin)' : ''))
  const entryFree = sizes.filter(({ gzip }) => gzip === 0).map(({ route }) => mountedPath(route))
  if (entryFree.length) console.log('Entry-free landing shells: ' + entryFree.join(', '))
  for (const { route, raw, gzip } of sizes) {
    const tool = standaloneTools.get(route)
    if (tool) console.log(tool[3] + ' entry JS: ' + raw + ' raw / ' + gzip + ' gzip bytes')
  }
  const workbenches = sizes.filter(({ route }) => !landingRoutes.has(route))
  console.log('Largest workbench entry JS: ' + Math.max(...workbenches.map(size => size.raw)) + ' raw / ' +
    Math.max(...workbenches.map(size => size.gzip)) + ' gzip bytes')
}

try {
  verifyRelease()
} catch (error) {
  console.error('Release verification failed: ' + error.message)
  process.exitCode = 1
}
