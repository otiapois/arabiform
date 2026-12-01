import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { decodePDFRawStream, degrees, rgb, PDFArray, PDFCheckBox, PDFDict, PDFDocument, PDFDropdown, PDFHexString, PDFName, PDFNumber, PDFRadioGroup, PDFRawStream, PDFString, PDFTextField, type PDFObject } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { createAudit, createFlattenedZip, createMergedPdf, createZip, inspectCustomFont, inspectTemplate, preflightRow, type PdfExportRow } from '../src/core/pdf';
import type { ApprovalSealSettings } from '../src/core/pdf/approval-seal-settings';
import { BUILT_IN_SEAL_PRESETS, SEAL_INK_HEX, type SealPreset } from '../src/core/pdf/seal-presets';
import { createStampedPreview } from '../src/core/pdf/exports';
import type { FieldTypographyMap } from '../src/core/pdf/field-typography';
import type { MaskPolicy } from '../src/core/shaping/redaction';
import { inspectRosterWorkbook, makeFilenames, readRoster } from '../src/core/roster';
import { localVirtualDate, resolveVirtualColumn, resolveVirtualMapping, virtualFilenameToken } from '../src/core/roster/virtual-columns';
import { createBatchProcessor } from '../src/core/worker/batch';
import { encodeQr, resolveQrPayload } from '../src/core/pdf/qr-encoder';
import type { QrPrintRequest } from '../src/core/pdf/qr-settings';
import { proveQrMatrix } from '../tests/core/qr-proof';
import { chromaticOperator, monochromeFixture, pageOperators, pdfOperators, textWidgetStream } from '../tests/core/m29-proof';
import type { ColorMode } from '../src/core/pdf/monochrome';
import { authorFlatPdf, inspectFlatPdf, type FieldDraftSpec } from '../src/core/designer/author';
import { displayToSource, type NormalizedRect } from '../src/core/designer/geometry';
import { loadFieldLayout, saveFieldLayout } from '../src/core/designer/layout';
import { extractBatch } from '../src/core/extractor/extract';
import { planGroupedOutput, SPLIT_CUSTODY_PATH } from '../src/core/export/grouping';
import { createCustodyManifest, MERGED_CUSTODY_FILENAME } from '../src/core/audit/custody';
import { parseCustodyManifest, verifyCustodyPdf, verifyCustodyQr } from '../src/core/custody/verify';
import { generateStudioTemplate, renderStarterTemplate, STUDIO_TEMPLATE_IDS } from '../src/core/studio/templates';
import { generateMenaStarterTemplate, MENA_STARTER_IDS } from '../src/core/templates/mena-starters';
import { generateNitaqatSummaryPdf, generateNitaqatSummaryTemplate } from '../src/core/templates/saudi-nitaqat-summary';
import { calculateSaudiNitaqat, SAUDI_NITAQAT_DISCLAIMER } from '../src/core/calculators/saudi-nitaqat';
import { buildCommercialPdf, createP2MergedPdf, createP2PdfDownload, type P2PdfRequest } from '../src/core/commercial/index';
import { estimatedSaudiPayslip } from '../src/core/templates/mena-procurement-payroll';
import { convertTafqeet } from '../src/core/tafqeet/engine';
import { HIJRI_DATE_FIELD, hijriSourceRow } from '../src/core/calculators/hijri-fields';
import { TAFQEET_FIELD, tafqeetSourceRow } from '../src/core/tafqeet/fields';
import { preflightPacket, type PacketTemplate } from '../src/core/packet/assembler';
import { dispatchCli } from '../src/core/cli/dispatch';
import { parseCliArgs } from '../src/core/cli/arguments';
import { compareBatches } from '../src/core/diff/batch-diff';
import { buildBatchDiffSummary, DELTA_SUMMARY_FILENAME } from '../src/core/diff/summary';
import { validateMappingPreset } from '../src/core/draft/mapping-preset';
import { MIGRATED_PRESET_FILENAME } from '../src/core/template/diff-migrator';
import type { ConditionalFieldRule, RuleApplication } from '../src/core/rules/conditional-fields';
import type { BatchInput, BatchMergedResult, BatchPreflightResult, BatchZipResult } from '../src/core/worker/protocol';
import type { PrintJobEstimate } from '../src/core/export/print-estimator';
import { lookupWorkbook } from '../tests/core/m30-lookup-proof';
import { proveStatementPack } from '../tests/core/m33-statement-proof';
import { proveCustodyLedger } from '../tests/core/m35-ledger-proof';
import { commercialSample, commercialStampBytes, p2CommercialTemplates } from '../tests/core/p2-commercial-proof';
import { certificateProofInput, p25Certificates } from '../tests/core/p25-certificate-proof';
import { p3PayrollProofRows } from '../tests/core/p3-payroll-proof';
import { prepareHarfBuzzFont } from '../src/core/pdf/seal-harfbuzz';
import { embeddedCustomProgram } from '../src/core/pdf/custom-font';
import { cleanSafeBidiIssues } from '../src/core/prepress/bidi-preflight';
import { inspectPrepress } from '../src/core/prepress/inspector';

const assetRoot = process.env.ARABIFORM_ASSET_ROOT ?? '.';
const root = resolve('test-results/pdf-pixels');
const asset = (path: string) => resolve(assetRoot, path);
const key = PDFName.of;
const settings = { fonts: {
  arabic: await readFile(asset('public/fonts/NotoNaskhArabic-Regular.ttf')),
  latin: await readFile(asset('public/fonts/NotoSans-Regular.ttf')),
}, minFontSize: 8 };
interface ExpectedChoices {
  checkboxes?: Record<string, string>;
  dropdowns?: Record<string, { label: string; index?: number }>;
  radios?: Record<string, { state: string; widgets: string[] }>;
}

type AlignmentMode = 'auto' | 'rtl' | 'ltr' | 'center';
type ExpectedAlignment = Record<string, { mode: AlignmentMode; anchor: 'rtl' | 'ltr' | 'center' }>;
interface DesignerProof { source: string; rotation: number; rects: Record<string, NormalizedRect | readonly NormalizedRect[]> }
const cases: ({ before: string; after: string; values: Record<string, string>; label: string; customFont?: boolean;
  alignments?: ExpectedAlignment; designer?: DesignerProof; ruleApplied?: RuleApplication[]; migratedPreset?: true;
  redaction?: { fields: string[]; concealedPrefixes: string[]; flattened: string } } & ExpectedChoices)[] = [];
const templateResults: { name: string; sha256: string; expected: string; result: string; detail?: string }[] = [];
const m2TemplateResults: { name: string; sha256: string; expected: string; detail?: string }[] = [];
const originalSnapshots = new Set<string>();

function appearanceSnapshot(object: PDFObject | undefined): unknown {
  if (object instanceof PDFRawStream) return { dictionary: object.dict.toString(), bytes: Buffer.from(object.getContents()) };
  if (object instanceof PDFDict) return { dictionary: object.toString(), entries: object.keys().map((key) => appearanceSnapshot(object.lookup(key))) };
  return object?.toString();
}

async function compareRawPdf(before: Uint8Array, after: Uint8Array, expected: Record<string, string>, { checkboxes, dropdowns, radios }: ExpectedChoices) {
  const original = await PDFDocument.load(before);
  const newDoc = await PDFDocument.load(after);
  const originalFields = original.getForm().getFields();
  const newFields = newDoc.getForm().getFields();
  assert.deepEqual(newFields.map((field) => field.getName()), originalFields.map((field) => field.getName()));
  for (const [index, field] of newFields.entries()) {
    const originalField = originalFields[index]!;
    const name = field.getName();
    const mapped = Object.hasOwn(expected, name);
    const checkbox = checkboxes?.[name];
    const radio = radios?.[name];
    const dropdown = dropdowns?.[name];
    const value = field.acroField.dict.lookup(key('V'));
    if (mapped && checkbox !== undefined) {
      assert(field instanceof PDFCheckBox, name);
      assert.equal(field.acroField.dict.get(key('V'))?.toString(), `/${checkbox}`, `canonical checkbox /V of ${name}`);
    } else if (mapped && radio) {
      assert(field instanceof PDFRadioGroup, name);
      assert.equal(value, key(radio.state), `canonical radio /V of ${name}`);
      assert.equal(field.acroField.dict.get(key('Opt'))?.toString(), originalField.acroField.dict.get(key('Opt'))?.toString(), `raw /Opt of ${name}`);
    } else if (mapped && dropdown) {
      assert(field instanceof PDFDropdown && (value instanceof PDFString || value instanceof PDFHexString), name);
      assert.equal(value.decodeText(), expected[name], `canonical dropdown export /V of ${name}`);
      assert.equal(field.acroField.dict.get(key('Opt'))?.toString(), originalField.acroField.dict.get(key('Opt'))?.toString(), `raw /Opt of ${name}`);
      const index = dropdown.index === undefined ? undefined : `[ ${dropdown.index} ]`;
      assert.equal(field.acroField.dict.get(key('I'))?.toString(), index, `dropdown /I of ${name}`);
    } else if (mapped) {
      assert(field instanceof PDFTextField, name);
      assert.equal(field.getText(), expected[name], `canonical /V of ${name}`);
    } else {
      for (const attribute of ['V', 'AS', 'I', 'Opt']) {
        assert.equal(field.acroField.dict.get(key(attribute))?.toString(), originalField.acroField.dict.get(key(attribute))?.toString(), `unmapped /${attribute} of ${name}`);
      }
    }
    const originalWidgets = originalField.acroField.getWidgets();
    const widgets = field.acroField.getWidgets();
    assert.equal(widgets.length, originalWidgets.length);
    for (const [widgetIndex, widget] of widgets.entries()) {
      const appearance = widget.dict.lookupMaybe(key('AP'), PDFDict);
      const normal = appearance?.lookup(key('N'));
      if (!mapped || checkbox !== undefined || radio) {
        const old = originalWidgets[widgetIndex]!.dict;
        for (const attribute of ['V', 'AS']) {
          const previous = old.get(key(attribute))?.toString();
          const wanted = radio && attribute === 'AS' ? `/${radio.widgets[widgetIndex]}`
            : (radio || checkbox !== undefined) && (attribute === 'AS' || previous !== undefined) ? `/${radio?.state ?? checkbox}` : previous;
          assert.equal(widget.dict.get(key(attribute))?.toString(), wanted, `widget ${widgetIndex} /${attribute} of ${name}`);
        }
        assert.equal(widget.dict.get(key('AP'))?.toString(), old.get(key('AP'))?.toString(), `raw /AP of ${name}`);
        assert.deepEqual(appearanceSnapshot(appearance), appearanceSnapshot(old.lookup(key('AP'))), `unchanged /AP streams of ${name}`);
        continue;
      }
      assert(normal instanceof PDFRawStream && normal.getContentsSize() > 0, `${name} needs a normal appearance`);
      const stream = new TextDecoder().decode(decodePDFRawStream(normal).decode());
      assert.match(stream, /\/Tx BMC/);
      const fontRefs = normal.dict.lookup(key('Resources'), PDFDict).lookup(key('Font'), PDFDict);
      const display = dropdown?.label ?? expected[name]!;
      if (!display.trim()) continue;
      if (dropdown) assert(stream.includes(PDFHexString.fromText(display).toString()), `${name} uses the display label in its AP`);
      assert.match(stream, / Tj\b/);
      assert(fontRefs.keys().length > 0, `${name} needs an embedded font`);
      for (const fontName of fontRefs.keys()) {
        const font = fontRefs.lookup(fontName, PDFDict);
        const fontDescriptor = font.lookup(key('DescendantFonts'), PDFArray).lookup(0, PDFDict).lookup(key('FontDescriptor'), PDFDict);
        const file = fontDescriptor.lookup(key('FontFile2')) ?? fontDescriptor.lookup(key('FontFile3'));
        assert(file instanceof PDFRawStream && file.getContentsSize() > 0, `${name} contains no embedded font data`);
      }
    }
  }
}

async function snapshotSource(source: Uint8Array) {
  const before = `source-${createHash('sha256').update(source).digest('hex')}.pdf`;
  if (!originalSnapshots.has(before)) {
    await writeFile(resolve(root, before), source);
    originalSnapshots.add(before);
  }
  return before;
}

async function passingCase(source: Buffer, values: Record<string, string>, filename: string, label: string, minFontSize = settings.minFontSize,
  { customFont, expected = values, alignments, designer, fieldTypography, maskPolicies, colorMode, ...choices }: ExpectedChoices & {
    customFont?: Uint8Array; expected?: Record<string, string>; alignments?: ExpectedAlignment; designer?: DesignerProof; fieldTypography?: FieldTypographyMap;
    maskPolicies?: Readonly<Record<string, MaskPolicy>>;
    colorMode?: ColorMode;
  } = {}) {
  const alignOverrides = !designer && alignments ? Object.fromEntries(Object.entries(alignments).map(([name, { mode }]) => [name, mode])) : undefined;
  const options = { ...settings, minFontSize, customFont, alignOverrides, fieldTypography, maskPolicies, colorMode };
  const result = await preflightRow(source, values, options);
  assert.equal(result.status, 'pass', `${label}: ${JSON.stringify(result.diagnostics)}`);
  assert(result.pdfBytes);
  await compareRawPdf(source, result.pdfBytes, expected, choices);
  const before = await snapshotSource(source);
  await writeFile(resolve(root, filename), result.pdfBytes);
  cases.push({ before, after: filename, values: expected, label, alignments, designer, ...choices, ...(customFont && { customFont: true }) });
  return { filename, pdfBytes: result.pdfBytes, fontSizes: result.fontSizes };
}

await mkdir(root, { recursive: true });
const fixture = (filename: string) => asset(`fixtures/golden/${filename}`);
const sourcePath = fixture('template.pdf');
const source = await readFile(sourcePath);
const csv = (await readRoster(await readFile(fixture('roster.csv')), 'roster.csv')).sheets[0]!;
const workbook = await readRoster(await readFile(fixture('roster.xlsx')), 'roster.xlsx');
const excel = workbook.sheets.find((sheet) => sheet.name === 'Roster')!;
assert.deepEqual(csv.headers, excel.headers);
assert.deepEqual(csv.rows.map(({ values, warnings }) => ({ values, warnings })), excel.rows.map(({ values, warnings }) => ({ values, warnings })));
assert.deepEqual(csv.rows.map(({ sourceRowNumber }) => sourceRowNumber), [2, 4, 6, 8, 10]);
assert.deepEqual(excel.rows.map(({ sourceRowNumber }) => sourceRowNumber), [2, 3, 4, 5, 6]);
const ids = ['00123', '00007'];
assert.deepEqual(csv.rows.slice(0, 2).map(({ values }) => values.ID), ids);
assert.deepEqual(excel.rows.slice(0, 2).map(({ values }) => values.ID), ids);
const numericIds = workbook.sheets.find((sheet) => sheet.name === 'Numeric IDs')!;
assert(numericIds.rows.some(({ warnings }) => warnings.some(({ code }) => code === 'excel-scientific-notation-warning')));
assert(numericIds.rows.some(({ values, warnings }) => values.ID === '7' && warnings.some(({ code }) => code === 'excel-numeric-identifier-warning')));
assert.equal(csv.rows.length, 5);
const staged: PdfExportRow[] = [];
const report: Parameters<typeof createAudit>[0][number][] = [];
for (const [index, { values }] of csv.rows.entries()) {
  const filename = `roster-${index + 1}.pdf`;
  if (index === 4) {
    const flagged = await preflightRow(source, values, settings);
    assert.equal(flagged.status, 'flagged');
    assert.deepEqual(flagged.diagnostics, [{ field: 'Name', code: 'too-narrow', widgetIndex: 0, pageNumbers: [1] }]);
    assert.equal(flagged.pdfBytes, undefined);
    report.push({ rowNumber: 5, filename, status: flagged.status, diagnostics: flagged.diagnostics, fontSizes: flagged.fontSizes });
  }
  const tested = index === 4 ? { ...values, Name: 'ليلى حسن' } : values;
  const result = await passingCase(source, tested, filename, `Golden roster row ${index + 1}${index === 4 ? ' (corrected)' : ''}`);
  staged.push(result);
  if (index < 4) report.push({ rowNumber: index + 1, filename, status: 'pass', diagnostics: [], fontSizes: result.fontSizes });
}
const audit = createAudit(report);
await writeFile(resolve(root, 'audit.json'), audit.json);
await writeFile(resolve(root, 'audit.csv'), audit.csv);
const zip = createZip(staged);
const members = unzipSync(zip);
assert.deepEqual(Object.keys(members), staged.map(({ filename }) => filename));
for (const { filename, pdfBytes } of staged) assert.deepEqual(Buffer.from(members[filename]!), Buffer.from(pdfBytes));
await writeFile(resolve(root, 'roster.zip'), zip);
const merged = await createMergedPdf(staged);
const mergedName = 'merged.pdf';
await writeFile(resolve(root, mergedName), merged);
const mergedDoc = await PDFDocument.load(merged);
assert.equal(mergedDoc.getPageCount(), staged.length);
assert(!mergedDoc.catalog.has(key('AcroForm')));

const edgePath = fixture('edge-cases.pdf');
const edge = await readFile(edgePath);
const edgeMetadata = await inspectTemplate(edge);
assert.deepEqual(edgeMetadata.pages.map(({ rotation }) => rotation), [0, 90, 180, 270]);
assert.equal(edgeMetadata.fields.find(({ name }) => name === 'Repeated')?.widgets.length, 4);
await passingCase(edge, { Repeated: 'رُقَيَّة نَاجِي', Multiline: 'سَلْمَى بِنْت يَاسِين\nReview the workshop handout before check-in. Reference 00007.', 'Widget Rotate': 'A-7' }, 'edge-pass.pdf', 'Repeated and rotated widgets');
for (const mode of ['auto', 'rtl', 'ltr', 'center'] as const) {
  const values = { Repeated: '  بَنِي يَمَن #00123 ', 'Widget Rotate': ' A-7  ' };
  await passingCase(edge, values, `align-${mode}.pdf`, `${mode} alignment on repeated and rotated widgets`, settings.minFontSize, {
    alignments: {
      Repeated: { mode, anchor: mode === 'auto' ? 'rtl' : mode },
      'Widget Rotate': { mode, anchor: mode === 'auto' ? 'ltr' : mode },
    },
  });
}
const rejected = await preflightRow(edge, { AtomicRepeat: 'رُقَيَّة نَاجِي', 'Too Narrow': 'ليلى حسن', 'Too Low': 'مُحَمَّد', 'Exceeds MaxLen': '00123' }, settings);
assert.equal(rejected.status, 'flagged');
assert.deepEqual(rejected.diagnostics, [
  { field: 'AtomicRepeat', code: 'too-narrow', widgetIndex: 1, pageNumbers: [4] }, { field: 'Too Narrow', code: 'too-narrow', widgetIndex: 0, pageNumbers: [1] },
  { field: 'Too Low', code: 'too-low', widgetIndex: 0, pageNumbers: [1] }, { field: 'Exceeds MaxLen', code: 'exceeds-maxlen', maxLengthExcess: 1, pageNumbers: [1] },
]);
assert.equal(rejected.pdfBytes, undefined);
for (const [file, code] of [['xfa.pdf', 'xfa-unsupported'], ['encrypted.pdf', 'encrypted-pdf'], ['signed.pdf', 'signed-pdf-warning'], ['flat.pdf', 'flat-scanned-no-fields']]) {
  const bytes = await readFile(fixture(file!));
  await assert.rejects(inspectTemplate(bytes), { message: code });
  await assert.rejects(preflightRow(bytes, {}, settings), { message: code });
}

