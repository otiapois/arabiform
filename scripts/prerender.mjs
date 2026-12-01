import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { runnerImport } from 'vite'
import { normalizeBasePath } from '../src/core/ux/base-path.mjs'

const project = fileURLToPath(new URL('../', import.meta.url))
const { module: {
  BidiPreflightLandingShell, bidiPreflightLandings, MenaDocLandingShell, menaLandings, TafqeetLandingShell, HrLandingShell, hrLanding,
  SaudiEosbLandingShell, eosbLanding, HijriDateLandingShell, hijriLanding,
  NitaqatLandingShell, nitaqatLanding, ProcurementPayslipLandingShell, procurementPayrollLanding,
  AppreciationCertificateLandingShell, appreciationCertificateLanding, SaudiPayrollLandingShell, saudiPayrollLanding,
  CustomPdfLandingShell, customPdfLanding,
  App, SimpleHomeShell, startupActions, commercialConfig, CompetitorProofCard, ExportPanelContent, PricingComparisonSlot, QueuePanelContent, EmptyPreview, SourceGlossary, GuidedProgress, QuickStart, SampleCards, ScopeChecklist, SiteHeaderCopy, HeroCopy, SiteFooterCopy, FillWorkbenchPane, translator,
} } =
  await runnerImport('/src/web/prerender-content.ts', { root: project })
const base = normalizeBasePath(process.env.VITE_BASE)
const mountedPath = (path) => base + path.slice(1) + (base !== '/' && !path.endsWith('/') ? '/' : '')
const policy = "default-src 'self'; connect-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; worker-src 'self'; font-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
const pagesPolicy = `<meta http-equiv="Content-Security-Policy" content="${policy}">`
const languagePairs = [
  { en: '/arabic-pdf-form-filler', ar: '/ar/pdf-mail-merge' },
  { en: bidiPreflightLandings.en.path, ar: bidiPreflightLandings.ar.path },
]

