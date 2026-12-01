import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { P2PdfRequest } from '../../core/commercial/index';
import type { RosterRow } from '../../core/roster/index';
import { fmt, payrollErrorMessage, payrollNotices, SIMPLE_STRINGS, type SimpleLocale, type SimpleUiStrings } from './simple-i18n';
import { buildP2RequestForBuiltin, type SimpleTemplateSpec } from './simple-templates';

interface BatchRowItem {
  readonly rowNumber: number;
  readonly name: string;
  readonly detail: string;
  readonly ready: boolean;
  readonly request?: P2PdfRequest;
  readonly payrollIssue?: { code: string } | 'sheet-cell';
}

interface BatchSession {
  readonly source: 'sample' | 'uploaded';
  readonly title: string;
  readonly rows: readonly BatchRowItem[];
  readonly readyCount: number;
  readonly skippedCount: number;
  readonly builtinId?: string;
}

interface BatchSheet {
  readonly name: string;
  readonly headers: readonly string[];
  readonly rows: readonly RosterRow[];
}

const certificateColumnAliases: Record<string, readonly string[]> = {
  clientOrEmployee: ['Recipient', 'Name', '获证人'],
  companyName: ['Issuer', 'Organization'],
  description: ['Reason', 'Course'],
  date: ['Issue date', 'تاريخ الإصدار', '颁发日期', '开单日期'],
  hours: ['Hours'],
  docNo: ['Serial', 'Serial number'],
  signerRight: ['Signatory title'],
};

const payrollColumnAliases = {
  employeeName: ['EmployeeName', 'Employee Name', 'Name'],
  baseSalary: ['Basic', 'Basic Pay'],
  housing: ['Housing', 'Housing Allowance'],
  transport: ['Transport', 'Transport Allowance'],
  gosi: ['GOSI'],
  deductions: ['Deductions', 'Other Deductions'],
  docNo: ['PaySlipNo', 'Payslip Number'],
  employeeId: ['EmployeeID', 'Employee ID'],
  date: ['GregorianDate', 'Gregorian Date'],
  currency: ['Currency'],
  payrollNationality: ['Nationality'],
  payrollNationalId: ['NationalID', 'National ID', 'Iqama', 'Iqama Number'],
  payrollIban: ['IBAN'],
  payrollNetPay: ['NetPay', 'Net Pay'],
} as const;

function columnAliases(key: string, aliases: readonly string[], labelKey = key) {
  return [key, ...aliases, ...Object.values(SIMPLE_STRINGS).map(copy => copy.fields[labelKey] ?? key)];
}

function payrollColumns(keys: readonly (keyof typeof payrollColumnAliases)[], template: SimpleTemplateSpec) {
  return new Set(keys.flatMap((key) => columnAliases(key, payrollColumnAliases[key], template.fields.find(field => field.key === key)?.labelKey)));
}

async function buildPayrollBatch(template: SimpleTemplateSpec, sheet: BatchSheet): Promise<BatchSession> {
  const { prepareSalaryPayslip } = await import('../../core/saudi-payroll/gosi-wps');
  const columns = new Map<string, string>();
  for (const [key, aliases] of Object.entries(payrollColumnAliases)) {
    const field = template.fields.find(field => field.key === key);
    const names = columnAliases(key, aliases, field?.labelKey).map(normalizeCol);
    const matches = sheet.headers.filter(header => names.includes(normalizeCol(header)));
    if (matches.length > 1 || (field?.required && matches.length !== 1)) throw new Error('payroll-columns');
    if (matches[0]) columns.set(key, matches[0]);
  }
  const mappedHeaders = new Set(columns.values());
  const validateWps = ['payrollNationalId', 'payrollIban', 'payrollNetPay'].some(key => columns.has(key));
  const rows = sheet.rows.map(({ values, warnings, sourceRowNumber }, index): BatchRowItem => {
    const fields = Object.fromEntries(Array.from(columns, ([key, header]) => [key, values[header] ?? '']));
    const row = { rowNumber: sourceRowNumber ?? index + 2, name: fields.employeeName?.trim() || '—', detail: fields.docNo || fields.employeeId || '' };
    if (warnings.some(warning => mappedHeaders.has(warning.column))) return { ...row, ready: false, payrollIssue: 'sheet-cell' };
    const request = buildP2RequestForBuiltin(template, fields, { mode: 'hidden' });
    if (request.kind !== 'mena') throw new Error('invalid-payroll-template');
    if (validateWps) request.input.saudiPayroll = { ...request.input.saudiPayroll, validateWps };
    try {
      const { netPay } = prepareSalaryPayslip(request.input.values, request.input.saudiPayroll);
      return { ...row, detail: `${netPay} ${request.input.values.Currency}${row.detail ? ` · ${row.detail}` : ''}`, ready: true, request };
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || typeof error.code !== 'string') throw error;
      return { ...row, ready: false, payrollIssue: { code: error.code } };
    }
  });
  const readyCount = rows.filter(row => row.ready).length;
  return { source: 'uploaded', title: sheet.name, rows, readyCount, skippedCount: rows.length - readyCount };
}