const badgeRoster = await readRoster(await readFile(asset('fixtures/m2/badge-roster.csv')), 'badge-roster.csv');
const badgeValues = badgeRoster.sheets[0]!.rows[0]!.values;
const m2Cases: { name: string; label: string; values: Record<string, string> }[] = [
  { name: 'hr-onboarding.pdf', label: 'HR onboarding: Arabic with ASCII ID and Latin year', values: { Name: 'الطلب #00123 - Riyadh 2026', 'Employee ID': '00123', 'Start Date': '2026-11-26' } },
  { name: 'clinic-intake.pdf', label: 'Clinic intake: phone groups and explicit bilingual notes', values: { Patient: 'مُحَمَّد سَالِم', Phone: '+966 50 012 3456', 'Intake Notes': 'اتصال +966 50 012 3456\nRequest a morning appointment.' } },
  { name: 'bilingual-certificate.pdf', label: 'Bilingual certificate: bracketed RTL and Arabic-Indic digits', values: { Name: '(أحمد - 0045)', 'Course Title': 'تَدْرِيب Riyadh 2026', 'Record Number': '١٢٣٤٥٦' } },
  { name: 'landscape-badge.pdf', label: 'Landscape visitor badge: rotated widget at exact safe floor', values: badgeValues },
  { name: 'access-code.pdf', label: 'Access code request: leading zeros in narrow MaxLen field', values: { Officer: 'بَنِي يَمَن', 'Printed Code': '0007' } },
  { name: 'dispatch-header.pdf', label: 'Dispatch packet: repeated header on three rotated pages', values: { Header: 'مَهَا نَاجِي #00123', Consignment: '00007-AR' } },
  { name: 'mailing-address.pdf', label: 'Mailing address: explicit newlines, wrapping, and Arabic harakat', values: { Recipient: 'سَلْمَى بِنْت يَاسِين', Address: 'مَبْنَى ١٢٣٤٥٦\n15 Workshop Lane, North Entrance\nRiyadh, Saudi Arabia', 'Postal Code': '00123' } },
  { name: 'remittance-slip.pdf', label: 'Remittance slip: RTL beneficiary and mixed script reference', values: { Beneficiary: 'يُسْرَى مُؤْمِن', Reference: 'الطلب #00123 - Riyadh 2026', Amount: '١٢٣٤٥٦ SAR' } },
];
for (const { name, label, values } of m2Cases) {
  const bytes = await readFile(asset(`fixtures/m2/${name}`));
  const result = { name, sha256: createHash('sha256').update(bytes).digest('hex'), expected: 'pass', detail: undefined as string | undefined };
  let floor = settings.minFontSize;
  if (name === 'landscape-badge.pdf') {
    const flagged = await preflightRow(bytes, values, settings);
    assert.equal(flagged.status, 'flagged');
    assert.deepEqual(flagged.diagnostics, [{ field: 'Name', code: 'too-narrow', widgetIndex: 0, requiredFontSizePt: 7.58, pageNumbers: [1] }]);
    assert.equal(flagged.pdfBytes, undefined);
    floor = flagged.diagnostics[0]!.requiredFontSizePt!;
    result.detail = `Name flags at 8 pt and passes at the indicated ${floor} pt without changing the roster value.`;
  }
  if (name === 'access-code.pdf') {
    const unsupported = await preflightRow(bytes, { 'Printed Code': '0007١٢', 'Comb Code': '00123' }, settings);
    assert.equal(unsupported.status, 'flagged');
    assert.equal(unsupported.pdfBytes, undefined);
    assert.deepEqual(unsupported.diagnostics, [
      { field: 'Printed Code', code: 'exceeds-maxlen', maxLengthExcess: 2, pageNumbers: [1] },
      { field: 'Comb Code', code: 'exceeds-maxlen', maxLengthExcess: 1, pageNumbers: [1] }, { field: 'Comb Code', code: 'unsupported-field-mode', pageNumbers: [1] },
    ]);
    result.detail = 'Overlength code and comb fill refused without writing an output PDF.';
  }
  await passingCase(bytes, values, `filled-${name}`, label, floor);
  m2TemplateResults.push(result);
}
assert.equal(new Set(m2TemplateResults.map(({ sha256 }) => sha256)).size, 8);

const virtualSource = await readFile(asset('fixtures/m2/hr-onboarding.pdf'));
const virtualDate = localVirtualDate(new Date(2026, 10, 27, 0, 1));
const virtualFilenames = makeFilenames([{}, {}], `m11-${virtualFilenameToken('PADDED_ROW_001')}.pdf`, { localDate: virtualDate });
assert.deepEqual(virtualFilenames, ['m11-0001.pdf', 'm11-0002.pdf']);
for (const [index, serial] of ['0001', '0002'].entries()) {
  const rowNumber = index + 1;
  const inputs = {
    Name: resolveVirtualMapping({ column: 'PADDED_ROW_001', template: 'CERT-{{PADDED_ROW_001}}' }, rowNumber, virtualDate),
    'Employee ID': resolveVirtualColumn('PADDED_ROW_001', rowNumber, virtualDate),
    'Start Date': resolveVirtualColumn('TODAY_AR', rowNumber, virtualDate),
  };
  await passingCase(virtualSource, inputs, virtualFilenames[index]!, `M11 virtual serial ${serial} and Arabic-Indic date`, settings.minFontSize, {
    expected: { Name: `CERT-${serial}`, 'Employee ID': serial, 'Start Date': '٢٠٢٦-١١-٢٧' },
  });
}

const consent = await readFile(asset('fixtures/m3/clinic-consent-mixed.pdf'));
const roster3 = await readRoster(await readFile(asset('fixtures/m3/clinic-consent-roster.csv')), 'roster.csv');
const formulas = await readRoster(await readFile(asset('fixtures/m3/clinic-consent-formulas.xlsx')), 'formulas.xlsx');
assert.deepEqual(formulas.sheets[0]!.rows.map(({ warnings }) => warnings), [
  [{ column: 'Consent', source: { row: 2, column: 'C' }, code: 'excel-formula-warning', formulaHasCachedValue: true }],
  [{ column: 'Consent', source: { row: 3, column: 'C' }, code: 'excel-formula-warning', formulaHasCachedValue: false }],
]);
const [{ values: consentOn }, { values: consentOff }, { values: consentInvalid }] = roster3.sheets[0]!.rows as [typeof csv.rows[number], typeof csv.rows[number], typeof csv.rows[number]];
const mixedRows: PdfExportRow[] = [];
mixedRows.push(await passingCase(consent, consentOn, 'consent-on.pdf', 'M3 clinic consent: check both widgets', 8, { checkboxes: { Consent: 'Yes' } }));
const checkedSource = Buffer.from(mixedRows[0]!.pdfBytes);
mixedRows.push(await passingCase(checkedSource, consentOff, 'consent-off.pdf', 'M3 clinic consent: clear both widgets', 8, { checkboxes: { Consent: 'Off' } }));
const invalidConsent = await preflightRow(consent, consentInvalid, settings);
assert.deepEqual(invalidConsent.diagnostics, [{ field: 'Consent', code: 'invalid-checkbox-value', pageNumbers: [1] }]);
assert.equal(invalidConsent.pdfBytes, undefined);
assert.equal(inspectCustomFont(settings.fonts.arabic).family, 'Noto Naskh Arabic');
mixedRows.push(await passingCase(consent, { Name: 'سَلْمَى بِنْت يَاسِين' }, 'consent-custom.ttf.pdf',
  'M3 clinic consent: custom Noto Naskh Arabic TrueType', 8, { customFont: settings.fonts.arabic }));
const latinOnArabic = await preflightRow(consent, { Name: 'ليلى حسن' }, { ...settings, customFont: settings.fonts.latin });
assert.deepEqual(latinOnArabic.diagnostics, [{ field: 'Name', code: 'missing-glyphs', widgetIndex: 0, pageNumbers: [1] }]);
const cffPath = process.env.ARABIFORM_CUSTOM_CFF_FONT;
if (cffPath) {
  const customFont = await readFile(cffPath);
  assert.equal(customFont.subarray(0, 4).toString('ascii'), 'OTTO', 'CFF proof needs an actual CFF OpenType container');
  mixedRows.push(await passingCase(consent, { ID: 'Office 00109' }, 'consent-custom.otf.pdf',
    `M3 clinic consent: custom ${inspectCustomFont(customFont).family} OpenType CFF (SHA-256 ${createHash('sha256').update(customFont).digest('hex')})`, 8, { customFont }));
}
const mixedMerged = { pdf: 'consent-merged.pdf', rows: mixedRows.map(({ filename }) => filename) };
await writeFile(resolve(root, mixedMerged.pdf), await createMergedPdf(mixedRows));

const statusRoster = Buffer.from('Role,Code\r\nVIP,00123\r\nStandard,00007\r\n');
const statusSheet = (await readRoster(statusRoster, 'status.csv')).sheets[0]!;
const statusRules: ConditionalFieldRule[] = [
  { field: 'Name', column: 'Role', operator: 'equals', operand: 'VIP', action: { type: 'set-text', value: 'كِبَارُ الشَّخْصِيَّات / VIP {{Code}}' } },
  { field: 'Consent', column: 'Role', operator: 'equals', operand: 'VIP', action: { type: 'set-checkbox', checked: true } },
  { field: 'Name', column: 'Role', operator: 'not-equals', operand: 'VIP', action: { type: 'clear-field' } },
  { field: 'Verified', column: 'Role', operator: 'not-equals', operand: 'VIP', action: { type: 'clear-field' } },
];
const statusRun = createBatchProcessor();
const statusPreflight = await statusRun({ phase: 'preflight', input: {
  template: consent, roster: statusRoster, options: settings,
  rows: statusSheet.rows.map(() => ({ Name: 'Ordinary', Consent: 'false', Verified: 'true' })),
  conditional: { rules: statusRules, columns: statusSheet.headers, rows: statusSheet.rows.map(({ values }) => values) },
} }, () => {}) as BatchPreflightResult;
const statusExpected = [
  { values: { Name: 'كِبَارُ الشَّخْصِيَّات / VIP 00123', Consent: 'Yes', Verified: 'Yes' }, outcomes: [1, 2], filename: 'm22-conditional-vip.pdf',
    label: 'M22 conditional Arabic VIP banner and checked consent' },
  { values: { Name: '', Consent: 'Off', Verified: 'Off' }, outcomes: [3, 4], filename: 'm22-conditional-standard.pdf',
    label: 'M22 conditional text clear and unchecked verification' },
];
const statusSource = await snapshotSource(consent);
for (const [rowIndex, { values, outcomes, filename, label }] of statusExpected.entries()) {
  const { status, diagnostics, ruleApplied } = statusPreflight.rows[rowIndex]!;
  assert.equal(status, 'pass', `${label}: ${JSON.stringify(diagnostics)}`);
  assert.deepEqual(ruleApplied, outcomes.map((ruleIndex) => ({ ruleIndex, field: statusRules[ruleIndex - 1]!.field })));
  const bytes = await statusRun({ phase: 'preview', rowIndex }, () => {});
  assert(bytes instanceof Uint8Array);
  const checkboxes = { Consent: values.Consent, Verified: values.Verified };
  await compareRawPdf(consent, bytes, values, { checkboxes });
  await writeFile(resolve(root, filename), bytes);
  cases.push({ before: statusSource, after: filename, values, label, checkboxes, ruleApplied });
}

const [offerOld, offerNew, offerRoster, offerPreset, offerRename] = await Promise.all(
  ['2026-offer.pdf', '2027-offer.pdf', 'offer-roster.csv', 'offer-preset-v11.json', 'offer-rename-map.json']
    .map((name) => readFile(asset(`fixtures/m23/${name}`))),
) as [Buffer, Buffer, Buffer, Buffer, Buffer];
const offerDiff = await dispatchCli({
  mode: 'diff-template', old: offerOld, new: offerNew, presetJson: offerPreset.toString('utf8'), renameMapJson: offerRename.toString('utf8'),
});
assert.equal(offerDiff.exitCode, 2);
assert.deepEqual(offerDiff.report.appliedRenames, [{ field: 'FullName', target: 'EmployeeFullName' }]);
const migratedOfferPreset = offerDiff.artifacts.find(({ name }) => name === MIGRATED_PRESET_FILENAME)?.data;
assert(typeof migratedOfferPreset === 'string' && JSON.parse(migratedOfferPreset).version === 11);
const offerFiles = { template: '2027-offer.pdf', roster: 'offer-roster.csv', outDir: '.', date: '2027-01-08' };
const offerSources = {
  template: offerNew, roster: offerRoster, templateName: offerFiles.template, rosterName: offerFiles.roster,
  fonts: settings.fonts, date: offerFiles.date, presetJson: migratedOfferPreset,
};
const offerChecked = await dispatchCli({ mode: 'preflight', command: { mode: 'preflight', files: offerFiles }, sources: offerSources });
const offerFilled = await dispatchCli({ mode: 'fill', command: { mode: 'fill', files: offerFiles, strict: true, cover: false, qr: false },
  sources: offerSources });
assert.equal(offerChecked.exitCode, 0, JSON.stringify(offerChecked.report));
assert.equal(offerChecked.report.ready, 2);
assert.equal(offerFilled.exitCode, 0, JSON.stringify(offerFilled.report));
assert.equal(offerFilled.report.ready, 2);
const offerZip = offerFilled.artifacts.find(({ name }) => name === 'arabiform-editable.zip')?.data;
assert(offerZip instanceof Uint8Array);
const offerMembers = unzipSync(offerZip);
const offerExpected = [
  { EmployeeFullName: 'مُحَمَّد سَالِم ١٢', EmployeeCode: '00123', ReviewReference: 'HR-0001', Department: 'ENG' },
  { EmployeeFullName: 'سَلْمَى يَاسِين', EmployeeCode: '00007', ReviewReference: 'HR-0002', Department: 'OPS' },
];
const offerRules = [[{ field: 'EmployeeFullName', ruleIndex: 1 }, { field: 'Department', ruleIndex: 2 }], []];
assert.deepEqual((offerChecked.report.rows as { ruleApplied?: RuleApplication[] }[]).map(({ ruleApplied }) => ruleApplied), offerRules);
assert.deepEqual(Object.keys(offerMembers).sort(), ['00007.pdf', '00123.pdf']);
const offerBefore = await snapshotSource(offerNew);
for (const [index, values] of offerExpected.entries()) {
  const raw = offerMembers[`${values.EmployeeCode}.pdf`];
  assert(raw);
  const filename = `m23-migrated-offer-${values.EmployeeCode}.pdf`;
  const dropdowns = { Department: { label: index === 0 ? 'Engineering' : 'Operations' } };
  await compareRawPdf(offerNew, raw, values, { dropdowns });
  await writeFile(resolve(root, filename), raw);
  cases.push({ before: offerBefore, after: filename, values, dropdowns, migratedPreset: true,
    label: `M23 migrated v11 employment offer ${values.EmployeeCode}`, ruleApplied: offerRules[index] });
}

const m4 = await readFile(asset('fixtures/m4/multi-page-hr-choices.pdf'));
const m4Rows: PdfExportRow[] = [];
const arabicClinic = 'عِيَادَةُ الرِّيَاضِ';
const clinicOptions = [{ value: 'RIY', label: arabicClinic }, { value: 'JED', label: 'Jeddah Clinic' }];
const [m4Csv, m4Xlsx] = await Promise.all(['csv', 'xlsx'].map(async (ext) => {
  const filename = `multi-page-hr-choices.${ext}`;
  return (await readRoster(await readFile(asset(`fixtures/m4/${filename}`)), filename)).sheets[0]!;
}));
assert.deepEqual(m4Csv?.rows.map(({ values, warnings }) => ({ values, warnings })),
  m4Xlsx?.rows.map(({ values, warnings }) => ({ values, warnings })));
const [correction, exportMatch, labelMatch] = m4Csv!.rows.map(({ values }) => values);
assert(correction && exportMatch && labelMatch);
const clinicInvalid = await preflightRow(m4, correction, settings);
assert.deepEqual(clinicInvalid.pageNumbers, [2]);
assert.deepEqual(clinicInvalid.diagnostics, [{ field: 'Clinic', code: 'invalid-choice', choices: clinicOptions, pageNumbers: [2] }]);
assert.equal(clinicInvalid.pdfBytes, undefined);

const contactOn = { state: '0', widgets: ['0', 'Off'] };
const contactOff = { state: '1', widgets: ['Off', '1'] };
m4Rows.push(await passingCase(m4, { ...correction, Clinic: arabicClinic }, 'clinic-choice-arabic.pdf',
  'M4 corrected Arabic display label, activated checkbox and radio', 8, {
    expected: { ...correction, Clinic: 'RIY' }, checkboxes: { Acknowledged: 'Yes' },
    dropdowns: { Clinic: { label: arabicClinic } }, radios: { Contact: contactOn },
  }));