const routes = [
  {
    path: '/',
    simpleHome: true,
    title: 'Auto-Fill PDF Forms | ArabiForm',
    description: 'Auto-fill Arabic, English, and Chinese PDF forms or batch-fill from CSV and Excel locally in your browser with zero uploads.',
    heading: 'Auto-fill PDF forms, ready in one click.',
    summary: 'Pick a clean business template or upload your own PDF and spreadsheet. Everything stays on this device.',
    guide: 'The PDF mail merge workflow',
    paragraphs: [],
    faq: [
      ['Can I try the tool without my own files?', 'Yes. Every template comes pre-filled with sample values so you can edit and download a real A4 PDF immediately, or switch to Batch from a sheet and click Try a sample batch.'],
      ['What type of PDF template can I use?', 'Click + Custom template to upload either a fillable AcroForm PDF or a plain / scanned PDF or image. Editable PDFs outline their fields automatically, and flat files switch to point-and-place box placement. Encrypted or XFA files are not supported.'],
      ['Do my files or stamp images ever leave my computer?', 'Never. All form filling, Arabic & Chinese font shaping, white-background stamp cleanup, and PDF/ZIP creation happen strictly inside your browser with connect-src none.'],
    ],
    links: [
      ['/arabic-pdf-form-filler', 'Fill an Arabic PDF form'],
      ['/ar/pdf-mail-merge', 'دمج بيانات الجداول في ملفات PDF', 'ar'],
      ['/preserve-leading-zeros-pdf', 'Preserve leading zeros in PDF fields'],
      ['/privacy-and-proof', 'Check privacy and supported templates'],
    ],
  },
  {
    path: '/arabic-pdf-form-filler',
    title: 'Arabic PDF Form Filler from CSV or Excel | ArabiForm',
    description: 'Fill AcroForm text fields with Arabic names, diacritics, and mixed-script IDs. Review the rendered PDF and fix flagged rows before exporting.',
    heading: 'Fill Arabic PDF forms with a roster',
    summary: 'Fill PDF fields with Arabic and mixed-script text. Measure drawn letters and diacritics before export.',
    guide: 'Why ink-bounds preflight matters',
    inkSpecimen: true,
    paragraphs: [
      'The marks above the letters and strokes below the baseline take up space. ArabiForm shapes the text in bundled Noto fonts and checks the edges of the drawn letters and marks against the space inside each field.',
      'Select the deliberately long name in the synthetic roster to see a field outlined in red. If the text fits at a smaller size within the supported range, the workbench shows the required size. Edit the value or adjust the minimum and check again. PDF exports include rows that pass.',
    ],
    faq: [
      ['Can I fill a name with tashkeel?', 'You can enter a name with diacritics, such as بَنِي يَمَن. Check the rendered PDF preview to see how it fits the field.'],
      ['What happens when a long name will not fit?', 'The workbench flags the row for review. Only rows that pass preflight go into the ZIP and the merged printable PDF.'],
    ],
    links: [
      ['/', 'Open the PDF mail merge workbench'],
      ['/ar/pdf-mail-merge', 'اقرأ الدليل بالعربية', 'ar'],
      [bidiPreflightLandings.en.path, 'Check mixed-direction text and PDF print margins'],
    ],
  },
  {
    path: '/ar/pdf-mail-merge',
    lang: 'ar',
    title: 'دمج بيانات CSV وExcel في نماذج PDF | ArabiForm',
    description: 'املأ حقول نماذج PDF التفاعلية من جدول CSV أو Excel. عاين الأسماء العربية والأرقام قبل تصدير الملفات، وكل ذلك داخل متصفحك.',
    heading: 'املأ نماذج PDF من جدول بيانات',
    summary: 'أنشئ ملفًا لكل صف في جدولك. راجع الأسماء والأرقام في المعاينة قبل حفظ الملفات أو طباعتها.',
    guide: 'لماذا نفحص حدود الحروف قبل التصدير؟',
    inkSpecimen: true,
    paragraphs: [
      'يشغل التشكيل فوق الحروف وأجزاء الحروف تحت السطر مساحةً داخل الحقل. يرسم ArabiForm النص بخطوط نوتو المضمّنة ويقارن حدود الحروف وعلامات التشكيل بمساحة الحقل المتاحة.',
      'اختر الصف الذي يتعمّد عرض اسم طويل في العينة لترى الحقل محاطًا بإطار أحمر. إذا أمكن احتواء النص بحجم خط أصغر ضمن النطاق المدعوم، فسترى الحجم المطلوب. عدّل القيمة أو غيّر الحد الأدنى للحجم وأعد الفحص. تُصدَّر ملفات PDF للصفوف التي تجتاز الفحص.',
    ],
    faq: [
      ['هل تُرفع ملفاتي إلى خادم؟', 'تُقرأ ملفات النموذج والجدول وتُعالج داخل متصفحك. تُنزَّل النتائج من المتصفح بعد التصدير.'],
      ['هل تقبل الأداة نموذجًا ممسوحًا ضوئيًا؟', 'إذا كان المسح محفوظًا في ملف PDF خالٍ من الحقول التفاعلية، افتح «تصميم الحقول» وضع حقول النص وخانات الاختيار يدويًا فوق صفحات المسح. احفظ قالب AcroForm الناتج أو افتحه في وضع التعبئة. نماذج XFA والملفات الموقّعة أو المشفّرة خارج نطاق الدعم.'],
    ],
    links: [
      ['/', 'واجهة العمل بالإنجليزية'],
      ['/privacy-and-proof', 'دليل الخصوصية والنماذج المدعومة بالإنجليزية'],
      [bidiPreflightLandings.ar.path, 'افحص اتجاه النص العربي وهوامش الطباعة'],
      [menaLandings.tafqeet.path, 'تفقيط الأرقام بالريال السعودي وعملات أخرى'],
      [menaLandings.receipt.path, 'نماذج سند قبض وسند صرف PDF'],
      [menaLandings.invoice.path, 'نماذج فاتورة ضريبية وعرض سعر PDF'],
      [hrLanding.path, 'نماذج الحضور والانصراف وطلب الإجازة PDF'],
      [eosbLanding.path, 'حاسبة مكافأة نهاية الخدمة في السعودية'],
      [hijriLanding.path, 'محول التاريخ بين الهجري والميلادي'],
      [nitaqatLanding.path, 'حاسبة نطاقات ونسبة التوطين التقديرية'],
      [procurementPayrollLanding.path, 'قوالب أمر شراء وكشف راتب PDF'],
      [appreciationCertificateLanding.path, 'نموذج شهادة شكر وتقدير PDF'],
      [saudiPayrollLanding.path, 'كشف راتب سعودي PDF مع تقدير التأمينات'],
      [customPdfLanding.path, 'إنشاء نموذج PDF قابل للتعبئة بالعربية'],
    ],
  },
  ...Object.values(bidiPreflightLandings).map(landing => ({
    ...landing,
    render: () => renderToStaticMarkup(createElement(BidiPreflightLandingShell, { locale: landing.lang, href: mountedPath })),
  })),
  ...Object.entries(menaLandings).map(([kind, landing]) => ({
    ...landing,
    lang: 'ar',
    script: kind === 'tafqeet' ? 'src/web/tafqeet-entry.ts' : undefined,
    render: () => renderToStaticMarkup(kind === 'tafqeet'
      ? createElement(TafqeetLandingShell, { href: mountedPath, engineUrl: entryAsset('src/core/tafqeet/engine.ts') })
      : createElement(MenaDocLandingShell, { kind, href: mountedPath })),
  })),
  { ...hrLanding, render: () => renderToStaticMarkup(createElement(HrLandingShell, { href: mountedPath })) },
  { ...procurementPayrollLanding, render: () => renderToStaticMarkup(createElement(ProcurementPayslipLandingShell, { href: mountedPath })) },
  { ...appreciationCertificateLanding, render: () => renderToStaticMarkup(createElement(AppreciationCertificateLandingShell, { href: mountedPath })) },
  { ...saudiPayrollLanding, render: () => renderToStaticMarkup(createElement(SaudiPayrollLandingShell, { href: mountedPath })) },
  { ...customPdfLanding, render: () => renderToStaticMarkup(createElement(CustomPdfLandingShell, { href: mountedPath })) },
  ...[
    [eosbLanding, SaudiEosbLandingShell, 'saudi-eosb.ts'],
    [hijriLanding, HijriDateLandingShell, 'hijri-converter.ts'],
    [nitaqatLanding, NitaqatLandingShell, 'saudi-nitaqat.ts'],
  ].map(([landing, shell, engine]) => ({
    ...landing,
    script: 'src/web/calculator-entry.ts',
    render: () => renderToStaticMarkup(createElement(shell, {
      href: mountedPath, engineUrl: entryAsset('src/core/calculators/' + engine),
    })),
  })),
  {
    path: '/preserve-leading-zeros-pdf',
    title: 'Preserve Leading Zeros in PDF IDs | ArabiForm',
    description: 'Keep IDs like 00123 and 00007 as text when filling PDF forms. Learn how to prepare CSV and Excel columns and review numeric-cell warnings.',
    heading: 'Preserve leading zeros when filling PDF forms',
    summary: 'Keep roster IDs such as 00123 and 00007 as text from the input column to the PDF field. Review Excel warnings before exporting.',
    guide: 'Prepare your ID column',
    paragraphs: [
      'In a CSV file, keep IDs written out as text, for example 00123. In Excel, format the column as Text before entering or pasting the original IDs. Then map it to the corresponding AcroForm text field.',
      'Excel may already have converted an entry to a number or scientific notation. Check the import warning and verify the original value before continuing. If digits or leading zeros were lost, correct the row using the original ID.',
    ],
    faq: [
      ['Will an ID stored as 00123 stay 00123?', 'Yes. ArabiForm preserves the leading zeros in a CSV value written as 00123 or an .xlsx cell stored as that text when filling a mapped text field.'],
      ['Can ArabiForm recover zeros that are already missing?', 'Recover the full ID from your source records and edit the imported row or replace the cell with the original text. A numeric value such as 7 does not specify how many zeros the original ID had.'],
    ],
    links: [
      ['/', 'Map an ID column in the workbench'],
      ['/arabic-pdf-form-filler', 'Preview mixed Arabic and Latin values'],
    ],
  },
  {
    path: '/privacy-and-proof',
    title: 'Local PDF Processing, Privacy & Proof | ArabiForm',
    description: 'Check what runs inside your browser, try a synthetic PDF and roster, and see which AcroForm templates ArabiForm supports.',
    heading: 'Check privacy and PDF support',
    summary: 'ArabiForm reads and processes the files you choose inside your browser. Use the Synthetic Arabic Sample to inspect a filled page and a preflight warning with fictional data.',
    guide: 'What to check with the sample',
    paragraphs: [
      'Load the Synthetic Arabic Sample. Select a ready row to see Arabic text and a leading-zero ID in a filled PDF. Select the deliberately overlong row to see the warning. Shorten its name and compare the preview after the row passes preflight.',
      'To check network behavior, open the Network panel in browser developer tools before loading the sample. Page assets and the PDF worker come from the site itself. The production response header contains the Content Security Policy directive connect-src \'none\', which blocks connections such as fetch and XMLHttpRequest.',
      'ArabiForm fills mapped text fields, checkboxes, dropdowns and radio buttons in ordinary AcroForm PDFs. Unmapped fields keep their original values and appearances in editable copies. The flattened ZIP option writes the field appearances into the pages for printing. For a flat PDF, including a scan saved as PDF, Design fields can place editable text fields and checkboxes over the original pages. Field placement is manual. XFA, encrypted, and signed PDFs are unsupported.',
    ],
    faq: [
      ['Does choosing a file upload it to the site?', 'The file picker passes the contents to your browser for local processing. The workbench creates the preview and export files on the same device.'],
      ['How do I spot a field that needs review?', 'Check the preflight table for flagged rows and select a row to see its fields in the preview. Verify the corrected row before downloading the passing PDFs.'],
    ],
    links: [
      ['/', 'Try the sample in the workbench'],
      ['/preserve-leading-zeros-pdf', 'Prepare text IDs for a PDF batch'],
    ],
  },
]