async function buildCertificateBatch(template: SimpleTemplateSpec, sheet: BatchSheet): Promise<BatchSession> {
  const { planCommercialDocument } = await import('../../core/commercial/plan');
  const columns = new Map<string, string>();
  for (const field of template.fields) {
    const names = columnAliases(field.key, certificateColumnAliases[field.key] ?? [], field.labelKey).map(normalizeCol);
    const matches = sheet.headers.filter(header => names.includes(normalizeCol(header)));
    if (matches.length > 1 || (field.required && matches.length !== 1)) {
      throw new Error('certificate-columns');
    }
    if (matches[0]) columns.set(field.key, matches[0]);
  }
  const mappedHeaders = new Set(columns.values());
  const rows = sheet.rows.map(({ values, warnings, sourceRowNumber }, index): BatchRowItem => {
    const fields = Object.fromEntries(Array.from(columns, ([key, header]) => [key, values[header] ?? '']));
    const row = {
      rowNumber: sourceRowNumber ?? index + 2,
      name: fields.clientOrEmployee?.trim() || '—',
      detail: fields.docNo?.trim() || fields.description?.trim() || '',
    };
    const request = buildP2RequestForBuiltin(template, fields, { mode: 'blank-slot' });
    if (request.kind === 'commercial' && !warnings.some(warning => mappedHeaders.has(warning.column))) {
      try {
        planCommercialDocument(request.templateId, request.input);
        return { ...row, ready: true, request };
      } catch {
        // A row with invalid certificate fields remains visible for correction in the source roster.
      }
    }
    return { ...row, ready: false };
  });
  const readyCount = rows.filter(row => row.ready).length;
  return { source: 'uploaded', title: sheet.name, rows, readyCount, skippedCount: rows.length - readyCount };
}

function buildCertificateSample(template: SimpleTemplateSpec, locale: SimpleLocale): BatchSession {
  const names = { ar: ['مُحَمَّد سَالِم', 'مَرْيَم عَادِل'], en: ['Alex Morgan', 'Jordan Rivera'], zh: ['王小明', '李明'] }[template.docLang];
  const rows = names.map((name, index): BatchRowItem => {
    const docNo = String(index + 1).padStart(5, '0');
    return {
      rowNumber: index + 2, name, detail: docNo, ready: true,
      request: buildP2RequestForBuiltin(template, { ...template.defaults, clientOrEmployee: name, docNo }, { mode: 'blank-slot' }),
    };
  });
  return { source: 'sample', title: template.title[locale], rows, readyCount: rows.length, skippedCount: 0 };
}