m4Rows.push(await passingCase(m4, exportMatch, 'clinic-choice-export.pdf', 'M4 exact export match and custom Arabic face', 8, {
  customFont: settings.fonts.arabic,
  checkboxes: { Acknowledged: 'Off' }, dropdowns: { Clinic: { label: arabicClinic } }, radios: { Contact: contactOff },
}));
m4Rows.push(await passingCase(m4, labelMatch, 'clinic-choice-latin.pdf', 'M4 Latin label and trimmed radio export', 8, {
  expected: { ...labelMatch, Clinic: 'JED' }, checkboxes: { Acknowledged: 'Yes' },
  dropdowns: { Clinic: { label: 'Jeddah Clinic' } }, radios: { Contact: contactOn },
}));

const duplicates = await PDFDocument.load(m4, { updateMetadata: false });
const duplicateDropdown = duplicates.getForm().getDropdown('Clinic').acroField.dict;
duplicateDropdown.lookup(key('Opt'), PDFArray).lookup(1, PDFArray).set(0, PDFString.of('RIY'));
duplicateDropdown.set(key('V'), PDFString.of('RIY'));
duplicateDropdown.set(key('I'), duplicates.context.obj([1]));
const duplicateBytes = Buffer.from(await duplicates.save({ updateFieldAppearances: false }));
const ambiguous = await preflightRow(duplicateBytes, exportMatch, settings);
assert.equal(ambiguous.diagnostics[0]?.code, 'invalid-choice');
assert.equal(ambiguous.pdfBytes, undefined);
m4Rows.push(await passingCase(duplicateBytes, { ...exportMatch, Clinic: arabicClinic }, 'clinic-choice-index.pdf',
  'M4 duplicate exports, selected by unique label with updated index', 8, {
    expected: exportMatch, checkboxes: { Acknowledged: 'Off' },
    dropdowns: { Clinic: { label: arabicClinic, index: 0 } }, radios: { Contact: contactOff },
  }));

const m4Merged = { pdf: 'choices-merged.pdf', rows: m4Rows.map(({ filename }) => filename) };
await writeFile(resolve(root, m4Merged.pdf), await createMergedPdf(m4Rows));

const coverSource = await PDFDocument.create();
const coverSourcePage = coverSource.addPage([180, 140]);
const coverSourceField = coverSource.getForm().createTextField('ID');
coverSourceField.addToPage(coverSourcePage, { x: 20, y: 60, width: 120, height: 20 });
const coverSourceBytes = Buffer.from(await coverSource.save());
const singlePageCoverRow = await passingCase(coverSourceBytes, { ID: 'بَنِي يَمَن 00123' },
  'cover-index-source.pdf', 'M6 compact one-page filled form for covered merge parity');
const longFilename = `00123-${'يَاسِين'.repeat(10)}-${'W'.repeat(50)}.pdf`;
const templateName = 'نَمُوذَج HR (00123).pdf';
const coveredMerged = [];
for (const locale of ['en', 'ar'] as const) {
  const en = locale === 'en';
  const sources = en ? [m4Rows[0]!, singlePageCoverRow] : Array.from({ length: 25 }, (_, index) => (
    index === 0 ? m4Rows[1]! : index === 24 ? m4Rows[2]! : singlePageCoverRow
  ));
  const filenames = sources.map((_, index) => en ? [longFilename, 'Layla 00007.pdf'][index]! : `${index + 1}-${longFilename}`);
  const rows = sources.map(({ pdfBytes }, index) => ({ pdfBytes, filename: filenames[index]! }));
  const rowNumbers = rows.map((_, index) => index + 2);
  const fontOptions = { ...settings, minFontSize: 7.25, preferredFont: 'latin' as const,
    ...(en ? {} : { customFont: settings.fonts.latin }) };
  const coverPages = en ? 1 : 2;
  const spec = {
    pdf: `m6-covered-${locale}.pdf`, plainPdf: `m6-plain-${locale}.pdf`,
    rows: sources.map(({ filename }) => filename), coverPages,
    expectedText: {
      title: en ? 'ArabiForm · Batch Print Manifest' : 'ArabiForm · سجل طباعة الدفعة',
      headings: en ? ['#', 'Row', 'Filename', 'Pages'] : ['#', 'الصف', 'اسم الملف', 'الصفحات'],
      details: en ? ['Export date', '2026-11-27', 'Template', templateName,
        'Ready: 2   ·   Flagged: 1   ·   Skipped: 1', 'Min font size: 7.25 pt   ·   Font mode: Latin']
        : ['تاريخ التصدير', '2026-11-27', 'القالب', templateName,
          'جاهز: 25   ·   يحتاج إلى مراجعة: 1   ·   تم تخطيه: 1', 'الحد الأدنى لحجم الخط: 7.25 نقطة   ·   وضع الخط: مخصص'],
      filenames, rowNumbers, wrappedFilenames: filenames.filter((name) => name.includes(longFilename)),
    },
  };
  const plain = await createMergedPdf(rows);
  const covered = await createMergedPdf(rows, undefined, {
    locale, templateName, exportedAt: new Date(2026, 10, 27, 23, 59),
    preflight: fontOptions, rowNumbers, flagged: 1, skipped: 1,
  });
  const plainDoc = await PDFDocument.load(plain);
  const coveredDoc = await PDFDocument.load(covered);
  assert.equal(coveredDoc.getPageCount(), plainDoc.getPageCount() + coverPages);
  assert(!coveredDoc.catalog.has(key('AcroForm')));
  for (const page of coveredDoc.getPages().slice(0, coverPages)) {
    const resources = page.node.Resources()!.lookup(key('Font'), PDFDict);
    for (const [name, bytes] of [['ArabiFormCoverArabic', settings.fonts.arabic], ['ArabiFormCoverLatin', settings.fonts.latin]] as const) {
      const descriptor = resources.lookup(key(name), PDFDict).lookup(key('DescendantFonts'), PDFArray)
        .lookup(0, PDFDict).lookup(key('FontDescriptor'), PDFDict);
      const file = descriptor.lookup(key('FontFile2'));
      assert(file instanceof PDFRawStream);
      assert.deepEqual(Buffer.from(decodePDFRawStream(file).decode()), bytes);
    }
  }
  await writeFile(resolve(root, spec.pdf), covered);
  await writeFile(resolve(root, spec.plainPdf), plain);
  coveredMerged.push(spec);
}

const custodyRoster = Buffer.from('\uFEFFID\r\nبَنِي يَمَن 00123\r\n', 'utf8');
const custodyRows = (await readRoster(custodyRoster, 'roster.csv')).sheets[0]!.rows.map(({ values }) => values);
const custodyBatch = createBatchProcessor();
const ignoreProgress = () => {};
await custodyBatch({ phase: 'preflight', input: { template: coverSourceBytes, roster: custodyRoster, rows: custodyRows, options: settings } }, ignoreProgress);
const custodyName = 'نَمُوذَج 00123.pdf';
const custodyFilenames = ['00123-سَالِم.pdf'];
const custodyPlainPdf = 'm9-custody-plain.pdf';
const templatePrefix = createHash('sha256').update(coverSourceBytes).digest('hex').slice(0, 12);
const rosterPrefix = createHash('sha256').update(custodyRoster).digest('hex').slice(0, 12);
const plain = await custodyBatch({ phase: 'merged' }, ignoreProgress);
assert(plain && 'mergedPdfSha256' in plain);
await writeFile(resolve(root, custodyPlainPdf), plain.bytes);
for (const locale of ['en', 'ar'] as const) {
  const now = new Date();
  const rendered = await custodyBatch({ phase: 'merged', coverSheet: { locale, templateName: custodyName, filenames: custodyFilenames, includeCustody: true } }, ignoreProgress);
  assert(rendered && 'mergedPdfSha256' in rendered);
  assert.equal(rendered.mergedPdfSha256, createHash('sha256').update(rendered.bytes).digest('hex'));
  const en = locale === 'en';
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const pdf = `m9-custody-covered-${locale}.pdf`;
  const spec = {
    pdf, plainPdf: custodyPlainPdf, rows: [singlePageCoverRow.filename], coverPages: 1,
    expectedText: {
      title: en ? 'ArabiForm · Batch Print Manifest' : 'ArabiForm · سجل طباعة الدفعة',
      headings: en ? ['#', 'Row', 'Filename', 'Pages'] : ['#', 'الصف', 'اسم الملف', 'الصفحات'],
      details: en ? ['Export date', date, 'Template', custodyName,
        'Ready: 1   ·   Flagged: 0   ·   Skipped: 0', 'Min font size: 8 pt   ·   Font mode: Auto']
        : ['تاريخ التصدير', date, 'القالب', custodyName,
          'جاهز: 1   ·   يحتاج إلى مراجعة: 0   ·   تم تخطيه: 0', 'الحد الأدنى لحجم الخط: 8 نقطة   ·   وضع الخط: تلقائي'],
      filenames: custodyFilenames, rowNumbers: [1], wrappedFilenames: [],
      footer: `Template SHA-256 ${templatePrefix}   ·   Roster SHA-256 ${rosterPrefix}`,
    },
  };
  await writeFile(resolve(root, pdf), rendered.bytes);
  coveredMerged.push(spec);
}

coverSourceField.addToPage(coverSource.addPage([200, 160]), { x: 30, y: 70, width: 120, height: 20 });
const subsetTemplate = Buffer.from(await coverSource.save());
const subsetIds = ['بَنِي يَمَن 00123', '00007'];
const subsetReferences = await Promise.all(subsetIds.map((ID, index) => passingCase(subsetTemplate, { ID },
  `m10-subset-source-${index + 1}.pdf`, `M10 subset: two-page editable form reference ${index + 1}`)));
const subsetRoster = Buffer.from(['ID', ...Array.from({ length: 52 }, (_, index) =>
  index === 2 || index === 51 ? 'W'.repeat(200) : subsetIds[index % 3 === 0 ? 1 : 0]!)].join('\r\n'));
const subsetInputs = (await readRoster(subsetRoster, 'roster.csv')).sheets[0]!.rows.map(({ values }) => values);
const subsetFiles = makeFilenames(subsetInputs, longFilename);
const subsetBatch = createBatchProcessor();
const subsetChecked = await subsetBatch({ phase: 'preflight', input: {
  template: subsetTemplate, roster: subsetRoster, rows: subsetInputs, options: settings,
} }, ignoreProgress);
assert(subsetChecked && 'rows' in subsetChecked);
assert.deepEqual(subsetChecked.rows.flatMap(({ status }, index) => status === 'flagged' ? [index + 1] : []), [3, 52]);
const subsetRowNumbers = Array.from({ length: 25 }, (_, index) => 2 * (index + 1));
const subsetNames = subsetRowNumbers.map((number) => subsetFiles[number - 1]!);
const subsetRows = subsetRowNumbers.map((number) => subsetReferences[(number - 1) % 3 === 0 ? 1 : 0]!);
const subsetCover = 'm10-subset-covered.pdf';
const subsetPlain = 'm10-subset-reference-plain.pdf';
const subsetDate = new Date();
const subsetRendered = await subsetBatch({ phase: 'merged', rowSelection: [52, ...subsetRowNumbers.toReversed(), 2],
  coverSheet: { locale: 'en', templateName, filenames: subsetFiles, includeCustody: true } }, ignoreProgress);
assert(subsetRendered && 'mergedPdfSha256' in subsetRendered);
assert.equal(subsetRendered.mergedPdfSha256, createHash('sha256').update(subsetRendered.bytes).digest('hex'));
assert.equal((await PDFDocument.load(subsetRendered.bytes)).getPageCount(), 52);
await writeFile(resolve(root, subsetCover), subsetRendered.bytes);
await writeFile(resolve(root, subsetPlain), await createMergedPdf(subsetRows));
const subsetTemplatePrefix = createHash('sha256').update(subsetTemplate).digest('hex').slice(0, 12);
const subsetRosterPrefix = createHash('sha256').update(subsetRoster).digest('hex').slice(0, 12);
coveredMerged.push({
  pdf: subsetCover, plainPdf: subsetPlain, rows: subsetRows.map(({ filename }) => filename), coverPages: 2,
  expectedText: {
    title: 'ArabiForm · Batch Print Manifest', headings: ['#', 'Row', 'Filename', 'Pages'],
    details: ['Export date', `${subsetDate.getFullYear()}-${String(subsetDate.getMonth() + 1).padStart(2, '0')}-${String(subsetDate.getDate()).padStart(2, '0')}`,
      'Template', templateName, 'Ready: 25   ·   Flagged: 2   ·   Skipped: 27', 'Min font size: 8 pt   ·   Font mode: Auto'],
    filenames: subsetNames, rowNumbers: subsetRowNumbers, wrappedFilenames: subsetNames,
    footer: `Template SHA-256 ${subsetTemplatePrefix}   ·   Roster SHA-256 ${subsetRosterPrefix}`,
  },
});

const choiceZip = { editable: 'choices-editable.zip', flattened: 'choices-flattened.zip', rows: m4Merged.rows };
const editableZip = createZip(m4Rows);
const flattenedZip = await createFlattenedZip(m4Rows);
const editableMembers = unzipSync(editableZip);
const flattenedMembers = unzipSync(flattenedZip);
assert.deepEqual(Object.keys(editableMembers), choiceZip.rows);
assert.deepEqual(Object.keys(flattenedMembers), choiceZip.rows);
for (const { filename, pdfBytes } of m4Rows) {
  assert.deepEqual(Buffer.from(editableMembers[filename]!), Buffer.from(pdfBytes));
  const flat = await PDFDocument.load(flattenedMembers[filename]!);
  assert.equal(flat.getPageCount(), 2);
  assert(!flat.catalog.has(key('AcroForm')));
  assert(flat.context.enumerateIndirectObjects().every(([, object]) => !(object instanceof PDFDict) || object.lookup(key('Subtype')) !== key('Widget')));
}
await writeFile(resolve(root, choiceZip.editable), editableZip);
await writeFile(resolve(root, choiceZip.flattened), flattenedZip);

const stampSource = await PDFDocument.create();
const portrait = stampSource.addPage([400, 520]);
portrait.setCropBox(24, 35, 350, 445);
const landscape = stampSource.addPage([320, 480]);
landscape.setCropBox(32, 38, 270, 397);
landscape.setRotation(degrees(90));
const stampName = stampSource.getForm().createTextField('Name');
stampName.addToPage(portrait, { x: 100, y: 232, width: 190, height: 26 });
stampName.addToPage(landscape, { x: 68, y: 213, width: 175, height: 26 });
const stampSentinel = stampSource.getForm().createTextField('Sentinel');
stampSentinel.addToPage(portrait, { x: 90, y: 90, width: 130, height: 23 });
stampSentinel.setText('KEEP 00109');
const stampRow = await passingCase(Buffer.from(await stampSource.save()), { Name: 'سَلْمَى 00123' },
  'm8-stamp-source.pdf', 'M8 watermark source, two CropBoxes with a repeated name');
const watermarkProofs = [];
const plainPdf = 'm8-stamp-plain.pdf';
await writeFile(resolve(root, plainPdf), await createMergedPdf([stampRow]));
for (const [kind, label, text, angle, opacity] of [
  ['draft', 'English DRAFT', 'DRAFT', 45, 0.14],
  ['draft-ar', 'Arabic draft', 'مسودة', -45, 0.22],
] as const) {
  const pdf = 'm8-watermark-' + kind + '.pdf';
  const zip = 'm8-watermark-' + kind + '.zip';
  const watermark = { settings: { kind, angle, opacity }, fonts: settings.fonts };
  const output = await createMergedPdf([stampRow], undefined, undefined, watermark);
  const flat = await createFlattenedZip([stampRow], undefined, watermark);
  for (const bytes of [output, unzipSync(flat)[stampRow.filename]!]) {
    const doc = await PDFDocument.load(bytes);
    assert.equal(doc.getPageCount(), 2);
    assert(!doc.catalog.has(key('AcroForm')));
    const family = kind === 'draft-ar' ? 'arabic' : 'latin';
    for (const page of doc.getPages()) {
      const resources = page.node.Resources()!.lookup(key('Font'), PDFDict);
      const name = resources.keys().find((name) => name.decodeText().startsWith('ArabiFormWatermark'));
      assert(name, 'stamp font is embedded');
      const descriptor = resources.lookup(name, PDFDict).lookup(key('DescendantFonts'), PDFArray)
        .lookup(0, PDFDict).lookup(key('FontDescriptor'), PDFDict);
      const file = descriptor.lookup(key('FontFile2'));
      assert(file instanceof PDFRawStream, 'stamp uses a local TrueType face');
      assert.deepEqual(Buffer.from(decodePDFRawStream(file).decode()), settings.fonts[family]);
    }
  }
  await writeFile(resolve(root, pdf), output);
  await writeFile(resolve(root, zip), flat);
  watermarkProofs.push({ pdf, plainPdf, zip, member: stampRow.filename, label, text, angle, opacity });
}

const bilingualSources = Array.from({ length: 30 }, (_, index) => index === 0 ? m4Rows[0]! : singlePageCoverRow);
const bilingualRows = bilingualSources.map(({ pdfBytes }, index) => ({ pdfBytes, filename: `${index + 1}-${longFilename}` }));
const bilingualRowNumbers = bilingualRows.map((_, index) => 2 * index + 1);
const bilingualTemplateName = `توريد ${'Workshop-'.repeat(8)}00123.pdf`;
const bilingualSpec = {
  pdf: 'm12-bilingual-covered.pdf', plainPdf: 'm12-bilingual-plain.pdf', coverPages: 3,
  rows: bilingualSources.map(({ filename }) => filename),
  expectedText: {
    titles: ['ArabiForm · Batch Print Manifest', 'ArabiForm · سجل طباعة الدفعة'],
    headings: ['#', 'Row', 'Filename', 'Pages', 'الصف', 'اسم الملف', 'الصفحات'],
    details: ['Export date', '2026-11-27', 'Template', bilingualTemplateName,
      'Ready: 30   ·   Flagged: 3   ·   Skipped: 7', 'Min font size: 7.25 pt   ·   Font mode: Latin',
      'تاريخ التصدير', '2026-11-27', 'القالب', bilingualTemplateName,
      'جاهز: 30   ·   يحتاج إلى مراجعة: 3   ·   تم تخطيه: 7', 'الحد الأدنى لحجم الخط: 7.25 نقطة   ·   وضع الخط: لاتيني'],
    filenames: bilingualRows.map(({ filename }) => filename), rowNumbers: bilingualRowNumbers,
    wrappedFilenames: bilingualRows.map(({ filename }) => filename),
  },
};
const bilingualCover = await createMergedPdf(bilingualRows, undefined, {
  locale: 'bilingual', templateName: bilingualTemplateName, exportedAt: new Date(2026, 10, 27, 23, 59),
  preflight: { ...settings, minFontSize: 7.25, preferredFont: 'latin' }, rowNumbers: bilingualRowNumbers, flagged: 3, skipped: 7,
});
const bilingualPlain = await createMergedPdf(bilingualRows);
assert.equal((await PDFDocument.load(bilingualCover)).getPageCount(), (await PDFDocument.load(bilingualPlain)).getPageCount() + bilingualSpec.coverPages);
for (const page of (await PDFDocument.load(bilingualCover)).getPages().slice(0, bilingualSpec.coverPages)) {
  for (const [name, local] of [['ArabiFormCoverArabic', settings.fonts.arabic], ['ArabiFormCoverLatin', settings.fonts.latin]] as const) {
    const file = page.node.Resources()!.lookup(key('Font'), PDFDict).lookup(key(name), PDFDict).lookup(key('DescendantFonts'), PDFArray)
      .lookup(0, PDFDict).lookup(key('FontDescriptor'), PDFDict).lookup(key('FontFile2'));
    assert(file instanceof PDFRawStream);
    assert.deepEqual(Buffer.from(decodePDFRawStream(file).decode()), local);
  }
}
await writeFile(resolve(root, bilingualSpec.pdf), bilingualCover);
await writeFile(resolve(root, bilingualSpec.plainPdf), bilingualPlain);
coveredMerged.push(bilingualSpec);

