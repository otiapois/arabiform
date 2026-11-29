import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import FilePicker from './FilePicker';
import { loadFonts } from './bundled-assets';
import type { translator } from './labels';
import { saveDownload } from './resources';
import type { StatementReply, StatementRequest } from './statement-pack.worker';
import './statement-workbench.css';

const PdfPreview = lazy(() => import('./PdfPreview'));
const empty: [] = [];
type Progress = { status: 'empty' | 'reading' | 'worksheet' | 'checking' } | StatementReply;
type Source = { name: string; bytes: Uint8Array; worksheets?: readonly string[]; synthetic: boolean };

const en = {
  title: 'Itemized Statement Pack',
  intro: 'Turn a table of line items into bilingual statements grouped by Document ID.',
  progress: 'Statement pack progress',
  steps: ['Add table', 'Check pages', 'Download'],
  add: 'Choose a table or try the synthetic demo.',
  reading: 'Reading the table…',
  chooseSheet: 'Choose a worksheet to check its pages.',
  checking: 'Checking line items and preparing pages…',
  held: 'Pack on hold.',
  fix: 'Fix the issues in your table and choose it again.',
  ready: 'Review the pages, then download your pack.',
  demo: 'Synthetic Bilingual Invoice & Tuition Statement Demo',
  synthetic: 'Synthetic Sample',
  demoNote: 'Includes a fictional invoice, tuition statement, and clinic receipt.',
  table: 'Line-item table',
  choose: 'Choose table',
  worksheet: 'Worksheet',
  selectWorksheet: 'Select a worksheet',
  columns: 'Required column headers',
  optional: 'Optional',
  monochrome: 'Black-and-white PDFs',
  error: 'The pack could not be prepared. Choose a readable CSV or Excel table and try again.',
  row: (row: number) => `Row ${row}`,
  related: (row: number) => `conflicts with row ${row}`,
  more: (count: number) => `${count} more issues`,
  preview: 'Check statement pages',
  document: 'Statement',
  pages: (page: number, total: number) => `Page ${page} of ${total}`,
  counts: (documents: number, items: number, pages: number) => `Statements: ${documents} · Line items: ${items} · Pages: ${pages}`,
  totals: ['Subtotal', 'VAT', 'Grand total'],
  downloads: 'Download statement pack',
  zip: 'Statement ZIP',
  pdf: 'Merged Printable PDF',
  manifest: 'Custody Manifest JSON',
  issues: {
    'unsupported-roster': 'Choose a CSV or Excel workbook.',
    'invalid-roster': 'The table could not be read.',
    'sheet-required': 'Choose a worksheet.',
    'unknown-sheet': 'Choose a worksheet from this workbook.',
    'missing-column': 'Add the required column.',
    'invalid-columns': 'Use distinct column headers.',
    'empty-roster': 'Add at least one line item.',
    'missing-value': 'Enter a value in this cell.',
    'metadata-conflict': 'Use the same recipient, currency, and issue date for this Document ID.',
    'unsupported-currency': 'Use AED, EGP, EUR, GBP, MAD, QAR, SAR, or USD.',
    'invalid-qty': 'Use a non-negative quantity with up to 6 decimal places.',
    'invalid-unit-price': 'Use a non-negative unit price with up to 2 decimal places.',
    'invalid-vat': 'Use a non-negative VAT rate with up to 6 decimal places.',
    'spreadsheet-value': 'Check the original value and store it as text in Excel.',
    'too-many-items': 'Use at most 40 line items per statement.',
    'unsupported-glyph': 'Replace characters that the PDF fonts cannot print.',
    'unsupported-bidi': 'Remove hidden text direction controls from this cell.',
    'text-overflow': 'Shorten the text so it fits on the page.',
    'pdf-render-failed': 'This statement could not be rendered.',
  },
};