const dist = join(project, 'dist')
const site = new URL(process.env.SITE_URL ?? 'https://arabiform.example')
if (!['https:', 'http:'].includes(site.protocol) || site.href !== `${site.origin}/`) {
  throw new Error('SITE_URL must be an HTTP(S) origin without a path, query, or fragment')
}

const template = await readFile(join(dist, 'index.html'), 'utf8')
const manifest = JSON.parse(await readFile(join(dist, '.vite/manifest.json'), 'utf8'))
function entryAsset(id) {
  const entry = manifest[id]
  if (!entry?.isEntry || !/^assets\/[\w.-]+\.m?js$/.test(entry.file)) {
    throw new Error('Missing local Vite entry: ' + id)
  }
  return base + entry.file
}
const metaMarker = '<!-- ARABIFORM_META -->'
const contentMarker = '<!-- ARABIFORM_CONTENT -->'
const idleCopyMarker = '<!-- ARABIFORM_IDLE_COPY -->'
const defaultLanguage = '<html lang="en" dir="ltr">'
const titleTag = /<title>[^<]*<\/title>/
if (!template.includes(metaMarker) || !template.includes(contentMarker) || !template.includes(idleCopyMarker) ||
    !template.includes(defaultLanguage) || !titleTag.test(template)) {
  throw new Error('Vite output is missing the ArabiForm prerender template markers')
}

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escapeHtml = (value) => value.replace(/[&<>"]/g, (character) => entities[character])
const escapeScriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c')
const absolutePath = path => `${site.origin}${mountedPath(path)}`

function structuredData(data) {
  const json = escapeScriptJson({ '@context': 'https://schema.org', ...data })
  return `<script type="application/ld+json">${json}</script>`
}

function inkSpecimen(lang) {
  const names = 'بَنِي يَمَن / سَلْمَى بِنْت يَاسِين'
  const copy = lang === 'ar' ? {
    caption: 'من العينة الاصطناعية «بَنِي يَمَن» و«سَلْمَى بِنْت يَاسِين»',
    legend: 'قارن موضع النص داخل الحقل',
    naive: 'تموضع تقليدي (مع قصّ)',
    bounds: 'فحص حدود الحروف في ArabiForm (بلا قصّ)',
    clipped: 'رسم توضيحي يبيّن كيف تُقصّ أجزاء من الحروف والتشكيل عند حدود الحقل.',
    fitted: 'رسم توضيحي يبيّن كيف يتّسع الحقل لكامل الحروف والتشكيل.',
  } : {
    caption: 'Synthetic specimen: ' + names,
    legend: 'Compare text placement in the field',
    naive: 'Naive baseline (clipped)',
    bounds: 'ArabiForm ink-bounds (0 clipped)',
    clipped: 'Illustration: the field cuts off parts of the letters and diacritics.',
    fitted: 'Illustration: the letters and diacritics fit inside the field.',
  }
  return `<figure class="ink-specimen" data-testid="ink-specimen">
    <figcaption>${escapeHtml(copy.caption)}</figcaption>
    <fieldset class="ink-comparison">
      <legend class="sr-only">${escapeHtml(copy.legend)}</legend>
      <label class="ink-mode">
        <input type="radio" name="ink-mode" value="naive" data-testid="ink-mode-naive" checked>
        <span>${escapeHtml(copy.naive)}</span>
      </label>
      <label class="ink-mode">
        <input type="radio" name="ink-mode" value="bounds" data-testid="ink-mode-bounds">
        <span>${escapeHtml(copy.bounds)}</span>
      </label>
      <div class="ink-field" data-testid="ink-field" aria-hidden="true">
        <span class="ink-frame"><span class="ink-glyphs" lang="ar" dir="rtl">${names}</span></span>
      </div>
      <p class="ink-note ink-note-naive">${escapeHtml(copy.clipped)}</p>
      <p class="ink-note ink-note-bounds">${escapeHtml(copy.fitted)}</p>
    </fieldset>
  </figure>`
}

function simpleHomeContent() {
  const content = renderToString(createElement(SimpleHomeShell, { initialLocale: 'en', initialTab: 'single', base }))
  const labels = `<script type="application/json" data-workbench-labels data-workbench-runtime="${entryAsset('src/web/WorkbenchApp.tsx')}" data-simple-runtime="${entryAsset('src/web/SimpleHomeApp.tsx')}">{}</script>`
  return { content, idleCopy: labels }
}

function workbenchContent(route, lang) {
  const paragraphs = route.paragraphs.map((copy) => `<p>${escapeHtml(copy)}</p>`).join('\n')
  const faq = route.faq.map(([question, answer]) =>
    `<dt>${escapeHtml(question)}</dt><dd>${escapeHtml(answer)}</dd>`).join('\n')
  const links = route.links.map(([path, label, language]) =>
    `<li><a href="${mountedPath(path)}"${language ? ` lang="${language}"` : ''}>${escapeHtml(label)}</a></li>`).join('\n')
  const language = translator(lang === 'ar')
  const queue = renderToStaticMarkup(createElement(QueuePanelContent, { language }))
  const exports = renderToStaticMarkup(createElement(ExportPanelContent, { language }))
  const preview = renderToStaticMarkup(createElement(EmptyPreview, { language }))
  const glossary = renderToStaticMarkup(createElement(SourceGlossary, { language })).replace(/^<details[^>]*>|<\/details>$/g, '')
  const quickstart = (mode) => renderToStaticMarkup(createElement(QuickStart, { language, mode }))
    .replace(/^<section[^>]*>|<\/section>$/g, '')
  const progress = renderToStaticMarkup(createElement(GuidedProgress, {
    language, step: 1, status: 'idle', nextAction: language.labels.guided.idleAction,
  })).replace(/^<section[^>]*>|<\/section>$/g, '')
  const samples = renderToStaticMarkup(createElement(SampleCards, { language })).replace(/^<div[^>]*>|<\/div>$/g, '')
  const checklist = renderToStaticMarkup(createElement(ScopeChecklist, { language }))
  const fill = renderToString(createElement(FillWorkbenchPane, {
    language, characterKeys: true, initialPanels: { queue, exports, preview, glossary, progress, samples },
  }))
  const header = renderToStaticMarkup(createElement(SiteHeaderCopy, { language, base }))
  const hero = renderToStaticMarkup(createElement(HeroCopy, { language, heading: route.heading, summary: route.summary }))
  const footer = renderToStaticMarkup(createElement(SiteFooterCopy, { language, shortcuts: lang === 'ar' ? '? ؟' : '?' }))
  const deferredCopy = {
    queue, preview, glossary, exports,
    'quickstart-extract': quickstart('extract'), 'quickstart-verify': quickstart('verify'),
    progress, samples,
  }
  const showCommercial = route.path === '/' || route.path === '/arabic-pdf-form-filler' || route.path === '/ar/pdf-mail-merge'
  const pricing = showCommercial
    ? renderToStaticMarkup(createElement(PricingComparisonSlot, { config: commercialConfig, locale: lang }))
    : ''
  const proof = showCommercial
    ? renderToStaticMarkup(createElement(CompetitorProofCard, { locale: lang }))
    : ''
  const details = { __html: `
    ${pricing}
    ${proof}
    <div class="route-prose">
      <h2>${escapeHtml(route.guide)}</h2>
      ${route.inkSpecimen ? inkSpecimen(lang) : ''}
      ${paragraphs}
      <h3>${lang === 'ar' ? 'أسئلة شائعة' : 'Frequently asked questions'}</h3>
      <dl>${faq}</dl>
      <ul>${links}</ul>
    </div>
  ` }
  const content = renderToString(createElement(App, {
    language, actions: startupActions, base, initialPath: mountedPath(route.path), details,
    idlePanels: { ...deferredCopy, quickstart: quickstart('fill'), checklist, fill, header, hero, footer },
  }))
  const labels = `<script type="application/json" data-workbench-labels data-workbench-runtime="${entryAsset('src/web/WorkbenchApp.tsx')}">${escapeScriptJson(language.labels)}</script>`
  const templates = Object.entries(deferredCopy)
    .map(([name, html]) => `<template data-idle-${name} data-idle="${name}">${html}</template>`)
  return { content, idleCopy: [labels, ...templates].join('\n') }
}

// Landing HTML uses plain workbench links and calculators have their own client entries.
const staticTemplate = template
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace(/<link\b[^>]*\brel="(?:modulepreload|preload)"[^>]*>/gi, '')

async function writeRoute(route) {
  const lang = route.lang ?? 'en'
  const entryFree = route.render && !route.script
  const pair = languagePairs.find(({ en, ar }) => route.path === en || route.path === ar)
  const alternates = pair ? { ...pair, 'x-default': pair.en } : (route.hreflang ?? {})
  const application = {
    '@type': 'SoftwareApplication',
    name: 'ArabiForm',
    url: absolutePath('/'),
    inLanguage: lang,
    description: route.description,
    applicationCategory: 'BusinessApplication',
  }
  const metadata = [
    ...(base === '/' ? [] : [pagesPolicy]),
    `<meta name="description" content="${escapeHtml(route.description)}">`,
    `<link rel="canonical" href="${escapeHtml(absolutePath(route.path))}">`,
    ...Object.entries(alternates).map(([language, path]) =>
      `<link rel="alternate" hreflang="${language}" href="${escapeHtml(absolutePath(path))}">`),
  ]
  if (!entryFree) metadata.push(
    structuredData({
      '@type': 'FAQPage',
      inLanguage: lang,
      mainEntity: route.faq.map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text },
      })),
    }),
    structuredData(application),
  )

  const applicationMicrodata = entryFree ? `<div itemscope itemtype="https://schema.org/SoftwareApplication">
    ${['name', 'inLanguage', 'description', 'applicationCategory'].map(property =>
      `<meta itemprop="${property}" content="${escapeHtml(application[property])}">`).join('\n    ')}
    <link itemprop="url" href="${escapeHtml(application.url)}">
  </div>` : ''

  const { content, idleCopy = '' } = route.render
    ? { content: route.render() }
    : route.simpleHome
      ? simpleHomeContent()
      : workbenchContent(route, lang)
  const html = (route.render ? staticTemplate : template)
    .replace(defaultLanguage, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
    .replace(titleTag, () => `<title>${escapeHtml(route.title)}</title>`)
    .replace(metaMarker, () => metadata.join('\n    '))
    .replace(contentMarker, () => content)
    .replace(idleCopyMarker, () => idleCopy + applicationMicrodata)
    .replace('</body>', () => route.script
      ? `<script type="module" src="${entryAsset(route.script)}"></script>\n  </body>`
      : '</body>')
  const directory = join(dist, route.path.slice(1))
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, 'index.html'), html)
}