const qrTemplate = await PDFDocument.create();
const qrField = qrTemplate.getForm().createTextField('ID');
for (const [index, rotation] of [0, 90, 180, 270].entries()) {
  const page = qrTemplate.addPage([220, 190]);
  page.setMediaBox(-19, -13, 220, 190);
  page.setCropBox(index === 3 ? -28 : 2, 8, 198, 151);
  page.setRotation(degrees(rotation));
  if (index === 1) page.node.set(key('UserUnit'), qrTemplate.context.register(qrTemplate.context.obj(2)));
  if (index === 2) page.node.set(key('UserUnit'), qrTemplate.context.obj(1.5));
  page.drawRectangle({ x: -19, y: -13, width: 220, height: 190, color: rgb(0.85, 0.9, 0.96) });
  qrField.addToPage(page, { x: 65, y: 78, width: 46, height: 20 });
}
const qrTemplateBytes = Buffer.from(await qrTemplate.save());
const qrRowA = await passingCase(qrTemplateBytes, { ID: '00123' }, 'm12-qr-ascii.pdf', 'M12 QR source: four CropBoxes and rotations');
const qrRowB = await passingCase(qrTemplateBytes, { ID: '00007' }, 'm12-qr-arabic.pdf', 'M12 QR source: second row with independent UTF-8 stamp');
const qrProofs = [];
for (const [corner, sizePt, payload] of [
  ['bottom-right', 72, resolveQrPayload('CERT-{{ID}}', { ID: '00123' }, 1, '2026-11-27')],
  ['top-left', 36, resolveQrPayload('{{ID}}', { ID: 'ل'.repeat(52) + 'A' }, 2, '2026-11-27')],
] as const) {
  const row = corner === 'bottom-right' ? qrRowA : qrRowB;
  const symbol = encodeQr(payload);
  proveQrMatrix(symbol, payload);
  const qrStamp: QrPrintRequest = { placement: corner, sizePt, payloads: [payload] };
  const watermark = { settings: { kind: 'draft-ar', opacity: 0.22, angle: 45 } as const, fonts: settings.fonts };
  const pdf = `m12-qr-${corner}-covered.pdf`;
  const plainPdf = `m12-qr-${corner}-plain.pdf`;
  const zip = `m12-qr-${corner}.zip`;
  const cover = { locale: 'bilingual', templateName: bilingualTemplateName, exportedAt: new Date(2026, 10, 27),
    preflight: settings, rowNumbers: [corner === 'bottom-right' ? 1 : 2], flagged: 0, skipped: 0 } as const;
  await writeFile(resolve(root, pdf), await createMergedPdf([row], undefined, cover, watermark, qrStamp));
  await writeFile(resolve(root, plainPdf), await createMergedPdf([row], undefined, cover, watermark));
  await writeFile(resolve(root, zip), await createFlattenedZip([row], undefined, watermark, qrStamp));
  qrProofs.push({ pdf, plainPdf, zip, member: row.filename, coverPages: 1, corner, sizePt, modules: symbol.modules });
}

const impositionWorkbook = inspectRosterWorkbook(await readFile(asset('fixtures/m13/multi-sheet-roster.xlsx')));
assert.deepEqual(impositionWorkbook.sheetNames, ['Summary', 'Roster_AR']);
assert.equal(impositionWorkbook.readSheet().name, 'Summary');
const impositionRoster = impositionWorkbook.readSheet('Roster_AR').rows.map(({ values }) => values);
assert.deepEqual(impositionRoster.map(({ ID }) => ID), ['00123', '00007', '00042']);
const impositionProofs = [];
for (const [kind, rotation] of [['portrait', 0], ['rotated-landscape', 90]] as const) {
  const template = await PDFDocument.create();
  const source = template.addPage([305, 410]);
  source.setRotation(degrees(rotation));
  source.setMediaBox(-18, -8, 305, 410);
  if (rotation) {
    source.setCropBox(-27, 14, 260, 354);
    source.node.set(key('UserUnit'), template.context.register(template.context.obj(1.5)));
  } else {
    source.setCropBox(12, 10, 270, 355);
  }
  source.drawRectangle({ x: 5, y: 27, width: 30, height: 15, color: rgb(0.72, 0.21, 0.18) });
  source.drawRectangle({ x: 47, y: 287, width: 103, height: 6, color: rgb(0.03, 0.25, 0.39) });
  const form = template.getForm();
  form.createTextField('Name').addToPage(source, { x: 48, y: 185, width: 133, height: 24 });
  form.createTextField('ID').addToPage(source, { x: 48, y: 142, width: 80, height: 21 });
  const sourceBytes = Buffer.from(await template.save());
  const rows = [];
  for (const [index, values] of impositionRoster.entries()) {
    rows.push(await passingCase(sourceBytes, { Name: values.Name!, ID: values.ID! }, `m13-${kind}-source-${index + 1}.pdf`,
      `M13 ${kind}, record ${index + 1}`));
  }
  const payloads = impositionRoster.map(({ ID, Name }) => `BADGE-${ID} ${Name}`);
  const modules = payloads.map((payload) => {
    const symbol = encodeQr(payload);
    proveQrMatrix(symbol, payload);
    return symbol.modules;
  });
  const corner = 'bottom-right';
  const sizePt = 54;
  const watermark = { settings: { kind: 'draft-ar', opacity: 0.22, angle: -45 } as const, fonts: settings.fonts };
  const qrStamp: QrPrintRequest = { placement: corner, sizePt, payloads };
  const cover = { locale: 'bilingual', templateName: `Visitor badge ${kind}.pdf`, exportedAt: new Date(2026, 10, 27),
    preflight: settings, rowNumbers: [1, 2, 3], flagged: 0, skipped: 0 } as const;
  const spec = { pdf: `m13-${kind}-imposed.pdf`, referencePdf: `m13-${kind}-record-reference.pdf`,
    coverPages: 1, filenames: rows.map(({ filename }) => filename), rowNumbers: cover.rowNumbers, corner, sizePt, modules, payloads };
  const imposed = await createMergedPdf(rows, undefined, cover, watermark, qrStamp, '2-up');
  const reference = await createMergedPdf(rows, undefined, cover, watermark, qrStamp);
  const imposedDoc = await PDFDocument.load(imposed);
  assert.equal(imposedDoc.getPageCount(), 3);
  assert.equal((await PDFDocument.load(reference)).getPageCount(), 4);
  assert(!imposedDoc.catalog.has(key('AcroForm')));
  await writeFile(resolve(root, spec.pdf), imposed);
  await writeFile(resolve(root, spec.referencePdf), reference);
  impositionProofs.push(spec);
}

for (const [rotation, mode] of [[0, 'auto'], [90, 'rtl'], [180, 'ltr'], [270, 'center']] as const) {
  const flat = await PDFDocument.create({ updateMetadata: false });
  const page = flat.addPage([420, 330]);
  page.setCropBox(23.25, 18.75, 370, 288);
  page.setRotation(degrees(rotation));
  page.drawRectangle({ x: 36, y: 35, width: 330, height: 253, borderWidth: 1, borderColor: rgb(0.12, 0.25, 0.42) });
  page.drawRectangle({ x: 50, y: 251, width: 100, height: 8, color: rgb(0.07, 0.21, 0.37) });
  page.drawRectangle({ x: 58, y: 116, width: 285, height: 86, color: rgb(0.94, 0.96, 0.99) });
  const original = await flat.save();
  const source = await inspectFlatPdf(original);
  const rects = { Name: [0.16, 0.32, 0.63, 0.14], Verified: [0.18, 0.52, 0.075, 0.08] } as const;
  const fields = [
    { name: 'Name', kind: 'text', pageIndex: 0, rectPdf: displayToSource(rects.Name, source.pages[0]!),
      alignment: mode, multiline: true, maxLen: 55, fontSize: 16 },
    { name: 'Verified', kind: 'checkbox', pageIndex: 0, rectPdf: displayToSource(rects.Verified, source.pages[0]!) },
  ] satisfies FieldDraftSpec[];
  const layout = await saveFieldLayout(source, fields);
  assert.deepEqual(await loadFieldLayout(layout, source), fields);
  const bytes = Buffer.from(await authorFlatPdf(original, fields));
  const inspected = await inspectTemplate(bytes);
  assert.deepEqual(inspected.fields.map(({ name, kind, value }) => [name, kind, value]), [['Name', 'text', ''], ['Verified', 'checkbox', 'Off']]);
  assert.equal(inspected.fields[0]?.maxLength, 55);
  assert.equal(inspected.fields[0]?.defaultFontSize, 16);
  for (const [index, field] of inspected.fields.entries()) {
    const { x, y, width, height, rotation: widgetRotation } = field.widgets[0]!;
    assert.equal(widgetRotation, rotation);
    for (const [axis, value] of [x, y, width, height].entries()) assert(Math.abs(value - fields[index]!.rectPdf[axis]!) < 1e-8);
  }
  const designer = { source: await snapshotSource(original), rotation, rects };
  const values = { Name: 'مُحَمَّد عَبْدُ ٱللَّٰه 00123', Verified: 'نعم' };
  const options = { designer, alignments: { Name: { mode, anchor: mode === 'auto' ? 'rtl' as const : mode } },
    checkboxes: { Verified: 'Yes' }, expected: { Name: values.Name, Verified: 'Yes' } };
  const row = await passingCase(bytes, values, `m15-designer-${rotation}.pdf`, `M15 authored flat, rotation ${rotation}`, settings.minFontSize, options);
  const readback = await extractBatch([{ filename: row.filename, bytes: row.pdfBytes }]);
  assert.deepEqual({ ...readback.rows[0]?.fields }, {
    Name: { kind: 'text', value: values.Name },
    Verified: { kind: 'checkbox', value: 'checked', nativeValue: 'Yes' },
  });
  if (rotation !== 90) continue;
  const custom = 'سَلْمَى بِنْت يَاسِين';
  const second = await passingCase(bytes, { Name: custom, Verified: 'لا' }, 'm15-designer-custom.pdf',
    'M15 authored rotated, local custom Arabic face', settings.minFontSize, {
      ...options, checkboxes: { Verified: 'Off' }, expected: { Name: custom, Verified: 'Off' }, customFont: settings.fonts.arabic,
    });
  const payloads = ['CERT-00123', 'شهادة 00007'];
  const modules = payloads.map((payload) => {
    const symbol = encodeQr(payload);
    proveQrMatrix(symbol, payload);
    return symbol.modules;
  });
  const corner = 'bottom-right';
  const sizePt = 36;
  const qrStamp: QrPrintRequest = { placement: corner, sizePt, payloads };
  const watermark = { settings: { kind: 'draft-ar', opacity: 0.22, angle: -45 } as const, fonts: settings.fonts };
  const rows = [row, second];
  const spec = { pdf: 'm15-designer-imposed.pdf', referencePdf: 'm15-designer-qr-reference.pdf',
    coverPages: 0, filenames: rows.map(({ filename }) => filename), rowNumbers: [1, 2], corner, sizePt, modules, payloads };
  await writeFile(resolve(root, spec.pdf), await createMergedPdf(rows, undefined, undefined, watermark, qrStamp, '2-up'));
  await writeFile(resolve(root, spec.referencePdf), await createMergedPdf(rows, undefined, undefined, watermark, qrStamp));
  impositionProofs.push(spec);
}

for (const rotation of [0, 90, 180, 270]) {
  const flat = await PDFDocument.create({ updateMetadata: false });
  const page = flat.addPage([430, 385]);
  page.setCropBox(22.25, 18.75, 360, 330);
  page.setRotation(degrees(rotation));
  page.drawRectangle({ x: 34, y: 28, width: 310, height: 302, borderWidth: 1.5, borderColor: rgb(0.12, 0.25, 0.42) });
  page.drawRectangle({ x: 64, y: 308, width: 94, height: 8, color: rgb(0.07, 0.21, 0.37) });
  const original = await flat.save();
  const meta = await inspectFlatPdf(original);
  const rects = {
    Clinic: [0.20, 0.32, 0.58, 0.12],
    Contact: [[0.24, 0.53, 0.07, 0.09], [0.54, 0.53, 0.07, 0.09]],
  } as const;
  const dropdowns = ['مُسْتَوْصَف الرِّيَاض 00123', 'Jeddah Clinic 00007'];
  const radios = ['بَرِيد', 'CALL'];
  const fields: FieldDraftSpec[] = [
    { name: 'Clinic', kind: 'dropdown', pageIndex: 0, options: dropdowns, rectPdf: displayToSource(rects.Clinic, meta.pages[0]!) },
    ...rects.Contact.map((rect, index): FieldDraftSpec => ({
      name: 'Contact', kind: 'radio', pageIndex: 0, exportValue: radios[index]!, rectPdf: displayToSource(rect, meta.pages[0]!),
    })),
  ];
  const restored = await loadFieldLayout(await saveFieldLayout(meta, fields), meta);
  const template = Buffer.from(await authorFlatPdf(original, restored));
  const inspected = await inspectTemplate(template);
  assert.deepEqual(inspected.fields.map(({ kind, choices }) => ({ kind, choices })), [
    { kind: 'dropdown', choices: dropdowns.map((value) => ({ value, label: value })) },
    { kind: 'radio', choices: radios.map((value) => ({ value, label: value })) },
  ]);
  const designer = { source: await snapshotSource(original), rotation, rects };
  const passed: PdfExportRow[] = [];
  for (const [index, locale] of ['ar', 'en'].entries()) {
    const values = { Clinic: dropdowns[index]!, Contact: radios[index]! };
    const row = await passingCase(template, values, `m16-designer-${rotation}-${locale}.pdf`,
      `M16 dropdown and radio, rotation ${rotation}, ${locale}`, settings.minFontSize, {
        designer, dropdowns: { Clinic: { label: values.Clinic } },
        radios: { Contact: { state: String(index), widgets: index === 0 ? ['0', 'Off'] : ['Off', '1'] } },
      });
    const readback = await extractBatch([{ filename: row.filename, bytes: row.pdfBytes }]);
    assert.deepEqual({ ...readback.rows[0]?.fields }, {
      Clinic: { kind: 'dropdown', value: values.Clinic },
      Contact: { kind: 'radio', value: values.Contact, nativeValue: String(index) },
    });
    passed.push(row);
  }
  if (rotation !== 90) continue;
  const rows = ['الرياض', 'Jeddah', '', 'الرياض', 'Jeddah', 'الرياض'].map((Branch, index) => ({
    Branch, Clinic: dropdowns[index % 2]!, Contact: radios[index % 2]!, ID: String(index + 1).padStart(5, '0'),
  }));
  const grouping = planGroupedOutput(rows, 'Branch', '{{ID}}.pdf');
  const rowSelection = [6, 4, 5, 2, 1];
  const payloads = rows.map(({ Clinic, ID }) => `${ID} ${Clinic}`);
  const corner = 'bottom-right', sizePt = 48;
  const qrStamp: QrPrintRequest = { placement: corner, sizePt, payloads };
  const watermark = { kind: 'draft-ar', opacity: 0.22, angle: -45 } as const;
  const roster = new TextEncoder().encode(JSON.stringify(rows));
  const worker = createBatchProcessor();
  await worker({ phase: 'preflight', input: { template, roster, rows: rows.map(({ Clinic, Contact }) => ({ Clinic, Contact })), options: settings } }, () => {});
  const coverSheet = { locale: 'en', coverLanguage: 'bilingual', templateName: 'Clinic.pdf', filenames: makeFilenames(rows, '{{ID}}.pdf') } as const;
  const split = await worker({ phase: 'split', grouping, rowSelection, coverSheet, watermark, qrStamp, imposition: '2-up' }, () => {});
  assert(split && 'groups' in split);
  const members = unzipSync(split.bytes);
  const receipt = JSON.parse(new TextDecoder().decode(members[SPLIT_CUSTODY_PATH]));
  assert.equal(receipt.templateSha256, createHash('sha256').update(template).digest('hex'));
  assert.equal(receipt.rosterSha256, createHash('sha256').update(roster).digest('hex'));
  assert.deepEqual(receipt.groups, split.groups);
  assert.deepEqual(receipt.groups.map(({ rowNumbers }: { rowNumbers: number[] }) => rowNumbers), [[1, 4, 6], [2, 5]]);
  for (const [index, { zipPath, rowNumbers, sha256, bytes }] of split.groups.entries()) {
    const pack = members[zipPath]!;
    assert.equal(pack.length, bytes);
    assert.equal(createHash('sha256').update(pack).digest('hex'), sha256);
    const recordPayloads = rowNumbers.map((number) => payloads[number - 1]!);
    const modules = recordPayloads.map((payload) => {
      const symbol = encodeQr(payload);
      proveQrMatrix(symbol, payload);
      return symbol.modules;
    });
    const records = rowNumbers.map((number) => ({
      pdfBytes: passed[(number - 1) % 2]!.pdfBytes, filename: grouping.rows[number - 1]!.filename,
    }));
    const cover = { locale: 'bilingual', templateName: coverSheet.templateName, exportedAt: new Date(),
      preflight: settings, rowNumbers, flagged: 0, skipped: 0 } as const;
    const reference = await createMergedPdf(records, undefined, cover, { settings: watermark, fonts: settings.fonts },
      { placement: corner, sizePt, payloads: recordPayloads });
    const spec = { pdf: `m16-split-${index}.pdf`, referencePdf: `m16-split-${index}-reference.pdf`,
      coverPages: 1, filenames: records.map(({ filename }) => filename), rowNumbers, corner, sizePt, modules, payloads: recordPayloads };
    await writeFile(resolve(root, spec.pdf), pack);
    await writeFile(resolve(root, spec.referencePdf), reference);
    impositionProofs.push(spec);
  }
}