const ar: typeof en = {
  title: 'حزمة كشوف مفصّلة',
  intro: 'حوّل جدول البنود إلى كشوف باللغتين، مجمّعة حسب رقم المستند.',
  progress: 'مراحل إعداد حزمة الكشوف',
  steps: ['أضف جدولًا', 'افحص الصفحات', 'نزّل الملفات'],
  add: 'اختر جدولًا أو جرّب العينة الاصطناعية.',
  reading: 'جارٍ قراءة الجدول…',
  chooseSheet: 'اختر ورقة عمل لفحص صفحاتها.',
  checking: 'جارٍ فحص البنود وإعداد الصفحات…',
  held: 'الحزمة معلّقة.',
  fix: 'صحّح المشكلات في الجدول ثم اختره مجددًا.',
  ready: 'راجع الصفحات ثم نزّل الحزمة.',
  demo: 'عينة اصطناعية لفاتورة وكشف رسوم وإيصال باللغتين',
  synthetic: 'عينة اصطناعية',
  demoNote: 'تتضمن فاتورة وكشف رسوم دراسية وإيصال عيادة ببيانات خيالية.',
  table: 'جدول البنود',
  choose: 'اختر جدولًا',
  worksheet: 'ورقة العمل',
  selectWorksheet: 'اختر ورقة عمل',
  columns: 'عناوين الأعمدة المطلوبة',
  optional: 'اختياري',
  monochrome: 'ملفات PDF بالأبيض والأسود',
  error: 'تعذّر إعداد الحزمة. اختر جدول CSV أو Excel يمكن قراءته، ثم أعد المحاولة.',
  row: (row) => `الصف ${row}`,
  related: (row) => `يتعارض مع الصف ${row}`,
  more: (count) => `عدد المشكلات الإضافية ${count}`,
  preview: 'فحص صفحات الكشوف',
  document: 'الكشف',
  pages: (page, total) => `الصفحة ${page} من ${total}`,
  counts: (documents, items, pages) => `الكشوف ${documents} · البنود ${items} · الصفحات ${pages}`,
  totals: ['المجموع الفرعي', 'الضريبة', 'الإجمالي'],
  downloads: 'تنزيل حزمة الكشوف',
  zip: 'أرشيف الكشوف',
  pdf: 'ملف مدمج للطباعة',
  manifest: 'بيان سلسلة الحيازة',
  issues: {
    'unsupported-roster': 'اختر ملف CSV أو مصنف Excel.',
    'invalid-roster': 'تعذّرت قراءة الجدول.',
    'sheet-required': 'اختر ورقة عمل.',
    'unknown-sheet': 'اختر ورقة عمل من هذا المصنف.',
    'missing-column': 'أضف العمود المطلوب.',
    'invalid-columns': 'استخدم عنوانًا مختلفًا لكل عمود.',
    'empty-roster': 'أضف بندًا واحدًا على الأقل.',
    'missing-value': 'أدخل قيمة في هذه الخلية.',
    'metadata-conflict': 'وحّد المستلِم والعملة وتاريخ الإصدار لهذا الرقم.',
    'unsupported-currency': 'استخدم AED أو EGP أو EUR أو GBP أو MAD أو QAR أو SAR أو USD.',
    'invalid-qty': 'أدخل كمية غير سالبة بما يصل إلى 6 منازل عشرية.',
    'invalid-unit-price': 'أدخل سعر وحدة غير سالب بما يصل إلى منزلتين عشريتين.',
    'invalid-vat': 'أدخل نسبة ضريبة غير سالبة بما يصل إلى 6 منازل عشرية.',
    'spreadsheet-value': 'تحقّق من القيمة الأصلية واحفظها كنص في Excel.',
    'too-many-items': 'استخدم 40 بندًا كحد أقصى لكل كشف.',
    'unsupported-glyph': 'استبدل الأحرف التي يتعذّر طباعتها بخطوط PDF المتاحة.',
    'unsupported-bidi': 'أزل علامات اتجاه النص المخفية في هذه الخلية.',
    'text-overflow': 'اختصر النص ليتّسع له موضعه في الصفحة.',
    'pdf-render-failed': 'تعذّر عرض هذا الكشف.',
  },
};

function money(cents: string) {
  const padded = cents.padStart(3, '0');
  return `${padded.slice(0, -2)}.${padded.slice(-2)}`;
}