const headers = `/*
  Content-Security-Policy: ${policy}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map(({ path }) => `  <url><loc>${escapeHtml(absolutePath(path))}</loc></url>`).join('\n')}
</urlset>
`

const pagesFiles = base === '/' ? [] : [
  writeFile(join(dist, '.nojekyll'), ''),
  writeFile(join(dist, '404.html'), `<!doctype html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8">
  ${pagesPolicy}
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Page not found | ArabiForm</title>
</head>
<body>
  <main>
    <h1>Page not found</h1>
    <p><a href="${base}">Open ArabiForm in English</a></p>
    <p lang="ar" dir="rtl"><a href="${mountedPath('/ar/pdf-mail-merge')}">افتح ArabiForm بالعربية</a></p>
  </main>
</body>
</html>
`),
  writeFile(join(dist, '_redirects'), ['ar', 'ar/'].map(path => `${base}${path} ${mountedPath('/ar/pdf-mail-merge')} 301\n`).join('')),
]

// Preserve the relative links inside the unchanged notices file.
await mkdir(join(dist, 'public/fonts'), { recursive: true })
const notices = ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'public/fonts/NotoNaskhArabic-OFL.txt',
  'public/fonts/NotoSans-OFL.txt', 'public/fonts/NotoSansSC-OFL.txt']
await Promise.all([
  ...routes.map(writeRoute),
  writeFile(join(dist, '_headers'), headers),
  writeFile(join(dist, 'sitemap.xml'), sitemap),
  writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: ${base}\nSitemap: ${site.origin}${base}sitemap.xml\n`),
  ...pagesFiles,
  ...notices.map((path) => copyFile(join(project, path), join(dist, path))),
])