const studioProofs = [];
const studioTitles = [
  ['Certificate of Completion', 'شهادة إتمام'],
  ['Employment Verification', 'إفادة عمل'],
  ['Patient Consent Form', 'نموذج موافقة المريض'],
  ['Visitor Badge', 'بطاقة زائر'],
];
for (const [templateIndex, id] of STUDIO_TEMPLATE_IDS.entries()) {
  const organizationName = 'مَرْكَزُ الأَمَان · Example Studio 00123';
  const documentSubtitle = 'دَوْرَةُ ٢٠٢٦ / Workshop';
  const studio = await generateStudioTemplate(id, { organizationName, documentSubtitle, accentPalette: 'burgundy' }, settings.fonts);
  const template = Buffer.from(studio.pdfBytes);
  const templateDoc = await PDFDocument.load(template);
  const page = templateDoc.getPage(0);
  const resources = page.node.Resources()!.lookup(key('Font'), PDFDict);
  for (const [name, local] of [['ArabiFormStudioArabic', settings.fonts.arabic], ['ArabiFormStudioLatin', settings.fonts.latin]] as const) {
    const descriptor = resources.lookup(key(name), PDFDict).lookup(key('DescendantFonts'), PDFArray).lookup(0, PDFDict).lookup(key('FontDescriptor'), PDFDict);
    const embedded = descriptor.lookup(key('FontFile2'));
    assert(embedded instanceof PDFRawStream);
    assert.deepEqual(Buffer.from(decodePDFRawStream(embedded).decode()), local);
  }
  const roster = new TextEncoder().encode(studio.csv);
  const rows = (await readRoster(roster, studio.csvFilename)).sheets[0]!.rows.map(({ values }) => values);
  const { fields } = await inspectTemplate(template);
  const records = [];
  for (const [index, values] of rows.entries()) {
    const expected = { ...values };
    const choices: Required<ExpectedChoices> = { checkboxes: {}, dropdowns: {}, radios: {} };
    for (const { kind, name, choices: options } of fields) {
      if (kind === 'checkbox') expected[name] = choices.checkboxes[name] = values[name] === 'yes' ? 'Yes' : 'Off';
      if (kind === 'dropdown') choices.dropdowns[name] = { label: values[name]! };
      if (kind === 'radio') {
        const selected = options!.findIndex(({ value }) => values[name] === value);
        choices.radios[name] = { state: String(selected), widgets: options!.map((_, option) => option === selected ? String(option) : 'Off') };
      }
    }
    const record = await passingCase(template, values, `m17-${id}-${index + 1}.pdf`,
      `M17 ${id} ${index === 0 ? 'vocalized Arabic' : 'English'}`, settings.minFontSize, { ...choices, expected });
    const extracted = await extractBatch([{ filename: record.filename, bytes: record.pdfBytes }]);
    assert.equal(extracted.rows[0]!.status, 'extracted');
    for (const { kind, name } of fields) {
      assert.equal(extracted.rows[0]!.fields[name]!.value, kind === 'checkbox' ? values[name] === 'yes' ? 'checked' : 'unchecked' : values[name]);
    }
    records.push(record);
  }
  const printed = `m17-${id}-print-parity.pdf`;
  await writeFile(resolve(root, printed), await createMergedPdf(records));
  studioProofs.push({ id, before: await snapshotSource(template), after: records.map(({ filename }) => filename),
    header: [organizationName, ...studioTitles[templateIndex]!, documentSubtitle], sizePt: [page.getWidth(), page.getHeight()], printed });
  const worker = createBatchProcessor();
  const prepared = await worker({ phase: 'preflight', input: { template, roster, rows, options: settings } }, () => {});
  assert(prepared && 'custody' in prepared && prepared.rows.every(({ status }) => status === 'pass'));
  const filenames = records.map(({ filename }) => filename);
  const corner = 'bottom-right', sizePt = 72;
  const qrStamp = { placement: corner, sizePt, custodyRecord: true } as const;
  const rowSelection = [1];
  const flatZip = await worker({ phase: 'zip', filenames, rowSelection, flattenZip: true, qrStamp }, () => {});
  const merged = await worker({ phase: 'merged', rowSelection, qrStamp }, () => {});
  assert(flatZip && !(flatZip instanceof Uint8Array) && 'entries' in flatZip && merged && 'mergedPdfSha256' in merged);
  assert.deepEqual(flatZip.qrRecords, merged.qrRecords);
  const receipt = await parseCustodyManifest(createCustodyManifest(prepared.custody, { ...flatZip, ...merged }, {
    exportScope: 'selected-subset', selectedRowNumbers: rowSelection,
  }));
  const payload = flatZip.qrRecords![0]!.payload;
  assert.equal(verifyCustodyQr(receipt, payload).status, 'VERIFIED_QR_RECORD');
  assert.equal((await verifyCustodyPdf(receipt, { filename: MERGED_CUSTODY_FILENAME, bytes: merged.bytes })).status, 'VERIFIED_EXACT_MATCH');
  assert.equal((await verifyCustodyPdf(receipt, { filename: filenames[0]!, bytes: unzipSync(flatZip.bytes)[filenames[0]!]! })).status, 'VERIFIED_EXACT_MATCH');
  const symbol = encodeQr(payload);
  proveQrMatrix(symbol, payload);
  const qr = { pdf: `m17-${id}-stamped.pdf`, plainPdf: `m17-${id}-plain.pdf`, zip: `m17-${id}-stamped.zip`,
    member: filenames[0]!, coverPages: 0, corner, sizePt, modules: symbol.modules };
  await writeFile(resolve(root, qr.pdf), merged.bytes);
  await writeFile(resolve(root, qr.plainPdf), await createMergedPdf([records[0]!]));
  await writeFile(resolve(root, qr.zip), flatZip.bytes);
  qrProofs.push(qr);

  const twoUp = await worker({ phase: 'merged', imposition: '2-up', qrStamp }, () => {});
  assert(twoUp && 'mergedPdfSha256' in twoUp && twoUp.qrRecords?.length === 2);
  const payloads = twoUp.qrRecords.map(({ payload }) => payload);
  const modules = payloads.map((value) => {
    const symbol = encodeQr(value);
    proveQrMatrix(symbol, value);
    return symbol.modules;
  });
  const imposed = { pdf: `m17-${id}-2up.pdf`, referencePdf: `m17-${id}-2up-reference.pdf`,
    coverPages: 0, filenames, rowNumbers: [1, 2], corner, sizePt, modules, payloads, requireWatermark: false };
  await writeFile(resolve(root, imposed.pdf), twoUp.bytes);
  await writeFile(resolve(root, imposed.referencePdf), await createMergedPdf(records, undefined, undefined, undefined, { placement: corner, sizePt, payloads }));
  impositionProofs.push(imposed);
}

const m20 = await PDFDocument.create({ updateMetadata: false });
const m20Pages = [m20.addPage([360, 320]), m20.addPage([360, 320])];
for (const page of m20Pages) page.setCropBox(14, 20, 300, 260);
m20Pages[1]!.setRotation(degrees(90));
m20Pages[1]!.node.set(key('UserUnit'), m20.context.register(m20.context.obj(2)));
const m20Form = m20.getForm();
for (const [name, x, y, width, height] of [['Date', 100, 130, 92, 22], ['ID', 220, 130, 62, 22], ['Notes', 92, 60, 152, 51], ['Sentinel', 120, 170, 103, 20]] as const) {
  const field = m20Form.createTextField(name);
  if (name === 'Notes') field.enableMultiline();
  if (name === 'Sentinel') field.setText('KEEP 00109');
  for (const page of m20Pages) field.addToPage(page, { x, y, width, height, borderWidth: 0.8 });
  field.setFontSize(12);
}
const m20Source = Buffer.from(await m20.save());
const numeralValues = { Date: '00123', ID: '۰۰١2٣', Notes: 'مُحَمَّد سَالِم\nبَنِي يَمَن' };
const m20Typography: FieldTypographyMap = { Date: { numeralPolicy: 'eastern-arabic', paddingPt: 4 },
  ID: { numeralPolicy: 'western-ascii' }, Notes: { lineHeightScale: 1.3, paddingPt: 6 } };
const eastWest = await passingCase(m20Source, numeralValues, 'm20-eastern-and-western.pdf', 'M20 numeral policy and typography', 8, {
  fieldTypography: m20Typography, expected: { ...numeralValues, Date: '٠٠١٢٣', ID: '00123' },
});
const m20Legacy = await passingCase(m20Source, { ...numeralValues, ID: '00123' }, 'm20-typography-default.pdf', 'M20 default typography reference');
const m20Approval: ApprovalSealSettings = { placement: 'top-left', labelEn: 'Records Office', labelAr: 'مَكْتَبُ السِّجِلَّاتِ', issueDate: '2028-02-29' };
const m20Seal = { settings: m20Approval, fonts: settings.fonts };
const m20Qr = { placement: 'bottom-right', sizePt: 48, payloads: ['00123'] } as const;
const m20QrReference = { pdf: 'm20-qr-only.pdf', plainPdf: 'm20-unmarked.pdf', zip: 'm20-qr-only.zip', member: eastWest.filename,
  coverPages: 0, corner: m20Qr.placement, sizePt: m20Qr.sizePt, modules: encodeQr('00123').modules };
const m20Proof = { filled: eastWest.filename, original: m20Legacy.filename, pdf: 'm20-approved.pdf', preview: 'm20-approved-preview.pdf',
  zip: 'm20-approved.zip', qrReference: m20QrReference.pdf, printReference: m20QrReference.plainPdf, qrSizePt: m20Qr.sizePt,
  seal: m20Approval, widthPt: 126, heightPt: 44,
  overlapWithWidget: 'approval-seal-widget-overlap', overlapWithQr: 'approval-seal-qr-overlap' };
const m20Batch = createBatchProcessor();
const m20Idle = () => {};
await m20Batch({ phase: 'preflight', input: { template: m20Source, roster: new Uint8Array(), rows: [numeralValues],
  options: { ...settings, fieldTypography: m20Typography } } }, m20Idle);
const m20Preview = await m20Batch({ phase: 'preview', rowIndex: 0, approvalSeal: m20Approval, qrStamp: m20Qr }, m20Idle);
assert(m20Preview instanceof Uint8Array);
await writeFile(resolve(root, m20Proof.preview), m20Preview);
await writeFile(resolve(root, m20Proof.pdf), await createMergedPdf([eastWest], undefined, undefined, undefined, m20Qr, '1-up', m20Seal));
await writeFile(resolve(root, m20Proof.zip), await createFlattenedZip([eastWest], undefined, undefined, m20Qr, m20Seal));
await writeFile(resolve(root, m20QrReference.pdf), await createMergedPdf([eastWest], undefined, undefined, undefined, m20Qr));
await writeFile(resolve(root, m20QrReference.plainPdf), await createMergedPdf([eastWest]));
await writeFile(resolve(root, m20QrReference.zip), await createFlattenedZip([eastWest], undefined, undefined, m20Qr));
qrProofs.push(m20QrReference);
await assert.rejects(createMergedPdf([eastWest], undefined, undefined, undefined, { ...m20Qr, placement: 'top-left' }, '1-up', m20Seal),
  { code: m20Proof.overlapWithQr, pageNumber: 1 });
const m20Obstacle = m20Form.createTextField('UnmappedPrintWidget');
m20Obstacle.addToPage(m20Pages[0]!, { x: 35, y: 243, width: 66, height: 15 });
m20Obstacle.acroField.getWidgets()[0]!.dict.set(key('F'), m20.context.obj(36));
await assert.rejects(createFlattenedZip([{ ...eastWest, pdfBytes: await m20.save() }], undefined, undefined, m20Qr, m20Seal),
  { code: m20Proof.overlapWithWidget, pageNumber: 1, fieldName: 'UnmappedPrintWidget' });

const m28 = await PDFDocument.create({ updateMetadata: false });
const m28Units = [1, 2, 1.25, 1.5];
const m28Name = m28.getForm().createTextField('Record ID');
const m28Keep = m28.getForm().createTextField('Keep');
m28Name.setText('00123');
m28Keep.setText('KEEP 00109');
for (const [index, userUnit] of m28Units.entries()) {
  const page = m28.addPage([302, 386]);
  page.setCropBox(10, 14, 272, 350);
  page.setTrimBox(25, 29, 242, 320);
  page.setRotation(degrees(index * 90));
  if (userUnit !== 1) page.node.set(key('UserUnit'), m28.context.register(m28.context.obj(userUnit)));
  m28Name.addToPage(page, { x: 112, y: 175, width: 75, height: 24, borderWidth: 1 });
  m28Keep.addToPage(page, { x: 112, y: 204, width: 75, height: 19, borderWidth: 1 });
}
const m28Row = { filename: 'm28-reference.pdf', pdfBytes: await m28.save() };
const m28Qr = { placement: 'bottom-right', sizePt: 48, payloads: ['arabi-m28-00123'] } as const;
const m28QrReference = 'm28-qr-reference.pdf';
await writeFile(resolve(root, m28Row.filename), m28Row.pdfBytes);
await writeFile(resolve(root, m28QrReference), await createMergedPdf([m28Row], undefined, undefined, undefined, m28Qr));
const m28Proofs = [];
for (const [id, preset, widthPt, heightPt, subline] of [
  ['rectangle', { ...BUILT_IN_SEAL_PRESETS.approved, labelAr: 'مُعْتَمَد', subline: '{{Date}}' }, 126, 54, '2028-02-29'],
  ['circle', { ...BUILT_IN_SEAL_PRESETS.paid, labelAr: 'مَدْفُوع', subline: '{{BatchId}}' }, 110, 110, '0123abcd-4567ef09'],
  ['rounded', BUILT_IN_SEAL_PRESETS['certified-copy'], 126, 54, null],
] as const) {
  const seal: SealPreset = { ...preset, placement: 'top-left' };
  const print = { settings: seal, fonts: settings.fonts, context: { date: '2028-02-29', batchId: '0123abcd-4567ef09' } };
  const spec = { seal, subline, widthPt, heightPt, inkHex: SEAL_INK_HEX[seal.ink], users: m28Units, trimInset: 15,
    source: m28Row.filename, qrReference: m28QrReference, pdf: `m28-${id}.pdf`, preview: `m28-${id}-preview.pdf`,
    zip: `m28-${id}.zip` };
  const preview = await createStampedPreview(m28Row.pdfBytes, print, m28Qr);
  await compareRawPdf(m28Row.pdfBytes, preview, {}, {});
  await writeFile(resolve(root, spec.preview), preview);
  await writeFile(resolve(root, spec.pdf), await createMergedPdf([m28Row], undefined, undefined, undefined, m28Qr, '1-up', print));
  await writeFile(resolve(root, spec.zip), await createFlattenedZip([m28Row], undefined, undefined, m28Qr, print));
  m28Proofs.push(spec);
}

const packetArabic = 'مُحَمَّد سَالِم';
const packetEnglish = 'Mohammed Salem';
const packetRoster = Buffer.from(`ID,Arabic Name,English Name,Consent\n00123,${packetArabic},${packetEnglish},yes\n00007,ليلى حسن,Layla Hasan,review\n`);
const packetTemplates: (PacketTemplate & { bytes: Buffer; title: string })[] = [
  { name: '01-HR.pdf', title: 'HR Onboarding', bytes: m4, mapping: { Employee: 'English Name' } },
  { name: '02-Clinic.pdf', title: 'مُوَافَقَةُ العِيَادَةِ | Clinic Consent', bytes: consent, mapping: { Name: 'Arabic Name', ID: 'ID', Consent: 'Consent' } },
];
const packet = await preflightPacket({ templates: packetTemplates, roster: { name: 'packet-roster.csv', bytes: packetRoster },
  fonts: settings.fonts, includeCover: true });
assert.equal(packet.status, 'checked', JSON.stringify(packet.status === 'blocked' ? packet.issues : []));
assert.deepEqual(packet.rows.map(({ rowNumber, status, issues }) => [rowNumber, status, issues.map(({ templateIndex, fieldName, code }) =>
  [templateIndex, fieldName, code])]), [[1, 'ready', []], [2, 'flagged', [[2, 'Consent', 'invalid-checkbox-value']]]]);
const assembled = await packet.assemble();
const packetProof = {
  zip: 'm21-assembled-packets.zip', receipt: 'm21-packet-custody-manifest.json', roster: 'm21-packet-roster.csv', member: '00123-packet.pdf',
  coverText: ['Packet Document Index', 'فِهْرِسُ مُسْتَنَدَاتِ الحُزْمَةِ', 'Document', 'المستند', 'Start page', 'صفحة البداية'],
  documents: [] as { source: string; editable: string; flattened: string; title: string; fields: string[]; visibleText: string[] }[],
};
const packetMembers = unzipSync(assembled.zipBytes);
assert.deepEqual(Object.keys(packetMembers), [packetProof.member]);
const assembledPdf = await PDFDocument.load(packetMembers[packetProof.member]!);
assert.equal(assembledPdf.getPageCount(), 4);
assert(!assembledPdf.catalog.has(key('AcroForm')));
await writeFile(resolve(root, packetProof.zip), assembled.zipBytes);
await writeFile(resolve(root, packetProof.receipt), assembled.manifestJson);
await writeFile(resolve(root, packetProof.roster), packetRoster);
const packetReferences = [
  await passingCase(m4, { Employee: packetEnglish }, 'm21-hr-editable.pdf', 'M21 packet: English HR name on two pages'),
  await passingCase(consent, { Name: packetArabic, ID: '00123', Consent: 'yes' }, 'm21-clinic-editable.pdf',
    'M21 packet: Arabic clinic name with harakat, leading-zero ID and consent', 8, { checkboxes: { Consent: 'Yes' } }),
];
for (const [index, { filename, pdfBytes }] of packetReferences.entries()) {
  const { bytes, title } = packetTemplates[index]!;
  const flattened = `m21-individual-print-${index + 1}.pdf`;
  const referenceZip = unzipSync(await createFlattenedZip([{ filename, pdfBytes }]));
  await writeFile(resolve(root, flattened), referenceZip[filename]!);
  packetProof.documents.push({ source: await snapshotSource(bytes), editable: filename, flattened, title,
    fields: index ? ['Name', 'ID', 'Consent'] : ['Employee'], visibleText: index ? [packetArabic, '00123'] : [packetEnglish] });
}