function buildSampleBatch(locale: SimpleLocale, payroll?: SimpleTemplateSpec): BatchSession {
  if (locale === 'zh-CN' && !payroll) {
    const sampleRows: Array<{ name: string; amount: string; desc: string; docNo: string }> = [
      { name: '星澜科技有限公司', amount: '28600.00', desc: '企业级单据自动化套件年费', docNo: 'QT-2026-001' },
      { name: '远帆数字工坊', amount: '16400.00', desc: '阿拉伯语双语表单定制与排版', docNo: 'QT-2026-002' },
      { name: '青禾跨境供应链', amount: '42800.00', desc: '多仓出库单批量生成方案', docNo: 'QT-2026-003' },
      { name: '', amount: '9500.00', desc: '缺少客户名称（自动跳过）', docNo: 'QT-2026-004' },
      { name: '明朗制造集团', amount: '31200.00', desc: '人事与财务单据本地化部署', docNo: 'QT-2026-005' },
    ];
    const rows: BatchRowItem[] = sampleRows.map((row, idx) => {
      const ready = Boolean(row.name.trim());
      return {
        rowNumber: idx + 2,
        name: row.name || '—',
        detail: `¥${Number(row.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })} · ${row.docNo}`,
        ready,
        request: ready ? {
          kind: 'commercial',
          templateId: 'zh-quotation',
          input: {
            companyName: '星辰信息科技有限公司',
            clientOrEmployee: row.name,
            docNo: row.docNo,
            date: '2026-12-01',
            currency: 'CNY',
            lineItems: [{ description: row.desc, unitPrice: row.amount, quantity: '1' }],
            stamp: { mode: 'hidden' },
          },
        } : undefined,
      };
    });
    return { source: 'sample', title: '中文报价单示例批次', rows, readyCount: 4, skippedCount: 1 };
  }

  if (locale === 'ar' || payroll) {
    const sampleRows: Array<{ name: string; amount: string; id: string }> = [
      { name: 'سلمى بنت ياسين العتيبي', amount: '12000.00', id: '00123' },
      { name: 'عبدالله بن فهد القحطاني', amount: '15500.00', id: '00124' },
      { name: 'نورة بنت سعد الدوسري', amount: '10800.00', id: '00125' },
      { name: '', amount: '9200.00', id: '00126' },
      { name: 'خالد بن ناصر الشمري', amount: '14200.00', id: '00127' },
    ];
    const rows: BatchRowItem[] = sampleRows.map((row, idx) => {
      const ready = Boolean(row.name.trim());
      return {
        rowNumber: idx + 2,
        name: row.name || '—',
        detail: `${Number(row.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })} SAR · #${row.id}`,
        ready,
        request: ready ? {
          kind: 'mena',
          templateId: 'salary-payslip',
          input: {
            values: {
              PaySlipNo: `PS-${row.id}`,
              EmployeeID: row.id,
              EmployeeName: row.name,
              GregorianDate: '2026-12-01',
              Basic: row.amount,
              Currency: 'SAR',
            },
            stamp: { mode: 'blank-slot' },
          },
        } : undefined,
      };
    });
    return { source: 'sample', title: payroll?.title[locale] ?? 'دفعة تجريبية لكشوف الرواتب', rows, readyCount: 4, skippedCount: 1 };
  }

  const sampleRows: Array<{ name: string; amount: string; desc: string; docNo: string }> = [
    { name: 'Northwind Studio LLC', amount: '2400.00', desc: 'Design & PDF automation retainer', docNo: 'INV-2026-001' },
    { name: 'Cedar Ridge Logistics', amount: '3850.00', desc: 'Quarterly document workflow setup', docNo: 'INV-2026-002' },
    { name: 'Redwood Advisory Group', amount: '1950.00', desc: 'Template audit & QA sprint', docNo: 'INV-2026-003' },
    { name: '', amount: '1100.00', desc: 'Missing customer name (skipped)', docNo: 'INV-2026-004' },
    { name: 'Bluebird Commerce Inc.', amount: '4200.00', desc: 'Multi-region invoice migration', docNo: 'INV-2026-005' },
  ];
  const rows: BatchRowItem[] = sampleRows.map((row, idx) => {
    const ready = Boolean(row.name.trim());
    return {
      rowNumber: idx + 2,
      name: row.name || '—',
      detail: `$${Number(row.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })} · ${row.docNo}`,
      ready,
      request: ready ? {
        kind: 'commercial',
        templateId: 'en-invoice',
        input: {
          companyName: 'Apex Creative LLC',
          clientOrEmployee: row.name,
          docNo: row.docNo,
          date: '2026-12-01',
          currency: 'USD',
          lineItems: [{ description: row.desc, unitPrice: row.amount, quantity: '1' }],
          stamp: { mode: 'hidden' },
        },
      } : undefined,
    };
  });
  return { source: 'sample', title: 'Sample Invoice Batch', rows, readyCount: 4, skippedCount: 1 };
}

function normalizeCol(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff\u4e00-\u9fff]/g, '');
}