export default function StatementWorkbench({ language, active }: { language: ReturnType<typeof translator>; active: boolean }) {
  const copy = language.arabic ? ar : en;
  const heading = useRef<HTMLHeadingElement>(null);
  const operation = useRef<{ revision: number; worker?: Worker }>({ revision: 0 });
  const [source, setSource] = useState<Source>();
  const [filename, setFilename] = useState('');
  const [worksheet, setWorksheet] = useState('');
  const [progress, setProgress] = useState<Progress>({ status: 'empty' });
  const [monochrome, setMonochrome] = useState(false);
  const [documentIndex, setDocumentIndex] = useState(0);
  const [page, setPage] = useState(1);

  useLayoutEffect(() => { if (active) heading.current?.focus(); }, [active]);
  useEffect(() => () => {
    operation.current.worker?.terminate();
    operation.current = { revision: operation.current.revision + 1 };
  }, []);

  function invalidate() {
    operation.current.worker?.terminate();
    const revision = operation.current.revision + 1;
    operation.current = { revision };
    setDocumentIndex(0);
    setPage(1);
    return revision;
  }

  async function check(input: Source, sheet: string, blackAndWhite: boolean, revision: number) {
    if (input.worksheets && !sheet) {
      setProgress({ status: 'worksheet' });
      return;
    }
    setProgress({ status: 'checking' });
    try {
      const fonts = await loadFonts();
      if (operation.current.revision !== revision) return;
      const worker = new Worker(new URL('./statement-pack.worker.ts', import.meta.url), { type: 'module' });
      operation.current.worker = worker;

      function finish(reply: StatementReply) {
        worker.terminate();
        if (operation.current.revision !== revision) return;
        operation.current.worker = undefined;
        setProgress(reply);
      }

      worker.onmessage = ({ data }: MessageEvent<StatementReply>) => finish(data);
      worker.onmessageerror = () => finish({ status: 'error' });
      worker.onerror = (event) => {
        event.preventDefault();
        finish({ status: 'error' });
      };
      const request: StatementRequest = {
        roster: input.bytes, rosterName: input.name, sheetName: sheet || undefined, fonts, monochromePrint: blackAndWhite,
      };
      worker.postMessage(request);
    } catch {
      if (operation.current.revision === revision) {
        operation.current.worker?.terminate();
        operation.current.worker = undefined;
        setProgress({ status: 'error' });
      }
    }
  }

  async function openFile(file?: File) {
    const revision = invalidate();
    const name = file?.name ?? 'synthetic-bilingual-statements.csv';
    setFilename(name);
    setSource(undefined);
    setWorksheet('');
    setProgress({ status: 'reading' });
    try {
      const bytes = file
        ? new Uint8Array(await file.arrayBuffer())
        : new TextEncoder().encode((await import('../../fixtures/m33/synthetic-bilingual-statements.csv?raw')).default);
      if (operation.current.revision !== revision) return;
      const worksheets = /\.xlsx$/i.test(name)
        ? (await import('../core/roster')).inspectRosterWorkbook(bytes).sheetNames
        : undefined;
      if (operation.current.revision !== revision) return;
      const input = { name, bytes, worksheets, synthetic: !file };
      const selected = worksheets?.length === 1 ? worksheets[0]! : '';
      setSource(input);
      setWorksheet(selected);
      void check(input, selected, monochrome, revision);
    } catch {
      if (operation.current.revision === revision) setProgress({ status: 'error' });
    }
  }

  const { status } = progress;
  const ready = status === 'ready' ? progress : undefined;
  const statement = ready?.documents[documentIndex];
  const totals = statement && [statement.subtotalCents, statement.vatTotalCents, statement.grandTotalCents];
  const step = ready ? 3 : status === 'checking' || status === 'blocked' ? 2 : 1;
  const nextAction = { empty: copy.add, reading: copy.reading, worksheet: copy.chooseSheet, checking: copy.checking,
    blocked: copy.fix, error: copy.error, ready: copy.ready }[status];
  const suffix = filename.match(/\.[^.]+$/)?.[0];
  const displayName = suffix ? <>{filename.slice(0, -suffix.length)}<bdi dir="ltr">{suffix}</bdi></> : filename;

  return <section className="statement-workbench" aria-labelledby="statement-heading" data-testid="statement-workbench">
    <header className="statement-heading">
      <h2 id="statement-heading" tabIndex={-1} ref={heading}>{copy.title}</h2>
      <p className="quiet">{copy.intro}</p>
    </header>
    <section className="guided-progress" aria-label={copy.progress} data-testid="statement-progress" data-step={step} data-status={status}>
      <ol className="guided-steps">
        {copy.steps.map((label, index) => <li key={label} aria-current={index + 1 === step ? 'step' : undefined}
          data-complete={index + 1 < step || undefined}>
          <span className="guided-number" aria-hidden="true">{index + 1 < step ? '✓' : index + 1}</span>
          <span>{label}</span>
        </li>)}
      </ol>
      <div className="guided-action"><p role="status">{nextAction}</p></div>
    </section>

    <div className="statement-grid">
      <div className="panel statement-source">
        <div className="panel-body file-stack">
          <FilePicker id="statement-upload" label={copy.table} pickerLabel={copy.choose}
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            filename={displayName} placeholder={<><bdi dir="ltr">.csv</bdi> / <bdi dir="ltr">.xlsx</bdi></>}
            isLoading={status === 'reading'} loadingLabel={copy.reading} onChoose={(file) => void openFile(file)} allowDrop />
          {source?.worksheets && <label className="full-control">{copy.worksheet}
            <select data-testid="statement-worksheet" value={worksheet} onChange={(event) => {
              const selected = event.currentTarget.value;
              setWorksheet(selected);
              void check(source, selected, monochrome, invalidate());
            }}>
              <option value="" disabled>{copy.selectWorksheet}</option>
              {source.worksheets.map((name) => <option key={name} value={name} dir="auto">{name}</option>)}
            </select>
          </label>}
          <details className="source-glossary">
            <summary>{copy.columns}</summary>
            <p className="quiet" dir="ltr" lang="en">Document ID, RecipientName, Currency, IssueDate, Description, Qty, Unit Price, VAT %</p>
            <p className="quiet">{copy.optional} <bdi dir="ltr" lang="en">Item Code</bdi></p>
          </details>
          <button type="button" className="button secondary statement-demo" data-testid="statement-demo"
            onClick={() => void openFile()}>{copy.demo}</button>
          {source?.synthetic && <div className="source-note">
            <strong className="tag tag-pass">{copy.synthetic}</strong><p>{copy.demoNote}</p>
          </div>}
          <label className="margin-guide-option">
            <input type="checkbox" checked={monochrome} disabled={status === 'reading'} onChange={(event) => {
              const value = event.currentTarget.checked;
              setMonochrome(value);
              if (source) void check(source, worksheet, value, invalidate());
            }} />
            {copy.monochrome}
          </label>
          {status === 'blocked' && <div role="alert" className="alert" data-testid="statement-hold">
            <strong>{copy.held}</strong>
            <ul className="diagnostics">
              {progress.issues.slice(0, 5).map((issue, index) => <li key={index}>
                {issue.sourceRowNumber !== undefined && <>{copy.row(issue.sourceRowNumber)}{' · '}</>}
                {issue.documentId !== undefined && <><bdi dir="auto">{issue.documentId}</bdi>{' · '}</>}
                {issue.column && <><bdi dir="ltr">{issue.column}</bdi>{' · '}</>}
                {copy.issues[issue.code]}
                {issue.relatedSourceRowNumber !== undefined && <>{' · '}{copy.related(issue.relatedSourceRowNumber)}</>}
              </li>)}
            </ul>
            {progress.issues.length > 5 && <p>{copy.more(progress.issues.length - 5)}</p>}
          </div>}
          {status === 'error' && <p role="alert" className="alert">{copy.error}</p>}
        </div>
      </div>

      {ready && statement && totals && <>
        <section className="panel preview statement-preview" aria-labelledby="statement-preview-heading" data-testid="statement-preview">
          <header>
            <h3 id="statement-preview-heading">{copy.preview}</h3>
            <p data-testid="statement-counts">{copy.counts(ready.documents.length,
              ready.documents.reduce((sum, doc) => sum + doc.itemCount, 0),
              ready.documents.reduce((sum, doc) => sum + doc.pageCount, 0))}</p>
          </header>
          <div className="panel-body statement-document">
            <label className="full-control">{copy.document}
              <select data-testid="statement-document" value={documentIndex} onChange={(event) => {
                setDocumentIndex(Number(event.currentTarget.value));
                setPage(1);
              }}>
                {ready.documents.map(({ documentId, recipientName }, index) =>
                  <option key={documentId} value={index} dir="auto">{documentId} · {recipientName}</option>)}
              </select>
            </label>
            <dl className="statement-totals">
              {copy.totals.map((label, index) => <div key={label}>
                <dt>{label}</dt><dd><bdi dir="ltr">{money(totals[index]!)} {statement.currency}</bdi></dd>
              </div>)}
            </dl>
          </div>
          <p className="sr-only" role="status" data-testid="statement-page">{copy.pages(page, statement.pageCount)}</p>
          {active && <Suspense fallback={<p role="status" className="quiet">{language.labels.previewBusy}</p>}>
            <PdfPreview key={statement.documentId} bytes={statement.bytes} fields={empty} overlays={empty}
              minSize={0} unavailable={false} compact language={language} requestedPage={page} onPageChange={setPage} />
          </Suspense>}
        </section>
        <section className="panel statement-downloads" aria-labelledby="statement-download-heading" data-testid="statement-downloads">
          <header><h3 id="statement-download-heading">{copy.downloads}</h3></header>
          <div className="panel-body actions">
            <button type="button" className="button primary" onClick={() => saveDownload(ready.zipBytes, ready.filenames.zip, 'application/zip')}>
              {copy.zip} <bdi dir="ltr">(.zip)</bdi>
            </button>
            <button type="button" className="button secondary" onClick={() => saveDownload(ready.mergedPdfBytes, ready.filenames.pdf, 'application/pdf')}>
              {copy.pdf} <bdi dir="ltr">(.pdf)</bdi>
            </button>
            <button type="button" className="button secondary" onClick={() => saveDownload(ready.manifestJson, ready.filenames.manifest, 'application/json')}>
              {copy.manifest} <bdi dir="ltr">(.json)</bdi>
            </button>
          </div>
        </section>
      </>}
    </div>
  </section>;
}