const m24Proofs = [];
const m24RosterBytes = await readFile(asset('fixtures/m24/visitor-roster.csv'));
const m24Roster = (await readRoster(m24RosterBytes, 'visitor-roster.csv')).sheets[0]!.rows;
for (const [templateName, fourUpOrder, centerCutGuides, kind] of [
  ['visitor-badge.pdf', 'sequential', false, 'portrait'],
  ['visitor-badge-rotated.pdf', 'cut-and-stack', true, 'rotated'],
] as const) {
  const template = await readFile(asset(`fixtures/m24/${templateName}`));
  const rows = m24Roster.map(({ values }) => ({ Name: values.Name!, 'Badge ID': values['Badge ID']! }));
  const filenames = rows.map((row) => row['Badge ID'] + '.pdf');
  for (const [index, values] of rows.entries()) await passingCase(template, values, `m24-${kind}-${filenames[index]}`,
    `M24 ${kind} A6 visitor badge record ${index + 1}`);
  const payloads = rows.map((row) => `VISITOR-${row['Badge ID']}`);
  const modules = payloads.map((payload) => {
    const symbol = encodeQr(payload);
    proveQrMatrix(symbol, payload);
    return symbol.modules;
  });
  const watermark = { kind: 'draft-ar', opacity: 0.22, angle: -45 } as const;
  const corner = 'bottom-right';
  const sizePt = 48;
  const qrStamp = { placement: corner, sizePt, payloads } as const;
  const coverSheet = { locale: 'en', coverLanguage: 'bilingual', templateName, filenames, exportedAt: '2026-11-28' } as const;
  const worker = createBatchProcessor();
  const noop = () => {};
  const checked = await worker({ phase: 'preflight', input: { template, roster: m24RosterBytes, rows, options: settings } }, noop) as BatchPreflightResult;
  assert(checked.rows.every(({ status }) => status === 'pass'));
  const fullPrint = { phase: 'merged', coverSheet, watermark, qrStamp } as const;
  const reference = await worker(fullPrint, noop) as BatchMergedResult;
  const fourUp = { fourUpOrder, centerCutGuides };
  const estimated = await worker({ phase: 'estimate', coverSheet, imposition: '4-up', fourUp }, noop) as PrintJobEstimate;
  const imposed = await worker({ ...fullPrint, imposition: '4-up', fourUp }, noop) as BatchMergedResult;
  const outputName = `m24-${kind}-4-up.pdf`;
  const certificate = await worker({ phase: 'certificate', merged: imposed, names: { templateName, rosterName: 'visitor-roster.csv', outputName } }, noop) as Uint8Array;
  const imposedDoc = await PDFDocument.load(imposed.bytes);
  assert.equal(imposedDoc.getPageCount(), estimated.activePhysicalSheets);
  assert.equal(estimated.activePhysicalSheets, estimated.coverPages + 2);
  assert(!imposedDoc.catalog.has(key('AcroForm')));
  assert.equal((await PDFDocument.load(certificate)).getPageCount(), 1);
  const spec = { pdf: outputName, referencePdf: `m24-${kind}-record-reference.pdf`, certificate: `m24-${kind}-certificate.pdf`,
    coverPages: estimated.coverPages, filenames, rowNumbers: rows.map((_, index) => index + 1), corner, sizePt, modules, payloads,
    grid: 4, cutAndStack: fourUpOrder === 'cut-and-stack', centerCutGuides, templateName, templateSha256: checked.custody.templateSha256,
    rosterName: 'visitor-roster.csv', rosterSha256: checked.custody.rosterSha256,
    minimumUnscaledMappedFontPt: Math.min(...checked.rows.map(({ smallestInkFontSizePt }) => smallestInkFontSizePt!)) };
  await writeFile(resolve(root, spec.pdf), imposed.bytes);
  await writeFile(resolve(root, spec.referencePdf), reference.bytes);
  await writeFile(resolve(root, spec.certificate), certificate);
  m24Proofs.push(spec);
}

const reviewValues = { Name: 'مُحَمَّدسَالِم', ID: '5298160042' };
const oldReview = await preflightRow(source, reviewValues, settings);
assert(oldReview.pdfBytes);
const reviewTemplate = await PDFDocument.load(oldReview.pdfBytes, { updateMetadata: false });
for (const [name, value] of Object.entries(reviewValues)) {
  const field = reviewTemplate.getForm().getTextField(name).acroField;
  const oldValue = reviewTemplate.context.register(PDFHexString.fromText(value));
  field.dict.set(key('DV'), oldValue);
  for (const widget of field.getWidgets()) {
    widget.dict.set(key('RV'), oldValue);
    const ap = widget.dict.lookup(key('AP'), PDFDict);
    ap.set(key('R'), ap.get(key('N'))!);
  }
}
const reviewSource = Buffer.from(await reviewTemplate.save({ updateFieldAppearances: false }));
const reviewExpected = { Name: '****سَالِم', ID: '******٠٠٤٢' };
const redactedProof = await passingCase(reviewSource, reviewValues, 'm25-redacted-review.pdf', 'M25 redacted Arabic name and ID',
  settings.minFontSize, { expected: reviewExpected, maskPolicies: { Name: 'keep-last-4', ID: 'keep-last-4' },
    fieldTypography: { ID: { numeralPolicy: 'eastern-arabic' } } });
const flatReviewName = 'm25-redacted-flattened.pdf';
const redactedPrint = unzipSync(await createFlattenedZip([redactedProof]));
await writeFile(resolve(root, flatReviewName), redactedPrint[redactedProof.filename]!);
cases.at(-1)!.redaction = { fields: ['Name', 'ID'], concealedPrefixes: ['مُحَمَّد', '529816'], flattened: flatReviewName };

const [payrollTemplate, payrollRoster, payrollPresetBytes] = await Promise.all(
  ['gcc-payroll.pdf', 'gcc-payroll.csv', 'gcc-payroll-preset-v13.json'].map((name) => readFile(asset(`fixtures/m26/${name}`))),
);
assert(payrollTemplate && payrollRoster && payrollPresetBytes);
const payrollPreset = validateMappingPreset(JSON.parse(payrollPresetBytes.toString('utf8')));
assert(payrollPreset?.version === 13);
const payroll = (await readRoster(payrollRoster, 'gcc-payroll.csv')).sheets[0]!;
const payrollCells = payroll.rows.map(({ values }) => values);
const payrollInput = (cells: typeof payrollCells): BatchInput => ({
  template: payrollTemplate, roster: payrollRoster, options: settings,
  rows: cells.map((values) => Object.fromEntries(Object.entries(payrollPreset.mapping).map(([field, column]) => [field, values[column]!]))),
  schema: { rules: payrollPreset.schemaRules, columns: payroll.headers, rows: cells },
});
const payrollWorker = createBatchProcessor();
const payrollProgress = () => {};
const payrollChecked = await payrollWorker({ phase: 'preflight', input: payrollInput(payrollCells) }, payrollProgress) as BatchPreflightResult;
assert.deepEqual(payrollChecked.rows.map(({ status }) => status), ['pass', 'flagged', 'flagged']);
assert.deepEqual(payrollChecked.rows.flatMap(({ schemaDiagnostics }) => schemaDiagnostics?.map(({ reasonCode }) => reasonCode) ?? []),
  ['iban-checksum', 'iso-date']);
assert.equal(await payrollWorker({ phase: 'preview', rowIndex: 1 }, payrollProgress), undefined);
const repairedPayroll = payrollInput([
  payrollCells[0]!,
  { ...payrollCells[1]!, IBAN: 'SA31 0000 0000 0000 0001 0001' },
  { ...payrollCells[2]!, 'Effective Date': '2026-02-28' },
]);
const repairedWorker = createBatchProcessor();
const repairedChecked = await repairedWorker({ phase: 'preflight', input: repairedPayroll }, payrollProgress) as BatchPreflightResult;
assert.deepEqual(repairedChecked.rows.map(({ status }) => status), ['pass', 'pass', 'pass']);
const payrollFilenames = repairedPayroll.rows.map(({ EmployeeID }) => `m26-payroll-${EmployeeID}.pdf`);
const payrollZip = await repairedWorker({ phase: 'zip', filenames: payrollFilenames }, payrollProgress) as BatchZipResult;
const payrollPdfs = unzipSync(payrollZip.bytes);
assert.deepEqual(Object.keys(payrollPdfs), payrollFilenames);
const payrollBefore = await snapshotSource(payrollTemplate);
for (const [index, values] of repairedPayroll.rows.entries()) {
  const filename = payrollFilenames[index]!;
  const bytes = payrollPdfs[filename]!;
  await compareRawPdf(payrollTemplate, bytes, values, {});
  await writeFile(resolve(root, filename), bytes);
  cases.push({ before: payrollBefore, after: filename, values, label: `M26 GCC payroll row ${index + 1}${index ? ' (corrected)' : ''}` });
}

const m27 = await compareBatches(await readFile(asset('fixtures/m27/previous-batch.zip')), await readFile(asset('fixtures/m27/next-batch.zip')));
assert.deepEqual(m27.counts, { unchanged: 1, modified: 1, added: 0, removed: 0 });
assert.equal(m27.reprint.savingsPercent, 50);
await writeFile(resolve(root, DELTA_SUMMARY_FILENAME), await buildBatchDiffSummary(m27, settings.fonts));
const m27Summary = { pdf: DELTA_SUMMARY_FILENAME, counts: m27.counts, reprint: m27.reprint };

const m29Proofs = [];
const monochromeMode = 'monochrome-print';
const proofRows = [{ Name: 'مُحَمَّد سَالِم', ID: '00123' }, { Name: 'Maryam Salem', ID: '00007' }];
const m29Roster = new TextEncoder().encode('Name,ID\n' + proofRows.map(({ Name, ID }) => Name + ',' + ID).join('\n') + '\n');
for (const rotation of [0, 90]) {
  const input = Buffer.from(await monochromeFixture({ rotation }));
  const prefix = `m29-gray-${rotation}`;
  const m29Editable = await passingCase(input, proofRows[0]!, prefix + '-editable.pdf', `M29 DeviceGray /Rotate ${rotation}`,
    settings.minFontSize, { colorMode: monochromeMode });
  const editable = await PDFDocument.load(m29Editable.pdfBytes);
  for (const name of ['Name', 'ID']) {
    const content = pdfOperators(textWidgetStream(editable, name));
    assert.match(content, /^1 g$/m);
    assert.match(content, /^0 g$/m);
    assert.doesNotMatch(content, chromaticOperator);
  }
  const batch = createBatchProcessor();
  const noop = () => {};
  const checked = await batch({ phase: 'preflight', input: { template: input, roster: m29Roster, rows: proofRows, options: settings } }, noop) as BatchPreflightResult;
  assert.deepEqual(checked.rows.map(({ status }) => status), ['pass', 'pass']);
  const filenames = proofRows.map(({ ID }) => ID + '.pdf');
  const colorMode = monochromeMode;
  const coverSheet = { filenames, templateName: 'synthetic.pdf', coverLanguage: 'bilingual', locale: 'en' } as const;
  const opacity = 0.22;
  const angle = 45;
  const watermark = { kind: 'draft-ar', angle, opacity } as const;
  const approvalSeal = { ...BUILT_IN_SEAL_PRESETS.approved, geometry: 'rounded-badge', placement: 'top-left' } as const;
  const payloads = proofRows.map(({ ID }) => 'PRINT-' + ID);
  const qrStamp = { placement: 'bottom-right', sizePt: 72, payloads } as const;
  const modules = payloads.map((value) => encodeQr(value).modules);
  const save = async (name: string, bytes: Uint8Array) => {
    const filename = prefix + '-' + name + '.pdf';
    await writeFile(resolve(root, filename), bytes);
    return filename;
  };
  const render = (options = {} as Omit<Partial<Extract<Parameters<typeof batch>[0], { phase: 'merged' }>>, 'phase'>) =>
    batch({ phase: 'merged', colorMode, ...options }, noop) as Promise<BatchMergedResult>;
  const blank = await render();
  const stampedSeal = await render({ approvalSeal });
  const stampedWatermark = await render({ watermark });
  const stampedQr = await render({ qrStamp });
  const flat = await render({ approvalSeal, watermark, qrStamp });
  const layoutReference = await save('covered-reference', (await render({ coverSheet, approvalSeal, watermark, qrStamp })).bytes);
  const [plain, seal, mark, qr, combined] = await Promise.all([
    save('plain', blank.bytes), save('seal', stampedSeal.bytes), save('watermark', stampedWatermark.bytes),
    save('qr', stampedQr.bytes), save('stamped', flat.bytes),
  ]);
  const layouts = [];
  const coverPages = 1;
  let certificate, contrastRatios;
  for (const imposition of ['2-up', '4-up'] as const) {
    const fourUp = imposition === '4-up' ? { fourUpOrder: 'sequential', centerCutGuides: true } as const : undefined;
    const imposed = await render({ coverSheet, approvalSeal, watermark, qrStamp, imposition, fourUp });
    const outputName = await save(imposition, imposed.bytes);
    const doc = await PDFDocument.load(imposed.bytes);
    assert.equal(doc.getPageCount(), 2);
    assert.match(pageOperators(doc), /^0 g$/m);
    assert.match(pageOperators(doc, 1), /^0\.35 G$/m);
    assert.doesNotMatch(pageOperators(doc), chromaticOperator);
    assert.doesNotMatch(pageOperators(doc, 1), chromaticOperator);
    layouts.push({ pdf: outputName, referencePdf: layoutReference, coverPages, filenames, rowNumbers: [1, 2],
      corner: qrStamp.placement, sizePt: qrStamp.sizePt, modules, payloads,
      ...(fourUp && { grid: 4, centerCutGuides: true }) });
    if (fourUp) {
      contrastRatios = imposed.contrastRatios;
      const bytes = await batch({ phase: 'certificate', merged: imposed,
        names: { templateName: 'synthetic.pdf', rosterName: '访客名单.csv', outputName } }, noop) as Uint8Array;
      certificate = await save('certificate', bytes);
    }
  }
  assert(certificate && contrastRatios);
  m29Proofs.push({ rotation, editable: m29Editable.filename, plain, seal, mark, qr, combined, opacity, angle,
    sizePt: qrStamp.sizePt, modules, layouts, certificate, contrastRatios });
}
const m29ColoredSource = await monochromeFixture({ rotation: 270, colored: true, color: 0.17 });
const m29ColoredBefore = await snapshotSource(m29ColoredSource);
const m29Colored = await preflightRow(m29ColoredSource, proofRows[0]!, { ...settings, colorMode: monochromeMode });
assert(m29Colored.pdfBytes);
await compareRawPdf(m29ColoredSource, m29Colored.pdfBytes, proofRows[0]!, {});
const m29ColoredAfter = 'm29-colored-scoped.pdf';
await writeFile(resolve(root, m29ColoredAfter), m29Colored.pdfBytes);
const m29Packet = await preflightPacket({
  templates: await Promise.all([0, 90].map(async (rotation) => ({ name: `record-${rotation}.pdf`, bytes: await monochromeFixture({ rotation }) }))),
  roster: { bytes: m29Roster, name: 'synthetic.csv' }, fonts: settings.fonts, colorMode: monochromeMode, includeCover: true,
});
assert(m29Packet.status === 'checked');
const m29Packets = await m29Packet.assemble();
const m29PacketPdf = 'm29-packet.pdf';
await writeFile(resolve(root, m29PacketPdf), unzipSync(m29Packets.zipBytes)[m29Packets.manifest.outputs[0]!.path]!);
const m29Proof = { runs: m29Proofs, colored: { before: m29ColoredBefore, after: m29ColoredAfter }, packet: m29PacketPdf };

const m30Doc = await PDFDocument.create({ updateMetadata: false });
const m30Page = m30Doc.addPage([370, 275]);
const m30Form = m30Doc.getForm();
for (const [index, field] of ['ID', 'Department', 'Signatory', 'Keep'].entries()) {
  const widget = m30Form.createTextField(field);
  widget.addToPage(m30Page, { x: 26, y: 213 - index * 54, width: 318, height: 29, borderWidth: 1 });
  if (field === 'Keep') widget.setText('KEEP 00109');
}
const m30Template = await m30Doc.save();
const m30Before = await snapshotSource(m30Template);
const primarySheet = 'Employees الموظفون';
const lookupSheet = 'Departments الأقسام';
const m30Primary = lookupWorkbook(primarySheet, [
  { number: 3, values: ['ID', 'DeptCode'] }, { number: 10, values: ['00123', '007'] },
  { number: 12, values: ['00007', '7'] }, { number: 19, values: ['00042', '007'] },
]);
const m30Lookup = lookupWorkbook(lookupSheet, [
  { number: 3, values: ['Code', 'Department', 'Signatory'] },
  { number: 8, values: ['7', 'شُؤُونُ الطُّلَّابِ', 'لَيْلَى حَسَن'] },
  { number: 27, values: ['007', 'الْمَوَارِدُ الْبَشَرِيَّةُ', 'مُحَمَّد سَالِم'] },
]);
const m30Command = parseCliArgs(['--mode', 'fill', '--template', 'm30-source.pdf', '--roster', 'm30-employees.xlsx',
  '--lookup-table', 'm30-departments.xlsx', '--lookup-sheet', lookupSheet, '--join-primary-key', 'DeptCode',
  '--join-lookup-key', 'Code', '--out-dir', 'out', '--strict', '--print-certificate']);
assert(m30Command.mode === 'fill');
const m30Preset = JSON.stringify({ version: 1, mapping: { ID: 'ID', Department: 'Lookup.Department', Signatory: 'Lookup.Signatory' },
  font: 'auto', minFontSize: 8, filenamePattern: '{{ID}}.pdf' });