export function SimpleBatchTab({
  locale,
  strings,
  onStatus,
  certificate,
  payroll,
}: {
  locale: SimpleLocale;
  strings: SimpleUiStrings;
  onStatus: (message: string) => void;
  certificate?: SimpleTemplateSpec;
  payroll?: SimpleTemplateSpec;
}) {
  const [pdfFile, setPdfFile] = useState<{ name: string; bytes: Uint8Array; fieldNames: string[] } | null>(null);
  const [sheetFile, setSheetFile] = useState<BatchSheet | null>(null);
  const [pdfDragOver, setPdfDragOver] = useState(false);
  const [sheetDragOver, setSheetDragOver] = useState(false);
  const [error, setError] = useState('');
  const [runningStep, setRunningStep] = useState<number>(0); // 0 idle, 1..4 running, 5 done
  const [storedSession, setSession] = useState<BatchSession | null>(null);
  const payrollRoster = pdfFile ? undefined : payroll;
  const builtinId = certificate?.id ?? payroll?.id;
  const session = storedSession?.builtinId === builtinId ? storedSession : null;
  const batchRevision = useRef(0);
  const [exportFormat, setExportFormat] = useState<'zip' | 'merged'>('zip');
  const [downloading, setDownloading] = useState(false);

  function buildUploadedSession(
    pdf: { name: string; bytes: Uint8Array; fieldNames: string[] },
    sheet: BatchSheet,
  ): BatchSession {
    const primaryHeader = sheet.headers[0] ?? '';
    const secondaryHeader = sheet.headers[1] ?? '';
    const fieldMap = new Map<string, string>();
    for (const fieldName of pdf.fieldNames) {
      const nf = normalizeCol(fieldName);
      const matched = sheet.headers.find((h) => {
        const nh = normalizeCol(h);
        return nh === nf || nh.includes(nf) || nf.includes(nh);
      });
      if (matched) fieldMap.set(fieldName, matched);
    }
    // Positional fallback if no header matched by name
    if (fieldMap.size === 0) {
      pdf.fieldNames.forEach((fieldName, idx) => {
        if (sheet.headers[idx]) fieldMap.set(fieldName, sheet.headers[idx]!);
      });
    }

    const rows: BatchRowItem[] = sheet.rows.map(({ values: row }, idx) => {
      const values: Record<string, string> = {};
      let nonEmptyCount = 0;
      for (const [fieldName, header] of fieldMap.entries()) {
        const val = (row[header] ?? '').trim();
        if (val) {
          values[fieldName] = val;
          nonEmptyCount++;
        }
      }
      const primaryVal = (row[primaryHeader] ?? '').trim();
      const ready = Boolean(primaryVal) && nonEmptyCount > 0;
      const fieldsUnit = locale === 'zh-CN' ? '个字段' : locale === 'ar' ? 'حقول' : 'fields';
      return {
        rowNumber: idx + 2,
        name: primaryVal || '—',
        detail: (secondaryHeader ? row[secondaryHeader]?.trim() : '') || `${nonEmptyCount} ${fieldsUnit}`,
        ready,
        request: ready ? {
          kind: 'custom',
          input: {
            bytes: pdf.bytes,
            values,
            filename: `${pdf.name.replace(/\.pdf$/i, '')}-${String(idx + 1).padStart(3, '0')}.pdf`,
          },
        } : undefined,
      };
    });
    const readyCount = rows.filter((r) => r.ready).length;
    return {
      source: 'uploaded',
      title: `${pdf.name} + ${sheet.name}`,
      rows,
      readyCount,
      skippedCount: rows.length - readyCount,
    };
  }

  function runProgressAndSet(nextSession: BatchSession) {
    const revision = ++batchRevision.current;
    setError('');
    setSession(null);
    setRunningStep(1);
    [2, 3, 4].forEach((step, index) => window.setTimeout(() => {
      if (batchRevision.current === revision) setRunningStep(step);
    }, (index + 1) * 18));
    window.setTimeout(() => {
      if (batchRevision.current !== revision) return;
      setRunningStep(5);
      setSession({ ...nextSession, builtinId });
    }, 75);
  }

  async function ingestPdf(file: File) {
    setError('');
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setError(strings.batchBadPdf);
      return;
    }
    const revision = ++batchRevision.current;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { inspectCustomTemplate } = await import('../../core/commercial/index');
      const inspected = await inspectCustomTemplate(bytes);
      if (revision !== batchRevision.current) return;
      const fieldNames = inspected.kind === 'editable' ? inspected.metadata.fields.map((f) => f.name) : [];
      const nextPdf = { name: file.name, bytes, fieldNames };
      setPdfFile(nextPdf);
      if (sheetFile) {
        runProgressAndSet(buildUploadedSession(nextPdf, sheetFile));
      }
    } catch {
      if (revision === batchRevision.current) {
        setRunningStep(0);
        setError(strings.batchBadPdf);
      }
    }
  }

  async function ingestSheet(file: File) {
    const revision = (certificate && !pdfFile) || payrollRoster ? ++batchRevision.current : undefined;
    if (revision !== undefined) {
      setSession(null);
      setRunningStep(0);
    }
    setError('');
    if (!/\.(xlsx|xls|csv|tsv)$/i.test(file.name)) {
      setError(strings.batchBadSheet);
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      let headers: string[] = [];
      let rows: RosterRow[] = [];
      if (/\.tsv$/i.test(file.name) && !payrollRoster) {
        const text = new TextDecoder('utf-8').decode(buf);
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length >= 2) {
          headers = lines[0]!.split('\t').map((h) => h.trim());
          rows = lines.slice(1).map((line) => {
            const cells = line.split('\t');
            const obj: Record<string, string> = {};
            headers.forEach((h, i) => { obj[h] = (cells[i] ?? '').trim(); });
            return { values: obj, warnings: [] };
          });
        }
      } else {
        const { readRoster } = await import('../../core/roster/index');
        const roster = await readRoster(buf, payrollRoster ? file.name.replace(/\.tsv$/iu, '.csv') : file.name, payrollRoster ? {
          identifierColumns: payrollColumns(['employeeId', 'payrollNationalId', 'payrollIban', 'docNo'], payrollRoster),
          decimalColumns: payrollColumns(['baseSalary', 'housing', 'transport', 'gosi', 'deductions', 'payrollNetPay'], payrollRoster),
        } : undefined);
        const firstSheet = roster.sheets[0];
        if (firstSheet) {
          headers = firstSheet.headers;
          rows = firstSheet.rows;
        }
      }
      if (!headers.length || !rows.length) {
        if (revision !== undefined && revision !== batchRevision.current) return;
        setError(strings.batchBadSheet);
        return;
      }
      if (revision !== undefined && revision !== batchRevision.current) return;
      const nextSheet = { name: file.name, headers, rows };
      setSheetFile(nextSheet);
      if (pdfFile) {
        runProgressAndSet(buildUploadedSession(pdfFile, nextSheet));
      } else if (certificate) {
        const nextSession = await buildCertificateBatch(certificate, nextSheet);
        if (revision === batchRevision.current) runProgressAndSet(nextSession);
      } else if (payrollRoster) {
        const nextSession = await buildPayrollBatch(payrollRoster, nextSheet);
        if (revision === batchRevision.current) runProgressAndSet(nextSession);
      }
    } catch (error) {
      if (revision !== undefined && revision !== batchRevision.current) return;
      const message = error instanceof Error ? error.message : '';
      setError(message === 'certificate-columns' ? strings.batchCertificateColumns
        : message === 'payroll-columns' ? strings.payrollBatchColumns : strings.batchBadSheet);
    }
  }

  function handlePdfInput(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) void ingestPdf(f);
  }

  function handleSheetInput(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) void ingestSheet(f);
  }

  function handlePdfDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setPdfDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void ingestPdf(f);
  }

  function handleSheetDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setSheetDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void ingestSheet(f);
  }

  function handleSampleBatch() {
    const sample = certificate ? buildCertificateSample(certificate, locale) : buildSampleBatch(locale, payrollRoster);
    runProgressAndSet(sample);
  }

  function handleRestart() {
    batchRevision.current++;
    setPdfFile(null);
    setSheetFile(null);
    setSession(null);
    setRunningStep(0);
    setError('');
  }

  async function handleDownload() {
    if (!session || downloading) return;
    const readyRequests = session.rows.flatMap((r) => (r.ready && r.request ? [r.request] : []));
    if (!readyRequests.length) return;
    if ((certificate || payrollRoster) && readyRequests.length > 100) {
      setError(payrollRoster ? strings.payrollBatchLimit : strings.batchCertificateLimit);
      return;
    }
    setDownloading(true);
    setError('');
    try {
      const commercial = await import('../commercial');
      if (exportFormat === 'zip') {
        const zipName = locale === 'zh-CN' ? 'arabiform-batch-zh.zip' : locale === 'ar' ? 'arabiform-batch-ar.zip' : 'arabiform-batch.zip';
        const artifact = await commercial.createP2ZipDownload(readyRequests, zipName);
        commercial.saveP2Download(artifact);
        onStatus(fmt(strings.batchDownloadedToast, { filename: artifact.filename }));
      } else {
        let mergedBytes: Uint8Array;
        if (payrollRoster) {
          const { createMergedPdf } = await import('../../core/pdf/exports');
          const rows = [];
          for (const request of readyRequests) {
            const { filename, bytes } = await commercial.createP2PdfDownload(request);
            rows.push({ filename, pdfBytes: bytes });
          }
          mergedBytes = await createMergedPdf(rows);
        } else {
          const { PDFDocument } = await import('pdf-lib');
          const merged = await PDFDocument.create();
          for (const req of readyRequests) {
            const single = await commercial.createP2PdfDownload(req);
            const src = await PDFDocument.load(single.bytes, { ignoreEncryption: true });
            const copied = await merged.copyPages(src, src.getPageIndices());
            for (const page of copied) merged.addPage(page);
          }
          mergedBytes = await merged.save();
        }
        const mergedName = locale === 'zh-CN' ? 'arabiform-merged-zh.pdf' : locale === 'ar' ? 'arabiform-merged-ar.pdf' : 'arabiform-merged.pdf';
        commercial.saveP2Download({
          bytes: mergedBytes,
          filename: mergedName,
          mimeType: 'application/pdf',
          warnings: [],
        });
        onStatus(fmt(strings.batchDownloadedToast, { filename: mergedName }));
      }
    } catch (error) {
      setError((payrollRoster && payrollErrorMessage(locale, error)) || strings.downloadError);
    } finally {
      setDownloading(false);
    }
  }

  const steps = [strings.batchStep1, strings.batchStep2, strings.batchStep3, strings.batchStep4];
  const previewRows = session ? session.rows.slice(0, 6) : [];
  const hiddenRowCount = session ? Math.max(0, session.rows.length - previewRows.length) : 0;

  return (
    <div className="p2-batch" data-testid="p2-batch-tab">
      {certificate ? (
        <p className="p2-batch-meta">
          <strong>{certificate.title[locale]}</strong>{' '}{strings.batchCertificateRoster}
        </p>
      ) : null}
      {payrollRoster ? (
        <div className="p2-batch-meta" data-testid="p3-payroll-batch-notices">
          <p>{strings.payrollBatchColumns}</p>
          <p>{payrollNotices[locale].gosi}</p>
          <p>{payrollNotices[locale].wps}</p>
        </div>
      ) : null}
      <div className="p2-batch-uploads">
        <label
          htmlFor="pdf-upload"
          className={`p2-drop ${pdfFile ? 'is-loaded' : ''} ${pdfDragOver ? 'is-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setPdfDragOver(true); }}
          onDragLeave={() => setPdfDragOver(false)}
          onDrop={handlePdfDrop}
          data-testid="p2-batch-pdf-drop"
        >
          <input
            id="pdf-upload"
            data-testid="pdf-upload"
            type="file"
            accept=".pdf,application/pdf"
            className="sr-only"
            onChange={handlePdfInput}
          />
          <span className="p2-drop-ico" aria-hidden="true">📄</span>
          <strong>{pdfFile ? pdfFile.name : strings.batchPdfTitle}</strong>
          <small>
            {pdfFile
              ? `${pdfFile.fieldNames.length} ${locale === 'zh-CN' ? '个字段' : locale === 'ar' ? 'حقول' : 'fields'}`
              : strings.batchPdfHint}
          </small>
        </label>

        <label
          htmlFor="roster-upload"
          className={`p2-drop ${sheetFile ? 'is-loaded' : ''} ${sheetDragOver ? 'is-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setSheetDragOver(true); }}
          onDragLeave={() => setSheetDragOver(false)}
          onDrop={handleSheetDrop}
          data-testid="p2-batch-sheet-drop"
        >
          <input
            id="roster-upload"
            data-testid="roster-upload"
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={handleSheetInput}
          />
          <span className="p2-drop-ico" aria-hidden="true">📊</span>
          <strong>{sheetFile ? sheetFile.name : strings.batchSheetTitle}</strong>
          <small>
            {sheetFile
              ? `${sheetFile.rows.length} ${strings.batchRowsUnit}`
              : strings.batchSheetHint}
          </small>
        </label>
      </div>

      <div className="p2-batch-sample-bar">
        <button
          type="button"
          className="p2-btn-secondary"
          onClick={handleSampleBatch}
          data-testid="p2-batch-sample-btn"
        >
          {strings.batchSampleBtn}
        </button>
        {session ? (
          <button
            type="button"
            className="p2-btn-ghost"
            onClick={handleRestart}
            data-testid="p2-batch-restart-btn"
          >
            {strings.batchRestart}
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="p2-alert-err" role="alert" data-testid="p2-batch-error">
          {error}
        </div>
      ) : null}

      {runningStep > 0 && runningStep < 5 ? (
        <ol className="p2-progress-steps" aria-live="polite" data-testid="p2-batch-progress">
          {steps.map((label, idx) => {
            const stepNum = idx + 1;
            const state = stepNum < runningStep ? 'done' : stepNum === runningStep ? 'active' : 'wait';
            return (
              <li key={label} className={`is-${state}`}>
                <span aria-hidden="true">{state === 'done' ? '✓' : stepNum}</span>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      ) : null}

      {session ? (
        <div className="p2-batch-result" data-testid="p2-batch-result">
          <div className="p2-batch-result-head">
            <div>
              <h3>{fmt(strings.batchReadyHeading, { ready: session.readyCount })}</h3>
              <p className="p2-batch-meta">
                {fmt(strings.batchSummaryMeta, {
                  total: session.rows.length,
                  ready: session.readyCount,
                  skipped: session.skippedCount,
                })}
              </p>
            </div>
            <div className="p2-seg" role="radiogroup" aria-label={strings.tabBatch}>
              <button
                type="button"
                role="radio"
                aria-checked={exportFormat === 'zip'}
                className={`p2-seg-btn ${exportFormat === 'zip' ? 'is-on' : ''}`}
                onClick={() => setExportFormat('zip')}
                data-testid="p2-batch-fmt-zip"
              >
                {strings.batchFmtZip}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={exportFormat === 'merged'}
                className={`p2-seg-btn ${exportFormat === 'merged' ? 'is-on' : ''}`}
                onClick={() => setExportFormat('merged')}
                data-testid="p2-batch-fmt-merged"
              >
                {strings.batchFmtMerged}
              </button>
            </div>
          </div>

          <div className="p2-batch-table-wrap">
            <table className="p2-batch-table">
              <thead>
                <tr>
                  <th>{strings.batchThRow}</th>
                  <th>{strings.batchThName}</th>
                  <th>{strings.batchThDetail}</th>
                  <th>{strings.batchThStatus}</th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row) => (
                  <tr key={row.rowNumber} className={row.ready ? '' : 'is-skipped'}>
                    <td><bdi dir="ltr">{row.rowNumber}</bdi></td>
                    <td>{row.name}</td>
                    <td>{row.payrollIssue ? <bdi>{row.payrollIssue === 'sheet-cell'
                      ? strings.payrollSheetCell : payrollErrorMessage(locale, row.payrollIssue) ?? strings.batchBadSheet}</bdi>
                      : <bdi dir="ltr">{row.detail}</bdi>}</td>
                    <td>
                      <span className={`p2-pill ${row.ready ? 'is-ok' : 'is-warn'}`}>
                        {row.ready ? strings.batchStatusReady : strings.batchStatusSkipped}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {hiddenRowCount > 0 ? (
              <p className="p2-more-rows">
                {fmt(strings.batchMoreRows, { shown: previewRows.length, total: session.rows.length })}
              </p>
            ) : null}
          </div>

          {session.skippedCount > 0 ? (
            <p className="p2-batch-skip-note">{strings.batchSkipNote}</p>
          ) : null}

          <div className="p2-batch-cta-row">
            <button
              type="button"
              className="p2-btn-primary"
              disabled={downloading || session.readyCount === 0}
              onClick={() => void handleDownload()}
              data-testid="p2-batch-download-btn"
            >
              {downloading
                ? strings.batchDownloading
                : exportFormat === 'zip'
                  ? fmt(strings.batchDownloadZip, { n: session.readyCount })
                  : fmt(strings.batchDownloadMerged, { n: session.readyCount })}
            </button>
            <span className="p2-local-note">{strings.localNote}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