const m30Fill = await dispatchCli({ mode: 'fill', command: m30Command, sources: { template: m30Template, templateName: 'm30-source.pdf',
  roster: m30Primary, rosterName: 'm30-employees.xlsx', lookup: { name: 'm30-departments.xlsx', bytes: m30Lookup },
  fonts: settings.fonts, date: '2026-11-29', presetJson: m30Preset } });
assert.equal(m30Fill.exitCode, 0, JSON.stringify(m30Fill.report));
const m30Artifacts = new Map(m30Fill.artifacts.map(({ name, data }) => [name, data]));
const m30Archive = m30Artifacts.get('arabiform-editable.zip');
assert(m30Archive instanceof Uint8Array);
const m30PdfFiles = unzipSync(m30Archive);
const m30Expected = [
  { ID: '00123', Department: 'الْمَوَارِدُ الْبَشَرِيَّةُ', Signatory: 'مُحَمَّد سَالِم' },
  { ID: '00007', Department: 'شُؤُونُ الطُّلَّابِ', Signatory: 'لَيْلَى حَسَن' },
  { ID: '00042', Department: 'الْمَوَارِدُ الْبَشَرِيَّةُ', Signatory: 'مُحَمَّد سَالِم' },
];
for (const values of m30Expected) {
  const bytes = m30PdfFiles[values.ID + '.pdf'];
  assert(bytes);
  await compareRawPdf(m30Template, bytes, values, {});
  const after = `m30-editable-${values.ID}.pdf`;
  await writeFile(resolve(root, after), bytes);
  cases.push({ before: m30Before, after, values, label: `M30 joined roster ${values.ID}` });
}
for (const [name, bytes] of [['employees.xlsx', m30Primary], ['departments.xlsx', m30Lookup], ...m30Artifacts] as const) {
  await writeFile(resolve(root, 'm30-' + name), bytes);
}
const m30Certificate = m30Artifacts.get('print-shop-certificate.pdf');
assert(m30Certificate instanceof Uint8Array);
const m30Receipt = m30Artifacts.get('custody-manifest.json');
assert(typeof m30Receipt === 'string');
const m30SourceHashes = JSON.parse(m30Receipt);
const m30Subject = JSON.parse((await PDFDocument.load(m30Certificate)).getSubject()!);
for (const [name, expected] of Object.entries({
  rosterSha256: createHash('sha256').update(m30Primary).digest('hex'), lookupTableSha256: createHash('sha256').update(m30Lookup).digest('hex'),
  sheetName: primarySheet, lookupSheetName: lookupSheet, lookupJoin: { primaryKeyColumn: 'DeptCode', lookupKeyColumn: 'Code',
    unmatchedPolicy: 'block-unmatched', trimWhitespace: false, unmatchedKeysCount: 0 },
})) {
  assert.deepEqual(m30SourceHashes[name], expected);
  assert.deepEqual(m30Subject[name], expected);
}
const m30Proof = { source: m30Before, roster: 'm30-employees.xlsx', lookup: 'm30-departments.xlsx', primarySheet, lookupSheet,
  receipt: 'm30-custody-manifest.json', editable: 'm30-arabiform-editable.zip', flattened: 'm30-arabiform-flattened.zip',
  merged: 'm30-arabiform-merged.pdf', certificate: 'm30-print-shop-certificate.pdf', rows: m30Expected };

const m32Roster = new TextEncoder().encode('ID,Department,Signatory,ArchiveFolder\r\n'
  + '00123,شُؤُونُ الطُّلَّابِ,مُحَمَّد سَالِم,CON.hr\u202e\r\n'
  + '00123,شُؤُونُ الطُّلَّابِ,مُحَمَّد سَالِم,CON.hr\u202e\r\n'
  + '00123,شُؤُونُ الطُّلَّابِ,لَيْلَى حَسَن,con.hr\r\n');
const m32Args = ['--mode', 'fill', '--template', 'm32-source.pdf', '--roster', 'm32-roster.csv', '--out-dir', 'out', '--strict'];
const m32Preset = JSON.stringify({ version: 1, mapping: { ID: 'ID', Department: 'Department', Signatory: 'Signatory' },
  font: 'auto', minFontSize: 8, filenamePattern: '{{ID}}-{{Signatory}}.pdf' });
async function runM32Fill(extra: string[] = []) {
  const command = parseCliArgs([...m32Args, ...extra]);
  assert(command.mode === 'fill');
  const result = await dispatchCli({ mode: 'fill', command, sources: {
    template: m30Template, templateName: 'm32-source.pdf', roster: m32Roster, rosterName: 'm32-roster.csv',
    fonts: settings.fonts, date: '2026-11-29', presetJson: m32Preset,
  } });
  assert.equal(result.exitCode, 0, JSON.stringify(result.report));
  return result;
}
const m32Fill = await runM32Fill(['--folder-pattern', '{{ArchiveFolder}}/2026/{{ID}}/معتمد', '--filename-mode', 'preserve-arabic']);
const legacyFill = await runM32Fill();
const m32Pdfs = unzipSync(m32Fill.artifacts[0]!.data as Uint8Array);
const legacyPdfs = Object.values(unzipSync(legacyFill.artifacts[0]!.data as Uint8Array));
const m32Paths = ['_CON.hr/2026/00123/معتمد/00123-مُحَمَّد سَالِم.pdf', '_CON.hr/2026/00123/معتمد/00123-مُحَمَّد سَالِم_02.pdf',
  '_con.hr_02/2026/00123/معتمد/00123-لَيْلَى حَسَن.pdf'];
assert.deepEqual(Object.keys(m32Pdfs), m32Paths);
for (const [index, path] of m32Paths.entries()) {
  const bytes = m32Pdfs[path]!;
  assert.deepEqual(bytes, legacyPdfs[index], 'Path planning changed PDF bytes');
  const values = { ID: '00123', Department: 'شُؤُونُ الطُّلَّابِ', Signatory: index === 2 ? 'لَيْلَى حَسَن' : 'مُحَمَّد سَالِم' };
  await compareRawPdf(m30Template, bytes, values, {});
  const after = 'm32-editable-' + String(index + 1) + '.pdf';
  await writeFile(resolve(root, after), bytes);
  cases.push({ before: m30Before, after, values, label: 'M32 nested member ' + String(index + 1) });
}
for (const { name, data } of m32Fill.artifacts) await writeFile(resolve(root, 'm32-' + name), data);
const m32Proof = { paths: m32Paths, receipt: 'm32-custody-manifest.json', editable: 'm32-arabiform-editable.zip',
  flattened: 'm32-arabiform-flattened.zip', merged: 'm32-arabiform-merged.pdf' };

const templateRoot = process.env.ARABIFORM_PUBLIC_TEMPLATES;
if (templateRoot) {
  const publicCases: { name: string; values: Record<string, string> }[] = [
    { name: 'uspto-sb01.pdf', values: { 'First Named Inventor': 'بَنِي يَمَن', 'Application Number': '00007', Name: 'سَلْمَى بِنْت يَاسِين' } },
    { name: 'uscourts-ao440.pdf', values: { 'Civil action number': '00123', 'Place Served2': 'ليلى حسن', Plaintiff: 'بَنِي يَمَن' } },
    { name: 'uscis-i9.pdf', values: { 'Last Name (Family Name)': 'يُسْرَى مُؤْمِن', 'ZIP Code': '00123' } },
    { name: 'irs-w9.pdf', values: {} },
  ];
  for (const { name, values } of publicCases) {
    const path = resolve(templateRoot, name);
    const bytes = await readFile(path);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (name === 'irs-w9.pdf') {
      await assert.rejects(inspectTemplate(bytes), { message: 'xfa-unsupported' });
      templateResults.push({ name, sha256, expected: 'xfa-unsupported', result: 'xfa-unsupported' });
    } else {
      await passingCase(bytes, values, `filled-${name}`, name);
      const templateResult: typeof templateResults[number] = { name, sha256, expected: 'pass', result: 'pass' };
      if (name === 'uscourts-ao440.pdf') {
        const defendant = { Defendant2: 'فَاطِمَة حُسَيْن' };
        const atDefault = await preflightRow(bytes, defendant, settings);
        assert.equal(atDefault.status, 'flagged');
        assert.equal(atDefault.diagnostics.length, 1);
        const [diagnostic] = atDefault.diagnostics;
        assert.equal(diagnostic?.field, 'Defendant2');
        assert.equal(diagnostic.code, 'too-low');
        const calibrated = await passingCase(bytes, defendant, 'calibrated-uscourts-ao440.pdf', `${name} (Defendant2 with a 6 pt floor)`, 6);
        assert.equal(diagnostic.requiredFontSizePt, calibrated.fontSizes.Defendant2?.[0]);
        templateResult.detail = `Defendant2 flags at an 8 pt floor and fits at ${calibrated.fontSizes.Defendant2?.[0]} pt when the floor is set to 6 pt.`;
      }
      templateResults.push(templateResult);
    }
  }
  const initial = await readFile(resolve(templateRoot, 'uscis-i9.pdf'));
  const overflow = await preflightRow(initial, { 'Employee Middle Initial (if any)': 'أحمد سالم أحمد سالم أحمد سالم' }, settings);
  assert.equal(overflow.status, 'flagged');
  assert(overflow.diagnostics.some((item) => item.field === 'Employee Middle Initial (if any)'));
}

const m33Proof = await proveStatementPack(root, assetRoot, settings.fonts);
const m34Template = await readFile(asset('fixtures/m34/prepress-stress.pdf'));
const m34Roster = await readFile(asset('fixtures/m34/prepress-stress.csv'));
const m34Rows = (await readRoster(m34Roster, 'prepress-stress.csv')).sheets[0]!.rows;
const m34Values = Object.fromEntries(Object.entries(m34Rows[0]!.values).filter(([field]) => field !== '=Review')
  .map(([field, value]) => [field, cleanSafeBidiIssues(value)]));
const m34Mixed = await passingCase(m34Template, m34Values, 'm34-mixed-clean.pdf', 'M34 cleaned mixed SKU, price, and bilingual fields');
const m34Name = { Name: m34Values.Name! };
const m34Marked = await passingCase(m34Template, m34Name, 'm34-full-font-tashkeel.pdf', 'M34 HarfBuzz marks with full font fallback', 8,
  { customFont: settings.fonts.arabic });
const m34Without = await passingCase(m34Template, { Name: m34Name.Name.replace(/[\u064b-\u065f]/gu, '') },
  'm34-without-tashkeel.pdf', 'M34 unvocalized comparison', 8, { customFont: settings.fonts.arabic });
const m34Pdf = await PDFDocument.load(m34Marked.pdfBytes);
const m34Font = textWidgetStream(m34Pdf, 'Name').dict.lookup(key('Resources'), PDFDict).lookup(key('Font'), PDFDict);
const m34FontRef = m34Font.get(m34Font.keys()[0]!) as Parameters<typeof embeddedCustomProgram>[1];
const m34FullBytes = embeddedCustomProgram(m34Pdf, m34FontRef, false).bytes;
assert(Buffer.from(m34FullBytes).equals(settings.fonts.arabic));
const m34HarfBuzz = await prepareHarfBuzzFont(m34FullBytes);
const m34Glyphs = m34HarfBuzz(m34Name.Name, 'rtl')!;
const m34Painted = m34Glyphs.glyphs.flatMap(({ id, bbox: { minX, minY, maxX, maxY } }, index) =>
  maxX > minX && maxY > minY ? [{ id, advance: m34Glyphs.positions[index]!.xAdvance }] : []);
const m34Appearance = (doc: PDFDocument, field: string) => [...pdfOperators(textWidgetStream(doc, field)).matchAll(
  /1 0 0 1 ([\d.-]+) [\d.-]+ Tm\n<([0-9a-f]+)> Tj/giu,
)].map((match) => ({ x: Number(match[1]), id: parseInt(match[2]!, 16) }));
assert.deepEqual(m34Appearance(m34Pdf, 'Name').map(({ id }) => id), m34Painted.map(({ id }) => id));
const m34MixedPdf = await PDFDocument.load(m34Mixed.pdfBytes);
const m34Sans = fontkit.create(settings.fonts.latin);
const m34Tokens = [['Price', '299.50'], ['Code', 'SKU-00419'], ['Code', 'XG-120']] as const;
for (const [field, token] of m34Tokens) {
  const ids = Array.from(token, (character) => m34Sans.glyphForCodePoint(character.codePointAt(0)!).id);
  const positioned = m34Appearance(m34MixedPdf, field);
  assert(positioned.some((_, index) => ids.every((id, delta) => positioned[index + delta]?.id === id
    && (delta === 0 || positioned[index + delta]!.x > positioned[index + delta - 1]!.x))), `${token} did not paint left-to-right`);
}
const m34Audit = await inspectPrepress({ templateBytes: m34Template, dataBytes: m34Roster, rows: m34Rows, fonts: settings.fonts, customFont: settings.fonts.arabic });
assert(m34Audit.findings.some((finding) => finding.section === 'bidi' && finding.fontIntegrity === 'fallback-full'));
const m34Proof = {
  mixed: m34Mixed.filename, marked: m34Marked.filename, without: m34Without.filename,
  fullFontSha256: createHash('sha256').update(m34FullBytes).digest('hex'), paintedHarfBuzzGlyphs: m34Painted.length,
  paintedZeroAdvanceMarkGlyphs: m34Painted.filter(({ advance }) => advance === 0).length,
  tokens: m34Tokens.map(([, token]) => token), rotatedPage: m34Audit.pages[1]!.rotation,
};
const m35Proof = await proveCustodyLedger(root, settings.fonts);
const menaHeaders = {
  'receipt-voucher': ['Cash Receipt & Payment Voucher', 'سند قبض وصرف نقدي', 'Record a cash receipt or payment and its purpose.'],
  'tax-invoice': ['Tax Invoice', 'فاتورة ضريبية', 'The example applies a fixed 15% VAT to the subtotal.'],
  quotation: ['Price Quotation', 'عرض سعر', 'Quote a price and specify how long it remains valid.'],
  'hr-certificate': ['Experience & Salary Certificate', 'شهادة خبرة وتعريف بالراتب', 'Certify the employee’s role, service period and salary.'],
  'attendance-sheet': ['Monthly Attendance Sheet', 'سجلّ الحضور والانصراف الشهري', 'Enter days for the selected month. Leave other days blank.'],
  'leave-request': ['Leave Request Form', 'نموذج طلب إجازة', 'Enter the leave type, requested days and reason.'],
  'eosb-settlement': ['Final Settlement Voucher', 'مخالصة نهاية خدمة', 'Record an estimated Saudi end-of-service benefit.'],
  'delivery-note': ['Warehouse Delivery Note', 'سند تسليم مخازن', 'Record dispatch and receipt of goods from the warehouse.'],
  'purchase-order': ['Purchase Order', 'أمر شراء', 'Record the supplier, requested items, quantities and order total.'],
  'salary-payslip': ['Salary Payslip', 'كشف راتب / مفردات مرتب', 'Net pay uses the supplied earnings and deductions, including GOSI.'],
};
const menaExpected: Readonly<Record<string, readonly Record<string, string>[]>> = {
  'receipt-voucher': [
    { Tafqeet: 'فقط مئتان وتسعة وتسعون ريالًا سعوديًا وخمسون هللةً لا غير' },
    { Tafqeet: 'فقط ديناران كويتيان وخمسة عشر فلسًا لا غير' },
  ],
  'tax-invoice': [
    { Amount: '277.43', VatAmount: '36.19', Tafqeet: 'فقط مئتان وسبعة وسبعون ريالًا سعوديًا وثلاث وأربعون هللةً لا غير' },
    { Amount: '0.12', VatAmount: '0.02', Tafqeet: 'فقط اثنتا عشرة هللةً لا غير' },
  ],
  quotation: [
    { Tafqeet: 'فقط ألف وخمسمئة ريال عماني ومئة وخمس وعشرون بيسةً لا غير' },
    { Tafqeet: 'فقط تسعمئة وتسعة وتسعون مليارًا وتسعمئة وتسعة وتسعون مليونًا وتسعمئة وتسعة وتسعون ألفًا وتسعمئة وتسعة وتسعون درهمًا إماراتيًا وتسعة وتسعون فلسًا لا غير' },
  ],
  'hr-certificate': [{ EmployeeID: '00123', 'Iqama Number': '0001234567' }, { EmployeeID: '00007', 'Iqama Number': '0007654321' }],
  'attendance-sheet': [
    { EmployeeID: '00123', 'Iqama Number': '0001234567', Month: '2026-11', Day01Arrival: '08:00', Day01Status: 'حَاضِرٌ', Day31Status: '' },
    { EmployeeID: '00007', 'Iqama Number': '0007654321', Month: '2026-12', Day01Arrival: '08:00', Day01Status: 'Present', Day31Status: 'Present' },
  ],
  'leave-request': [
    { EmployeeID: '00123', 'Iqama Number': '0001234567', RequestedDays: '3', LeaveType: 'إِجَازَةٌ سَنَوِيَّةٌ' },
    { EmployeeID: '00007', 'Iqama Number': '0007654321', RequestedDays: '2', LeaveType: 'Personal leave' },
  ],
  'eosb-settlement': [
    { EmployeeID: '00123', StartDate: '2020-01-01', EndDate: '2025-01-01', Amount: '4166.67',
      Tafqeet: 'فقط أربعة آلاف ومئة وستة وستون ريالًا سعوديًا وسبع وستون هللةً لا غير' },
    { EmployeeID: '00007', Amount: '6000.01', Tafqeet: 'فقط ستة آلاف ريال سعودي وهللة لا غير' },
  ],
  'delivery-note': [
    { DeliveryNo: '00123', ItemCode: '00007', [HIJRI_DATE_FIELD]: '١ رمضان ١٤٤٥ هـ' },
    { DeliveryNo: '00007', ItemCode: '00109', [HIJRI_DATE_FIELD]: '١ شوال ١٤٤٥ هـ' },
  ],
  'purchase-order': [
    { OrderNo: 'PO-00123', Amount: '1250.50', [TAFQEET_FIELD]: 'فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمسون هللةً لا غير' },
    { OrderNo: 'PO-00007', Amount: '23.015', [TAFQEET_FIELD]: 'فقط ثلاثة وعشرون دينارًا كويتيًا وخمسة عشر فلسًا لا غير' },
  ],
  'salary-payslip': [
    { PaySlipNo: 'PS-00123', EmployeeID: '00123', Amount: '7400.00', [TAFQEET_FIELD]: 'فقط سبعة آلاف وأربعمئة ريال سعودي لا غير',
      [HIJRI_DATE_FIELD]: '١ رمضان ١٤٤٥ هـ' },
    { PaySlipNo: 'PS-00007', EmployeeID: '00007', Amount: '900.000', [TAFQEET_FIELD]: 'فقط تسعمئة ريال عماني لا غير',
      [HIJRI_DATE_FIELD]: '١ شوال ١٤٤٥ هـ' },
  ],
};
const menaStarterProofs = [];
const starterProgress = () => {};
for (const id of MENA_STARTER_IDS) {
  const { pdfBytes: template, filename, csv, csvFilename } = await generateMenaStarterTemplate(id, settings.fonts);
  const roster = new TextEncoder().encode(csv);
  assert.deepEqual([...roster.subarray(0, 3)], [0xef, 0xbb, 0xbf], id);
  const { headers, rows: parsed } = (await readRoster(roster, csvFilename)).sheets[0]!;
  const rows = parsed.map(({ values }) => values);
  const before = await snapshotSource(template);
  const pdf = await PDFDocument.load(template);
  const { width, height } = pdf.getPage(0).getSize();
  assert.deepEqual([width, height], [595.28, 841.89], id);
  const fields = pdf.getForm().getFields();
  const procurementPayroll = id === 'purchase-order' || id === 'salary-payslip';
  const hasHijri = id === 'delivery-note' || id === 'salary-payslip';
  const tafqeet = fields.find((field) => field.getName() === (procurementPayroll ? TAFQEET_FIELD : 'Tafqeet'));
  if (id === 'receipt-voucher' || id === 'tax-invoice' || id === 'quotation' || id === 'eosb-settlement' || procurementPayroll) {
    assert(tafqeet instanceof PDFTextField && tafqeet.isMultiline(), id);
    assert.equal(tafqeet.acroField.dict.lookup(key('Q'), PDFNumber).asNumber(), 2, id);
  } else assert.equal(tafqeet, undefined, id);
  const generated = new Set([HIJRI_DATE_FIELD, 'Tafqeet', TAFQEET_FIELD,
    ...(id === 'tax-invoice' || id === 'salary-payslip' ? ['Amount'] : []), ...(id === 'tax-invoice' ? ['VatAmount'] : [])]);
  if (id !== 'eosb-settlement') assert.deepEqual(headers, fields.map((field) => field.getName()).filter((name) => !generated.has(name)), id);
  if (id === 'leave-request') {
    assert(pdf.getForm().getTextField('Reason').isMultiline(), id);
  }
  if (id === 'eosb-settlement') {
    assert(pdf.getForm().getTextField('BoundaryNotice').isMultiline(), id);
    assert.match(rows[0]!.BoundaryNotice!, /1\/3.*2\/3 applies strictly after five years.*HRSD \/ Qiwa/u);
    assert.match(rows[0]!.BoundaryNotice!, /المادة ٨٥.*ثلث المكافأة.*الثلثان بعد تجاوز خمس سنوات/u);
    assert.equal(rows[1]!.BoundaryNotice, '');
  }
  if (hasHijri) {
    const target = pdf.getForm().getTextField(HIJRI_DATE_FIELD);
    assert.equal(target.acroField.dict.lookup(key('Q'), PDFNumber).asNumber(), 2, id);
  }
  const worker = createBatchProcessor();
  const checked = await worker({ phase: 'preflight', input: { template, roster, rows, tafqeetRows: rows.map(tafqeetSourceRow),
    hijriRows: hasHijri ? rows.map(hijriSourceRow) : undefined, options: settings } }, starterProgress) as BatchPreflightResult;
  assert.equal(checked.rows.length, 2, id);
  assert(checked.rows.every(({ status }) => status === 'pass'), JSON.stringify(checked.rows));
  const after = rows.map((_, index) => `mena-${id}-${index + 1}.pdf`);
  const previews = after.map((name) => name.replace('.pdf', '-preview.pdf'));
  const zip = await worker({ phase: 'zip', filenames: after }, starterProgress) as BatchZipResult;
  const zipBytes = unzipSync(zip.bytes);
  const printed = `mena-${id}-merged.pdf`;
  const merged = await worker({ phase: 'merged' }, starterProgress) as BatchMergedResult;
  await writeFile(resolve(root, printed), merged.bytes);
  for (const [index, row] of rows.entries()) {
    const name = after[index]!;
    const controls = menaExpected[id]![index]!;
    for (const [field, value] of Object.entries(controls)) {
      if (Object.hasOwn(row, field)) assert.equal(row[field], value, `${id} CSV ${field}`);
    }
    const expected = { ...row, ...controls };
    const bytes = zipBytes[name]!;
    const preview = await worker({ phase: 'preview', rowIndex: index }, starterProgress) as Uint8Array;
    await compareRawPdf(template, bytes, expected, {});
    await compareRawPdf(template, preview, expected, {});
    await writeFile(resolve(root, name), bytes);
    await writeFile(resolve(root, previews[index]!), preview);
    const alignments: ExpectedAlignment = {};
    if (id === 'attendance-sheet' || id === 'leave-request') {
      alignments.EmployeeID = { mode: 'ltr', anchor: 'ltr' };
      alignments['Iqama Number'] = { mode: 'ltr', anchor: 'ltr' };
      alignments.EmployeeName = { mode: 'auto', anchor: index ? 'ltr' : 'rtl' };
    }
    if (id === 'attendance-sheet') alignments.Day01Arrival = { mode: 'center', anchor: 'center' };
    if (id === 'leave-request') alignments.RequestedDays = { mode: 'center', anchor: 'center' };
    if (id === 'eosb-settlement') {
      alignments.EmployeeID = { mode: 'ltr', anchor: 'ltr' };
      alignments.Amount = { mode: 'ltr', anchor: 'ltr' };
      alignments.Tafqeet = { mode: 'rtl', anchor: 'rtl' };
    }
    if (id === 'delivery-note') {
      alignments.DeliveryNo = { mode: 'ltr', anchor: 'ltr' };
      alignments.ItemCode = { mode: 'ltr', anchor: 'ltr' };
      alignments[HIJRI_DATE_FIELD] = { mode: 'auto', anchor: 'rtl' };
    }
    if (procurementPayroll) {
      alignments[id === 'purchase-order' ? 'OrderNo' : 'PaySlipNo'] = { mode: 'auto', anchor: 'ltr' };
      alignments.Amount = { mode: 'auto', anchor: 'ltr' };
      alignments[TAFQEET_FIELD] = { mode: 'auto', anchor: 'rtl' };
      if (hasHijri) alignments[HIJRI_DATE_FIELD] = { mode: 'auto', anchor: 'rtl' };
    }
    cases.push({ before, after: name, values: expected, alignments, label: `MENA ${id} row ${index + 1}` });
  }
  menaStarterProofs.push({ id, before, after, previews, printed, sizePt: [width, height],
    header: ['Sample Organization / مؤسسة نموذجية', ...menaHeaders[id]], filename });
}

const nitaqatInput = { saudiCount: 6, nonSaudiCount: 14, weightedSaudiCount: 2, saudiWeightBps: 5000 };
const nitaqatSummarySource = await generateNitaqatSummaryTemplate(settings.fonts);
const nitaqatSummaryFilled = await generateNitaqatSummaryPdf(nitaqatInput, calculateSaudiNitaqat(nitaqatInput), settings.fonts);
const nitaqatExpected = { SaudiCount: '6', NonSaudiCount: '14', WeightedSaudiCount: '2', WeightedNonSaudiCount: '0',
  SaudiWeight: '50.00%', NonSaudiWeight: '100.00%', SaudiWeightedWorkers: '7.0000', NonSaudiWeightedWorkers: '14.0000',
  SaudizationPercentage: '33.33%', PlanningTarget: '30.00%', PlanningBand: 'Meets planning target / يبلغ هدف التخطيط' };
await compareRawPdf(nitaqatSummarySource.pdfBytes, nitaqatSummaryFilled.pdfBytes, nitaqatExpected, {});
await writeFile(resolve(root, nitaqatSummaryFilled.filename), nitaqatSummaryFilled.pdfBytes);
const nitaqatSummaryBefore = await snapshotSource(nitaqatSummarySource.pdfBytes);
cases.push({ before: nitaqatSummaryBefore, after: nitaqatSummaryFilled.filename, values: nitaqatExpected, label: 'A11 Nitaqat planning summary' });
const nitaqatSummaryProof = { before: nitaqatSummaryBefore, labels: ['Saudization Planning Summary', 'ملخص التخطيط للتوطين',
  SAUDI_NITAQAT_DISCLAIMER.en, SAUDI_NITAQAT_DISCLAIMER.ar] };

const p3PayrollProofs = [];
const { pdfBytes: p3PayrollSource } = await renderStarterTemplate('salary-payslip', estimatedSaudiPayslip, settings.fonts);
const p3PayrollBefore = await snapshotSource(p3PayrollSource);
for (const { input, totals } of p3PayrollProofRows) {
  const artifact = await createP2PdfDownload({ kind: 'mena', templateId: 'salary-payslip', input }, settings);
  const values = { ...input.values, ...totals, [TAFQEET_FIELD]: convertTafqeet(totals.Amount, 'SAR').text,
    [HIJRI_DATE_FIELD]: '١ رمضان ١٤٤٥ هـ' };
  await compareRawPdf(p3PayrollSource, artifact.bytes, values, {});
  const label = `P3 payroll ${input.saudiPayroll.nationality}`;
  const after = `p3-payroll-${input.saudiPayroll.nationality}.pdf`;
  const printed = after.replace('.pdf', '-printed.pdf');
  await writeFile(resolve(root, after), artifact.bytes);
  await writeFile(resolve(root, printed), await createMergedPdf([{ filename: after, pdfBytes: artifact.bytes }]));
  cases.push({ before: p3PayrollBefore, after, values, label });
  p3PayrollProofs.push({ label, before: p3PayrollBefore, after, printed, totals, employeeId: input.values.EmployeeID,
    notices: [...estimatedSaudiPayslip.introduction], privateInputs: [input.saudiPayroll.nationalId, input.saudiPayroll.iban] });
}

const cjkFont = await readFile(asset('public/fonts/NotoSansSC-Subset-Regular.ttf'));
const cjkFontSha256 = createHash('sha256').update(cjkFont).digest('hex');
const commercialProofs = [];
for (const [index, id] of p2CommercialTemplates.entries()) {
  const chinese = id.startsWith('zh-');
  const financial = id !== 'zh-certificate';
  const parts = id.endsWith('invoice') || id.endsWith('quotation');
  const expectedSubject = parts ? chinese ? '精密零件' : 'Precision parts' : chinese ? '张三' : 'Alex Morgan';
  const minimumAmount = chinese ? '人民币壹万肆仟肆佰陆拾肆元整' : 'Three thousand one hundred seventy-five US dollars and 20/100';
  const fullAmount = parts
    ? chinese ? '人民币壹万伍仟壹佰捌拾柒元贰角' : 'Three thousand three hundred thirty-three US dollars and 96/100'
    : id.endsWith('payslip')
      ? chinese ? '人民币壹万肆仟伍佰壹拾肆元贰角伍分' : 'Three thousand two hundred twenty-five US dollars and 45/100'
      : minimumAmount;
  const samples = ['minimal', 'full-hidden', 'full-slot', 'full-image'] as const;
  for (const variant of samples) {
    const full = variant !== 'minimal';
    const input = commercialSample(id, full);
    const diameterMm = index % 2 === 0 ? 45 : 32;
    const stamp = variant === 'full-hidden' ? { mode: 'hidden' as const }
      : variant === 'full-slot' ? { mode: 'blank-slot' as const }
        : variant === 'full-image' ? { mode: 'image' as const, format: 'png' as const, bytes: commercialStampBytes(), diameterMm: diameterMm === 45 ? 99 : 1 }
          : undefined;
    const result = await buildCommercialPdf(id, { ...input, ...(stamp && { stamp }) }, { ...(chinese && { cjkFont }) });
    const defaultSlot = ['en-receipt', 'zh-receipt', 'zh-certificate'].includes(id);
    const slot = variant === 'full-slot' || (variant === 'minimal' && defaultSlot);
    const expectedText = [
      expectedSubject, ...(financial ? [full ? fullAmount : minimumAmount] : ['工程师']),
      ...(full ? [chinese ? '华星贸易有限公司' : 'Northwind Parts', '00918432', '00123'] : []),
      ...(slot ? [chinese ? '公司盖章处' : 'Authorized Stamp'] : []),
    ];
    if (variant === 'full-image') assert(result.warnings.some(({ code }) => code === 'low-resolution'), id);
    const pdf = 'p2-' + id + '-' + variant + '.pdf';
    await writeFile(resolve(root, pdf), result.bytes);
    commercialProofs.push({
      id, variant, pdf, chinese, financial, expectedText, slot, layout: result.layout,
      sha256: createHash('sha256').update(result.bytes).digest('hex'),
      ...(chinese && { cjkFontSha256 }),
      ...(variant === 'full-image' && { image: { diameterMm, widthPx: 240, heightPx: 160 } }),
    });
  }
}

for (const id of Object.keys(p25Certificates) as Array<keyof typeof p25Certificates>) {
  const { language, title, recipient, issuer, reason, signatory } = p25Certificates[id];
  const chinese = language === 'zh';
  const arabic = language === 'ar';
  for (const variant of ['minimal', 'full-hidden', 'full-slot', 'full-image'] as const) {
    const full = variant !== 'minimal';
    const input = certificateProofInput(id, full);
    const stamp = variant === 'full-hidden' ? { mode: 'hidden' as const }
      : variant === 'full-slot' ? { mode: 'blank-slot' as const }
        : variant === 'full-image' ? { mode: 'image' as const, format: 'png' as const, bytes: commercialStampBytes(), diameterMm: 40 }
          : undefined;
    const result = await buildCommercialPdf(id, { ...input, ...(stamp && { stamp }) },
      { ...(chinese && { cjkFont }), ...(arabic && { fonts: settings.fonts }) });
    if (variant === 'full-image') assert(result.warnings.some(({ code }) => code === 'low-resolution'), id);
    const pdf = `p25-${id}-${variant}.pdf`;
    await writeFile(resolve(root, pdf), result.bytes);
    commercialProofs.push({
      id, variant, pdf, language, chinese, financial: false, appreciation: true,
      expectedText: [
        recipient, title, issuer, reason, '2024-03-11',
        ...(arabic ? ['١ رمضان ١٤٤٥ هـ'] : []),
        ...(full ? ['00123', '12.5', signatory] : []),
      ],
      slot: variant === 'minimal' || variant === 'full-slot',
      layout: result.layout,
      sha256: createHash('sha256').update(result.bytes).digest('hex'),
      ...(chinese && { cjkFontSha256 }),
      ...(variant === 'full-image' && { image: { diameterMm: 40, widthPx: 240, heightPx: 160 } }),
    });
  }
}

const r2Rotations = [0, 90, 180, 270];
const r2Form = await PDFDocument.create({ updateMetadata: false });
const r2Fields = r2Form.getForm();
const r2Recipient = r2Fields.createTextField('Recipient');
const r2Reference = r2Fields.createTextField('Reference');
for (const rotation of r2Rotations) {
  const page = r2Form.addPage([420, 300]);
  page.setRotation(degrees(rotation));
  r2Recipient.addToPage(page, { x: 37, y: 180, width: 344, height: 44 });
  r2Reference.addToPage(page, { x: 37, y: 99, width: 344, height: 32 });
}
r2Reference.setText('OLD NOTE 00017');
r2Reference.acroField.dict.set(key('DV'), PDFHexString.fromText('OLD NOTE 00017'));
const r2Source = await r2Form.save();
const r2Before = await snapshotSource(r2Source);
const r2Requests: P2PdfRequest[] = [];
const r2Merged = { pdf: 'r2-mixed-rotated-merged.pdf', rows: [] as string[], rotations: r2Rotations, chinese: ['张三', '李明'] };
for (const [index, arabic] of ['عَلِيّ', 'مُحَمَّد'].entries()) {
  const values = { Recipient: `${arabic} ${r2Merged.chinese[index]}`, Reference: '' };
  const filename = `r2-mixed-rotated-${index + 1}.pdf`;
  const request = { kind: 'custom', input: { bytes: r2Source, values, filename } } as const;
  const artifact = await createP2PdfDownload(request, { ...settings, cjkFont });
  const editable = (await PDFDocument.load(artifact.bytes)).getForm();
  assert.equal(editable.getTextField('Recipient').getText(), values.Recipient);
  const cleared = editable.getTextField('Reference');
  assert.equal(cleared.getText() ?? '', '');
  assert(!cleared.acroField.dict.has(key('DV')));
  await writeFile(resolve(root, filename), artifact.bytes);
  cases.push({ before: r2Before, after: filename, values, label: `R2 mixed rotated custom form ${index + 1}`, customFont: true });
  r2Requests.push(request);
  r2Merged.rows.push(filename);
}
const r2Print = await createP2MergedPdf(r2Requests, { ...settings, cjkFont }, r2Merged.pdf);
const r2Printed = await PDFDocument.load(r2Print.bytes);
assert(!r2Printed.catalog.has(key('AcroForm')));
assert.deepEqual(r2Printed.getPages().map(page => page.getRotation().angle), [...r2Rotations, ...r2Rotations]);
for (const page of r2Printed.getPages()) {
  assert((page.node.Annots()?.asArray() ?? []).every(ref =>
    r2Printed.context.lookup(ref, PDFDict).get(key('Subtype')) !== key('Widget')));
}
await writeFile(resolve(root, r2Merged.pdf), r2Print.bytes);

await writeFile(resolve(root, 'manifest.json'), JSON.stringify({ cases, merged: { pdf: mergedName, rows: staged.map(({ filename }) => filename) }, mixedMerged, m4Merged, coveredMerged, choiceZip, watermarkProofs, qrProofs, impositionProofs, studioProofs, m20Proof, packetProof, m24Proofs, m27Summary, m28Proofs, m29Proof, m30Proof, m32Proof, m33Proof, m34Proof, m35Proof, menaStarterProofs, nitaqatSummaryProof, p3PayrollProofs, commercialProofs, r2Merged, leadingZeros: { csv: ids, xlsx: ids }, m2Templates: m2TemplateResults, publicTemplates: templateResults }, null, 2));
console.log(`pdf-lib: ${cases.length} fills verified, 4 protections rejected, CSV/XLSX IDs and ZIP verified (${root}).`);
