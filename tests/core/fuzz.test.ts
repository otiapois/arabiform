import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { posix, resolve, win32 } from 'node:path';
import fontkit, { type Font } from '@pdf-lib/fontkit';
import fc, { type IAsyncProperty } from 'fast-check';
import { unzipSync, zipSync } from 'fflate';
import Papa from 'papaparse';
import { decodePDFRawStream, degrees, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRawStream, PDFString } from 'pdf-lib';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createCustodyManifest, hashCustodySources, sha256 } from '../../src/core/audit/custody';
import { gregorianToHijri, hijriToGregorian } from '../../src/core/calculators/hijri-converter';
import { calculateSaudiEosb } from '../../src/core/calculators/saudi-eosb';
import { calculateSaudiNitaqat } from '../../src/core/calculators/saudi-nitaqat';
import { numberToChineseRmb } from '../../src/core/commercial/chinese-rmb';
import { numberToEnglishWords } from '../../src/core/commercial/english-words';
import { buildCommercialPdf, planCommercialDocument } from '../../src/core/commercial/index';
import { auditBidiRows, cleanSafeBidiIssues } from '../../src/core/prepress/bidi-preflight';
import { safeZoneDeficits } from '../../src/core/prepress/geometry';
import { createFontIntegrityVerifier } from '../../src/core/pdf/tashkeel-integrity';
import { isSafeLocalPath, parseCliArgs } from '../../src/core/cli/arguments';
import { dispatchCli } from '../../src/core/cli/dispatch';
import { buildCliRecipe, getCliRecipeDefaults } from '../../src/core/cli/recipe-builder';
import { createCustodyQrRecords } from '../../src/core/custody/records';
import { consolidateCustodyLedgers } from '../../src/core/custody/consolidator';
import { parseCustodyManifest, verifyCustodyPdf, verifyCustodyQr } from '../../src/core/custody/verify';
import { createDispatchPack, prepareDispatchRows, previewDispatch, unsafeDispatchFilenameRows } from '../../src/core/dispatch/eml-pack';
import { compareBatches } from '../../src/core/diff/batch-diff';
import { extractBatch } from '../../src/core/extractor/extract';
import { makeSpreadsheets } from '../../src/core/extractor/spreadsheets';
import { parseBatchDraft, serializeBatchDraft, type BatchDraft } from '../../src/core/draft/batch-draft';
import { validateMappingPreset } from '../../src/core/draft/mapping-preset';
import { isSafeGroupedPdfPath, planGroupedOutput, validateGroupingPlan } from '../../src/core/export/grouping';
import { planSplitPrint } from '../../src/core/export/print-job';
import { preflightPacket, type PacketManifest, type PacketTemplate } from '../../src/core/packet/assembler';
import { estimatePrintJob, type PrintSheetTotals } from '../../src/core/export/print-estimator';
import { authorFlatPdf, inspectFlatPdf, type FieldDraftSpec } from '../../src/core/designer/author';
import { clampDisplayRect, displayToSource, sourceToDisplay, type DesignerPage, type NormalizedRect } from '../../src/core/designer/geometry';
import { loadFieldLayout, saveFieldLayout } from '../../src/core/designer/layout';
import { validateFieldRect } from '../../src/core/designer/spec';
import { createAudit, createFlattenedZip, createZip, getWidgetOverlays, inspectCustomFont, inspectTemplate, matchChoice, preflightRow, prepareRowPreflight, type AlignOverride } from '../../src/core/pdf';
import { approvalSealLayout, layoutSealLabels, prepareApprovalSeal, sealPresetLayout } from '../../src/core/pdf/approval-seal';
import type { ApprovalSealSettings } from '../../src/core/pdf/approval-seal-settings';
import { BUILT_IN_SEAL_PRESETS, MAX_SEAL_PRESET_BYTES, parseSealPreset, SEAL_GEOMETRIES, SEAL_INKS, SEAL_PRESET_IDS,
  serializeSealPreset, type SealGeometry, type SealPreset } from '../../src/core/pdf/seal-presets';
import { applyNumeralPolicy } from '../../src/core/shaping/numerals';
import { maskText } from '../../src/core/shaping/redaction';
import { stampImagePlacement } from '../../src/core/stamp/embed-stamp';
import { removeWhiteBackgroundRgba } from '../../src/web/stamp/remove-white-bg';
import { BUILTIN_TEMPLATES, findBuiltinTemplate } from '../../src/web/p2/simple-templates';
import { readTemplateQuery } from '../../src/web/p2/template-query';
import { appreciationSamples, appreciationTemplateIds, commercialSample, p2CommercialTemplates } from './p2-commercial-proof';
import { suggestBatchFontSize } from '../../src/core/pdf/batch-font-suggestion';
import { CAPACITY_SAMPLE_LIMIT, inspectTemplateCapacities } from '../../src/core/pdf/capacity-inspector';
import { createGeneratedZip, createSplitMergedZip } from '../../src/core/pdf/exports';
import { fourUpLayout, imposeRecordPages, impositionLayout, TRIM_MARK_WEIGHT, trimMarkLines } from '../../src/core/pdf/imposition';
import { recordAtSlot, sheetForRecord, type FourUpOptions } from '../../src/core/pdf/imposition-settings';
import { createPrintCertificate } from '../../src/core/pdf/print-certificate';
import { inspectPrintMargins } from '../../src/core/pdf/margin-preflight';
import { coverTableLayout, paginateCoverRows, prependMergeCover } from '../../src/core/pdf/merge-cover';
import { createMonochromeProof, grayContrastAgainstPaper } from '../../src/core/pdf/monochrome';
import { encodeQr, resolveQrPayload } from '../../src/core/pdf/qr-encoder';
import { prepareQrStamp, qrStampLayout } from '../../src/core/pdf/qr-stamp';
import { prepareSealHarfBuzz } from '../../src/core/pdf/seal-harfbuzz';
import type { RectangleBounds } from '../../src/core/pdf/template';
import { createShaper, fitText } from '../../src/core/pdf/shaping';
import { preparePrintStamp, watermarkLayout } from '../../src/core/pdf/watermark';
import { selectBoundaryRows } from '../../src/core/preflight/spotlight';
import { createBatchProcessor } from '../../src/core/worker/batch';
import { conditionalRuleColumns, prepareConditionalFields, type ConditionalFieldRule } from '../../src/core/rules/conditional-fields';
import { resolveRowSelection, type RowSelection } from '../../src/core/worker/row-selection';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { deriveGuidedStepState, generateQuickStarterCsv } from '../../src/core/ux/guided-flow';
import { inspectRosterWorkbook, makeFilenames, planFilenames, readRoster, type RosterSheet } from '../../src/core/roster';
import { filenameKey } from '../../src/core/roster/filenames';
import { applyRosterHygiene, previewRosterHygiene } from '../../src/core/roster/hygiene';
import { joinLookup } from '../../src/core/roster/lookup-join';
import { localVirtualDate, resolveVirtualColumn, resolveVirtualMapping, VIRTUAL_COLUMNS, virtualFilenameToken } from '../../src/core/roster/virtual-columns';
import { generateStudioTemplate, STUDIO_ACCENT_PALETTES, STUDIO_HEADER_LANGUAGES, STUDIO_TEMPLATE_IDS } from '../../src/core/studio/templates';
import { convertTafqeet, TAFQEET_CURRENCIES } from '../../src/core/tafqeet/engine';
import { prepareTafqeetBatch } from '../../src/core/tafqeet/batch-values';
import { MENA_SALARY_PAYSLIP_SUBJECT, TAFQEET_FIELD } from '../../src/core/tafqeet/fields';
import { generateMenaStarterTemplate, MENA_STARTER_IDS } from '../../src/core/templates/mena-starters';
import { inspectTemplateDiff, migrateTemplatePreset } from '../../src/core/template/diff-migrator';
import { prepareRosterSchema } from '../../src/core/validation/roster-schema';
import type { BatchMergedResult, BatchPreflightResult, BatchSplitResult, BatchZipResult, MergeCoverSheet } from '../../src/core/worker/protocol';

import { proveQrMatrix } from './qr-proof';
import { chromaticOperator, monochromeFixture, pageOperators, pdfOperators, textWidgetStream } from './m29-proof';
import { lookupCsv, lookupWorkbook } from './m30-lookup-proof';
import { archivePathProperty } from './m32-path-fuzz';
import { statementArithmeticProperty, statementConflictProperty } from './m33-statement-fuzz';
import { gosiHalalaProperty, portableTemplateProperty, savedSaudiPayslipProperty, wpsIdentityAndNetProperty } from './p3-payroll-template-fuzz';
import { blankCustomPdfProperty, eosbDeductionsProperty, eosbPdfProperty, exactInvoiceProperty, invoicePdfProperty,
  mixedCjkPdfProperty, quotedTsvProperty, rotatedFlattenProperty, uploadedBlankPdfProperty, uploadedHeaderProperty } from './r2-hardening-fuzz';

const seed = 0x4a216d32;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const key = PDFName.of;
let acceptedCases = 0;
let discardedCases = 0;
let failedProperties = 0;

describe('seeded M29 DeviceGray PDF operators and print settings', () => {
  const colorMode = 'monochrome-print';
  const names = fc.constantFrom('مُحَمَّد سَالِم', 'سَلْمَى بِنْت يَاسِين', 'Maryam Salem', 'ليلى Office A', 'بَنِي يَمَن');
  const fontsReady = Promise.all([readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf')])
    .then(([arabic, latin]) => ({ arabic, latin }));

  it('checks 1,000 saved mapped appearances against colored source widgets and rotates the unchanged stock', async () => {
    const fonts = await fontsReady;
    await verify(fc.asyncProperty(names, fc.integer({ min: 0, max: 99999 }), fc.integer({ min: 0, max: 99 }),
      fc.constantFrom(0, 90, 180, 270), async (Name, id, green, rotation) => {
        const source = await monochromeFixture({ colored: true, color: green / 100, rotation });
        const values = { Name, ID: String(id).padStart(5, '0') };
        const filled = await preflightRow(source, values, { fonts, colorMode });
        expect(filled.status).toBe('pass');
        const [original, rendered] = await Promise.all([source, filled.pdfBytes!].map((bytes) => PDFDocument.load(bytes)));
        expect(pageOperators(rendered!)).toBe(pageOperators(original!));
        expect(textWidgetStream(rendered!, 'Keep').getContents()).toEqual(textWidgetStream(original!, 'Keep').getContents());
        for (const field of Object.keys(values)) {
          const appearance = pdfOperators(textWidgetStream(rendered!, field));
          expect(appearance).not.toMatch(chromaticOperator);
          expect(appearance).toMatch(/^1 g$/m);
          const gray = /^(\d+(?:\.\d+)?) g$/gm;
          const ink = Number([...appearance.matchAll(gray)].at(-1)![1]);
          expect(grayContrastAgainstPaper(ink)).toBeGreaterThanOrEqual(7);
        }
      }), 1000);
  });

  it('checks 500 stamped vector streams across QR values, seal shapes and translucent watermark settings', async () => {
    const fonts = await fontsReady;
    const arabicLayout = await prepareSealHarfBuzz(fonts);
    await verify(fc.asyncProperty(fc.constantFrom(...SEAL_PRESET_IDS), fc.constantFrom(...SEAL_GEOMETRIES), fc.constantFrom(...SEAL_INKS),
      fc.integer({ min: 8, max: 30 }), fc.integer({ min: 0, max: 99999 }), fc.constantFrom(0, 90, 180, 270),
      async (id, geometry, ink, density, value, rotation) => {
        const doc = await PDFDocument.create({ updateMetadata: false });
        const page = doc.addPage([410, 530]);
        page.setRotation(degrees(rotation));
        const qr = prepareQrStamp({ placement: 'bottom-right', sizePt: 56, payloads: ['M29-' + value] })([page], 0);
        const seal = prepareApprovalSeal({ ...BUILT_IN_SEAL_PRESETS[id], geometry, ink, placement: 'top-left' }, fonts,
          undefined, arabicLayout, colorMode);
        await seal.paint(doc, seal.layout([page], qr.footprints));
        const sealContent = pageOperators(doc);
        expect(sealContent).not.toMatch(chromaticOperator);
        const sealGray = Number(/^([.\d]+) G$/m.exec(sealContent)![1]);
        expect(grayContrastAgainstPaper(sealGray)).toBeGreaterThanOrEqual(10);
        const opacity = density / 100;
        await preparePrintStamp({ kind: 'draft-ar', angle: 45, opacity }, fonts, colorMode)(doc);
        expect(pageOperators(doc).slice(sealContent.length)).toMatch(/^0\.25 g$/m);
        const beforeQr = pageOperators(doc);
        qr.paint([page]);
        const qrContent = pageOperators(doc).slice(beforeQr.length);
        expect(qrContent).not.toMatch(chromaticOperator);
        expect([...qrContent.matchAll(/^([.\d]+) g$/gm)].map((match) => Number(match[1]))).toEqual([1, 0]);
        const proof = createMonochromeProof(colorMode, { seal: true, qr: true, watermark: opacity })!;
        const composite = 1 - 0.75 * opacity;
        const expected = 1.05 / (((composite + 0.055) / 1.055) ** 2.4 + 0.05);
        expect(proof.contrastRatios.qr).toBe(21);
        expect(proof.contrastRatios.watermark).toBeCloseTo(expected, 13);
      }), 500);
  });

  it('checks 500 cover streams and roundtrips v1–v15 settings', async () => {
    const fonts = await fontsReady;
    await verify(fc.asyncProperty(fc.constantFrom('en' as const, 'ar' as const, 'bilingual' as const), fc.integer({ min: 0, max: 99999 }), fc.boolean(),
      async (locale, id, mono) => {
        const doc = await PDFDocument.create({ updateMetadata: false });
        doc.addPage();
        const filename = `M29-${id}.pdf`;
        const options = { locale, templateName: filename, exportedAt: '2028-02-29', preflight: { fonts },
          flagged: 0, skipped: 0, rowNumbers: [1] };
        expect(await prependMergeCover(doc, [{ filename, pageCount: 1 }], options, undefined, undefined, colorMode)).toBe(1);
        const content = pageOperators(doc);
        expect(content).not.toMatch(chromaticOperator);
        expect(content).toMatch(/^0 g$/m);
        expect(content).toMatch(/^0\.35 G$/m);

        const v1 = { version: 1, mapping: { ID: 'ID' }, filenamePattern: filename, minFontSize: 8, font: 'auto' };
        const v2 = { ...v1, version: 2, flattenZip: true };
        const v3 = { ...v2, version: 3, includeCoverSheet: true };
        const v4 = { ...v3, version: 4, alignOverrides: {} };
        const v5 = { ...v4, version: 5, watermark: { kind: 'none' } };
        const v6 = { ...v5, version: 6, virtualMappings: {} };
        const v7 = { ...v6, version: 7, qrStamp: { placement: 'none' }, coverLanguage: locale };
        const v8 = { ...v7, version: 8, imposition: '2-up' };
        const v9 = { ...v8, version: 9, groupByColumn: null };
        const v10 = { ...v9, version: 10, fieldTypography: {}, approvalSeal: null };
        const v11 = { ...v10, version: 11, conditionalRules: [] };
        const v12 = { ...v11, version: 12, fourUpOrder: 'sequential', centerCutGuides: false };
        const v13 = { ...v12, version: 13, schemaRules: [] };
        const v14 = { ...v13, version: 14, approvalSeal: BUILT_IN_SEAL_PRESETS.approved };
        const v15 = { ...v14, version: 15, colorMode: mono ? colorMode : 'color' };
        for (const preset of [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11, v12, v13, v14, v15]) {
          expect(validateMappingPreset(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
        }
      }), 500);
  });

  it('checks 500 generated 2-up/4-up sheet streams for native gray trim and center guides', async () => {
    await verify(fc.asyncProperty(fc.integer({ min: 290, max: 680 }), fc.integer({ min: 290, max: 760 }),
      fc.constantFrom('2-up' as const, '4-up' as const), fc.boolean(), async (width, height, imposition, centerCutGuides) => {
        const doc = await PDFDocument.create({ updateMetadata: false });
        const page = doc.addPage([width, height]);
        page.drawRectangle({ x: 10, y: 20, width: 40, height: 30 });
        const geometry: Awaited<ReturnType<typeof inspectTemplate>>['pages'] = [{
          printBounds: [0, 0, width, height], rotation: 0, width, height, userUnit: 1, visibleBox: { x: 0, y: 0, width, height },
        }];
        const options = imposition === '4-up' ? { fourUpOrder: 'sequential', centerCutGuides } as const : undefined;
        const imposed = await imposeRecordPages(doc, geometry, imposition, options);
        const content = pageOperators(imposed.doc);
        expect(content).not.toMatch(chromaticOperator);
        expect(content).toMatch(/^0\.35 G$/m);
        expect(/^0\.55 G$/m.test(content)).toBe(imposition === '4-up' && centerCutGuides);
      }), 500);
  });
});

vi.setConfig({ testTimeout: 180_000 });

const mixedText = fc.oneof(
  fc.array(fc.constantFrom('ن', 'ى', 'م', 'ي', 'ق', 'ب', 'أ', 'ـ', 'َ', 'ِ', 'ُ', 'ْ', 'ّ', 'ً', '١', '٢', '٠',
    'Name', ' ', '00123', '(A)', '#00123', '+966 50 012 3456', 'ع\u200dر', 'ع\u200cر', '🙂', '𐍈',
    '\u200e', '\u200f', '\u061c', '\u2066', '\u2067', '\u2069', '\u202e', '\u2028', '\x00', '\x1f', '\r\n', '\t', '\uD800'), { minLength: 1, maxLength: 22 }).map((chunks) => chunks.join('')),
  fc.constantFrom('مُحَمَّد سَالِم', 'بَنِي يَمَن', 'اَلْعَرَبِيَّةُ', 'الطلب #00123 - Riyadh 2026', '(أحمد - 0045)',
    '+966 50 012 3456', '١٢٣٤٥٦', '00123', '00007', 'ع\u200dر', 'ع\u200cر', 'نَ\u0651\u0652\u064E', 'مُحَـمَّد'),
  fc.constantFrom('ب', 'مُ', 'A', '🙂', '0', 'A نَ ').map((piece) => piece.repeat(500)),
  fc.string({ minLength: 1, maxLength: 28 }),
);

async function verify<T extends unknown[]>(property: IAsyncProperty<T>, numRuns: number, examples?: T[]) {
  const details = await fc.check(property, { seed, numRuns, examples });
  discardedCases += details.numSkips;
  if (details.failed) failedProperties++;
  if (details.failed) throw new Error(`Replay seed ${details.seed}, path ${details.counterexamplePath}: ${fc.stringify(details.counterexample)}`, { cause: details.errorInstance });
  expect(details.numRuns).toBe(numRuns);
  expect(details.numSkips).toBe(0);
  acceptedCases += details.numRuns;
}

afterAll(() => {
  console.info(`fast-check seed ${seed}: ${acceptedCases} total accepted cases, ${discardedCases} discarded, ${failedProperties} failed properties.`);
  expect(discardedCases).toBe(0);
  expect(failedProperties).toBe(0);
  expect(acceptedCases).toBeGreaterThanOrEqual(107_000);
});

describe('seeded R2 hardening', () => {
  it('checks 1,400 exact EOSB estimates, deductions, resignation boundaries, and invalid inputs', async () => {
    await verify(eosbDeductionsProperty(), 1_400);
  }, 30_000);

  it('reads exact net halalas, Tafqeet and Art. 85 notices from 16 EOSB PDFs', async () => {
    await verify(await eosbPdfProperty(), 16);
  }, 180_000);

  it('reads 64 blank custom PDFs with only selected user-provided content', async () => {
    await verify(blankCustomPdfProperty(), 64);
  }, 180_000);

  it('checks 1,400 exact-first, alias, suggestion, and ambiguous header plans', async () => {
    await verify(uploadedHeaderProperty(), 1_400);
  }, 30_000);

  it('reads 64 filled PDFs with a write, a deliberate clear, and an untouched prefilled field', async () => {
    await verify(await uploadedBlankPdfProperty(), 64);
  }, 180_000);

  it('checks 1,400 quoted TSV documents, malformed records, and physical row numbers', async () => {
    await verify(quotedTsvProperty(), 1_400);
  }, 30_000);

  it('checks exact invoice line and tax rounding in 1,600 independent amounts', async () => {
    await verify(exactInvoiceProperty(), 1_600);
  }, 30_000);

  it('reads rounded subtotals, taxes and final totals from 32 invoice PDFs', async () => {
    await verify(invoicePdfProperty(), 32);
  }, 180_000);

  it('checks 24 mixed Arabic-CJK PDFs for lazy font loading and valid embedded glyphs', async () => {
    await verify(await mixedCjkPdfProperty(), 24);
  }, 180_000);

  it('checks 32 merged PDFs for painted text, preserved page rotations, and zero widgets', async () => {
    await verify(await rotatedFlattenProperty(), 32);
  }, 180_000);
});

describe('seeded P3 Saudi payroll and portable custom templates', () => {
  it('checks 2,500 GOSI estimates with integer halala rounding and the contributory cap', async () => {
    await verify(gosiHalalaProperty(), 2_500);
  });

  it('checks 1,500 offline WPS records with a separate IBAN checksum oracle', async () => {
    await verify(wpsIdentityAndNetProperty(), 1_500);
  });

  it('checks 1,100 portable template roundtrips and rejects polluted, out-of-bounds and oversized records', async () => {
    await verify(await portableTemplateProperty(), 1_100);
  });

  it('checks 24 generated Saudi payslips and their saved text and widget appearances', async () => {
    await verify(await savedSaudiPayslipProperty(), 24);
  });
});

const englishDigits = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const englishTens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const largeEnglishUnits = { thousand: 1_000n, million: 1_000_000n, billion: 1_000_000_000n };
const chineseDigits = '零壹贰叁肆伍陆柒捌玖';
const chineseUnits = { 拾: 10n, 佰: 100n, 仟: 1000n, 万: 10_000n, 亿: 100_000_000n };
const minorAsDecimal = (minor: bigint) => (minor / 100n).toString() + '.' + (minor % 100n).toString().padStart(2, '0');

function readEnglishMajor(words: string) {
  let total = 0n;
  let group = 0n;
  for (const word of words.toLowerCase().split(/[ -]/u)) {
    const digit = englishDigits.indexOf(word);
    const ten = englishTens.indexOf(word);
    if (digit >= 0) group += BigInt(digit);
    else if (ten >= 2) group += BigInt(ten * 10);
    else if (word === 'hundred') group *= 100n;
    else if (Object.hasOwn(largeEnglishUnits, word)) {
      total += group * largeEnglishUnits[word as keyof typeof largeEnglishUnits];
      group = 0n;
    } else break;
  }
  return total + group;
}

function readChineseMinor(words: string) {
  const [major, fraction] = words.slice('人民币'.length).split('元');
  let group = 0n;
  let total = 0n;
  let digit = 0n;
  for (const character of fraction === undefined ? '' : major!) {
    const next = chineseDigits.indexOf(character);
    if (next >= 0) digit = BigInt(next);
    else {
      const unit = chineseUnits[character as keyof typeof chineseUnits];
      if (unit >= 10_000n) {
        total += (group + digit) * unit;
        group = 0n;
      } else group += digit * unit;
      digit = 0n;
    }
  }
  const parts = fraction ?? major!;
  const before = (unit: string) => {
    const index = parts.indexOf(unit);
    return index < 1 ? 0n : BigInt(chineseDigits.indexOf(parts[index - 1]!));
  };
  return (total + group + digit) * 100n + before('角') * 10n + before('分');
}

describe('seeded P2 exact commercial documents and user marks', () => {
  const minorAmounts = fc.oneof(fc.bigInt({ min: 0n, max: 9_999n }), fc.bigInt({ min: 0n, max: 99_999_999_999_999n }));

  it('reads 420 English currency values back to exact minor units', async () => {
    await verify(fc.asyncProperty(minorAmounts, fc.constantFrom('USD', 'GBP', 'EUR', 'CAD', 'AUD', 'SAR', 'AED'), async (minor, currency) => {
      const words = numberToEnglishWords(minorAsDecimal(minor), currency);
      expect(readEnglishMajor(words)).toBe(minor / 100n);
      expect(words).toMatch(new RegExp(' and ' + (minor % 100n).toString().padStart(2, '0') + '/100$'));
      expect(() => numberToEnglishWords('-' + minorAsDecimal(minor), currency)).toThrow();
    }), 420);
  });

  it('reads 460 RMB financial-uppercase values back without losing interior zero groups', async () => {
    await verify(fc.asyncProperty(minorAmounts, fc.integer({ min: 0, max: 2 }), async (seeded, shape) => {
      const minor = shape === 0 ? seeded : shape === 1 ? (seeded / 10_000n) * 10_000n + seeded % 10n : seeded / 100n * 100n;
      const words = numberToChineseRmb(minorAsDecimal(minor));
      expect(words).toMatch(/^人民币[零壹贰叁肆伍陆柒捌玖拾佰仟万亿元角分整]+$/u);
      expect(words).not.toContain('零零');
      expect(readChineseMinor(words)).toBe(minor);
      expect(words.endsWith('分')).toBe(minor % 10n !== 0n);
      if (minor % 100n === 0n) expect(words.endsWith('元整')).toBe(true);
      expect(() => numberToChineseRmb(minorAsDecimal(minor) + '1')).toThrow();
    }), 460);
  });

  it('validates 512 complete and compact input pairs across all eight commercial templates', async () => {
    await verify(fc.asyncProperty(fc.integer({ min: 1, max: 9_999_999 }), fc.integer({ min: 1, max: 30 }),
      fc.array(fc.constantFrom('A', 'K', '元', '贸'), { minLength: 1, maxLength: 6 }), async (cents, quantity, suffix) => {
        for (const id of p2CommercialTemplates) {
          const isChinese = id.startsWith('zh-');
          const companyName = isChinese ? '华星' + suffix.join('').replace(/[AK]/gu, '商') : 'Northwind ' + suffix.join('').replace(/[元贸]/gu, 'B');
          function input(full: boolean) {
            const sample = commercialSample(id, full);
            const amount = minorAsDecimal(BigInt(cents));
            return {
              ...sample, ...(full && { companyName }),
              ...(sample.amount !== undefined && { amount }),
              ...(sample.baseSalary !== undefined && { baseSalary: amount }),
              ...(sample.lineItems && { lineItems: sample.lineItems.map(row => ({ ...row, unitPrice: amount, quantity: String(quantity) })) }),
              // This generated net remains nonnegative even with the smallest seeded base salary.
              ...(sample.allowances && full && { allowances: [{ ...sample.allowances[0]!, amount: '100.00' }] }),
            };
          }
          const compactInput = input(false);
          const compact = planCommercialDocument(id, compactInput);
          const expanded = planCommercialDocument(id, input(true));
          expect(compact).toEqual(planCommercialDocument(id, structuredClone(compactInput)));
          const visible = JSON.stringify([compact.fields, compact.rows, compact.totals, compact.signatureFields]);
          expect(visible).not.toMatch(/companyName|taxId|signerLeft|signerRight|allowance|deduction|taxRatePct/u);
          expect(compact.companyName).toBeUndefined();
          expect(expanded.companyName).toBe(companyName);
          expect(expanded.filename).toMatch(/\.pdf$/u);
          expect(Boolean(expanded.amountInWords)).toBe(id !== 'zh-certificate');
          if (compact.amountInWords) {
            const minor = BigInt(cents) * BigInt(compactInput.lineItems ? quantity : 1);
            if (isChinese) expect(readChineseMinor(compact.amountInWords)).toBe(minor);
            else {
              expect(readEnglishMajor(compact.amountInWords)).toBe(minor / 100n);
              expect(compact.amountInWords.endsWith(minorAsDecimal(minor).split('.')[1]! + '/100')).toBe(true);
            }
          }
        }
      }), 512);
  });

  it('checks 384 physical stamp diameters and locked ratios across raster sizes', async () => {
    await verify(fc.asyncProperty(fc.integer({ min: 1, max: 2000 }), fc.integer({ min: 1, max: 2000 }),
      fc.integer({ min: -120, max: 180 }), fc.constantFrom(1, 2, 2.5), async (width, height, requested, userUnit) => {
        const placement = stampImagePlacement(width, height, { x: 297, y: 180, userUnit }, requested);
        const mm = Math.max(32, Math.min(requested, 45));
        const { bounds } = placement;
        expect(Math.max(bounds.width, bounds.height) * userUnit / (72 / 25.4)).toBeCloseTo(mm, 4);
        expect(bounds.width / bounds.height).toBeCloseTo(width / height, 8);
        expect(bounds.x + bounds.width / 2).toBeCloseTo(297, 8);
        expect(bounds.y + bounds.height / 2).toBeCloseTo(180, 8);
        if (Math.max(width, height) < 300) expect(placement.warning?.code).toBe('low-resolution');
        if (Math.min(width, height) >= 300) expect(placement.warning).toBeUndefined();
      }), 384);
  });

  it('checks 320 pale paper tints and anti-aliased red edges without mutating source pixels', async () => {
    await verify(fc.asyncProperty(fc.integer({ min: 212, max: 255 }), fc.integer({ min: 207, max: 250 }),
      fc.integer({ min: 204, max: 245 }), fc.integer({ min: 100, max: 255 }), async (r, g, b, alpha) => {
        const width = 20;
        const rgba = new Uint8ClampedArray(width * width * 4);
        for (let i = 0; i < rgba.length; i += 4) rgba.set([r, g, b, 255], i);
        const edge = (width * 10 + 10) * 4;
        const ink = edge + 4;
        rgba.set([r, Math.floor(g * 0.8), Math.floor(b * 0.81), alpha], edge);
        rgba.set([r, 20, 26, alpha], ink);
        const original = rgba.slice();
        const clean = removeWhiteBackgroundRgba(rgba, width, width);
        expect(rgba).toEqual(original);
        expect(clean[3]).toBe(0);
        expect(clean[edge + 3]).toBeGreaterThan(0);
        expect(clean[edge + 3]).toBeLessThan(clean[ink + 3]!);
        expect(clean[edge]! - clean[edge + 1]!).toBeGreaterThan(original[edge]! - original[edge + 1]!);
        expect(clean[ink + 3]).toBeLessThanOrEqual(alpha);
      }), 320);
  });
});

describe('seeded P2.5 certificates, compaction, and template deep links', () => {
  const dateCases = fc.constantFrom('2024-03-11', '2025-12-01', '2026-03-01', '2028-02-29');
  const serials = fc.nat(999).map((number) => 'ARF-00' + String(number).padStart(3, '0'));
  const blankValues = fc.constantFrom('', ' ', '\t \r\n', '\u00a0');
  const fieldValues = (fields: readonly { key: string; value: string }[]) =>
    Object.fromEntries(fields.map(({ key, value }) => [key, value]));

  it('checks 2,200 compact and populated certificate plans across the three locales', async () => {
    await verify(fc.asyncProperty(fc.constantFrom(...appreciationTemplateIds), dateCases, serials, blankValues,
      fc.integer({ min: 1, max: 900 }), fc.constantFrom('clientOrEmployee', 'companyName', 'description', 'date'),
      async (id, date, docNo, blank, quantity, required) => {
        const { title, clientOrEmployee, companyName, description, signerRight } = appreciationSamples[id];
        const input = { clientOrEmployee, companyName, description, date };
        const bare = planCommercialDocument(id, input);
        const cleared = planCommercialDocument(id, { ...input, hours: blank, docNo: blank, signerRight: blank });
        const hours = String(quantity) + '.5';
        const full = planCommercialDocument(id, { ...input, hours: ` ${hours} `, docNo: ` ${docNo} `, signerRight: ` ${signerRight} ` });
        const dates = { date, ...(id.startsWith('ar-') && { hijriDate: gregorianToHijri(date).hijriArabic }) };
        expect(full).toMatchObject({ title, appreciation: { recipient: clientOrEmployee, issuer: companyName, citation: description },
          rows: [], totals: [], stamp: { mode: 'blank-slot' } });
        expect(full.currency).toBeUndefined();
        expect(full.amountInWords).toBeUndefined();
        expect(fieldValues(full.fields)).toEqual({ ...dates, hours, docNo });
        expect(fieldValues(full.signatureFields)).toEqual({ signerRight });
        expect(full.filename.endsWith(`-${docNo}.pdf`)).toBe(true);
        expect(cleared).toEqual(bare);
        expect(fieldValues(cleared.fields)).toEqual(dates);
        expect(cleared.signatureFields).toEqual([]);
        expect(() => planCommercialDocument(id, { ...input, [required]: blank }))
          .toThrow(expect.objectContaining({ code: 'required-field', field: required }));
      }), 2_200);
  });

  it('checks 1,400 legacy commercial plans for independent option removal and unchanged amounts', async () => {
    await verify(fc.asyncProperty(fc.constantFrom(...p2CommercialTemplates), blankValues, serials,
      fc.constantFrom('companyName', 'docNo', 'address', 'notes', 'signerRight'), async (id, blank, serial, option) => {
        const input = commercialSample(id, true);
        const value = option === 'docNo' ? serial : input[option]!;
        const before = planCommercialDocument(id, { ...input, [option]: ` ${value} ` });
        const after = planCommercialDocument(id, { ...input, [option]: blank });
        const visible = (plan: typeof before): Record<string, string | undefined> => ({
          ...(plan.companyName && { companyName: plan.companyName }), ...(plan.notes && { notes: plan.notes }),
          ...fieldValues(plan.fields), ...fieldValues(plan.signatureFields),
        });
        const remaining = visible(before);
        expect(remaining[option]).toBe(value);
        delete remaining[option];
        expect(visible(after)).toEqual(remaining);
        expect(after.rows).toEqual(before.rows);
        expect(after.totals).toEqual(before.totals);
        expect(after.amountInWords).toBe(before.amountInWords);
      }), 1_400);
  });

  it('checks 1,300 exact template queries including encoded names, duplicates, and lookalike IDs', async () => {
    const ids = BUILTIN_TEMPLATES.map(({ id }) => id);
    await verify(fc.asyncProperty(fc.constantFrom(...ids), fc.string({ maxLength: 24 }),
      fc.constantFrom(' ', '%', '#', '/', '../', '\u0000', '–', 'ا', '中', 'Ａ'),
      async (id, unrelated, suffix) => {
        const encodedId = Array.from(id, (character) => '%' + character.charCodeAt(0).toString(16)).join('');
        const extra = encodeURIComponent(unrelated);
        const expected = findBuiltinTemplate(id);
        expect(readTemplateQuery(`?lang=zh&unrelated=${extra}&tem%70late=${encodedId}`)).toBe(expected);
        expect(readTemplateQuery(`?template=${id}&tem%70late=${encodedId}`)).toBeUndefined();
        expect(readTemplateQuery(`?template=${id}&template=`)).toBeUndefined();
        expect(readTemplateQuery(`?template=${encodeURIComponent(id + suffix)}`)).toBeUndefined();
        expect(readTemplateQuery(`?template=${id.toUpperCase()}`)).toBeUndefined();
        expect(readTemplateQuery(`?other=template%3D${encodedId}`)).toBeUndefined();
        expect(readTemplateQuery(`?template=${id}#${extra}`)).toBeUndefined();
      }), 1_300);
  });

  for (const id of appreciationTemplateIds) {
    it(`checks 6 real ${id} PDFs for localized text, safe glyphs, and no fake stamp`, async () => {
      const { title, signerRight, ...sample } = appreciationSamples[id];
      const isArabic = id.startsWith('ar-');
      const isChinese = id.startsWith('zh-');
      const [arabic, latin, cjkFont] = await Promise.all([
        readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf'),
        readFile('public/fonts/NotoSansSC-Subset-Regular.ttf'),
      ]);
      await verify(fc.asyncProperty(dateCases, serials, fc.integer({ min: 1, max: 99 }), fc.boolean(),
        async (date, docNo, quantity, full) => {
          const input = { ...sample, date, ...(full && { docNo, hours: `${quantity}.5`, signerRight }) };
          const result = await buildCommercialPdf(id, input, { fonts: { arabic, latin }, cjkFont });
          const document = await PDFDocument.load(result.bytes);
          expect(document.getTitle()).toBe(title);
          expect(document.getPageCount()).toBe(1);
          expect(document.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
          expect(document.context.enumerateIndirectObjects().some(([, object]) => object instanceof PDFRawStream &&
            object.dict.get(key('Subtype')) === key('Image'))).toBe(false);
          expect(result.layout.pages[0]!.elements.filter(({ key }) => key === 'stamp')).toHaveLength(1);
          const program = pageOperators(document);
          const pageFonts = document.getPage(0).node.Resources()!.lookup(key('Font'), PDFDict);
          let glyphLength = 0;
          let glyphCount = 0;
          const compositeFonts = new Set<PDFDict>();
          for (const line of program.split('\n')) {
            const [, fontName] = /^\/(\S+) [\d.]+ Tf$/u.exec(line) ?? [];
            if (fontName) {
              const font = pageFonts.lookup(key(fontName), PDFDict);
              const composite = font.get(key('Subtype')) === key('Type0');
              glyphLength = composite ? 4 : 2;
              if (composite) compositeFonts.add(font);
            }
            const [, hex] = /^<([0-9a-f]+)> Tj$/iu.exec(line) ?? [];
            if (!hex) continue;
            expect(glyphLength).toBeGreaterThan(0);
            expect(hex.length % glyphLength).toBe(0);
            for (let offset = 0; offset < hex.length; offset += glyphLength) {
              if (parseInt(hex.slice(offset, offset + glyphLength), 16) === 0) throw new Error('PDF paints a .notdef glyph');
              glyphCount++;
            }
          }
          expect(glyphCount).toBeGreaterThan(25);
          if (isArabic || isChinese) expect(compositeFonts.size).toBeGreaterThan(0);
          for (const font of compositeFonts) {
            const face = font.lookup(key('DescendantFonts'), PDFArray).lookup(0, PDFDict);
            const descriptor = face.lookup(key('FontDescriptor'), PDFDict);
            const embedded = descriptor.lookup(key('FontFile2')) ?? descriptor.lookup(key('FontFile3'));
            if (!(embedded instanceof PDFRawStream)) throw new Error('Missing embedded font program');
            expect(embedded.getContentsSize()).toBeGreaterThan(0);
          }

          let pdfText: string;
          if (isArabic) {
            pdfText = [...program.matchAll(/\/ActualText <([0-9a-f]+)>/giu)]
              .map(([, hex]) => PDFHexString.of(hex!).decodeText()).join(' ');
          } else {
            const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
            const task = getDocument({ data: result.bytes.slice(), useSystemFonts: false,
              standardFontDataUrl: resolve('node_modules/pdfjs-dist/standard_fonts') + '/' });
            try {
              const page = await (await task.promise).getPage(1);
              pdfText = (await page.getTextContent()).items.flatMap((item) => 'str' in item ? [item.str] : []).join(' ');
            } finally {
              await task.destroy();
            }
          }
          for (const text of [title, sample.clientOrEmployee, sample.companyName, sample.description, date]) {
            expect(pdfText).toContain(text);
          }
          if (isArabic) expect(pdfText).toContain(gregorianToHijri(date).hijriArabic);
          if (full) {
            for (const text of [docNo, `${quantity}.5`, signerRight]) expect(pdfText).toContain(text);
          } else {
            for (const text of [docNo, signerRight]) expect(pdfText).not.toContain(text);
          }
          expect(pdfText).not.toMatch(/\bN\/A\b|\uFFFD/u);
        }), 6, [['2024-03-11', 'ARF-00123', 8, false], ['2028-02-29', 'ARF-00007', 42, true]]);
    }, 30_000);
  }
});

describe('seeded A11 Saudization estimation, offline recipes and payroll', () => {
  it('checks exact ratios and monotonicity over 1,200 weighted workforces', async () => {
    const headcount = fc.oneof(fc.nat(20), fc.maxSafeNat().map((count) => count % (Number.MAX_SAFE_INTEGER - 1)));
    const bps = fc.nat(10_000);
    await verify(fc.asyncProperty(headcount, headcount, headcount, headcount, bps, bps, bps,
      async (saudiCount, others, weightedSaudiCount, weightedNonSaudiCount, saudiWeightBps, nonSaudiWeightBps, targetBps) => {
        const input = { saudiCount, nonSaudiCount: others + 1, weightedSaudiCount, weightedNonSaudiCount, saudiWeightBps, nonSaudiWeightBps, targetBps };
        const result = calculateSaudiNitaqat(input);
        const saudi = BigInt(saudiCount) * 10_000n + BigInt(weightedSaudiCount) * BigInt(saudiWeightBps);
        const othersWeighted = BigInt(others + 1) * 10_000n + BigInt(weightedNonSaudiCount) * BigInt(nonSaudiWeightBps);
        const numerator = saudi * 10_000n;
        const denominator = saudi + othersWeighted;
        const rounded = Number(numerator / denominator) + Number((numerator % denominator) * 2n >= denominator);
        expect([result.saudiUnits, result.nonSaudiUnits, result.totalUnits, result.ratioBasisPoints, result.planningBand]).toEqual([
          saudi, othersWeighted, denominator, rounded, numerator >= BigInt(targetBps) * denominator ? 'meets-target' : 'below-target',
        ]);
        expect(calculateSaudiNitaqat({ ...input, saudiCount: saudiCount + 1 }).ratioBasisPoints).toBeGreaterThanOrEqual(rounded);
        expect(calculateSaudiNitaqat({ ...input, nonSaudiCount: others + 2 }).ratioBasisPoints).toBeLessThanOrEqual(rounded);
      }), 1_200);
  });

  it('holds 400 zero-weighted and invalid bounds cases without discarding examples', async () => {
    await verify(fc.asyncProperty(fc.maxSafeNat(), fc.maxSafeNat(), fc.nat(10_000), async (weightedSaudiCount, weightedNonSaudiCount, targetBps) => {
      const input = { saudiCount: 0, nonSaudiCount: 0, weightedSaudiCount, weightedNonSaudiCount, targetBps, saudiWeightBps: 0, nonSaudiWeightBps: 0 };
      expect(() => calculateSaudiNitaqat(input)).toThrow('zero-weighted-workforce');
      expect(() => calculateSaudiNitaqat({ ...input, saudiCount: -1 - weightedSaudiCount })).toThrow('invalid-count');
      expect(() => calculateSaudiNitaqat({ ...input, nonSaudiWeightBps: 10_001 + targetBps })).toThrow('invalid-weight');
    }), 400);
  });

  it('checks 1,000 recipe variants against the real argument parser and rejects shell operators and malformed tokens', async () => {
    const hostile = fc.constantFrom(';', '|', '&', '$(', '`', '\r', '\n', '\t', '\u0085', '\u2028', '\u202E', '"', "'", '‘', '’', '‚', '‛', '“', '”', '‟', '＇', '<', '>', '%', '!', '#');
    await verify(fc.asyncProperty(fc.constantFrom(...MENA_STARTER_IDS), fc.nat(9999), hostile, fc.boolean(), async (templateId, n, poison, pickCurrency) => {
      const { filenamePattern, supportedCurrencies, automaticTokens } = getCliRecipeDefaults(templateId);
      const currency = pickCurrency ? supportedCurrencies[n % supportedCurrencies.length] : undefined;
      const rosterPath = `./البيانات ${n}/جدول.xlsx`;
      const outDir = `نتائج ${n}`;
      const pattern = `تقرير-${filenamePattern.slice(0, -4)}-[[@PADDED_ROW_001]].pdf`;
      const input = { templateId, rosterPath, outDir, filenamePattern: pattern, currency };
      const result = buildCliRecipe(input);
      expect(result.powershell).toBe(result.posix);
      expect(result.automaticTokens).toEqual(automaticTokens);
      const suffix = result.posix.slice('node --import tsx scripts/arabiform-cli.ts '.length);
      const argv = [...suffix.matchAll(/'([^']*)'|([^\s']+)/gu)].map(([, quoted, literal]) => quoted ?? literal!);
      expect(parseCliArgs(argv)).toMatchObject({ mode: 'fill', files: { starterTemplate: templateId, roster: rosterPath, outDir },
        strict: true, filenamePattern: pattern, ...(currency && { requireCurrency: currency }) });
      expect(() => buildCliRecipe({ ...input, rosterPath: `file${poison}${n}.csv` })).toThrow('invalid-roster-path');
      expect(() => buildCliRecipe({ ...input, outDir: `file${poison}${n}` })).toThrow('invalid-output-path');
      expect(() => buildCliRecipe({ ...input, filenamePattern: `{{Order${poison}No}}.pdf` })).toThrow('invalid-filename-pattern');
      expect(() => buildCliRecipe({ ...input, filenamePattern: `record-[[@UNKNOWN_${n}]].pdf` })).toThrow('invalid-filename-pattern');
    }), 1_000);
  });

  it('checks 600 payroll rows for exact currency minor units and negative-net rejection', async () => {
    const fonts = { arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), latin: await readFile('public/fonts/NotoSans-Regular.ttf') };
    const { fields } = await inspectTemplate((await generateMenaStarterTemplate('salary-payslip', fonts)).pdfBytes);
    const derive = prepareTafqeetBatch(fields.filter(({ name }) => name === TAFQEET_FIELD), MENA_SALARY_PAYSLIP_SUBJECT);
    const cents = fc.nat(999_999);
    await verify(fc.asyncProperty(cents, cents, cents, cents, cents, fc.constantFrom('SAR', 'AED', 'KWD', 'OMR'),
      async (basic, housing, transport, gosi, deductions, currency) => {
        const scale = currency === 'KWD' || currency === 'OMR' ? 1000 : 100;
        const decimal = (value: number) => Math.floor(value / scale) + '.' + String(value % scale).padStart(scale === 1000 ? 3 : 2, '0');
        const input = { Basic: decimal(basic), Housing: decimal(housing), Transport: decimal(transport), GOSI: decimal(gosi),
          Deductions: decimal(deductions), Currency: currency, Amount: '10', [TAFQEET_FIELD]: 'Stale value' };
        const net = basic + housing + transport - gosi - deductions;
        const derived = derive.resolve(input);
        if (net < 0) expect(derived.diagnostics).toEqual([{ field: TAFQEET_FIELD, code: 'payroll-invalid-amount', pageNumbers: [1] }]);
        else expect(derived).toMatchObject({ diagnostics: [], values: { Amount: decimal(net), [TAFQEET_FIELD]: convertTafqeet(decimal(net), currency).text } });
      }), 600);
  });
});


describe('seeded A9 exact Saudi benefits and civil Hijri dates', () => {
  const dayMs = 86_400_000;
  const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);

  it('checks 1,500 exact threshold, leap-anniversary and monotone integer-halala cases', async () => {
    const weekdays = fc.integer({ min: 0, max: 36525 }).map((offset) => Date.UTC(1980, 0, 1) + offset * dayMs);
    const startDates = fc.oneof(weekdays, fc.integer({ min: 0, max: 24 }).map((index) => Date.UTC(1980 + index * 4, 1, 29)));
    const decimalWage = (halala: number) => `${Math.floor(halala / 100)}.${String(halala % 100).padStart(2, '0')}`;
    await verify(fc.asyncProperty(startDates, fc.constantFrom(2, 5, 10), fc.constantFrom(-1, 0, 1),
      fc.integer({ min: 0, max: 100_000_000 }), async (start, threshold, offset, halala) => {
        const date = new Date(start);
        const month = date.getUTCMonth();
        const anniversary = (delta: number) => {
          const year = date.getUTCFullYear() + delta;
          const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
          return Date.UTC(year, month, day);
        };
        const end = anniversary(threshold) + offset * dayMs;
        const completed = threshold - Number(offset < 0);
        const fractionDays = (end - anniversary(completed)) / dayMs;
        const yearDays = (anniversary(completed + 1) - anniversary(completed)) / dayMs;
        const firstFive = completed < 5;
        // Independent rational estimate in half-wage units, summing every elapsed year.
        let units = BigInt(fractionDays * (firstFive ? 1 : 2));
        for (let year = 0; year < completed; year++) units += BigInt(yearDays * (year < 5 ? 1 : 2));
        const amount = (share: bigint) => {
          const numerator = BigInt(halala) * units * share;
          const denominator = 6n * BigInt(yearDays);
          return numerator / denominator + (numerator % denominator * 2n >= denominator ? 1n : 0n);
        };
        const share = end >= anniversary(10) ? 3n : end > anniversary(5) ? 2n : end >= anniversary(2) ? 1n : 0n;
        const input = { monthlyWage: decimalWage(halala), startDate: toIso(start), endDate: toIso(end), reason: 'resignation' };
        const resignation = calculateSaudiEosb(input);
        const termination = calculateSaudiEosb({ ...input, reason: 'termination' });
        expect(resignation).toMatchObject({ amountHalala: amount(share), completedYears: completed, partialDays: fractionDays,
          daysInServiceYear: yearDays, elapsedDays: (end - start) / dayMs });
        expect(termination.amountHalala).toBe(amount(3n));
        expect(Boolean(resignation.boundaryNotice)).toBe(threshold === 5 && offset === 0);
        expect(termination.boundaryNotice).toBeUndefined();
        expect(calculateSaudiEosb({ ...input, endDate: toIso(end + dayMs) }).amountHalala).toBeGreaterThanOrEqual(resignation.amountHalala);
        expect(calculateSaudiEosb({ ...input, monthlyWage: decimalWage(halala + 1) }).amountHalala).toBeGreaterThanOrEqual(resignation.amountHalala);
      }), 1500);
  }, 60_000);

  it('checks 1,530 wage and start-date pairs on all nine dates around the Article 85 thresholds', async () => {
    await verify(fc.asyncProperty(fc.integer({ min: 1980, max: 2079 }), fc.integer({ min: 0, max: 11 }),
      fc.integer({ min: 1, max: 31 }), fc.integer({ min: 1, max: 100_000 }), async (year, month, day, units) => {
        const monthlyWage = String(units * 12);
        const startDay = Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
        const startDate = toIso(Date.UTC(year, month, startDay));
        const halalas = BigInt(units) * 1200n;
        const milestones = [[2, halalas / 3n], [5, halalas * 5n / 6n], [10, halalas * 15n / 2n]] as const;
        let previous = 0n;
        for (const [years, expected] of milestones) {
          const endYear = year + years;
          const endDay = Math.min(startDay, new Date(Date.UTC(endYear, month + 1, 0)).getUTCDate());
          const anniversary = Date.UTC(endYear, month, endDay);
          for (const offset of [-1, 0, 1]) {
            const result = calculateSaudiEosb({ monthlyWage, startDate, endDate: toIso(anniversary + offset * dayMs), reason: 'resignation' });
            expect(result.amountHalala).toBeGreaterThanOrEqual(previous);
            if (years === 2 && offset < 0) expect(result.amountHalala).toBe(0n);
            if (offset === 0) expect(result.amountHalala).toBe(expected);
            if (years === 5 && offset === 1) expect(result.amountHalala).toBeGreaterThan(expected * 2n);
            previous = result.amountHalala;
          }
        }
      }), 1530);
  }, 60_000);

  it('checks 1,500 Gregorian ↔ Hijri round trips against the ICU civil calendar and UTC weekday', async () => {
    const civil = new Intl.DateTimeFormat('en', { calendar: 'islamic-civil', timeZone: 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'long' });
    const first = Date.UTC(1900, 0, 1);
    const end = Math.round((Date.UTC(2100, 11, 31) - first) / dayMs);
    await verify(fc.asyncProperty(fc.integer({ min: 0, max: end }), async (offset) => {
      const instant = first + offset * dayMs;
      const date = toIso(instant);
      const result = gregorianToHijri(date);
      const parts = Object.fromEntries(civil.formatToParts(instant).map(({ type, value }) => [type, value]));
      expect(result.hijriNumeric).toBe(`${parts.year}-${parts.month!.padStart(2, '0')}-${parts.day!.padStart(2, '0')}`);
      expect(result.weekdayEn).toBe(parts.weekday);
      expect(hijriToGregorian(result.hijriNumeric)).toEqual(result);
    }), 1500, [[0], [end]]);
  }, 60_000);
});

describe('seeded A7 HR starters and deterministic PDF batch exports', () => {
  const ids = ['attendance-sheet', 'leave-request'] as const;
  const fontsReady = Promise.all([readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf')])
    .then(([arabic, latin]) => ({ arabic, latin }));
  const starters = fontsReady.then((fonts) => Promise.all(ids.map(async (id) => {
    const { filename, pdfBytes, csv, csvFilename } = await generateMenaStarterTemplate(id, fonts);
    const { headers, rows } = (await readRoster(encoder.encode(csv), csvFilename)).sheets[0]!;
    return { id, filename, pdfBytes, csvFilename, headers, rows: rows.map(({ values }) => values) };
  })));
  const employeeId = fc.nat(9_999).map((id) => String(id).padStart(6, '0'));
  const iqama = fc.nat(9_999_999).map((id) => String(id).padStart(10, '0'));
  const names = fc.constantFrom('يُوسُفُ بْنُ عُمَر', 'سَلْمَى بِنْتُ يَاسِين', 'Maryam Salem', 'Alex Taylor');

  it('roundtrips 2,568 edits to real HR CSVs without changing any leading zeros or field bindings', async () => {
    const templates = await starters;
    for (const { headers, pdfBytes } of templates) {
      const form = (await PDFDocument.load(pdfBytes)).getForm();
      expect(headers).toEqual(form.getFields().map((field) => field.getName()));
    }
    await verify(fc.asyncProperty(fc.boolean(), fc.boolean(), employeeId, iqama, names, fc.integer({ min: 1, max: 31 }),
      async (leave, english, EmployeeID, iqamaNumber, EmployeeName, day) => {
        const { headers, rows, csvFilename } = templates[Number(leave)]!;
        const edited = { ...rows[Number(english)]!, EmployeeID, 'Iqama Number': iqamaNumber, EmployeeName,
          ...(leave ? { RequestedDays: String(day), Reason: english ? 'Time away, with notice' : 'زِيَارَةٌ عَائِلِيَّةٌ' }
            : { [`Day${String(day).padStart(2, '0')}Status`]: english ? 'Present' : 'حَاضِرٌ' }) };
        const csv = '\uFEFF' + Papa.unparse([edited], { columns: headers }) + '\r\n';
        const roster = await readRoster(encoder.encode(csv), csvFilename);
        expect(roster.sheets[0]?.headers).toEqual(headers);
        expect(roster.sheets[0]?.rows[0]).toMatchObject({ values: edited, warnings: [] });
      }), 2_568);
  });

  it('matches 32 fixed-date HR jobs across CLI, batch processor and staged split export, with exact member values and SHA-256', async () => {
    const [fonts, templates] = await Promise.all([fontsReady, starters]);
    await verify(fc.asyncProperty(fc.boolean(), fc.boolean(), employeeId, iqama, fc.integer({ min: 1, max: 28 }),
      async (leave, covered, EmployeeID, iqamaNumber, day) => {
        const { filename, pdfBytes: template, csvFilename, headers, rows: sample } = templates[Number(leave)]!;
        const rows = sample.map((row, index) => index ? row : { ...row, EmployeeID, 'Iqama Number': iqamaNumber });
        const roster = encoder.encode('\uFEFF' + Papa.unparse(rows, { columns: headers }));
        const date = `2027-01-${String(day).padStart(2, '0')}`;
        const command = parseCliArgs(['--mode', 'fill', '--template', filename, '--roster', csvFilename, '--strict',
          '--date', date, '--out-dir', 'out', '--group-by', 'EmployeeName', ...(covered ? ['--cover'] : [])]);
        if (command.mode !== 'fill') throw new Error('missing fill mode');
        const cli = await dispatchCli({ mode: 'fill', command, sources: {
          template, roster, templateName: filename, rosterName: csvFilename, fonts, date: '2026-11-30',
        } });
        expect(cli).toMatchObject({ exitCode: 0, report: { status: 'clean', ready: 2, flagged: 0 } });
        const options = { fonts };
        const runner = createBatchProcessor();
        const idle = () => {};
        // Web primes its shared fonts with the starter builder, then a real Worker
        // receives a new font object through structured cloning.
        const checked = await runner({ phase: 'preflight', input: structuredClone({ template, roster, rows, options, localDate: date }) },
          idle) as BatchPreflightResult;
        const filenames = makeFilenames(rows);
        const grouping = planGroupedOutput(rows, 'EmployeeName');
        const coverSheet: MergeCoverSheet | undefined = covered ? { templateName: filename, filenames, locale: 'en', exportedAt: date } : undefined;
        const editable = await runner({ phase: 'zip', filenames, grouping }, idle) as BatchZipResult;
        const flattened = await runner({ phase: 'zip', filenames, grouping, flattenZip: true }, idle) as BatchZipResult;
        const merged = await runner({ phase: 'merged', coverSheet }, idle) as BatchMergedResult;
        for (const [index, bytes] of [editable.bytes, flattened.bytes, merged.bytes].entries()) {
          expect(Buffer.compare(cli.artifacts[index]!.data as Uint8Array, bytes)).toBe(0);
        }
        const receipt = await parseCustodyManifest(cli.artifacts[3]!.data as string);
        expect(await sha256(merged.bytes)).toBe(merged.mergedPdfSha256);
        expect(receipt.outputs.map(({ sha256 }) => sha256)).toEqual([
          ...editable.entries.map(({ sha256 }) => sha256), ...flattened.entries.map(({ sha256 }) => sha256), merged.mergedPdfSha256,
        ]);
        const editableMembers = unzipSync(editable.bytes);
        const flattenedMembers = unzipSync(flattened.bytes);
        for (const [index, { zipPath }] of grouping.rows.entries()) {
          const saved = (await PDFDocument.load(editableMembers[zipPath]!)).getForm();
          expect(Object.fromEntries(headers.map((name) => [name, saved.getTextField(name).getText()]))).toEqual(rows[index]);
          expect(await sha256(editableMembers[zipPath]!)).toBe(editable.entries[index]!.sha256);
          expect(await sha256(flattenedMembers[zipPath]!)).toBe(flattened.entries[index]!.sha256);
        }
        const { custody, rows: results } = checked;
        const scope = resolveRowSelection(results);
        const groups = planSplitPrint({ rows: results, rowNumbers: scope.selectedRowNumbers, coverSheet,
          exportedAt: date, preflight: options, custody }, grouping).map(({ filenames: names, ...group }) => ({
          ...group, rows: group.rowNumbers.map((row, index) => ({
            filename: names[index]!, getPdfBytes: async () => editableMembers[grouping.rows[row - 1]!.zipPath]!,
          })),
        }));
        const split = await runner({ phase: 'split', grouping, coverSheet }, idle) as BatchSplitResult;
        const staged = await createSplitMergedZip(groups, custody, scope, grouping.groupByColumn);
        expect(Buffer.compare(staged.bytes, split.bytes)).toBe(0);
        const splitMembers = unzipSync(split.bytes);
        for (const group of split.groups) expect(await sha256(splitMembers[group.zipPath!]!)).toBe(group.sha256);
      }), 32);
  }, 180_000);
});

describe('seeded A5 exact Tafqeet', () => {
  const currency = fc.constantFrom(...TAFQEET_CURRENCIES);
  const places = { SAR: 2, AED: 2, EGP: 2, KWD: 3, QAR: 2, BHD: 3, OMR: 3, USD: 2 };

  it('keeps input digits, case, locale, minor units and approved bounds exact across 1,100 values', async () => {
    const major = fc.oneof(fc.nat(999_999_999_999), fc.constantFrom(0, 1, 2, 3, 10, 11, 12, 19, 20, 21, 22, 99, 100, 101, 102,
      199, 200, 299, 999, 1000, 1001, 2000, 100_000, 102_000, 1_000_000, 2_000_000, 1_000_000_000, 999_999_999_999));
    await verify(fc.asyncProperty(currency, major, fc.nat(999), fc.constantFrom('0', '٠', '۰'), fc.boolean(),
      async (code, whole, subunit, zero, framed) => {
        const digits = places[code];
        const fraction = String(subunit % 10 ** digits).padStart(digits, '0');
        const ascii = whole + '.' + fraction;
        const local = ('000' + ascii).replace(/\d/g, (digit) => String.fromCharCode(zero.charCodeAt(0) + Number(digit))).replace('.', '٫');
        const plain = convertTafqeet(ascii, code, { framed: false });
        expect(convertTafqeet(local, code.toLowerCase(), { framed })).toEqual({
          currency: code, formattedAmount: ascii, text: framed ? `فقط ${plain.text} لا غير` : plain.text,
        });
        expect(plain.text).toMatch(/^[\p{Script=Arabic}\p{Mark} ]+$/u);
        expect(plain.text).not.toMatch(/  |undefined| و$/u);
      }), 1_100);
  });

  it('enforces exact gender, Arabic duals and accusative endings across 750 currency forms', async () => {
    const nominalDual = ['ريالان سعوديان', 'درهمان إماراتيان', 'جنيهان مصريان', 'ديناران كويتيان',
      'ريالان قطريان', 'ديناران بحرينيان', 'ريالان عمانيان', 'دولاران أمريكيان'];
    const nouns = ['ريالًا سعوديًا', 'درهمًا إماراتيًا', 'جنيهًا مصريًا', 'دينارًا كويتيًا',
      'ريالًا قطريًا', 'دينارًا بحرينيًا', 'ريالًا عمانيًا', 'دولارًا أمريكيًا'];
    const triples = ['ريالات سعودية', 'دراهم إماراتية', 'جنيهات مصرية', 'دنانير كويتية',
      'ريالات قطرية', 'دنانير بحرينية', 'ريالات عمانية', 'دولارات أمريكية'];
    const minorUnits = ['هللات', 'فلوس', 'قروش', 'فلوس', 'دراهم', 'فلوس', 'بيسات', 'سنتات'];
    await verify(fc.asyncProperty(currency, fc.integer({ min: 11, max: 99 }), fc.constantFrom(0, 1, 2, 19, 101, 102, 999),
      async (code, tail, scale) => {
        const index = TAFQEET_CURRENCIES.indexOf(code);
        const spell = (value: string | number) => convertTafqeet(String(value), code, { framed: false }).text;
        expect(spell(2)).toBe(nominalDual[index]);
        expect(spell(3)).toBe('ثلاثة ' + triples[index]);
        expect(spell(11)).toBe('أحد عشر ' + nouns[index]);
        expect(spell(scale * 1000 + tail).endsWith(' ' + nouns[index])).toBe(true);
        expect(spell(scale * 1000 + 2).endsWith(nominalDual[index]!)).toBe(true);
        expect(spell('0.' + '3'.padStart(places[code], '0')))
          .toBe((code === 'SAR' || code === 'OMR' ? 'ثلاث' : 'ثلاثة') + ' ' + minorUnits[index]);
      }), 750);
  });

  it('rejects 750 signed, grouped, ambiguous, excessive and out-of-range values without dropping a case', async () => {
    await verify(fc.asyncProperty(currency, fc.nat(999_999_999_999), fc.integer({ min: 0, max: 6 }),
      async (code, number, kind) => {
        const invalid = [`-${number}`, `${number}e1`, `${number},000`, `${number}.${'0'.repeat(places[code] + 1)}`,
          String(1_000_000_000_000 + number), `${number}.0.1`, `${number} 0`][kind]!;
        const error = kind === 3 ? 'tafqeet-too-many-decimals' : kind === 4 ? 'tafqeet-out-of-range' : 'tafqeet-invalid-amount';
        expect(() => convertTafqeet(invalid, code)).toThrow(expect.objectContaining({ code: error }));
      }), 750);
  });
});

describe('seeded M34 print, mixed Bidi and actual HarfBuzz fallback', () => {
  it('checks 1,300 rotation and physical-unit cases on all four edges', async () => {
    const edge = fc.integer({ min: -500, max: 2_000 });
    await verify(fc.asyncProperty(fc.integer({ min: -40_000, max: 40_000 }), fc.integer({ min: -40_000, max: 40_000 }),
      fc.tuple(edge, edge, edge, edge), fc.integer({ min: 300, max: 1_500 }), fc.constantFrom(1, 2, 3, 4),
      async (x, y, edges, margin, unit) => {
        const [left, bottom, right, top] = edges.map((value) => value / 100);
        const trim = [x / 100, y / 100, x / 100 + 250, y / 100 + 300] as const;
        const footprint = [trim[0] + left!, trim[1] + bottom!, trim[2] - right!, trim[3] - top!] as const;
        const four = edges.map((clearance) => Math.max(0, margin / 100 - clearance * unit * 127 / 36_000));
        for (const [shift, rotation] of ([0, 90, 180, 270] as const).entries()) {
          Object.values(safeZoneDeficits(trim, footprint, rotation, unit, margin / 100)).forEach((actual, index) =>
            expect(actual).toBeCloseTo(four[(shift + index) % 4]!, 10));
        }
      }), 1_300);
  }, 180_000);

  it('checks 1,100 Arabic/English rows across all ten traps and exact cleanup parity', async () => {
    await verify(fc.asyncProperty(fc.nat({ max: 999_999 }), fc.integer({ min: 2, max: 300_000 }),
      fc.constantFrom('\u200e', '\u200f', '\u202e', '\u202a', '\u2066', '\u2067', '\u2068', '\u2069'),
      fc.constantFrom('رمز', 'اختبار', 'السعر', 'السِّجِلّ'), async (id, sourceRowNumber, control, prefix) => {
        const number = id.toString().padStart(6, '0');
        const fieldName = 'SKU ' + number;
        const phrase = `${prefix} ${control}SKU-${number} واتصل +966 50 ${number.slice(0, 3)} ${number.slice(2)}؛ البريد alpha@${number}.test، التاريخ 2026-11-29، خصم -12.5%، السعر 299.50 ريال و٢٩٩٫٥٠ ريال [CHECK مُحَمَّد`;
        const source = { values: { [fieldName]: phrase }, warnings: [], sourceRowNumber };
        const preflight = await auditBidiRows([source]);
        expect(new Set(preflight.map(({ category }) => category))).toEqual(new Set([
          'hidden-controls', 'phone-iban', 'currency-decimal', 'signed-percent', 'numeric-date', 'sku-model', 'url-email',
          'brackets-quotes', 'mixed-digit-scripts', 'tashkeel',
        ]));
        expect(preflight.every((finding) => finding.rowIndex === 0 && finding.sourceRowNumber === sourceRowNumber && finding.fieldName === fieldName)).toBe(true);
        const cleaned = cleanSafeBidiIssues(phrase);
        expect(cleanSafeBidiIssues(cleaned)).toBe(cleaned);
        expect(cleaned.replace(/[\u2068\u2069]/gu, '')).toBe(phrase.replaceAll(control, ''));
        expect(cleaned).toContain('\u2068SKU-' + number + '\u2069');
        const after = await auditBidiRows([{ ...source, values: { [fieldName]: cleaned } }]);
        expect(after.some(({ autoFixable }) => autoFixable)).toBe(false);
      }), 1_100);
  }, 180_000);

  it('checks 125 real HarfBuzz mark combinations and verified full fallback on the actual subset encoder', async () => {
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    // Repeated words are intentionally not memoized across cases: each one
    // generates and checks the actual candidate subset and fallback stream.
    await verify(fc.asyncProperty(fc.integer({ min: 0x064b, max: 0x065f }), fc.integer({ min: 0x064b, max: 0x065f }),
      fc.constantFrom('م', 'ق', 'س', 'ن'), fc.constantFrom('ب', 'ح', 'ع', 'عمر'), async (first, second, start, end) => {
        const value = start + String.fromCodePoint(first) + ' ' + end + String.fromCodePoint(second);
        expect(await createFontIntegrityVerifier(fonts, 'auto', fonts.arabic)(value)).toBe('fallback-full');
      }), 125);
  }, 180_000);
});

describe('seeded M33 statement arithmetic, pagination and whole-pack holds', () => {
  it('checks 2,200 exact BigInt statement and shaped layout cases with physical row conservation', async () => {
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    // Use a fresh bounded shaper per block of cases to avoid retaining every generated numeric string.
    const harfBuzz = await prepareSealHarfBuzz(fonts);
    let shaper = createShaper(fonts, 'auto', undefined, harfBuzz);
    let cases = 0;
    await verify(statementArithmeticProperty(() => {
      if (cases++ % 550 === 0) shaper = createShaper(fonts, 'auto', undefined, harfBuzz);
      return shaper;
    }), 2_200);
  }, 180_000);

  it('checks 450 exact parent conflicts after otherwise valid rows and documents', async () => {
    await verify(statementConflictProperty, 450);
  }, 180_000);
});

describe('seeded M32 archive filename and folder safety', () => {
  it('checks 2,500 bilingual duplicate batches against the received-ZIP reader and independent path invariants', async () => {
    await verify(archivePathProperty, 2_500);
  }, 180_000);
});

describe('seeded M31 guided workflow, starter CSV and safe base paths', () => {
  it('checks 1,250 live step combinations without suggesting a blocked download', async () => {
    const stateCount = 2 ** 10;
    const everyState = Array.from({ length: stateCount }, (_, state): [number, number] => [state, state % 999 + 1]);
    await verify(fc.asyncProperty(fc.nat({ max: stateCount - 1 }), fc.integer({ min: 1, max: 999 }), async (state, flaggedRows) => {
      const flag = (position: number) => Boolean(state & (1 << position));
      const input = {
        hasTemplate: flag(0), hasRoster: flag(1), checking: flag(2), processingBlocked: flag(3), lookupHeld: flag(4),
        flaggedRows: flag(5) ? flaggedRows : 0, emptySubset: flag(6), canDownloadZip: flag(7), canDownloadPdf: flag(8), redacted: flag(9),
      };
      const result = deriveGuidedStepState(Object.freeze(input));
      expect(result).toEqual(deriveGuidedStepState({ ...input }));
      expect(result.nextAction.en).toMatch(/[A-Za-z].*\.$/);
      expect(result.nextAction.ar).toMatch(/\p{Script=Arabic}.*\.$/u);

      const hasSources = input.hasTemplate && input.hasRoster;
      const held = input.lookupHeld || input.checking || input.processingBlocked;
      const canExport = input.canDownloadZip || input.canDownloadPdf;
      const clean = hasSources && !held && !input.flaggedRows && !input.emptySubset && canExport;
      const marked = hasSources && !held && input.flaggedRows > 0;
      expect(result.step).toBe(!hasSources ? 1 : clean ? 3 : 2);
      expect(result.status === 'ready-clean').toBe(clean);
      expect(result.status === 'ready-with-flags').toBe(marked);
      expect(result.status === 'blocked').toBe(hasSources && !clean && !marked);
      expect(result.nextAction.en.startsWith('Download')).toBe(clean);
      if (clean) {
        expect(result.nextAction.en.includes('ZIP')).toBe(input.canDownloadZip);
        expect(result.nextAction.en.includes('printable PDF')).toBe(input.canDownloadPdf);
        expect(result.nextAction.ar.includes('مضغوط')).toBe(input.canDownloadZip);
        expect(result.nextAction.en.includes('selected values hidden')).toBe(input.redacted);
      }
    }), 1250, everyState);
  }, 180_000);

  it('roundtrips 625 edited copies of the UTF-8 starter in the real roster parser', async () => {
    const name = fc.array(fc.constantFrom('بَ', 'نِ', 'مُ', 'رْ', 'يّ', 'ى', 'َ', 'ِ', 'ّ'), { minLength: 2, maxLength: 14 })
      .map((pieces) => pieces.join(''));
    const note = fc.constantFrom('Check-in, Room A', 'Session "A"', 'Day one\r\nDay two', 'مُحَمَّد فِي القَاعَةِ');
    await verify(fc.asyncProperty(name, note, fc.nat({ max: 999 }), fc.nat({ max: 29 }), fc.boolean(),
      async (Name, Notes, serial, prefix, withBuffer) => {
        const csv = generateQuickStarterCsv();
        expect(Array.from(csv.subarray(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
        const ID = String(serial).padStart(5, '0');
        const row = encoder.encode(`${Name},${ID},Participant,"${Notes.replaceAll('"', '""')}"\r\n`);
        const view = new Uint8Array(prefix + csv.length + row.length).subarray(prefix);
        view.set(csv);
        view.set(row, csv.length);
        const sheet = (await readRoster(withBuffer ? view.slice().buffer : view, withBuffer ? 'starter.CSV' : 'starter.csv')).sheets[0]!;
        expect(sheet.headers).toEqual(['Name', 'ID', 'Title', 'Notes']);
        expect(sheet.rows.map(({ values }) => [values.Name, values.ID])).toEqual([
          ['مُحَمَّد سَالِم', '00123'], ['لَيْلَى حَسَن', '00007'], [Name, ID],
        ]);
        expect(sheet.rows[2]?.values.Notes).toBe(Notes);
        expect(sheet.rows.map(({ sourceRowNumber }) => sourceRowNumber)).toEqual([2, 3, 4]);
      }), 625);
  }, 180_000);

  it('checks 625 safe, encoded and hostile URL bases against absolute URL resolution', async () => {
    const segment = fc.array(fc.constantFrom('a', 'Z', '7', '-', '_', '.', '~'), { minLength: 0, maxLength: 10 })
      .map((characters) => 'a' + characters.join(''));
    const malicious = fc.constantFrom('.', '..', '%2e%2E', '.%2E', '%2f', '%5C', '%252f', '/', '\\', ' ', '\t',
      '%09', '%00', '\n', 'ar?x=1', 'ar#frag', ':', '%', '%ff', '%3f', '%23', '%20', 'عربي');
    await verify(fc.asyncProperty(fc.array(segment, { minLength: 1, maxLength: 4 }), fc.boolean(), malicious,
      async (segments, trailingSlash, bad) => {
        const normalized = '/' + segments.join('/') + '/';
        const escaped = segments.map((part) => '%61' + part.slice(1)).join('/');
        const base = '/' + escaped + (trailingSlash ? '/' : '');
        expect(normalizeBasePath(base)).toBe(normalized);
        expect(normalizeBasePath(normalized)).toBe(normalized);
        const resolved = new URL(normalizeBasePath(base) + 'ar/pdf-mail-merge', 'https://example.test');
        expect(resolved.origin).toBe('https://example.test');
        expect(resolved.pathname).toBe(normalized + 'ar/pdf-mail-merge');
        expect(() => normalizeBasePath(normalized + bad + '/child')).toThrow(TypeError);
        expect(() => normalizeBasePath('//' + escaped)).toThrow(TypeError);
        expect(() => normalizeBasePath('https://example.test/' + escaped)).toThrow(TypeError);
      }), 625);
  }, 180_000);
});

describe('seeded M30 exact roster lookup across CSV and Excel', () => {
  it('checks 2,500 mixed source joins, global duplicate holds and immutable prefixed columns', async () => {
    const variants = fc.record({
      key: fc.constantFrom('أ', 'أ', 'é', 'é', ' 007 ', '٠٠٧', '۰۰۷', '__proto__', 'constructor', 'Ｄ７', 'قسم', 'مُوَقِّع'),
      department: fc.constantFrom('الموارد البشرية', 'شُؤُونُ الطُّلَّابِ', 'Corporate Services', 'Legal, Records', 'Quality "A"', 'Line\r\nTwo'),
      prefixDepth: fc.integer({ min: 0, max: 3 }),
      problem: fc.constantFrom('clean', 'missing', 'duplicate', 'empty'),
      order: fc.boolean(),
      reuse: fc.integer({ min: 1, max: 4 }),
      firstRow: fc.integer({ min: 2, max: 100 }),
      rowGap: fc.integer({ min: 2, max: 21 }),
    });
    await verify(fc.asyncProperty(variants, async ({ key: unicode, department, prefixDepth, problem, order, reuse, firstRow, rowGap }) => {
      const collisions = Array.from({ length: prefixDepth }, (_, index) => `Lookup${index ? index + 1 : ''}.Department`);
      const tail = collisions.map((_, index) => 'Primary ' + index);
      const list = ['007', '7', unicode];
      const ordered = order ? [...list].reverse() : list;
      const primaryCells = [['Code', 'ID', ...collisions], ...[...ordered, ...Array<string>(reuse).fill(unicode),
        ...(problem === 'missing' ? ['unknown', 'unknown', ''] : [])].map((value, index) => [value, '00' + index, ...tail])];
      const lookupCells = [['Key', 'Department'], ['7', 'Seven'], [unicode, department], ['007', 'Zero seven'],
        ...(problem === 'duplicate' ? [['unused', 'a'], ['unused', 'b'], ['unused', 'c']] : problem === 'empty' ? [['', 'blank']] : [])];
      const sheet = (cells: string[][], name: string) => lookupWorkbook(name,
        cells.map((values, index) => ({ number: firstRow + index * rowGap, values })));
      const primaryCsv = (await readRoster(lookupCsv(primaryCells), 'primary.csv')).sheets[0]!;
      const lookupXlsx = inspectRosterWorkbook(sheet(lookupCells, 'الأقسام')).readSheet();
      const primaryXlsx = inspectRosterWorkbook(sheet(primaryCells, 'الموظفون')).readSheet();
      const lookupCsvSheet = (await readRoster(lookupCsv(lookupCells), 'lookup.csv')).sheets[0]!;
      const expected = new Map([['007', 'Zero seven'], ['7', 'Seven'], [unicode, department]]);
      const column = `Lookup${prefixDepth ? prefixDepth + 1 : ''}.Department`;
      for (const [primary, lookup] of [[primaryCsv, lookupXlsx], [primaryXlsx, lookupCsvSheet]] as const) {
        const original = primary.rows.map(({ values }) => Object.freeze(values));
        Object.freeze(primary.headers);
        const options = { primaryKeyColumn: 'Code', lookupKeyColumn: 'Key' };
        const checked = joinLookup(primary, lookup, options);
        expect(checked.status).toBe(problem === 'clean' ? 'ready' : 'blocked');
        expect(checked.unmatchedKeysCount).toBe(problem === 'missing' ? 3 : 0);
        const allowed = joinLookup(primary, lookup, { ...options, unmatchedPolicy: 'allow-blank' });
        if (problem === 'duplicate') {
          expect(allowed.status).toBe('blocked');
          expect(allowed.issues).toMatchObject([{ code: 'duplicate-lookup-key', key: 'unused',
            rowNumbers: lookup.rows.slice(-3).map(({ sourceRowNumber }) => sourceRowNumber) }]);
          continue;
        }
        if (problem === 'empty') {
          expect(allowed.status).toBe('blocked');
          expect(allowed.issues).toMatchObject([{ code: 'empty-lookup-key', key: '', rowNumber: lookup.rows.at(-1)!.sourceRowNumber }]);
          continue;
        }
        if (allowed.status !== 'ready') throw new Error('Expected a usable left join');
        expect(allowed.sheet.headers).toEqual([...primaryCells[0]!, column]);
        expect(allowed.sheet.rows.map(({ values }) => values)).toEqual(original.map((value) => ({ ...value, [column]: expected.get(value.Code!) ?? '' })));
        expect(primary.rows.map(({ values }) => Object.values(values))).toEqual(primaryCells.slice(1));
        expect(allowed.sheet.rows.map(({ sourceRowNumber }) => sourceRowNumber)).toEqual(primary.rows.map(({ sourceRowNumber }) => sourceRowNumber));
      }
    }), 2_500);
  }, 180_000);
});

describe('M28 reusable vector seal presets', () => {
  const placement = fc.constantFrom('top-left', 'top-right', 'bottom-left', 'bottom-right');
  const geometry = fc.constantFrom(...SEAL_GEOMETRIES);
  const angle = fc.constantFrom(0, 90, 180, 270);
  const unit = fc.constantFrom(0.25, 0.5, 1, 1.25, 1.5, 2, 3, 5, 32, 750);
  const context = { date: '2028-02-29', batchId: '0123abcd-4567ef09' };
  const dimensions = (frame: SealGeometry) => frame === 'circular-ring' ? [110, 110] as const : [126, 54] as const;
  const makeShaper = async () => {
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    const { prepareSealHarfBuzz } = await import('../../src/core/pdf/seal-harfbuzz');
    const arabicLayout = await prepareSealHarfBuzz(fonts);
    return { fonts, arabicLayout, shaper: createShaper(fonts, 'auto', undefined, arabicLayout) };
  };
  const options = fc.record({ placement, geometry, angle, unit, x: fc.integer({ min: -300, max: 300 }), y: fc.integer({ min: -300, max: 300 }) });

  it('fits the complete physical vector stroke within page box intersections and the displayed clearance', async () => {
    await verify(fc.asyncProperty(options, async ({ placement, geometry, angle, unit, x, y }) => {
      const media = [x - 4, y - 8, x + 500 / unit + 4, y + 420 / unit + 8] as const;
      const crop = [x, y, x + 500 / unit, y + 420 / unit] as const;
      const trim = [x + 13 / unit, y + 5 / unit, x + 475 / unit, y + 398 / unit] as const;
      const layout = sealPresetLayout(media, crop, trim, angle, unit, { geometry, placement });
      expect(layout).toBeDefined();
      const [left, bottom, right, top] = layout!.bounds;
      expect(left).toBeGreaterThan(trim[0]);
      expect(bottom).toBeGreaterThan(trim[1]);
      expect(right).toBeLessThan(trim[2]);
      expect(top).toBeLessThan(trim[3]);
      const [w, h] = dimensions(geometry);
      expect((right - left) * unit).toBeCloseTo(angle % 180 ? h : w, 8);
      expect((top - bottom) * unit).toBeCloseTo(angle % 180 ? w : h, 8);
      const [nativeLeft, nativeBottom, nativeRight, nativeTop] = [left - trim[0], bottom - trim[1], trim[2] - right, trim[3] - top];
      const ordered = angle === 90 ? [nativeBottom, nativeRight, nativeTop, nativeLeft]
        : angle === 180 ? [nativeRight, nativeTop, nativeLeft, nativeBottom]
          : angle === 270 ? [nativeTop, nativeLeft, nativeBottom, nativeRight] : [nativeLeft, nativeBottom, nativeRight, nativeTop];
      expect(ordered[placement.endsWith('left') ? 0 : 2]! * unit).toBeCloseTo(9, 8);
      expect(ordered[placement.startsWith('bottom') ? 1 : 3]! * unit).toBeCloseTo(9, 8);
      expect(sealPresetLayout(media, crop, trim, angle + 1, unit, { geometry, placement })).toBeUndefined();
      expect(sealPresetLayout(media, crop, trim, angle, -unit, { geometry, placement })).toBeUndefined();
      expect(sealPresetLayout(media, crop, [x, y, x + 20 / unit, y + 30 / unit], angle, unit, { geometry, placement })).toBeUndefined();
    }), 350);
  }, 180_000);

  it('accepts disjoint widget and QR footprints and blocks stroke-only collisions on actual pages', async () => {
    const { fonts, arabicLayout } = await makeShaper();
    const settings = (geometry: SealGeometry, placement: SealPreset['placement']) => ({ ...BUILT_IN_SEAL_PRESETS.approved, geometry, placement });
    const plans = new Map(SEAL_GEOMETRIES.flatMap((geometry) => (['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const)
      .map((corner) => [geometry + corner, prepareApprovalSeal(settings(geometry, corner), fonts, context, arabicLayout)] as const)));
    await verify(fc.asyncProperty(options, async ({ placement, geometry, angle, unit }) => {
      const doc = await PDFDocument.create({ updateMetadata: false });
      const page = doc.addPage([620 / unit, 585 / unit]);
      page.setCropBox(10 / unit, 15 / unit, 590 / unit, 550 / unit);
      page.setTrimBox(20 / unit, 25 / unit, 570 / unit, 530 / unit);
      page.setRotation(degrees(angle));
      page.node.set(key('UserUnit'), doc.context.register(doc.context.obj(unit)));
      const layout = sealPresetLayout([0, 0, 620 / unit, 585 / unit], [10 / unit, 15 / unit, 600 / unit, 565 / unit],
        [20 / unit, 25 / unit, 590 / unit, 555 / unit], angle, unit, settings(geometry, placement))!;
      const [left, bottom, right, top] = layout.bounds;
      const strokeCollision: RectangleBounds = [left - 0.5 / unit, (bottom + top) / 2,
        left + 0.25 / unit, (bottom + top) / 2 + 0.25 / unit];
      const distant: RectangleBounds = [290 / unit, 250 / unit, 330 / unit, 280 / unit];
      const obstacle = doc.context.obj({ Type: 'Annot', Subtype: 'Widget', T: PDFHexString.fromText('Obstacle'), Rect: [...distant] });
      page.node.set(key('Annots'), doc.context.obj([doc.context.register(obstacle)]));
      const { layout: check } = plans.get(geometry + placement)!;
      const safe = check([page], [distant]);
      safe[0]!.forEach((value, index) => expect(value).toBeCloseTo(layout.matrix[index]!, 10));
      expect(() => check([page], [strokeCollision])).toThrow('approval-seal-qr-overlap');
      obstacle.set(key('Rect'), doc.context.obj([...strokeCollision]));
      expect(() => check([page])).toThrow('approval-seal-widget-overlap');
      obstacle.set(key('F'), PDFNumber.of(36));
      expect(() => check([page])).toThrow('approval-seal-widget-overlap');
      obstacle.set(key('F'), PDFNumber.of(2));
      expect(check([page])).toEqual(safe);
    }), 350);
  }, 180_000);

  for (const circular of [false, true]) {
    it(`fits Arabic diacritics and English by true ink inside ${circular ? 'circular' : 'rectangular and rounded'} frames`, async () => {
      const { shaper } = await makeShaper();
      await verify(fc.asyncProperty(fc.constantFrom('مُعْتَمَد', 'مَكْتَبُ السِّجِلَّاتِ', 'مَدْفُوع', 'صُورَة طِبْقَ الأَصْلِ', 'ع\u200cر', 'نَسْخَةٌ 00123'),
        fc.constantFrom('OK', 'CERTIFIED COPY', 'CONFIDENTIAL', 'DRAFT'), fc.integer({ min: 0, max: 9999 }),
        fc.constantFrom(null, '{{Date}}', '{{BatchId}}'), fc.boolean(), async (labelAr, english, id, subline, rounded) => {
          const geometry = circular ? 'circular-ring' : rounded ? 'rounded-badge' : 'rectangular-double-border';
          const labelEn = `${english} ${id}`;
          const [width, height] = dimensions(geometry);
          const labels = layoutSealLabels({ ...BUILT_IN_SEAL_PRESETS.approved, geometry, labelAr, labelEn, subline }, shaper, context);
          expect(labels.map(({ text }) => text)).toEqual([labelAr, labelEn, ...(subline ? [subline === '{{Date}}' ? context.date : context.batchId] : [])]);
          let previousBottom: number = height;
          for (const { lines, size } of labels) {
            const { line, origin, baseline } = lines[0]!;
            const [left, right] = line.inkX.map((bound) => origin + bound * size) as [number, number];
            const [bottom, top] = [line.bounds.minY, line.bounds.maxY].map((bound) => baseline + bound * size) as [number, number];
            expect(line.glyphs.length).toBeGreaterThan(0);
            expect(previousBottom).toBeGreaterThan(top);
            previousBottom = bottom;
            if (circular) {
              for (const x of [left, right]) for (const y of [bottom, top]) {
                expect(Math.hypot(x - width / 2, y - height / 2)).toBeLessThan((width / 2) - 3.99);
              }
            } else {
              expect(Math.min(left, width - right, bottom, height - top)).toBeGreaterThanOrEqual(5);
            }
          }
        }), 400);
    }, 180_000);
  }

  it('roundtrips canonical presets and rejects escaped duplicate keys and extra members', async () => {
    await verify(fc.asyncProperty(fc.constantFrom(...SEAL_PRESET_IDS), placement, geometry, fc.constantFrom(...SEAL_INKS),
      fc.integer({ min: 0, max: 999999 }), async (id, placement, geometry, ink, number) => {
        const preset: SealPreset = { ...BUILT_IN_SEAL_PRESETS[id], labelEn: `Ref "A:B" ${number}`, geometry, ink, placement };
        const bytes = serializeSealPreset(preset);
        expect(parseSealPreset(bytes)).toEqual(preset);
        const json = decoder.decode(bytes);
        expect(parseSealPreset(encoder.encode(json.replace('"version": 1,', '"ver\\u0073ion": 1, "version": 1,')))).toBeUndefined();
        expect(parseSealPreset(encoder.encode(json.replace('"version": 1,', '"metadata": {}, "version": 1,')))).toBeUndefined();
      }), 500);
  }, 180_000);

  it('rejects malformed UTF-8, unsupported text, unknown settings and oversized bytes', async () => {
    await verify(fc.asyncProperty(fc.uint8Array({ maxLength: 64 }), fc.integer({ min: 0, max: 4096 }),
      fc.constantFrom('\u202e', '\u0000', '\u2028', '\ud800', '\u2066'), async (bytes, excess, forbidden) => {
        const preset = BUILT_IN_SEAL_PRESETS['certified-copy'];
        expect(parseSealPreset(Uint8Array.of(0xff, ...bytes))).toBeUndefined();
        expect(parseSealPreset(encoder.encode(JSON.stringify({ ...preset, labelAr: preset.labelAr + forbidden })))).toBeUndefined();
        expect(parseSealPreset(encoder.encode(JSON.stringify({ ...preset, subline: '{{Unknown}}' })))).toBeUndefined();
        const clean = JSON.stringify(preset);
        const remaining = MAX_SEAL_PRESET_BYTES - encoder.encode(clean).length;
        expect(parseSealPreset(encoder.encode(clean + ' '.repeat(remaining)))).toEqual(preset);
        expect(parseSealPreset(encoder.encode(clean + ' '.repeat(remaining + 1 + excess)))).toBeUndefined();
      }), 500);
  }, 180_000);
});

describe('M27 batch PDF ZIP comparison', () => {
  const arabic = fc.tuple(fc.integer({ min: 0, max: 99999 }), fc.constantFrom('س', 'م', 'ع', 'ي', 'ش'));
  const memberPath = (id: number) => 'الدفعة/group-' + id + '/record.pdf';
  async function filled(name: string, checked: boolean) {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.addPage([100, 100]);
    const form = doc.getForm();
    form.createTextField('NameAr').setText(name);
    form.createCheckBox('Verified').acroField.dict.set(key('V'), key(checked ? 'Approved' : 'Off'));
    return doc.save({ updateFieldAppearances: false });
  }
  const archive = (members: Record<string, Uint8Array>, level: 0 | 1 = 0) =>
    zipSync(members, { level, mtime: new Date(2000, 0, 1, 12) });

  it('classifies identical and recompressed inputs member-for-member with 100% savings', async () => {
    await verify(fc.asyncProperty(arabic, fc.boolean(), async ([id, character], recompress) => {
      const pdfs = { [memberPath(id)]: await filled(character + id, true) };
      const previous = archive(pdfs);
      const next = recompress ? archive(pdfs, 1) : previous;
      const result = await compareBatches(previous, next);
      expect(result.counts).toEqual({ unchanged: 1, modified: 0, added: 0, removed: 0 });
      expect(result.reprint.savingsPercent).toBe(100);
      expect(result.hashes.previousSha256 === result.hashes.nextSha256).toBe(!recompress);
      expect(Object.keys(unzipSync(result.deltaZip))).toEqual([]);
    }), 1000);
  }, 180_000);

  it('preserves only the changed member after one Arabic character or export checkbox mutation', async () => {
    await verify(fc.asyncProperty(arabic, fc.boolean(), async ([id, character], text) => {
      const oldName = character + id + 'أ';
      const newName = text ? character + id + 'ب' : oldName;
      const oldPdf = await filled(oldName, false);
      const newPdf = await filled(newName, !text);
      const samePdf = await filled('سجل ثابت', false);
      const path = memberPath(id);
      const previous = archive({ 'reference.pdf': samePdf, [path]: oldPdf });
      const next = archive({ [path]: newPdf, 'reference.pdf': samePdf }, 1);
      const result = await compareBatches(previous, next);
      expect(result.counts).toEqual({ unchanged: 1, modified: 1, added: 0, removed: 0 });
      expect(result.reprint.savingsPercent).toBe(50);
      expect(result.entries.find((item) => item.path === path)?.fieldChanges).toEqual([text
        ? { field: 'NameAr', oldValue: oldName, newValue: newName }
        : { field: 'Verified', oldValue: 'Off', newValue: 'Approved' }]);
      const delta = unzipSync(result.deltaZip);
      expect(Object.keys(delta)).toEqual([path]);
      expect(Buffer.from(delta[path]!).equals(Buffer.from(unzipSync(next)[path]!))).toBe(true);
    }), 1000);
  }, 180_000);

  it('fails closed on ZIP traversal and CRC-invalid members in either source', async () => {
    const pdf = await filled('سجل', false);
    await verify(fc.asyncProperty(arabic, fc.boolean(), fc.boolean(), async ([id], traversal, previous) => {
      const good = archive({ [memberPath(id)]: pdf });
      const malformed = traversal ? archive({ ['folder-' + id + '/\uFF0E\uFF0E/escape.pdf']: pdf }) : good.slice();
      if (!traversal) {
        const view = new DataView(malformed.buffer);
        const offset = 30 + view.getUint16(26, true) + id % pdf.length;
        malformed[offset] = malformed[offset]! ^ 1;
      }
      await expect(compareBatches(previous ? malformed : good, previous ? good : malformed)).rejects.toMatchObject({
        batch: previous ? 'previous' : 'next', code: traversal ? 'unsafe-path' : 'invalid-zip',
      });
    }), 500);
  }, 180_000);
});

describe('M26 seeded roster validation', () => {
  const examples = [
    ['SA', '00' + '0'.repeat(18)], ['AE', '0'.repeat(19)], ['QA', 'AAAA' + '0'.repeat(21)],
    ['KW', 'AAAA' + '0'.repeat(22)], ['BH', 'AAAA' + '0'.repeat(14)], ['OM', '0'.repeat(19)],
    ['EG', '0'.repeat(25)], ['JO', 'AAAA' + '0'.repeat(22)], ['GB', 'AAAA' + '0'.repeat(14)], ['DE', '0'.repeat(18)],
  ] as const;
  const ibanCheck = prepareRosterSchema([{ column: 'IBAN', kind: 'iban-mod97' }], ['IBAN']);
  // Independent rolling decimal oracle, with no whole-integer conversion.
  function remainder(value: string): number {
    let residue = 0;
    for (const character of value.slice(4) + value.slice(0, 4)) {
      const ascii = character.charCodeAt(0);
      residue = ascii >= 65 ? (100 * residue + ascii - 55) % 97 : (10 * residue + ascii - 48) % 97;
    }
    return residue;
  }

  it('rejects every digit substitution and changed neighboring swap of admitted IBANs across ten countries', async () => {
    let admitted = 0;
    let held = 0;
    const initial = examples.map((example): [typeof examples[number], number] => [example, 12345678]);
    await verify(fc.asyncProperty(fc.constantFrom(...examples), fc.nat(99_999_999), async ([country, empty], salt) => {
      const bban = empty.slice(0, -8) + String(salt).padStart(8, '0');
      const digits = String(98 - remainder(country + '00' + bban)).padStart(2, '0');
      const iban = country + digits + bban;
      const compact = ibanCheck({ IBAN: iban }, 1);
      const spaced = iban.match(/.{1,4}/g)!.join(' ');
      expect(ibanCheck({ IBAN: spaced }, 1)).toEqual(compact);
      expect(remainder(iban)).toBe(1);
      const swaps = [];
      for (let i = 0; i < iban.length - 1; i++) {
        const left = iban[i]!;
        const right = iban[i + 1]!;
        if (left !== right) swaps.push(iban.slice(0, i) + right + left + iban.slice(i + 2));
      }
      const boundarySwap = iban.slice(0, 3) + iban[4] + iban[3] + iban.slice(5);
      const boundaryCollision = /^[A-Z]{2}[0-9]{2}/.test(boundarySwap) && /[0-9]/.test(iban[4]!)
        && boundarySwap.slice(2, 4) >= '02' && boundarySwap.slice(2, 4) <= '98'
        && boundarySwap !== iban && remainder(boundarySwap) === 1;
      // These generated BBANs contain only a fixed alphabetic bank prefix and digits.
      // Any distinct category-crossing swap away from the check digits violates that prefix.
      if (boundaryCollision) {
        expect(compact.map(({ reasonCode }) => reasonCode)).toEqual(['iban-ambiguous-transposition']);
        expect(ibanCheck({ IBAN: boundarySwap }, 1).map(({ reasonCode }) => reasonCode)).toEqual(['iban-ambiguous-transposition']);
        held++;
      } else {
        expect(compact).toEqual([]);
        admitted++;
      }
      for (const swapped of swaps) expect(ibanCheck({ IBAN: swapped }, 5)).toHaveLength(1);
      for (let i = 2; i < iban.length; i++) {
        const original = iban[i]!;
        if (original >= 'A') continue;
        for (const digit of '0123456789') if (digit !== original) {
          const typo = iban.slice(0, i) + digit + iban.slice(i + 1);
          expect(remainder(typo)).not.toBe(1);
          expect(ibanCheck({ IBAN: typo }, 2)[0]?.rowNumber).toBe(2);
        }
      }
    }), 1_100, initial);
    expect(admitted).toBeGreaterThan(1_000);
    expect(admitted + held).toBe(1_100);
  }, 180_000);

  it('verifies Gregorian month boundaries and preserves exact leading-zero identifiers', async () => {
    await verify(fc.asyncProperty(fc.oneof(fc.constantFrom(1900, 2000, 2024, 2026), fc.integer({ min: 1, max: 9999 })),
      fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 32 }), fc.nat(8), async (year, month, digits, code) => {
        const days = new Date(Date.UTC(year + 400, month, 0)).getUTCDate();
        const day = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
        const valid = `${day}-${days}`;
        const invalid = `${day}-${days + 1}`;
        const id = String(code).padStart(digits, '0');
        const sheet = (await readRoster(encoder.encode(`Date,ID\r\n${valid},${id}\r\n${invalid},${id}0`), 'roster.csv')).sheets[0]!;
        const check = prepareRosterSchema([{ column: 'Date', kind: 'iso-date' }, { column: 'ID', kind: 'exact-digits', digits }], sheet.headers);
        expect(check(sheet.rows[0]!.values, 1)).toEqual([]);
        expect(check(sheet.rows[1]!.values, 2).map(({ rule, rowNumber }) => [rule, rowNumber])).toEqual([['iso-date', 2], ['exact-digits', 2]]);
        expect(sheet.rows.map(({ values }) => values.ID)).toEqual([id, id + '0']);
      }), 800, [[1900, 2, 1, 0], [2000, 2, 10, 1], [2024, 2, 15, 2], [2026, 2, 32, 3], [2026, 4, 10, 4]]);
  });

  it('strictly roundtrips v13 and holds malformed rules while retaining v12 settings', async () => {
    const raw = JSON.parse(await readFile('fixtures/m26/gcc-payroll-preset-v13.json', 'utf8'));
    const { schemaRules: _, ...settings } = raw;
    await verify(fc.asyncProperty(fc.string({ minLength: 1, maxLength: 40 }), fc.integer({ min: 1, max: 32 }), fc.boolean(),
      async (literal, digits, trim) => {
        const v12 = { ...settings, version: 12, imposition: '4-up', centerCutGuides: trim };
        const schemaRules = [{ column: '__proto__', kind: 'allowed-values', values: [literal], match: trim ? 'trimmed' : 'exact' },
          { column: 'EmployeeID', kind: 'exact-digits', digits }];
        const v13 = { ...v12, version: 13, schemaRules };
        expect(validateMappingPreset(JSON.parse(JSON.stringify(v12)))).toEqual(v12);
        expect(validateMappingPreset(JSON.parse(JSON.stringify(v13)))).toEqual(v13);
        for (const rule of [{ ...schemaRules[0], execute: literal }, { ...schemaRules[1], digits: String(digits) },
          { ...schemaRules[0], values: [null] }, { column: 'EmployeeID', kind: 'regex', pattern: literal }]) {
          expect(validateMappingPreset({ ...v13, schemaRules: [rule] })).toBeUndefined();
        }
      }), 650);
  });
});

describe('M25 seeded email and redaction properties', () => {
  const settings = { recipientColumn: 'Email', ccColumn: 'Copy', subjectTemplate: '{{Subject}}', bodyTemplate: '{{Message}}' };
  const text = fc.array(fc.constantFrom('A', ' ', '؛', 'مُ', 'حَ', 'مَّ', 'د', '١٢', '🧪', '照', '👩‍👩‍👦', '가', 'e\u0301', '=?UTF-8?B?aA==?='), { maxLength: 60 })
    .map((parts) => parts.join(''));

  it('roundtrips 1,050 bilingual MIME drafts, sentinels and exact PDF ZIP bytes', async () => {
    const source = await readFile(resolve('fixtures/m2/access-code.pdf'));
    await verify(fc.asyncProperty(text, text, fc.uint8Array({ minLength: 1, maxLength: 200 }), fc.boolean(), fc.nat(),
      async (subject, message, suffix, copy, seedValue) => {
        const rowNumber = 1 + seedValue % 1000;
        const filename = 'مراجعة-' + seedValue + '.pdf';
        const recipient = 'review+' + seedValue + '@example.invalid';
        const values = { Email: recipient, Copy: copy ? 'copy@example.invalid' : '', Subject: subject, Message: message + '\n{{Email}}' };
        const prepared = prepareDispatchRows(settings, [{ rowNumber, filename, values }]);
        const bytes = Buffer.concat([source, Buffer.from('\n%' + Buffer.from(suffix).toString('hex') + '\n')]);
        const pdfSha256 = createHash('sha256').update(bytes).digest('hex');
        const result = await createDispatchPack(prepared, { bytes: zipSync({ [filename]: bytes }),
          entries: [{ filename, bytes: bytes.length, sha256: pdfSha256 }] }, { date: new Date('2026-11-28T00:00:00Z') });
        expect(result.status).toBe('ready');
        if (result.status !== 'ready') throw new Error('expected a ready pack');
        const [entry] = result.ledgerEntries;
        const members = unzipSync(result.bytes);
        const eml = members[entry!.emlFilename]!;
        expect(entry).toMatchObject({ rowNumber, pdfFilename: filename, recipient, pdfSha256,
          emlSha256: createHash('sha256').update(eml).digest('hex') });
        expect(decoder.decode(members['dispatch-ledger.csv'])).toBe(result.ledgerCsv);
        expect(JSON.parse(result.ledgerJson).entries).toEqual(result.ledgerEntries);
        const messageText = decoder.decode(eml);
        expect(messageText.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
        const boundary = messageText.match(/boundary="([^"]+)"/)![1]!;
        const [headers, body, attachment, trailer] = messageText.split('--' + boundary);
        expect(trailer).toBe('--\r\n');
        expect(headers).toContain('To: ' + recipient + '\r\n');
        expect(headers!.includes('Cc: ')).toBe(copy);
        const encoded = headers!.match(/^Subject: (.*(?:\r\n .*)*)/m)![1]!;
        const words = [...encoded.matchAll(/=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=/g)];
        expect(encoded.split('\r\n').every((line, index) => line.length + (index ? 0 : 9) <= 76)).toBe(true);
        expect(words.every(([word]) => word.length <= 75)).toBe(true);
        const subjectBytes = words.map(([, data]) => new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(data!, 'base64'))).join('');
        expect(words.length ? subjectBytes : encoded).toBe(subject);
        const payload = (part: string) => {
          const lines = part.split('\r\n\r\n')[1]!.split('\r\n').filter(Boolean);
          expect(lines.every((line) => line.length <= 76)).toBe(true);
          return Buffer.from(lines.join(''), 'base64');
        };
        expect(payload(body!).toString()).toBe(message + '\r\n{{Email}}');
        expect(payload(attachment!)).toEqual(bytes);
      }), 1_050);
  }, 180_000);

  it('blocks 1,000 roster, template, grouped and sanitized filename injection cases atomically', async () => {
    await verify(fc.asyncProperty(text, fc.nat(), fc.constantFrom('\r', '\n', '\r\n'), async (prefix, value, lineBreak) => {
      const rowNumber = value % 10000 + 2;
      const injection = prefix + lineBreak + 'Bcc: hidden@example.invalid';
      const original = { Email: 'user@example.invalid', Copy: '', Subject: 'Ready', Message: 'Review', Name: 'Sample', Group: 'Group' };
      const exact = { rowNumber, filename: 'contact.pdf', values: original };
      expect(previewDispatch(settings, { ...original, Message: injection }, rowNumber).status).toBe('ready');
      const attempts = [
        [settings, { ...exact, values: { ...original, Email: original.Email + lineBreak } }, 'to'],
        [settings, { ...exact, values: { ...original, Copy: original.Email + injection } }, 'cc'],
        [settings, { ...exact, values: { ...original, Subject: injection } }, 'subject'],
        [{ ...settings, subjectTemplate: lineBreak + '{{Subject}}' }, exact, 'subject'],
        [settings, { ...exact, filename: injection + '.pdf' }, 'attachment'],
        [settings, { ...exact, zipPath: injection + '/contact.pdf' }, 'attachment'],
        [settings, { ...exact, unsafeFilename: unsafeDispatchFilenameRows([{ ...original, Name: injection }]).includes(1) }, 'attachment'],
        [settings, { ...exact, unsafeFilename: unsafeDispatchFilenameRows([{ ...original, Group: injection }], 'contact.pdf', 'Group').includes(1) }, 'attachment'],
      ] as const;
      for (const [options, target, field] of attempts) {
        const prepared = prepareDispatchRows(options, [{ ...exact, rowNumber: 1 }, target]);
        expect(prepared.status).toBe('blocked');
        if (prepared.status !== 'blocked') throw new Error('expected batch hold');
        expect(prepared.issues).toContainEqual(expect.objectContaining({ rowNumber, field }));
        expect(JSON.stringify(prepared)).not.toContain('hidden@example.invalid');
      }
    }), 1_000);
  }, 180_000);

  it('keeps no grapheme prefix in 600 Unicode review values and masks short values fully', async () => {
    const unicode = fc.oneof(text, mixedText, fc.array(fc.integer({ min: 0, max: 0x10ffff }), { maxLength: 25 }).map((items) => String.fromCodePoint(...items)));
    const segmenter = new Intl.Segmenter('ar', { granularity: 'grapheme' });
    await verify(fc.asyncProperty(unicode, async (raw) => {
      const offsets = [...segmenter.segment(raw)].map(({ index }) => index);
      const masked = '*'.repeat(offsets.length);
      const tailAt = offsets.length - 4;
      expect(maskText(raw, 'full-mask')).toBe(masked);
      expect(maskText(raw, 'keep-last-4')).toBe(tailAt <= 0 ? masked : '*'.repeat(tailAt) + raw.slice(offsets[tailAt]!));
      expect(maskText(raw)).toBe(raw);
    }), 600);
  }, 180_000);
});

describe('M24 seeded print-shop properties', () => {
  it('checks 1,000 optimal A4 grids with disjoint card and stroked trim rectangles', async () => {
    type Box = [number, number, number, number];
    const overlaps = ([x1, y1, x2, y2]: Box, [a1, b1, a2, b2]: Box) => x1 < a2 && x2 > a1 && y1 < b2 && y2 > b1;
    await verify(fc.asyncProperty(fc.integer({ min: 10, max: 1800 }), fc.integer({ min: 10, max: 1800 }),
      fc.constantFrom(0.5, 1, 1.25, 2, 10), async (w, h, unit) => {
        const width = w * unit;
        const height = h * unit;
        const { layout, slots } = fourUpLayout(width, height);
        const optimum = Math.max(...[[595.28, 841.89], [841.89, 595.28]].map(([x, y]) =>
          Math.min((x! - 54) / (2 * width), (y! - 54) / (2 * height))));
        const cardBoxes: Box[] = slots.map(({ x, y, width, height, scale }) => {
          expect(scale).toBe(optimum);
          expect(x).toBeGreaterThanOrEqual(18 - 1e-10);
          expect(y).toBeGreaterThanOrEqual(18 - 1e-10);
          expect(x + width).toBeLessThanOrEqual(layout.width - 18 + 1e-10);
          expect(y + height).toBeLessThanOrEqual(layout.height - 18 + 1e-10);
          return [x, y, x + width, y + height];
        });
        const half = TRIM_MARK_WEIGHT / 2;
        const markBoxes: Box[] = slots.flatMap((slot) => trimMarkLines(slot).map(({ start, end }) =>
          [Math.min(start.x, end.x) - half, Math.min(start.y, end.y) - half,
            Math.max(start.x, end.x) + half, Math.max(start.y, end.y) + half] as Box));
        const boxes = [...cardBoxes, ...markBoxes];
        expect(markBoxes).toHaveLength(32);
        for (const [index, box] of boxes.entries()) {
          expect(boxes.slice(index + 1).some((other) => overlaps(box, other))).toBe(false);
        }
      }), 1_000);
  }, 180_000);

  it('checks 1,500 combined/split counts, cut stacks, blanks and inverse cover pages in ready scopes', async () => {
    const fonts = { arabic: new Uint8Array(), latin: new Uint8Array() };
    const settings: FourUpOptions = { fourUpOrder: 'cut-and-stack', centerCutGuides: true };
    const record = fc.record({ status: fc.constantFrom('pass', 'flagged'), included: fc.boolean(), team: fc.integer({ min: 1, max: 5 }) });
    await verify(fc.asyncProperty(fc.array(record, { maxLength: 82 }), fc.boolean(), async (rows, selected) => {
      const rowSelection = selected ? rows.flatMap(({ included }, index) => included ? [index + 1] : []) : 'all-ready';
      const ready = rows.flatMap(({ status, included }, index) => status === 'pass' && (included || !selected) ? [index + 1] : []);
      const grouping = planGroupedOutput(rows.map(({ team }, index) => ({ Team: String(team), ID: String(index) })), 'Team');
      const estimate = estimatePrintJob({ rows, rowSelection, templatePagesPerRecord: 1, grouping, imposition: '4-up', fourUp: settings,
        preflight: { fonts }, exportedAt: '2026-11-28' });
      const sheets = Math.ceil(ready.length / 4);
      expect(estimate).toMatchObject({ activePhysicalSheets: sheets, oneUpPhysicalSheets: ready.length, coverPages: 0, totalRecords: ready.length });
      const perTeam = new Map<number, number[]>();
      for (const number of ready) {
        const team = rows[number - 1]!.team;
        perTeam.set(team, [...(perTeam.get(team) ?? []), number]);
      }
      expect(estimate.split!.activePhysicalSheets).toBe([...perTeam.values()].reduce((sum, records) => sum + Math.ceil(records.length / 4), 0));
      for (const group of estimate.split!.groupBreakdowns) expect(group.rowNumbers).toEqual(perTeam.get(Number(group.groupValue)));
      for (const count of [ready.length, ...[...perTeam.values()].map((records) => records.length)]) {
        const sheetCount = Math.ceil(count / 4);
        const cuts = [0, 1, 2, 3].flatMap((slot) => Array.from({ length: sheetCount }, (_, sheet) => {
          const index = recordAtSlot(sheet, slot, sheetCount, '4-up', settings);
          if (index < count) expect(sheetForRecord(index, count, '4-up', settings)).toBe(sheet);
          return index;
        }));
        expect(cuts.filter((index) => index < count)).toEqual(Array.from({ length: count }, (_, index) => index));
        expect(cuts.filter((index) => index >= count)).toHaveLength(sheetCount * 4 - count);
        const pages = paginateCoverRows(Array.from({ length: count }, () => ({ height: 22, pageCount: 1 })), 72, 95, 18, '4-up', settings);
        expect(pages.flat().map(({ startPage, endPage }) => [startPage, endPage])).toEqual(Array.from({ length: count }, (_, index) => {
          const printPage = pages.length + index % sheetCount + 1;
          return [printPage, printPage];
        }));
      }
    }), 1_500);
  }, 180_000);

  it('checks 12 real certificate digests and rejects modified merged bytes', async () => {
    const fonts = { arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), latin: await readFile('public/fonts/NotoSans-Regular.ttf') };
    await verify(fc.asyncProperty(fc.nat({ max: 99_999 }), async (value) => {
      const doc = await PDFDocument.create({ updateMetadata: false });
      doc.addPage([595.28, 841.89]);
      doc.setTitle(String(value));
      const bytes = await doc.save();
      const digest = createHash('sha256').update(bytes).digest('hex');
      const receipt = { sources: { templateSha256: 'a'.repeat(64), rosterSha256: 'b'.repeat(64) }, mergedPdfSha256: digest,
        readyCount: 1, excludedCount: 2, exportScope: 'selected-subset', imposition: '4-up', pageCount: 1, coverPages: 0, mappedInkOutsidePrint: false } as const;
      const names = { templateName: 'قالب.pdf', rosterName: 'Roster.csv', outputName: 'Output.pdf' };
      const certificate = await PDFDocument.load(await createPrintCertificate(bytes, receipt, names, fonts));
      expect(certificate.getPageCount()).toBe(1);
      const pageContents = certificate.getPage(0).node.Contents() as PDFArray;
      const text = decoder.decode(decodePDFRawStream(pageContents.lookup(0, PDFRawStream)).decode());
      expect(text).toContain('/ActualText ' + PDFHexString.fromText('SHA-256 ' + digest).toString());
      const modified = Uint8Array.from(bytes);
      modified[0] = modified[0]! ^ 1;
      await expect(createPrintCertificate(modified, receipt, names, fonts)).rejects.toThrow('print-certificate-output-mismatch');
    }), 12);
  }, 180_000);
});

describe('seeded template diff and preset migration', () => {
  const rotation = fc.constantFrom(0, 90, 180, 270);
  const userUnit = fc.constantFrom(0.5, 1, 1.25, 2, 3);
  const metadata = fc.record({ angle: rotation, unit: userUnit, crop: fc.integer({ min: 0, max: 30 }) });
  const length = fc.option(fc.integer({ min: 0, max: 40 }), { nil: undefined });
  const width = fc.integer({ min: 44, max: 170 });
  const height = fc.integer({ min: 17, max: 47 });
  const choiceToken = fc.constantFrom('Operations', 'عمليّات', '00123', 'A,B', ' A ', 'عَلَم');

  it('finds zero changes for 850 identical PDF byte pairs with rotated/cropped pages and varied field limits', async () => {
    await verify(fc.asyncProperty(metadata, width, height, length, fc.integer({ min: 1, max: 999 }), async ({ angle, unit, crop }, w, h, maxLength, fraction) => {
      const doc = await PDFDocument.create({ updateMetadata: false });
      const page = doc.addPage([320, 300]);
      page.setCropBox(crop, crop, 270 - crop, 240 - crop);
      page.setRotation(degrees(angle));
      page.node.set(key('UserUnit'), PDFNumber.of(unit));
      const field = doc.getForm().createTextField('Ref.الرقم');
      field.addToPage(page, { x: 44, y: 60, width: w, height: h, borderWidth: 0 });
      field.addToPage(page, { x: 45, y: 130, width: w - 8, height: h, borderWidth: 0 });
      field.setMaxLength(maxLength);
      const rawWidgets = field.acroField.getWidgets();
      const reanchor = (x: number) => rawWidgets.forEach(({ dict }, index) => {
        const left = x + fraction / 1000;
        // Construct both PDF endpoints independently to preserve the same exact decimal span.
        const right = (x + w - index * 8) + fraction / 1000;
        dict.set(key('Rect'), doc.context.obj([left, 60 + index * 70, right, 60 + index * 70 + h]));
      });
      reanchor(44);
      const bytes = await doc.save({ updateFieldAppearances: false });
      const result = await inspectTemplateDiff(bytes, bytes);
      const expected = createHash('sha256').update(bytes).digest('hex');
      expect(result).toMatchObject({
        oldSha256: expected, newSha256: expected, breaking: false, addedFields: [], removedFields: [], typeChangedFields: [],
        geometryChangedFields: [], maxLenChangedFields: [], choiceOptionsChangedFields: [], widgetCountChangedFields: [],
        widgetAvailabilityChangedFields: [], availabilityChangedFields: [],
      });
      reanchor(62);
      const moved = await inspectTemplateDiff(bytes, await doc.save({ updateFieldAppearances: false }));
      expect(moved.oldSha256).not.toBe(moved.newSha256);
      expect(moved).toMatchObject({ breaking: false, geometryChangedFields: [], widgetAvailabilityChangedFields: [] });
    }), 850);
  }, 180_000);

  it('measures every widget and full choice tuple in 900 rotated/cropped/physical-size revisions', async () => {
    await verify(fc.asyncProperty(metadata, metadata, width, height, length, length, choiceToken, choiceToken, fc.boolean(),
      async (before, after, w, h, oldMaxLength, newMaxLength, oldLabel, newLabel, keepExport) => {
        const doc = await PDFDocument.create({ updateMetadata: false });
        const page = doc.addPage([330, 320]);
        const form = doc.getForm();
        const field = form.createTextField('Value');
        const box = { x: 45, y: 55, width: w, height: h, borderWidth: 0 };
        field.addToPage(page, box);
        field.addToPage(page, { ...box, y: 130 });
        const dropdown = form.createDropdown('Category');
        dropdown.addOptions(['Initial']);
        dropdown.addToPage(page, { ...box, y: 210 });
        const tuple = (value: string, label: string) => doc.context.obj([
          [PDFString.of(value), PDFHexString.fromText(label)],
        ]);
        page.setRotation(degrees(before.angle));
        page.setCropBox(before.crop, 7, 300 - before.crop, 298);
        page.node.set(key('UserUnit'), PDFNumber.of(before.unit));
        field.setMaxLength(oldMaxLength);
        dropdown.acroField.dict.set(key('Opt'), tuple('OLD', oldLabel));
        const old = await doc.save({ updateFieldAppearances: false });
        page.setRotation(degrees(after.angle));
        page.setCropBox(after.crop, 11, 300 - after.crop, 290);
        page.node.set(key('UserUnit'), PDFNumber.of(after.unit));
        field.setMaxLength(newMaxLength);
        const nextExport = keepExport ? 'OLD' : 'NEW';
        dropdown.acroField.dict.set(key('Opt'), tuple(nextExport, newLabel));
        field.acroField.getWidgets()[1]!.setRectangle({ ...box, x: 48, y: 130, width: w - 7, height: h + 3 });
        const revised = await doc.save({ updateFieldAppearances: false });
        const result = await inspectTemplateDiff(old, revised);
        const oldWidthPt = w * before.unit;
        const oldHeightPt = h * before.unit;
        const expectedGeometry = [['Category', 1, w, h], ['Value', 1, w, h], ['Value', 2, w - 7, h + 3]]
          .flatMap(([field, occurrence, nextW, nextH]) => {
            const newWidthPt = Number(nextW) * after.unit;
            const newHeightPt = Number(nextH) * after.unit;
            return newWidthPt === oldWidthPt && newHeightPt === oldHeightPt ? [] : [{
              field, pageNumber: 1, occurrence, oldWidthPt, newWidthPt, widthDeltaPt: newWidthPt - oldWidthPt,
              oldHeightPt, newHeightPt, heightDeltaPt: newHeightPt - oldHeightPt,
              shrunk: newWidthPt < oldWidthPt || newHeightPt < oldHeightPt,
            }];
          });
        expect(result.geometryChangedFields).toEqual(expectedGeometry);
        expect(result.widgetAvailabilityChangedFields).toEqual([]);
        const reduced = newMaxLength !== undefined && (oldMaxLength === undefined || newMaxLength < oldMaxLength);
        expect(result.maxLenChangedFields).toEqual(oldMaxLength === newMaxLength ? [] : [
          { field: 'Value', oldMaxLength: oldMaxLength ?? null, newMaxLength: newMaxLength ?? null, reduced },
        ]);
        const changed = !keepExport || oldLabel !== newLabel;
        const oldChoice = { value: 'OLD', label: oldLabel };
        const newChoice = { value: nextExport, label: newLabel };
        expect(result.choiceOptionsChangedFields).toEqual(changed ? [{
          field: 'Category', oldOptions: [oldChoice], removed: [oldChoice], newOptions: [newChoice], added: [newChoice],
        }] : []);
        expect(result.breaking).toBe(changed || reduced || expectedGeometry.some(({ shrunk }) => shrunk));
      }), 900);
  }, 180_000);

  it('checks 850 v1–v11 preset roundtrips, active/inactive collisions and bad explicit rename maps', async () => {
    const [old, revised, stored] = await Promise.all([
      readFile('fixtures/m23/2026-offer.pdf'), readFile('fixtures/m23/2027-offer.pdf'), readFile('fixtures/m23/offer-preset-v11.json', 'utf8'),
    ]);
    const allSettings = JSON.parse(stored) as Record<string, unknown>;
    const diff = await inspectTemplateDiff(old, revised);
    const shape = [
      ['mapping', 'filenamePattern', 'minFontSize', 'font'], ['flattenZip'], ['includeCoverSheet'], ['alignOverrides'],
      ['watermark'], ['virtualMappings'], ['qrStamp', 'coverLanguage'], ['imposition'], ['groupByColumn'],
      ['fieldTypography', 'approvalSeal'], ['conditionalRules'],
    ];
    const scenarios = ['good', 'inactive-target', 'missing', 'wrong-type', 'collision', 'unknown-source', 'unused-source', 'invalid-map'] as const;
    const property = fc.asyncProperty(fc.integer({ min: 1, max: 11 }), fc.constantFrom(...scenarios),
      fc.string({ minLength: 1, maxLength: 24 }), fc.boolean(), async (version, scenario, headerText, flattenZip) => {
        const header = 'Name ' + headerText + ' Column';
        const saved = { ...Object.fromEntries(shape.slice(0, version).flat().map((setting) => [setting, allSettings[setting]])), version,
          mapping: { FullName: header, EmployeeCode: 'Code', Department: 'Department', Sentinel: '',
            ...(scenario === 'inactive-target' && { EmployeeFullName: '' }) },
          ...(version >= 2 && { flattenZip }),
        };
        const explicit = { FullName: 'EmployeeFullName' };
        const renames = {
          good: explicit, 'inactive-target': explicit, missing: {}, 'wrong-type': { FullName: 'Department' }, collision: { FullName: 'EmployeeCode' },
          'unknown-source': { ...explicit, Ghost: 'EmployeeFullName' }, 'unused-source': { ...explicit, Sentinel: 'EmployeeFullName' },
          'invalid-map': [explicit],
        };
        const actual = migrateTemplatePreset(diff, saved, renames[scenario]);
        if (scenario === 'good' || scenario === 'inactive-target') {
          expect(actual.diagnostics).toEqual([]);
          expect(actual.preset).toMatchObject({
            ...saved, mapping: { EmployeeFullName: header, EmployeeCode: 'Code', Department: 'Department', Sentinel: '' },
            ...(version >= 4 && { alignOverrides: { EmployeeFullName: 'rtl', EmployeeCode: 'ltr' } }),
            ...(version >= 10 && { fieldTypography: { EmployeeFullName: { numeralPolicy: 'eastern-arabic', paddingPt: 4 },
              EmployeeCode: { numeralPolicy: 'preserve' } } }),
            ...(version === 11 && { conditionalRules: [{ field: 'EmployeeFullName' }, { field: 'Department' }] }),
          });
          expect(actual.preset?.mapping.FullName).toBeUndefined();
          expect(validateMappingPreset(JSON.parse(JSON.stringify(actual.preset)))).toEqual(actual.preset);
        } else {
          const code = { missing: 'missing-target', 'wrong-type': 'incompatible-target', collision: 'target-collision',
            'unknown-source': 'unknown-rename-source', 'unused-source': 'unused-rename-source', 'invalid-map': 'invalid-rename-map' }[scenario];
          expect(actual.diagnostics.map((diagnostic) => diagnostic.code)).toContain(code);
          expect(actual.preset).toBeUndefined();
        }
      });
    await verify(property, 850, Array.from({ length: 11 }, (_, index) => [index + 1, 'good', 'مثال', true]));
  }, 180_000);
});

describe('seeded conditional field rules', () => {
  const fields = [
    { name: 'Banner', kind: 'text' as const, readOnly: false, widgets: [] },
    { name: 'VIP', kind: 'checkbox' as const, readOnly: false, widgets: [] },
  ];
  const shortText = fc.oneof(fc.string({ maxLength: 24 }), fc.constantFrom('', ' ', 'VIP', 'VIP 42', 'كِبَار', '{{Code}}', '👤', '\u00a0'));

  it('takes the first exact, blank or substring match independently per target over 650 ordered cases', async () => {
    const operator = fc.constantFrom('equals', 'not-equals', 'contains', 'is-blank', 'is-not-blank');
    await verify(fc.asyncProperty(shortText, shortText, fc.array(operator, { minLength: 2, maxLength: 9 }), async (value, operand, operators) => {
      const rules: ConditionalFieldRule[] = operators.map((test, index) => ({
        field: 'Banner', column: 'Role', operator: test, ...(test !== 'is-blank' && test !== 'is-not-blank' && { operand }),
        action: { type: 'set-text', value: `winner ${index}` },
      }));
      rules.splice(1, 0, { field: 'VIP', column: 'Role', operator: 'equals', operand: value, action: { type: 'set-checkbox', checked: true } });
      const predicates = { equals: value === operand, 'not-equals': value !== operand, contains: value.includes(operand),
        'is-blank': !value.trim(), 'is-not-blank': !!value.trim() };
      const index = operators.findIndex((test) => predicates[test]);
      const winner = { field: 'Banner', ruleIndex: index === 0 ? 1 : index + 2 };
      const checked = { field: 'VIP', ruleIndex: 2 };
      const original = Object.freeze({ Banner: 'original', VIP: 'original' });
      const source = Object.freeze({ Role: value });
      expect(prepareConditionalFields(rules, ['Role'], fields)(original, source)).toEqual({
        values: { Banner: index < 0 ? 'original' : `winner ${index}`, VIP: 'true' },
        diagnostics: [], ruleApplied: index === 0 ? [winner, checked] : index < 0 ? [checked] : [checked, winner],
      });
    }), 650);
  });

  it('compares 700 signed, padded, arbitrary-precision decimals with independent scaled integer arithmetic', async () => {
    const limit = 10n ** 45n;
    const scale = 10n ** 12n;
    const render = (units: bigint, pad: number, tail: number) => {
      const sign = units < 0n ? '-' : '+';
      const absolute = units < 0n ? -units : units;
      return `\t${sign}${'0'.repeat(pad)}${absolute / scale}.${(absolute % scale).toString().padStart(12, '0')}${'0'.repeat(tail)} `;
    };
    await verify(fc.asyncProperty(fc.bigInt({ min: -limit, max: limit }), fc.bigInt({ min: -2n, max: 2n }),
      fc.nat(24), fc.nat(24), fc.constantFrom('', '1e8', '01,200', '+', '-', '.', '0x20', '١٢', 'Infinity', 'NaN'),
      async (threshold, delta, pad, tail, malformed) => {
        const value = threshold + delta;
        const rules: ConditionalFieldRule[] = [
          { field: 'Banner', column: 'Fee', operator: 'gte-number', operand: render(threshold, 0, tail), action: { type: 'set-text', value: 'high' } },
          { field: 'VIP', column: 'Fee', operator: 'lte-number', operand: render(threshold, pad, 0), action: { type: 'set-checkbox', checked: true } },
        ];
        const evaluate = prepareConditionalFields(rules, ['Fee'], fields);
        const base = { Banner: 'low', VIP: 'false' };
        expect(evaluate(base, { Fee: render(value, pad, tail) })).toMatchObject({
          values: { Banner: value >= threshold ? 'high' : 'low', VIP: value <= threshold ? 'true' : 'false' }, diagnostics: [],
        });
        expect(evaluate(base, { Fee: malformed })).toEqual({ values: base, diagnostics: [], ruleApplied: [] });
      }), 700);
  });

  it('substitutes exact carried text once and flags missing headers, inherited values and illegal choices in 600 cases', async () => {
    const targets = [...fields, { name: 'Branch', kind: 'dropdown' as const, readOnly: false, widgets: [],
      choices: [{ value: 'RYD', label: 'الرِّيَاض' }, { value: 'JED', label: 'جِدَّة' }] }];
    await verify(fc.asyncProperty(shortText, fc.constantFrom('RYD', 'الرِّيَاض', ' JED ', 'جِدَّة', 'ryd', 'undefined'), fc.boolean(),
      async (substitution, choice, missing) => {
        const rules: ConditionalFieldRule[] = [
          { field: 'Banner', column: 'Role', operator: 'is-not-blank', action: { type: 'set-text', value: '{{__proto__}} {{Code}} {{__proto__}}' } },
          { field: 'Branch', column: 'Role', operator: 'is-not-blank', action: { type: 'set-choice', value: choice } },
        ];
        const legal = !['ryd', 'undefined'].includes(choice);
        const source = { Role: 'VIP', ['__proto__']: substitution, Code: '{{Role}}' };
        const base = { Banner: 'before', Branch: 'JED' };
        const evaluate = prepareConditionalFields(rules, missing ? ['Role', '__proto__'] : ['Role', '__proto__', 'Code'], targets);
        expect(conditionalRuleColumns(rules[0]!)).toEqual(['Role', '__proto__', 'Code']);
        const result = evaluate(base, source);
        expect(result.values).toEqual({ Banner: missing ? 'before' : `${substitution} {{Role}} ${substitution}`, Branch: legal ? choice : 'JED' });
        expect(result.diagnostics.map(({ field, code, ruleIndex }) => [field, code, ruleIndex])).toEqual([
          ...(missing ? [['Banner', 'invalid-conditional-rule', 1]] : []), ...(!legal ? [['Branch', 'invalid-choice', 2]] : []),
        ]);
        const inherited = evaluate(base, Object.assign(Object.create({ Role: 'VIP' }), { Code: '00123' }));
        expect(inherited.ruleApplied).toEqual([]);
        expect(inherited.diagnostics).toHaveLength(2);
      }), 600);
  });

  it('roundtrips old and current preset schemas with ordered Unicode rules across 550 cases', async () => {
    await verify(fc.asyncProperty(shortText, shortText, fc.boolean(), async (literal, operand, flip) => {
      const v1 = { version: 1, mapping: { Banner: 'Name', VIP: 'Checked' }, filenamePattern: '{{ID}}.pdf', minFontSize: 8, font: 'auto' };
      const v2 = { ...v1, version: 2, flattenZip: flip };
      const v3 = { ...v2, version: 3, includeCoverSheet: !flip };
      const v4 = { ...v3, version: 4, alignOverrides: { Banner: 'auto' } };
      const v5 = { ...v4, version: 5, watermark: { kind: 'none' } };
      const v6 = { ...v5, version: 6, virtualMappings: { ID: { column: 'PADDED_ROW_001' } } };
      const v7 = { ...v6, version: 7, coverLanguage: 'auto', qrStamp: { placement: 'none' } };
      const v8 = { ...v7, version: 8, imposition: flip ? '2-up' : '1-up' };
      const v9 = { ...v8, version: 9, groupByColumn: flip ? null : 'Role' };
      const v10 = { ...v9, version: 10, fieldTypography: { Banner: { numeralPolicy: 'preserve', paddingPt: 4 } }, approvalSeal: null };
      const rule = { field: 'Banner', column: 'Role', operator: 'equals', operand, action: { type: 'set-text', value: literal } };
      const v11 = { ...v10, version: 11, conditionalRules: [rule,
        { field: 'VIP', column: 'Role', operator: 'is-blank', action: { type: 'set-checkbox', checked: flip } }] };
      for (const preset of [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11]) {
        expect(validateMappingPreset(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
      }
      expect(validateMappingPreset({ ...v11, conditionalRules: [{ ...rule, action: { ...rule.action, execute: literal } }] })).toBeUndefined();
      expect(validateMappingPreset({ ...v11, conditionalRules: [{ ...rule, operator: 'is-blank' }] })).toBeUndefined();
    }), 550);
  });

  it('roundtrips 30 real filled PDF variants and verifies widget states and untouched sentinel after extraction', async () => {
    const template = await readFile('fixtures/m3/clinic-consent-mixed.pdf');
    const fonts = { arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), latin: await readFile('public/fonts/NotoSans-Regular.ttf') };
    const variants = fc.record({ id: fc.integer({ min: 1, max: 99999 }), checked: fc.boolean(), label: fc.constantFrom('مُعْتَمَد', 'كِبَار', 'أَسَاسِيّ') });
    await verify(fc.asyncProperty(variants, async ({ id, checked, label }) => {
      const code = String(id).padStart(6, '0');
      const row = { Role: 'VIP', Code: code };
      const rules: ConditionalFieldRule[] = [
        { field: 'Name', column: 'Role', operator: 'equals', operand: 'VIP', action: { type: 'set-text', value: `${label} / {{Code}}` } },
        { field: 'Consent', column: 'Role', operator: 'equals', operand: 'VIP', action: { type: 'set-checkbox', checked } },
        { field: 'Clinic', column: 'Role', operator: 'equals', operand: 'VIP', action: { type: 'set-choice', value: checked ? 'North clinic' : 'South clinic' } },
      ];
      const run = createBatchProcessor();
      const result = await run({ phase: 'preflight', input: {
        template, roster: encoder.encode(`Role,Code\r\nVIP,${code}\r\n`), rows: [{ Name: 'ordinary', Consent: 'review', Clinic: 'unknown' }], options: { fonts },
        conditional: { rules, columns: ['Role', 'Code'], rows: [row] },
      } }, () => {});
      expect(result).toMatchObject({ rows: [{ status: 'pass', ruleApplied: rules.map(({ field }, index) => ({ field, ruleIndex: index + 1 })) }] });
      const bytes = await run({ phase: 'preview', rowIndex: 0 }, () => {});
      expect(bytes).toBeInstanceOf(Uint8Array);
      const extracted = await extractBatch([{ filename: 'filled.pdf', bytes: bytes as Uint8Array }]);
      expect(extracted.rows[0]!.fields).toMatchObject({ Name: { value: `${label} / ${code}` },
        Consent: { value: checked ? 'checked' : 'unchecked' }, Clinic: { value: checked ? 'North clinic' : 'South clinic' }, Sentinel: { value: 'KEEP 00109' } });
    }), 30);
  });
});

describe('seeded packet assembly', () => {
  const fonts = Promise.all([readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf')])
    .then(([arabic, latin]) => ({ arabic, latin }));
  const synthetic = Promise.all([1, 2, 3].map(async (pageCount) => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    const form = doc.getForm();
    const field = form.createTextField('Code');
    field.setMaxLength(4);
    for (let index = 0; index < pageCount; index++) {
      const page = doc.addPage([120 + index * 15, 130 + pageCount * 10]);
      field.addToPage(page, { x: 15, y: 45, width: 70, height: 25 });
    }
    return doc.save();
  }));
  const topology = fc.array(fc.integer({ min: 1, max: 3 }), { minLength: 2, maxLength: 4 });
  const makeTemplates = async (counts: readonly number[]) => {
    const templates = await synthetic;
    return counts.map((count, index) => ({
      bytes: templates[count - 1]!,
      name: `Template ${index + 1}.pdf`,
      title: index % 2 ? `مُسْتَنَد ${index + 1}` : `Document ${index + 1}`,
      mapping: { Code: `Doc ${index + 1}` },
    } satisfies PacketTemplate));
  };
  const makeRoster = (counts: readonly number[], id: number, badIndex: number) => {
    const padded = String(id).padStart(4, '0');
    const cells = ['ID', 'Group', ...counts.map((_, index) => `Doc ${index + 1}`)];
    const values = [padded, '../Records', ...counts.map(() => padded)];
    const bad = values.map((cell, index) => badIndex > 0 && index === badIndex + 1 ? padded + '0' : cell);
    return { name: 'Synthetic Roster.csv', bytes: encoder.encode(Papa.unparse([cells, bad, values])) };
  };

  it('preflights 2,200 real ordered 2–4-form rosters with failure in any document and exact held-row diagnostics', async () => {
    await verify(fc.asyncProperty(topology, fc.nat({ max: 9999 }), fc.nat({ max: 11 }), async (counts, id, slot) => {
      const badIndex = slot % counts.length + 1;
      const templates = await makeTemplates(counts);
      const roster = makeRoster(counts, id, badIndex);
      const job = await preflightPacket({ templates, roster, fonts: await fonts, groupByColumn: 'Group' });
      if (job.status !== 'checked') throw new Error(JSON.stringify(job.issues));
      expect(job.ready).toBe(1);
      expect(job.flagged).toBe(1);
      expect(job.rows[0]).toMatchObject({ rowNumber: 1, status: 'flagged', issues: [{
        templateIndex: badIndex, templateName: templates[badIndex - 1]!.name, fieldName: 'Code', code: 'exceeds-maxlen', maxLengthExcess: 1,
      }] });
      expect(job.rows[0]!.issues).toHaveLength(1);
      expect(job.rows[1]).toMatchObject({ rowNumber: 2, status: 'ready', issues: [] });
      expect(job.rows[1]!.path).toMatch(/\/\d{4}-packet-2\.pdf$/);
    }), 2_200);
  }, 180_000);

  it('reopens 350 produced packet ZIP PDFs with real page conservation, third-form holds, TOC and independent SHA-256', async () => {
    await verify(fc.asyncProperty(topology, fc.nat({ max: 9999 }), fc.boolean(), async (counts, id, includeCover) => {
      const templates = await makeTemplates(counts);
      const roster = makeRoster(counts, id, counts.length >= 3 ? 3 : 0);
      const checked = await preflightPacket({ templates, roster, fonts: await fonts, includeCover, groupByColumn: 'Group' });
      if (checked.status !== 'checked') throw new Error(JSON.stringify(checked.issues));
      const { zipBytes, manifestJson } = await checked.assemble();
      const manifest = JSON.parse(manifestJson) as PacketManifest;
      const archive = unzipSync(zipBytes);
      const hashes = templates.map(({ bytes }) => createHash('sha256').update(bytes).digest('hex'));
      expect(manifest.sources.templates.map(({ sha256 }) => sha256)).toEqual(hashes);
      expect(manifest.sources.roster.sha256).toBe(createHash('sha256').update(roster.bytes).digest('hex'));
      expect(Object.keys(archive)).toEqual(checked.rows.filter(({ status }) => status === 'ready').map(({ path }) => path));
      expect(manifest.outputs.map(({ rowNumber }) => rowNumber)).toEqual(counts.length === 2 ? [1, 2] : [2]);
      if (counts.length >= 3) expect(checked.rows[0]!.issues[0]?.templateIndex).toBe(3);
      for (const output of manifest.outputs) {
        const bytes = archive[output.path]!;
        expect(output.bytes).toBe(bytes.byteLength);
        expect(output.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
        const pdf = await PDFDocument.load(bytes);
        expect(pdf.catalog.has(key('AcroForm'))).toBe(false);
        expect(pdf.getPages().every((page) => !page.node.Annots()?.size())).toBe(true);
        let position = Number(includeCover) + 1;
        for (const [index, document] of output.documents.entries()) {
          expect(document).toEqual({ templateIndex: index + 1, title: templates[index]!.title, startPage: position, pageCount: counts[index] });
          const pages = pdf.getPages().slice(position - 1, position + counts[index]! - 1);
          expect(pages.map((page) => page.getSize())).toEqual(Array.from({ length: counts[index]! }, (_, index) =>
            ({ width: 120 + index * 15, height: 130 + document.pageCount * 10 })));
          position += counts[index]!;
        }
        expect(pdf.getPageCount()).toBe(position - 1);
        expect(output.pageCount).toBe(pdf.getPageCount());
        if (includeCover) {
          const content = pdf.getPage(0).node.Contents() as PDFArray;
          const text = content.asArray().map((ref) => {
            const stream = pdf.context.lookup(ref);
            if (!(stream instanceof PDFRawStream)) throw new Error('Expected a serialized cover stream.');
            return decoder.decode(decodePDFRawStream(stream).decode());
          }).join('\n');
          const cells = Array.from(text.matchAll(/\/ActualText <([0-9A-F]+)>/g), ([, hex]) => PDFHexString.of(hex!).decodeText()).slice(6);
          expect(cells).toEqual(output.documents.flatMap(({ title, startPage }) => [title, String(startPage)]));
        }
      }
    }), 350);
  }, 180_000);
});

describe('M20 numerals, typography and official seal', () => {
  const digitScripts = ['0123456789', '٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹'];
  const seal: ApprovalSealSettings = { placement: 'top-left', labelEn: 'Records Office', labelAr: 'مَكْتَبُ السِّجِلَّاتِ', issueDate: '2028-02-29' };
  const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
  const digits = fc.constantFrom('preserve', 'eastern-arabic', 'western-ascii');
  const lineHeight = fc.constantFrom(1, 1.15, 1.3);
  const padding = fc.constantFrom(2, 4, 6);

  it('roundtrips 800 mixed numeral sequences including two leading zeroes and untouched surrounding Unicode', async () => {
    const digits = fc.array(fc.tuple(fc.integer({ min: 0, max: 9 }), fc.integer({ min: 0, max: 2 })), { minLength: 1, maxLength: 64 });
    const surrounding = fc.constantFrom(' شهادَة #', '(ID) +', '١٠-00 / ', '🔒全角０ 𝟎 ', '\t\u200c');
    await verify(fc.asyncProperty(digits, surrounding, async (sequence, affix) => {
      const sequenceText = (script: number) => sequence.map(([digit]) => digitScripts[script]![digit]).join('');
      const mixed = '۰٠' + sequence.map(([digit, script]) => digitScripts[script]![digit]).join('') + affix;
      const affixByScript = (script: number) => affix === '١٠-00 / '
        ? `${digitScripts[script]!.slice(1, 2)}${digitScripts[script]![0]}-${digitScripts[script]![0]!.repeat(2)} / ` : affix;
      const east = '٠٠' + sequenceText(1) + affixByScript(1);
      const west = '00' + sequenceText(0) + affixByScript(0);
      expect(applyNumeralPolicy(mixed)).toBe(mixed);
      expect(applyNumeralPolicy(mixed, 'eastern-arabic')).toBe(east);
      expect(applyNumeralPolicy(mixed, 'western-ascii')).toBe(west);
      expect(applyNumeralPolicy(east, 'western-ascii')).toBe(west);
      expect(applyNumeralPolicy(west, 'eastern-arabic')).toBe(east);
    }), 800);
  });

  it('checks 650 shaped multilines against their actual ink, padding and exact scaled baseline distances', async () => {
    const assetRoot = process.env.ARABIFORM_ASSET_ROOT ?? '.';
    const fonts = { arabic: await readFile(resolve(assetRoot, 'public/fonts/NotoNaskhArabic-Regular.ttf')),
      latin: await readFile(resolve(assetRoot, 'public/fonts/NotoSans-Regular.ttf')) };
    const shaper = createShaper(fonts, 'auto');
    const line = fc.constantFrom('مُحَمَّد 00123 نَ', '00007 البَيَان', 'Office No. ۰۱۲', 'قٍ مِ أَ مَ', 'الاسم 0٠۰');
    await verify(fc.asyncProperty(line, line, lineHeight, padding, digits, fc.integer({ min: 300, max: 1_200 }),
      async (first, second, lineHeightScale, padding, policy, height) => {
        const size = 10;
        const value = applyNumeralPolicy(`${first}\n${second}`, policy);
        const [one, two] = value.split('\n').map((text) => shaper.line(text)!);
        const delta = Math.max(1, two!.bounds.maxY - one!.bounds.minY + 0.18) * lineHeightScale;
        const exactInkHeight = (Math.max(one!.bounds.maxY, two!.bounds.maxY - delta)
          - Math.min(one!.bounds.minY, two!.bounds.minY - delta)) * size;
        const innerHeight = height / 10 - 2 * padding;
        const result = fitText(shaper, value, true, { innerWidth: 140, innerHeight, padding, min: size, max: size, lineHeightScale });
        if (innerHeight < exactInkHeight) expect(result).toHaveProperty('code', 'too-low');
        else {
          expect('lines' in result).toBe(true);
          if (!('lines' in result)) return;
          const [first, second] = result.lines;
          expect(first!.baseline - second!.baseline).toBeCloseTo(delta * size, 10);
          const [minInk, maxInk] = [Math.min(...result.lines.map(({ line, baseline }) => baseline + line.bounds.minY * size)),
            Math.max(...result.lines.map(({ line, baseline }) => baseline + line.bounds.maxY * size))];
          expect(minInk).toBeGreaterThanOrEqual(padding - 1e-10);
          expect(maxInk).toBeLessThanOrEqual(padding + innerHeight + 1e-10);
          for (const { line, origin } of result.lines) {
            expect(origin + line.inkX[0] * size).toBeGreaterThanOrEqual(padding - 1e-10);
            expect(origin + line.inkX[1] * size).toBeLessThanOrEqual(padding + 140 + 1e-10);
          }
        }
      }), 650);
  }, 180_000);

  it('checks 650 physical seal corners and rejects unmapped print-widget and full QR collisions', async () => {
    const assetRoot = process.env.ARABIFORM_ASSET_ROOT ?? '.';
    const fonts = { arabic: await readFile(resolve(assetRoot, 'public/fonts/NotoNaskhArabic-Regular.ttf')),
      latin: await readFile(resolve(assetRoot, 'public/fonts/NotoSans-Regular.ttf')) };
    const painters = Object.fromEntries(corners.map((placement) => [placement, prepareApprovalSeal({ ...seal, placement }, fonts)]));
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 360]);
    const field = doc.getForm().createTextField('Register.Unmapped');
    field.addToPage(page);
    const widget = field.acroField.getWidgets()[0]!;
    const dimensions = fc.tuple(fc.integer({ min: 155, max: 450 }), fc.integer({ min: 155, max: 450 }));
    await verify(fc.asyncProperty(dimensions, fc.constantFrom(...corners), fc.constantFrom(0, 90, 180, 270),
      fc.constantFrom(0.5, 1, 1.5, 2, 4), fc.constantFrom(0, 4, 2, 32, 36), fc.boolean(),
      async ([physicalWidth, physicalHeight], placement, rotation, userUnit, flags, collides) => {
        const width = physicalWidth / userUnit, height = physicalHeight / userUnit;
        const media: RectangleBounds = [-12, 10, width + 12, height + 16];
        const crop: RectangleBounds = [-17, 14, width + 6, height + 21];
        const visibleBox = { x: -12, y: 14, width: width + 18, height: height + 2 };
        const quarterTurn = rotation % 180 !== 0;
        const displayWidth = (quarterTurn ? visibleBox.height : visibleBox.width) * userUnit;
        const displayHeight = (quarterTurn ? visibleBox.width : visibleBox.height) * userUnit;
        const expectedX = placement.endsWith('left') ? 9 : displayWidth - 135;
        const expectedY = placement.startsWith('top') ? 9 : displayHeight - 53;
        const rect = displayToSource([expectedX / displayWidth, expectedY / displayHeight, 126 / displayWidth, 44 / displayHeight], { rotation, userUnit, visibleBox });
        const expected = [rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]];
        const layout = approvalSealLayout(media, crop, rotation, userUnit, placement)!;
        layout.bounds.forEach((point, index) => expect(point).toBeCloseTo(expected[index]!, 9));
        page.setMediaBox(media[0], media[1], media[2] - media[0], media[3] - media[1]);
        page.setCropBox(crop[0], crop[1], crop[2] - crop[0], crop[3] - crop[1]);
        page.setRotation(degrees(rotation));
        page.node.set(key('UserUnit'), doc.context.register(PDFNumber.of(userUnit)));
        const obstacle = collides ? displayToSource([(expectedX + 9) / displayWidth, (expectedY + 9) / displayHeight,
          3 / displayWidth, 4 / displayHeight], { rotation, userUnit, visibleBox })
          : displayToSource([0.45, 0.47, 0.01, 0.02], { rotation, userUnit, visibleBox });
        widget.setRectangle({ x: obstacle[0], y: obstacle[1], width: obstacle[2], height: obstacle[3] });
        widget.dict.set(key('F'), PDFNumber.of(flags));
        const painter = painters[placement]!;
        if (collides && [0, 4, 36].includes(flags)) expect(() => painter.layout([page])).toThrow('approval-seal-widget-overlap');
        else {
          expect(painter.layout([page])).toHaveLength(1);
          const qr = qrStampLayout(media, crop, rotation, userUnit, placement, 48);
          expect(() => painter.layout([page], [qr.bounds])).toThrow('approval-seal-qr-overlap');
        }
        expect(approvalSealLayout([0, 0, 143 / userUnit, 143 / userUnit], [0, 0, 143 / userUnit, 143 / userUnit], rotation, userUnit, placement)).toBeUndefined();
      }), 650);
  }, 180_000);

  it('roundtrips 550 strict V1–V10 presets and source-bound V10 drafts', async () => {
    await verify(fc.asyncProperty(digits, lineHeight, padding, fc.constantFrom(...corners), fc.boolean(), fc.integer({ min: 1, max: 28 }),
      async (numeralPolicy, lineHeightScale, paddingPt, placement, print, day) => {
        const v1 = { version: 1, mapping: { ID: 'Record' }, filenamePattern: '{{Record}}.pdf', minFontSize: 8, font: 'auto' } as const;
        const v2 = { ...v1, version: 2, flattenZip: print } as const;
        const v3 = { ...v2, version: 3, includeCoverSheet: false } as const;
        const v4 = { ...v3, version: 4, alignOverrides: {} } as const;
        const v5 = { ...v4, version: 5, watermark: { kind: 'none' } } as const;
        const v6 = { ...v5, version: 6, virtualMappings: { Date: { column: 'TODAY_ISO' } } } as const;
        const v7 = { ...v6, version: 7, qrStamp: { placement: 'none' }, coverLanguage: 'auto' } as const;
        const v8 = { ...v7, version: 8, imposition: '1-up' } as const;
        const v9 = { ...v8, version: 9, groupByColumn: print ? 'Branch' : null } as const;
        const v10 = { ...v9, version: 10, fieldTypography: { ID: { numeralPolicy }, Date: { paddingPt, lineHeightScale } },
          approvalSeal: print ? { ...seal, placement, issueDate: `2028-02-${String(day).padStart(2, '0')}` } : null } as const;
        for (const candidate of [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10]) expect(validateMappingPreset(JSON.parse(JSON.stringify(candidate)))).toEqual(candidate);
        expect(validateMappingPreset({ ...v10, version: 9 })).toBeUndefined();
        expect(validateMappingPreset({ ...v10, fieldTypography: { ID: { numeralPolicy, paddingPt: 2.001 } } })).toBeUndefined();
        expect(validateMappingPreset({ ...v10, fieldTypography: { ID: { numeralPolicy, lineHeightScale, extra: true } } })).toBeUndefined();
        expect(validateMappingPreset({ ...v10, approvalSeal: { ...seal, issueDate: '2027-02-29' } })).toBeUndefined();
        const source = { templateSha256: 'a'.repeat(64), rosterSha256: 'b'.repeat(64), fields: ['ID', 'Date'], columns: ['Record', 'Branch'], sheetName: 'Roster', rowCount: 1 };
        const draft = { kind: 'arabiform-batch-draft', version: 1, source, edits: {}, hygiene: [], settings: v10, customFontSha256: null } satisfies BatchDraft;
        expect(parseBatchDraft(serializeBatchDraft(draft), source)).toEqual(draft);
        expect(() => serializeBatchDraft({ ...draft, settings: { ...v10, groupByColumn: 'Missing' } })).toThrow('invalid-batch-draft');
      }), 550);
  });
});

describe('seeded adversarial files and PDF geometry', () => {
  it('roundtrips 320 generated CSV records with exact strings and leading zeros', async () => {
    await verify(fc.asyncProperty(mixedText, fc.integer({ min: 0, max: 99_999 }), fc.boolean(), async (raw, number, bom) => {
      const text = decoder.decode(encoder.encode(raw));
      const id = `00${String(number).padStart(5, '0')}`;
      const csv = `${bom ? '\uFEFF' : ''}${Papa.unparse([['ID', 'Value', 'Literal'], [id, text, '1.23457E+11']])}`;
      const roster = await readRoster(encoder.encode(csv), 'roster.CSV');
      expect(roster.sheets[0]?.rows).toEqual([{ values: { ID: id, Value: text, Literal: '1.23457E+11' }, warnings: [], sourceRowNumber: 2 }]);
    }), 320);
  });

  it('classifies 200 malformed roster attempts without parser crashes', async () => {
    await verify(fc.asyncProperty(fc.uint8Array({ maxLength: 160 }), fc.boolean(), async (bytes, xlsx) => {
      const outcome = await readRoster(bytes, xlsx ? 'bad.xlsx' : 'bad.csv').then(
        (roster) => ({ roster }),
        (error: unknown) => ({ error }),
      );
      if ('error' in outcome) {
        expect(outcome.error).toBeInstanceOf(Error);
        expect((outcome.error as Error).message).toMatch(/^(?:invalid-xlsx|invalid-roster-headers|invalid-csv)$/);
      } else {
        for (const sheet of outcome.roster.sheets) {
          expect(sheet.headers.length).toBeGreaterThan(0);
          expect(sheet.rows.every(({ values }) => Object.values(values).every((value) => typeof value === 'string'))).toBe(true);
        }
      }
    }), 200);
  });

  it('checks 360 filename and audit combinations against traversal, duplicate extraction, and formulas', async () => {
    const hostileName = fc.constantFrom('../x.pdf', 'x\\y.pdf', '/x.pdf', 'C:bad.pdf', 'ＣＯＮ.pdf', 'LPT².draft.pdf',
      'PRN .pdf', 'NUL.pdf', 'AUX.txt.pdf', 'a\u200fb.pdf', '／foo.pdf', 'x\0y.pdf', 'x\n.pdf', `${'ن'.repeat(300)}.pdf`);
    const formula = fc.constantFrom('=', '+', '-', '@', '  =', '\t=', '\r+', '\n', ' ＋', '＠', '\u200e-', '\uFEFF=');
    await verify(fc.asyncProperty(mixedText, hostileName, formula, async (raw, unsafe, prefix) => {
      const filename = prefix + raw;
      const rows = [{ ID: raw }, { ID: unsafe }, { ID: raw.normalize('NFD') }, { ID: raw.normalize('NFC') }, { ID: raw.toUpperCase() }];
      const names = makeFilenames(rows, '../{{ID}}.pdf');
      expect(names).toEqual(makeFilenames(rows, '../{{ID}}.pdf'));
      expect(new Set(names.map((name) => name.normalize('NFKC').toUpperCase())).size).toBe(rows.length);
      for (const name of names) {
        expect(win32.basename(name)).toBe(name);
        expect(posix.basename(name)).toBe(name);
        expect(name).not.toMatch(/^[.\s]|[\p{Cc}\p{Cf}\p{Cs}]/u);
        expect(encoder.encode(name).length).toBeLessThanOrEqual(255);
      }
      const content = Uint8Array.of(37, 80, 68, 70);
      const zip = createZip(names.map((name) => ({ filename: name, pdfBytes: content })));
      expect(Object.keys(unzipSync(zip))).toEqual(names);
      expect(() => createZip([{ filename: unsafe, pdfBytes: content }])).toThrow('invalid-export-filename');
      const report = createAudit([{ rowNumber: 3, filename, status: 'pass', diagnostics: [], fontSizes: {} }]);
      expect(JSON.parse(report.json)[0].filename).toBe(filename);
      expect(Papa.parse<string[]>(report.csv).data[1]?.[1]).toBe(`'${filename}`);
    }), 360);
  });

  it('runs 280 genuine AcroForm fills and proves each serialized glyph stays within its widget', async () => {
    const assets = process.env.ARABIFORM_ASSET_ROOT ?? '.';
    const fonts = {
      arabic: await readFile(resolve(assets, 'public/fonts/NotoNaskhArabic-Regular.ttf')),
      latin: await readFile(resolve(assets, 'public/fonts/NotoSans-Regular.ttf')),
    };
    const naskh = fontkit.create(fonts.arabic);
    const sans = fontkit.create(fonts.latin);
    let passed = 0;
    let flagged = 0;
    const geometry = fc.record({
      width: fc.integer({ min: 8, max: 160 }), height: fc.integer({ min: 4, max: 90 }),
      pageAngle: fc.constantFrom(0, 90, 180, 270), widgetAngle: fc.constantFrom(0, 90, 180, 270),
      multiline: fc.boolean(), min: fc.integer({ min: 600, max: 1000 }).map((value) => value / 100),
      maxLen: fc.option(fc.integer({ min: 1, max: 45 }), { nil: undefined }),
    });
    await verify(fc.asyncProperty(mixedText, geometry, async (value, geometry) => {
      const template = await PDFDocument.create();
      const page = template.addPage([500, 500]);
      page.setRotation(degrees(geometry.pageAngle));
      const field = template.getForm().createTextField('Name');
      if (geometry.multiline) field.enableMultiline();
      if (geometry.maxLen !== undefined) field.setMaxLength(geometry.maxLen);
      field.addToPage(page, { x: 250, y: 250, width: geometry.width, height: geometry.height, rotate: degrees(geometry.widgetAngle), borderWidth: 0.6 });
      field.setFontSize(12);
      const raw = await template.save();
      const options = { fonts, minFontSize: geometry.min };
      const result = await preflightRow(raw, { Name: value }, options);
      if (result.status === 'flagged') {
        flagged++;
        expect(result.pdfBytes).toBeUndefined();
        expect(result.diagnostics.length).toBeGreaterThan(0);
        const diagnostic = result.diagnostics[0]!;
        if (diagnostic.maxLengthExcess !== undefined) expect(diagnostic.maxLengthExcess).toBe(Array.from(value).length - geometry.maxLen!);
        if (diagnostic.requiredFontSizePt !== undefined) {
          const reported = diagnostic.requiredFontSizePt;
          expect(reported).toBeGreaterThanOrEqual(6);
          expect(reported).toBeLessThan(geometry.min);
          expect((await preflightRow(raw, { Name: value }, { ...options, minFontSize: reported })).status).toBe('pass');
        }
        return;
      }
      passed++;
      expect(result.diagnostics).toEqual([]);
      const filled = await PDFDocument.load(result.pdfBytes!);
      const output = filled.getForm().getTextField('Name');
      expect(output.getText()).toBe(value);
      const widget = output.acroField.getWidgets()[0]!;
      const normal = widget.dict.lookup(key('AP'), PDFDict).lookup(key('N'));
      if (!(normal instanceof PDFRawStream)) throw new Error('Missing normal appearance');
      const bbox = normal.dict.lookup(key('BBox'), PDFArray);
      const quarterTurn = geometry.widgetAngle % 180 !== 0;
      const innerWidth = bbox.lookup(quarterTurn ? 3 : 2, PDFNumber).asNumber();
      const innerHeight = bbox.lookup(quarterTurn ? 2 : 3, PDFNumber).asNumber();
      let ink = 0;
      let face: Font | undefined;
      let size = 0;
      let x = 0;
      let y = 0;
      for (const command of decoder.decode(decodePDFRawStream(normal).decode()).split('\n')) {
        if (command.endsWith(' Tf')) {
          const [fontName, fontSize] = command.split(' ');
          face = fontName?.startsWith('/ArabiFormNaskh') ? naskh : sans;
          size = Number(fontSize);
        } else if (command.endsWith(' Tm')) {
          x = Number(command.split(' ')[4]);
          y = Number(command.split(' ')[5]);
        } else if (command.endsWith(' Tj')) {
          const glyphId = Number.parseInt(command.slice(1, 5), 16);
          const bounds = face!.getGlyph(glyphId).bbox;
          const scale = size / face!.unitsPerEm;
          expect(x + bounds.minX * scale).toBeGreaterThanOrEqual(1.5);
          expect(x + bounds.maxX * scale).toBeLessThanOrEqual(innerWidth - 1.5);
          expect(y + bounds.minY * scale).toBeGreaterThanOrEqual(1.5);
          expect(y + bounds.maxY * scale).toBeLessThanOrEqual(innerHeight - 1.5);
          ink++;
        }
      }
      if (value.trim()) expect(ink).toBeGreaterThan(0);
    }), 280);
    expect(passed).toBeGreaterThan(40);
    expect(flagged).toBeGreaterThan(40);
    console.info(`fast-check: 280 PDF fills (${passed} passed, ${flagged} flagged).`);
  }, 180_000);

  it('rejects 460 malformed custom font containers', async () => {
    const valid = await readFile(resolve(process.env.ARABIFORM_ASSET_ROOT ?? '.', 'public/fonts/NotoSans-Regular.ttf'));
    await verify(fc.asyncProperty(fc.uint8Array({ maxLength: 400 }), fc.integer({ min: 0, max: valid.length - 4 }), fc.nat(), async (noise, length, corruption) => {
      const bytes = corruption % 3 === 0 ? noise : Uint8Array.from(valid.subarray(0, length));
      if (bytes.length >= 12 && corruption % 3 === 1) new DataView(bytes.buffer).setUint16(4, 0xffff);
      if (bytes.length >= 28 && corruption % 3 === 2) new DataView(bytes.buffer).setUint32(20, 0xfffffff0);
      expect(() => inspectCustomFont(bytes)).toThrow('invalid-custom-font');
    }), 460);
  });

  it('checks 520 mapped checkbox cells with mixed spellings, blank values and unrecognized tokens', async () => {
    const source = await PDFDocument.create();
    const page = source.addPage();
    const field = source.getForm().createCheckBox('Consent');
    for (const x of [30, 80]) field.addToPage(page, { x, y: 50 });
    const template = await source.save();
    const blank = new Uint8Array();
    const fonts = { arabic: blank, latin: blank };
    const tokens = fc.oneof(
      fc.constantFrom('true', 'yes', '1', 'x', 'نعم').map((token) => ({ token, expected: '/Yes' })),
      fc.constantFrom('false', 'no', '0', '', 'لا').map((token) => ({ token, expected: '/Off' })),
      mixedText.map((token) => ({ token: `?${token}`, expected: undefined })),
    );
    await verify(fc.asyncProperty(tokens, fc.boolean(), fc.constantFrom('', ' ', '\t', '\r\n', '\u00a0'), async ({ token, expected }, upper, padding) => {
      // Checkbox-only rows never need to parse or embed bundled text fonts.
      const result = await preflightRow(template, { Consent: padding + (upper ? token.toUpperCase() : token) + padding }, { fonts });
      if (!expected) {
        expect(result.diagnostics).toEqual([{ field: 'Consent', code: 'invalid-checkbox-value', pageNumbers: [1] }]);
        expect(result.pdfBytes).toBeUndefined();
        return;
      }
      expect(result.diagnostics).toEqual([]);
      const document = await PDFDocument.load(result.pdfBytes!);
      const checkbox = document.getForm().getCheckBox('Consent').acroField;
      expect(checkbox.dict.get(key('V'))?.toString()).toBe(expected);
      expect(checkbox.getWidgets().map(({ dict }) => dict.get(key('AS'))?.toString())).toEqual([expected, expected]);
    }), 520);
  }, 180_000);

  it('flags 420 custom Latin font rows containing missing Arabic glyphs', async () => {
    const source = await PDFDocument.create();
    const page = source.addPage();
    source.getForm().createTextField('Name').addToPage(page, { x: 30, y: 50, width: 250, height: 30 });
    const template = await source.save();
    const customFont = await readFile(resolve(process.env.ARABIFORM_ASSET_ROOT ?? '.', 'public/fonts/NotoSans-Regular.ttf'));
    const fonts = { arabic: customFont, latin: customFont };
    const name = fc.array(fc.constantFrom('نَ', 'ي', 'مُ', 'بَ', 'سّ', 'ى', 'ل', 'ر', 'ا'), { minLength: 1, maxLength: 12 }).map((letters) => letters.join(''));
    await verify(fc.asyncProperty(name, fc.nat({ max: 9999 }), fc.boolean(), async (arabic, id, reversed) => {
      const latin = `#${String(id).padStart(5, '0')} Alex`;
      const value = reversed ? `${latin} (${arabic})` : `${arabic} ${latin}`;
      const result = await preflightRow(template, { Name: value }, { fonts, customFont });
      expect(result.diagnostics).toEqual([{ field: 'Name', code: 'missing-glyphs', widgetIndex: 0, pageNumbers: [1] }]);
      expect(result.pdfBytes).toBeUndefined();
    }), 420);
  }, 180_000);
});

describe('seeded bilingual template studio and issued custody QR records', () => {
  const title = fc.tuple(
    fc.constantFrom('مَرْكَز', 'مَدْرَسَة', 'عِيَادَة', 'مُؤَسَّسَة', 'مُجَمَّع', 'المُسْتَقْبَل'),
    fc.constantFrom('Riyadh', 'Alexandria', 'Cairo', 'Abu Dhabi', 'Learning', 'Clinic', 'Workshop', 'Office'),
    fc.constantFrom(' / ', ' · ', ' - ', ' + ', ' — '),
    fc.integer({ min: 0, max: 99999 }),
    fc.boolean(),
  ).map(([ar, en, separator, serial, reverse]) => {
    const latin = `${en} ${String(serial).padStart(5, '0')}`;
    return reverse ? `${latin}${separator}${ar}` : `${ar}${separator}${latin}`;
  });
  const fonts = async () => ({
    arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
    latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
  });

  it.each(STUDIO_TEMPLATE_IDS)('roundtrips 625 real %s AcroForms and rejects actual single-byte and QR tampering', async (id) => {
    const options = { fonts: await fonts() };
    await verify(fc.asyncProperty(
      title, title, fc.constantFrom(...STUDIO_ACCENT_PALETTES), fc.constantFrom(...STUDIO_HEADER_LANGUAGES),
      fc.integer({ min: 1, max: 2 }), fc.nat(), fc.integer({ min: 0, max: 7 }),
      async (organizationName, documentSubtitle, accentPalette, headerLanguage, originalRow, offset, bit) => {
        const studio = await generateStudioTemplate(id, { organizationName, documentSubtitle, accentPalette, headerLanguage }, options.fonts);
        const { fields, pages } = await inspectTemplate(studio.pdfBytes);
        const roster = encoder.encode(studio.csv);
        const sheet = (await readRoster(roster, studio.csvFilename)).sheets[0]!;
        expect(pages).toHaveLength(1);
        expect(fields.map(({ name }) => name)).toEqual(sheet.headers);
        const selected = sheet.rows[originalRow - 1]!.values;
        const { status, diagnostics, pdfBytes } = await preflightRow(studio.pdfBytes, selected, options);
        expect({ status, diagnostics }).toEqual({ status: 'pass', diagnostics: [] });
        if (!pdfBytes) throw new Error('missing filled PDF');
        const filename = 'issued.pdf';
        const extracted = await extractBatch([{ filename, bytes: pdfBytes }]);
        expect(extracted.rows[0]!.status).toBe('extracted');
        expect(Object.fromEntries(fields.map(({ name }) => [name, extracted.rows[0]!.fields[name]!.value]))).toEqual(
          Object.fromEntries(fields.map(({ name, kind }) => [
            name, kind === 'checkbox' ? selected[name] === 'yes' ? 'checked' : 'unchecked' : selected[name],
          ])),
        );
        const rowSelection = [originalRow];
        const sources = await hashCustodySources(studio.pdfBytes, roster);
        const qrRecords = await createCustodyQrRecords(sources, rowSelection);
        const { payload } = qrRecords[0]!;
        const qrStamp = { placement: 'bottom-right', sizePt: 72, payloads: [payload] } as const;
        const result = await createGeneratedZip([{ filename, getPdfBytes: async () => pdfBytes }], undefined, true, undefined, qrStamp);
        const receipt = await parseCustodyManifest(createCustodyManifest(sources, { entries: result.entries, qrRecords }, {
          exportScope: 'selected-subset', selectedRowNumbers: rowSelection,
        }));
        const issued = unzipSync(result.bytes)[filename]!;
        expect((await verifyCustodyPdf(receipt, { filename, bytes: issued })).status).toBe('VERIFIED_EXACT_MATCH');
        const altered = issued.slice();
        const position = offset % altered.length;
        altered[position] = altered[position]! ^ (1 << bit);
        expect((await verifyCustodyPdf(receipt, { filename, bytes: altered })).status).toBe('TAMPERED_BYTE_MISMATCH');
        expect(verifyCustodyQr(receipt, payload)).toMatchObject({ status: 'VERIFIED_QR_RECORD', rowNumber: originalRow });
        expect(verifyCustodyQr(receipt, payload.slice(0, -1) + (3 - originalRow)).status).toBe('UNMATCHED_UNKNOWN');
      },
    ), 625);
  }, 600_000);
});

describe('seeded cover pagination and batch font recommendations', () => {
  it('checks 620 cover indexes with uneven page counts and just-fitting rows', async () => {
    const count = fc.oneof(fc.constantFrom(1, 25, 80), fc.integer({ min: 1, max: 80 }));
    const geometry = count.chain((length) => fc.array(fc.record({
      height: fc.integer({ min: 20, max: 115 }),
      pageCount: fc.integer({ min: 1, max: 12 }),
    }), { minLength: length, maxLength: length }));
    await verify(fc.asyncProperty(geometry, fc.integer({ min: 160, max: 740 }), async (rows, firstTop) => {
      const nextTop = 780;
      const bottom = 40;
      const pages = paginateCoverRows(rows, firstTop, nextTop, bottom);
      let expectedPage = pages.length + 1;
      let index = 0;
      for (const [page, positions] of pages.entries()) {
        expect(positions.length).toBeGreaterThan(0);
        let top = page === 0 ? firstTop : nextTop;
        for (const entry of positions) {
          const row = rows[index]!;
          expect(entry).toEqual({ index, top, startPage: expectedPage, endPage: expectedPage + row.pageCount - 1 });
          expectedPage += row.pageCount;
          top -= row.height;
          expect(top).toBeGreaterThanOrEqual(bottom);
          index++;
        }
        if (page < pages.length - 1) expect(top - rows[index]!.height).toBeLessThan(bottom);
      }
      expect(index).toBe(rows.length);
      expect(expectedPage).toBe(pages.length + rows.reduce((sum, row) => sum + row.pageCount, 1));
    }), 620);
  });

  it('checks 400 optimizer batches around the floor with mixed diagnoses', async () => {
    const mode = fc.constantFrom('pass', 'empty', 'size', 'missing', 'mixed', 'bad-value');
    const options = fc.array(fc.record({
      mode, width: fc.integer({ min: 550, max: 1050 }), height: fc.integer({ min: 550, max: 1050 }),
    }), { minLength: 1, maxLength: 20 });
    await verify(fc.asyncProperty(fc.integer({ min: 600, max: 1000 }), options, async (current, options) => {
      const rows = options.map(({ mode, width, height }) => {
        const narrow = { code: 'too-narrow' as const, requiredFontSizePt: width / 100 };
        const low = { code: 'too-low' as const, requiredFontSizePt: height / 100 };
        const invalid = { code: 'exceeds-maxlen' as const, requiredFontSizePt: 6 };
        const diagnostics = {
          pass: [narrow, low], empty: [], size: [narrow, low], missing: [narrow, { code: 'too-low' as const }],
          mixed: [narrow, invalid], 'bad-value': [{ ...narrow, requiredFontSizePt: NaN }],
        }[mode];
        return { status: mode === 'pass' ? 'pass' as const : 'flagged' as const, diagnostics };
      });
      const floors = options.flatMap(({ mode, width, height }) => {
        const min = Math.min(width, height);
        const max = Math.max(width, height);
        return mode === 'size' && min >= 600 && max < current ? [min] : [];
      });
      expect(suggestBatchFontSize(rows, current / 100)).toEqual(floors.length ? {
        minFontSizePt: Math.min(...floors) / 100, fixableRows: floors.length,
      } : undefined);
    }), 400);
  });
});

describe('seeded choice fields and individual print ZIPs', () => {
  const space = fc.constantFrom('', ' ', '\t', '\u00a0', '\u2003');
  const atom = fc.constantFrom('a', 'A', 'été', 'e\u0301te\u0301', 'مَن', 'من', '００１', '001', 'نَ', 'ن', 'Riyadh', '🙂', '');

  it('checks 1000 option tables for collisions across literal exports and labels', async () => {
    const token = fc.tuple(space, atom, space).map((parts) => parts.join(''));
    await verify(fc.asyncProperty(fc.array(fc.record({ value: token, label: token }), { maxLength: 15 }), token, async (choices, input) => {
      const candidates = choices.flatMap(({ value, label }, i) => [{ text: value, index: i }, { text: label, index: i }]);
      const exact = new Set(candidates.filter(({ text }) => text === input).map(({ index }) => index));
      const trimmed = new Set(candidates.filter(({ text }) => text.trim() === input.trim()).map(({ index }) => index));
      const matches = exact.size ? exact : trimmed;
      const expected = matches.size === 1 ? matches.values().next().value : undefined;
      expect(matchChoice(choices, input)).toBe(expected);
    }), 1000);
  });

  it('runs 300 serialized dropdown and radio fills with strict choices, subsetting, and malformed variants', async () => {
    const assets = process.env.ARABIFORM_ASSET_ROOT ?? '.';
    const fonts = {
      arabic: await readFile(resolve(assets, 'public/fonts/NotoNaskhArabic-Regular.ttf')),
      latin: await readFile(resolve(assets, 'public/fonts/NotoSans-Regular.ttf')),
    };
    const source = await PDFDocument.create();
    const [first, second] = [source.addPage(), source.addPage()];
    const form = source.getForm();
    const contact = form.createRadioGroup('Contact');
    contact.addOptionToPage('CALL', first, { x: 30, y: 50 });
    contact.addOptionToPage('بريد', second, { x: 30, y: 50 });
    contact.select('CALL');
    const clinic = form.createDropdown('Clinic');
    clinic.addOptions(['Default']);
    clinic.addToPage(second, { x: 40, y: 90, width: 220, height: 26 });
    form.updateFieldAppearances();
    const display = 'عِيَادَةُ الرِّيَاضِ';
    clinic.acroField.dict.set(key('Opt'), source.context.obj([[PDFString.of('RIY'), PDFHexString.fromText(display)], PDFString.of('JED')]));
    const input = await source.save({ updateFieldAppearances: false });
    const broken = await PDFDocument.load(input);
    const brokenRadio = broken.getForm().getRadioGroup('Contact');
    brokenRadio.select('بريد');
    brokenRadio.acroField.getWidgets()[1]!.dict.delete(key('AS'));
    broken.getForm().getDropdown('Clinic').enableMultiselect();
    const unsupported = await broken.save({ updateFieldAppearances: false });
    let passed = 0;
    let flagged = 0;
    const cases = fc.constantFrom(
      { field: 'Clinic', token: display, expected: 'RIY' },
      { field: 'Clinic', token: 'RIY', expected: 'RIY' },
      { field: 'Clinic', token: 'JED', expected: 'JED' },
      { field: 'Clinic', token: 'riy', expected: undefined },
      { field: 'Contact', token: 'CALL', expected: '/0' },
      { field: 'Contact', token: 'بريد', expected: '/1' },
      { field: 'Contact', token: 'بَرِيد', expected: undefined },
    );
    await verify(fc.asyncProperty(cases, space, space, fc.boolean(), fc.integer({ min: 0, max: 6 }), async ({ field, token, expected }, left, right, custom, variant) => {
      // Widgets with absent /AS can be legally off. Mark the second on before
      // dropping its /AS to exercise rejection of an inconsistent selection.
      const malformed = variant === 0;
      const result = await preflightRow(malformed ? unsupported : input, { [field]: left + token + right }, {
        fonts, customFont: custom && field === 'Clinic' && expected === 'RIY' ? fonts.arabic : undefined,
      });
      if (malformed || expected === undefined) {
        flagged++;
        expect(result.pdfBytes).toBeUndefined();
        expect(result.diagnostics[0]?.code).toBe(!malformed ? 'invalid-choice'
          : field === 'Clinic' ? 'unsupported-field-mode' : 'unsupported-radio-appearance');
        expect(result.pageNumbers).toEqual(field === 'Clinic' || malformed ? [2] : [1, 2]);
        return;
      }
      passed++;
      expect(result.status).toBe('pass');
      const saved = await PDFDocument.load(result.pdfBytes!);
      const mapped = saved.getForm().getField(field).acroField;
      const value = mapped.dict.lookup(key('V'));
      if (field === 'Contact') {
        expect(value?.toString()).toBe(expected);
        expect(mapped.getWidgets().map((widget) => widget.getAppearanceState()?.toString()))
          .toEqual(expected === '/0' ? ['/0', '/Off'] : ['/Off', '/1']);
      } else {
        expect((value as PDFString).decodeText()).toBe(expected);
        const ap = saved.context.lookup(mapped.getWidgets()[0]!.getNormalAppearance());
        expect(ap).toBeInstanceOf(PDFRawStream);
        const stream = decoder.decode(decodePDFRawStream(ap as PDFRawStream).decode());
        expect(stream).toContain(PDFHexString.fromText(expected === 'RIY' ? display : 'JED').toString());
        expect(stream).toContain(custom && expected === 'RIY' ? '/ArabiFormCustom' : '/ArabiForm');
      }
    }), 300);
    expect(passed).toBeGreaterThan(100);
    expect(flagged).toBeGreaterThan(30);
    console.info(`fast-check M4: 300 real choice rows (${passed} passed, ${flagged} flagged).`);
  }, 180_000);

  it('checks 240 print ZIPs against state corruption, legacy appearances, and unsafe or colliding names', async () => {
    const source = await PDFDocument.create();
    const checkbox = source.getForm().createCheckBox('Approval');
    checkbox.addToPage(source.addPage(), { x: 30, y: 80 });
    checkbox.check();
    const editable = await source.save();
    const widget = checkbox.acroField.getWidgets()[0]!.dict;
    widget.delete(key('AS'));
    const noState = await source.save({ updateFieldAppearances: false });
    widget.delete(key('AP'));
    const noAppearance = await source.save({ updateFieldAppearances: false });
    const variants = fc.constantFrom('clean', 'clean', 'no-state', 'no-appearance', 'unsafe', 'collision');
    await verify(fc.asyncProperty(variants, fc.integer({ min: 0, max: 9999 }), fc.boolean(), async (variant, id, arabic) => {
      const first = { filename: `00${id}-${arabic ? 'عقد' : 'Form'}.pdf`, pdfBytes: editable };
      const second = {
        filename: variant === 'unsafe' ? '../bad.pdf' : variant === 'collision' ? first.filename.toUpperCase() : 'second.pdf',
        pdfBytes: variant === 'no-state' ? noState : variant === 'no-appearance' ? noAppearance : editable,
      };
      const rows = [first, second];
      if (variant === 'unsafe' || variant === 'collision') {
        await expect(createFlattenedZip(rows)).rejects.toThrow('invalid-export-filename');
        return;
      }
      expect(unzipSync(createZip(rows))[second.filename]).toEqual(second.pdfBytes);
      const reported: number[] = [];
      const flattened = createFlattenedZip(rows, (completed) => reported.push(completed));
      if (variant !== 'clean') {
        await expect(flattened).rejects.toThrow('unflattenable-widget');
        expect(reported).toEqual([0, 1]);
        return;
      }
      const members = unzipSync(await flattened);
      expect(Object.keys(members)).toEqual(rows.map(({ filename }) => filename));
      expect(reported).toEqual([0, 1, 2]);
      for (const row of rows) {
        const doc = await PDFDocument.load(members[row.filename]!);
        expect(doc.catalog.has(key('AcroForm'))).toBe(false);
        expect(doc.getPage(0).node.Annots()?.size() ?? 0).toBe(0);
        expect(doc.getPage(0).node.Resources()?.lookup(key('XObject'))).toBeInstanceOf(PDFDict);
      }
    }), 240);
  }, 180_000);
});

describe('seeded filename plans and mixed-direction choices', () => {
  it('checks 720 filename batches including suffix gaps, compatibility device names and grapheme truncation', async () => {
    const devices = fc.constantFrom<readonly [string, string]>(
      ['CON', 'ｃｏｎ'], ['PRN', 'prn'], ['AUX', 'ＡＵＸ'], ['NUL', 'nul'], ['ＣＯＮＯＵＴ＄', 'conout$'], ['COM²', 'com2'], ['LPT¹', 'lpt1'],
    );
    const stems = fc.record({
      title: fc.constantFrom('Case', 'Résumé', 'محضر', 'Note'),
      id: fc.integer({ min: 0, max: 9999 }),
      unsafe: fc.constantFrom('../', '／', '\u200f', '\x00', '\u2067'),
      device: devices,
      extension: fc.constantFrom('', '.draft', '.00123', '.con.txt'),
      cluster: fc.constantFrom('é', 'نَ', '🙂', '漢'),
    });
    await verify(fc.asyncProperty(stems, async ({ title, id, unsafe, device: [firstDevice, secondDevice], extension, cluster }) => {
      const stem = `${title}-${String(id).padStart(5, '0')}`;
      const long = cluster.repeat(200);
      const shortened = cluster.repeat(Math.floor(180 / encoder.encode(cluster).length));
      const rows = [stem, `${stem}-2`, `${unsafe}${stem.toUpperCase()}`, stem.normalize('NFD'),
        `${unsafe}${firstDevice}${extension}`, `${secondDevice}${extension}`, long.normalize('NFD'), long].map((ID) => ({ ID }));
      const plan = planFilenames(rows, '{{ID}}');
      expect(plan).toEqual([
        { filename: `${stem}.pdf`, filenameAdjusted: false },
        { filename: `${stem}-2.pdf`, filenameAdjusted: false },
        { filename: `${stem.toUpperCase()}-3.pdf`, filenameAdjusted: true, filenameAdjustReason: 'collision-dedup' },
        { filename: `${stem}-4.pdf`, filenameAdjusted: true, filenameAdjustReason: 'collision-dedup' },
        { filename: `_${firstDevice}${extension}.pdf`, filenameAdjusted: true, filenameAdjustReason: 'reserved-name' },
        { filename: `_${secondDevice}${extension}-2.pdf`, filenameAdjusted: true, filenameAdjustReason: 'collision-dedup' },
        { filename: `${shortened}.pdf`, filenameAdjusted: true, filenameAdjustReason: 'sanitized' },
        { filename: `${shortened}-2.pdf`, filenameAdjusted: true, filenameAdjustReason: 'collision-dedup' },
      ]);
      const content = Uint8Array.of(37, 80, 68, 70);
      const members = unzipSync(createZip(plan.map(({ filename }) => ({ filename, pdfBytes: content }))));
      expect(Object.keys(members)).toEqual(plan.map(({ filename }) => filename));
      expect(Object.values(members)).toEqual(plan.map(() => content));
    }), 720);
  });

  it('runs 240 serialized mixed-direction choices through bundled and loaded custom faces', async () => {
    const assets = process.env.ARABIFORM_ASSET_ROOT ?? '.';
    const fonts = {
      arabic: await readFile(resolve(assets, 'public/fonts/NotoNaskhArabic-Regular.ttf')),
      latin: await readFile(resolve(assets, 'public/fonts/NotoSans-Regular.ttf')),
    };
    const source = await PDFDocument.create();
    const field = source.getForm().createDropdown('Clinic');
    field.addOptions(['Default']);
    field.addToPage(source.addPage(), { x: 40, y: 90, width: 300, height: 30 });
    source.getForm().updateFieldAppearances();
    const variants = fc.record({
      arabic: fc.constantFrom('عِيَادَةُ', 'الرِّيَاضِ', 'بَنِي يَمَن', 'يُسْرَى مُؤْمِن', 'مُحَمَّد سَالِم'),
      id: fc.integer({ min: 0, max: 9999 }),
      leftToRightFirst: fc.boolean(),
      useLabel: fc.boolean(),
      padding: fc.constantFrom('', ' ', '\t', '\u00a0'),
      font: fc.constantFrom('bundled', 'naskh-with-digits', 'naskh-with-latin', 'sans-with-arabic'),
    });
    const checkedFonts = new Set<string>();
    type ChoiceVariant = Omit<ReturnType<typeof variants.generate>['value'], 'arabic'> & { arabic: string };
    const checkVariant = async ({ arabic, id, leftToRightFirst, useLabel, padding, font }: ChoiceVariant) => {
      const digits = String(id).padStart(5, '0');
      const leftToRight = font === 'naskh-with-digits' ? digits : `Clinic (#${digits})`;
      const display = leftToRightFirst ? `${leftToRight} ${arabic}` : `${arabic} ${leftToRight}`;
      const choice = `ID-${digits}`;
      field.acroField.dict.set(key('Opt'), source.context.obj([
        [PDFString.of(choice), PDFHexString.fromText(display)], PDFString.of('Default'),
      ]));
      const template = await source.save({ updateFieldAppearances: false });
      const customFont = font === 'bundled' ? undefined : font === 'sans-with-arabic' ? fonts.latin : fonts.arabic;
      const result = await preflightRow(template, { Clinic: padding + (useLabel ? display : choice) + padding }, { fonts, customFont });
      checkedFonts.add(font);
      if (font === 'naskh-with-latin' || font === 'sans-with-arabic') {
        expect(result.status).toBe('flagged');
        expect(result.diagnostics).toEqual([{ field: 'Clinic', code: 'missing-glyphs', widgetIndex: 0, pageNumbers: [1] }]);
        expect(result.pdfBytes).toBeUndefined();
        return;
      }
      expect(result.status).toBe('pass');
      expect(result.diagnostics).toEqual([]);
      const document = await PDFDocument.load(result.pdfBytes!);
      const dropdown = document.getForm().getDropdown('Clinic').acroField;
      expect(dropdown.dict.lookup(key('V'), PDFString).decodeText()).toBe(choice);
      const normal = document.context.lookup(dropdown.getWidgets()[0]!.getNormalAppearance());
      if (!(normal instanceof PDFRawStream)) throw new Error('Missing dropdown appearance');
      const stream = decoder.decode(decodePDFRawStream(normal).decode());
      expect(stream).toContain(`/ActualText ${PDFHexString.fromText(display).toString()}`);
      expect(stream).toMatch(/<[0-9A-F]{4}> Tj/);
      const faces = normal.dict.lookup(key('Resources'), PDFDict).lookup(key('Font'), PDFDict);
      if (!customFont) {
        expect(faces.keys().map(String)).toEqual(expect.arrayContaining([
          expect.stringMatching(/^\/ArabiFormNaskh-/), expect.stringMatching(/^\/ArabiFormSans-/),
        ]));
        return;
      }
      const keys = faces.keys();
      expect(keys.map(String)).toEqual([expect.stringMatching(/^\/ArabiFormCustom-/)]);
      const descriptor = faces.lookup(keys[0]!, PDFDict).lookup(key('DescendantFonts'), PDFArray)
        .lookup(0, PDFDict).lookup(key('FontDescriptor'), PDFDict);
      const embedded = descriptor.lookup(key('FontFile2'));
      if (!(embedded instanceof PDFRawStream)) throw new Error('Missing embedded custom TrueType font');
      const program = decodePDFRawStream(embedded).decode();
      // Fontkit's subset cannot replay this Noto face's marked runs in
      // HarfBuzz. The fallback must embed the exact original program.
      if (/[\u064b-\u065f]/u.test(display)) expect(Buffer.compare(program, customFont)).toBe(0);
      else expect(program.length).toBeLessThan(customFont.length);
    };
    await verify(fc.asyncProperty(variants, checkVariant), 240);
    expect(checkedFonts).toEqual(new Set(['bundled', 'naskh-with-digits', 'naskh-with-latin', 'sans-with-arabic']));
    await checkVariant({ arabic: 'عيادة', id: 123, leftToRightFirst: false, useLabel: false, padding: '', font: 'naskh-with-digits' });
  }, 180_000);
});

describe('seeded roster changes, explicit ink alignment and portable drafts', () => {
  it('checks 500 exact previews and full Undo snapshots for mixed Arabic, ASCII identifiers and literal characters', async () => {
    const flags = fc.record({
      normalizeSpaces: fc.boolean(), normalizeAlef: fc.boolean(), normalizeTaaMarbuta: fc.boolean(),
      normalizeAlefMaqsura: fc.boolean(), stripHarakat: fc.boolean(), matchCase: fc.boolean(),
      selectNotes: fc.boolean(), replaceLiteral: fc.boolean(),
    });
    const samples = fc.array(fc.record({
      alef: fc.constantFrom('أ', 'إ', 'آ'), mark: fc.constantFrom('\u064b', '\u0650', '\u065f', '\u0670'),
      joiner: fc.constantFrom('\u200c', '\u200d'), id: fc.nat({ max: 9999 }),
    }), { minLength: 1, maxLength: 9 });
    await verify(fc.asyncProperty(samples, flags, async (samples, { selectNotes, replaceLiteral, ...flags }) => {
      const operation = { ...flags, columns: selectNotes ? [2, 1, 0] : [1, 0], find: replaceLiteral ? 'a.*' : '', replace: '$&$1' };
      const roster: RosterSheet = {
        name: 'فريق', headers: ['ID', 'Name', 'Notes'],
        rows: samples.map(({ alef, mark, joiner, id }, index) => ({
          values: { ID: `00${String(id).padStart(4, '0')}`, Name: `  \u200B${alef}${mark}${joiner}بةى\u00a0 \tA.* a.*\uFEFF `, Notes: '\u200B 00123 \u00a0' },
          warnings: [{ code: 'excel-formula-warning', column: 'ID', source: { row: index + 2, column: 'A' }, formulaHasCachedValue: true }],
        })),
      };
      const original = JSON.stringify(roster);
      const changes = samples.flatMap(({ alef, mark, joiner }, rowIndex) => {
        const vowels = flags.stripHarakat ? '' : mark;
        const word = (flags.normalizeAlef ? 'ا' : alef) + vowels + joiner + 'ب'
          + (flags.normalizeTaaMarbuta ? 'ه' : 'ة') + (flags.normalizeAlefMaqsura ? 'ي' : 'ى');
        const phrase = replaceLiteral ? (flags.matchCase ? 'A.* $&$1' : '$&$1 $&$1') : 'A.* a.*';
        const after = flags.normalizeSpaces ? `${word} ${phrase}` : `  \u200B${word}\u00a0 \t${phrase}\uFEFF `;
        const { Name, Notes } = roster.rows[rowIndex]!.values;
        return [
          ...(Name !== after ? [{ rowIndex, columnIndex: 1, column: 'Name', before: Name, after }] : []),
          ...(selectNotes && flags.normalizeSpaces ? [{ rowIndex, columnIndex: 2, column: 'Notes', before: Notes, after: '00123' }] : []),
        ];
      });
      const affectedRows = new Set(changes.map(({ rowIndex }) => rowIndex)).size;
      const preview = previewRosterHygiene(roster, operation);
      expect(preview).toEqual({ affectedRows, affectedCells: changes.length, changes, samples: changes.slice(0, 5) });
      const transformed = applyRosterHygiene(roster, operation);
      expect(transformed.summary).toEqual({ operation, affectedRows, affectedCells: changes.length });
      for (const change of changes) expect(transformed.sheet.rows[change.rowIndex]!.values[change.column]).toBe(change.after);
      expect(transformed.undo).toBe(roster);
      expect(JSON.stringify(transformed.undo)).toBe(original);
      expect(transformed.sheet.rows.map(({ values }) => values.ID)).toEqual(roster.rows.map(({ values }) => values.ID));
      expect(transformed.sheet.rows.every(({ warnings }, row) => warnings === roster.rows[row]!.warnings)).toBe(true);
    }), 500);
  });

  it('checks all four anchors against actual glyph ink in 500 mixed-script layouts', async () => {
    const assets = process.env.ARABIFORM_ASSET_ROOT ?? '.';
    const fonts = {
      arabic: await readFile(resolve(assets, 'public/fonts/NotoNaskhArabic-Regular.ttf')),
      latin: await readFile(resolve(assets, 'public/fonts/NotoSans-Regular.ttf')),
    };
    const measuredFaces = { arabic: fontkit.create(fonts.arabic), latin: fontkit.create(fonts.latin) };
    const shaper = createShaper(fonts, 'auto');
    const modes: AlignOverride[] = ['auto', 'rtl', 'ltr', 'center'];
    const geometry = fc.record({
      innerWidth: fc.integer({ min: 18, max: 260 }), innerHeight: fc.integer({ min: 7, max: 80 }),
      padding: fc.integer({ min: 2, max: 7 }), alignment: fc.constantFrom(undefined, 0, 1, 2),
      multiline: fc.boolean(), max: fc.integer({ min: 8, max: 18 }),
    });
    const values = fc.tuple(fc.constantFrom('  ', '', ' ', '  \t'), fc.constantFrom('بَنِي #00123', 'A jQ 00123', 'سَلْمَى Alex', 'إدارة ٠١٢3'),
      fc.constantFrom('', ' ', '    ', '\nرُقَيَّة نَاجِي  ')).map((parts) => parts.join(''));
    const verified: Record<AlignOverride, number> = { auto: 0, rtl: 0, ltr: 0, center: 0 };
    let flagged = 0;
    await verify(fc.asyncProperty(values, geometry, async (value, { multiline, ...geometry }) => {
      const options = { ...geometry, min: 8 };
      const auto = fitText(shaper, value, multiline, options);
      if ('code' in auto) flagged++;
      for (const mode of modes) {
        const output = fitText(shaper, value, multiline, { ...options, alignOverride: mode });
        if ('code' in auto || mode === 'auto') {
          expect(output).toEqual(auto);
          if ('code' in auto) continue;
        }
        if ('code' in output || 'code' in auto) throw new Error('Alignment changed the fit result');
        expect(output.size).toBe(auto.size);
        for (const [{ line, baseline, origin }, old] of output.lines.map((line, index) => [line, auto.lines[index]!] as const)) {
          expect(line.glyphs).toEqual(old.line.glyphs);
          expect(baseline).toBe(old.baseline);
          if (!line.painted) continue;
          let left = Infinity;
          let right = -Infinity;
          for (const glyph of line.glyphs) {
            if (glyph.font === 'custom') throw new Error('Expected a bundled font');
            const face = measuredFaces[glyph.font];
            const bounds = face.getGlyph(glyph.id).bbox;
            const size = output.size;
            const scale = size / face.unitsPerEm;
            left = Math.min(left, origin + glyph.x * size + bounds.minX * scale);
            right = Math.max(right, origin + glyph.x * size + bounds.maxX * scale);
            expect(baseline + glyph.y * size + bounds.minY * scale).toBeGreaterThanOrEqual(options.padding - 1e-8);
            expect(baseline + glyph.y * size + bounds.maxY * scale).toBeLessThanOrEqual(options.padding + options.innerHeight + 1e-8);
          }
          const start = left - options.padding;
          const end = options.padding + options.innerWidth - right;
          expect(start).toBeGreaterThanOrEqual(-1e-8);
          expect(end).toBeGreaterThanOrEqual(-1e-8);
          if (mode === 'ltr') expect(start).toBeCloseTo(0, 8);
          if (mode === 'rtl') expect(end).toBeCloseTo(0, 8);
          if (mode === 'center') expect(start).toBeCloseTo(end, 8);
        }
        verified[mode]++;
      }
    }), 500);
    expect(flagged).toBeGreaterThan(40);
    expect(verified).toEqual(Object.fromEntries(modes.map((mode) => [mode, 500 - flagged])));
    console.info(`fast-check: ${500 - flagged} fitting and ${flagged} flagged layouts in each of the four alignment modes.`);
  }, 180_000);

  it('rejects 500 malformed drafts while roundtripping edits for exact inputs', async () => {
    const corruption = fc.constantFrom('json', 'row', 'column', 'cell', 'mapping', 'alignment', 'unexpected-key', 'summary', 'hash', 'version');
    await verify(fc.asyncProperty(mixedText, corruption, fc.nat({ max: 9999 }), async (text, mode, row) => {
      const source = {
        templateSha256: 'a'.repeat(64), rosterSha256: 'b'.repeat(64), fields: ['Name'],
        sheetName: 'Roster', columns: ['Name', '__proto__'], rowCount: row + 1,
      };
      const draft: BatchDraft = {
        kind: 'arabiform-batch-draft', version: 1, source,
        edits: { [row]: { Name: text, ['__proto__']: '00123' } },
        settings: { version: 4, mapping: { Name: 'Name' }, filenamePattern: '{{Name}}.pdf', minFontSize: 8,
          font: 'auto', flattenZip: false, includeCoverSheet: true, alignOverrides: { Name: 'center' } },
        hygiene: [{ operation: { columns: [0] }, affectedRows: 1, affectedCells: 1 }], customFontSha256: null,
      };
      const saved = serializeBatchDraft(draft);
      expect(parseBatchDraft(saved, source)).toEqual(draft);
      expect(() => parseBatchDraft(saved, { ...source, rosterSha256: 'f'.repeat(64) })).toThrow('batch-draft-source-mismatch');
      const corrupted = {
        json: {},
        row: { edits: { [row + 1]: { Name: text } } },
        column: { edits: { [row]: { constructor: text } } },
        cell: { edits: { [row]: { Name: [text] } } },
        mapping: { settings: { ...draft.settings, mapping: { Name: text + '!' } } },
        alignment: { settings: { ...draft.settings, alignOverrides: { Name: text + '!' } } },
        'unexpected-key': { ['__proto__']: text },
        summary: { hygiene: [{ ...draft.hygiene[0], affectedCells: 2 }] },
        hash: { source: { ...source, templateSha256: text + '!' } },
        version: { version: row + 2 },
      };
      expect(() => parseBatchDraft(mode === 'json' ? '#' + text : JSON.stringify({ ...draft, ...corrupted[mode] }), source))
        .toThrow('invalid-batch-draft');
    }), 500);
  });
});

describe('seeded print stamps, template capacities and chunked batches', () => {
  const asset = (filename: string) => readFile(resolve(process.env.ARABIFORM_ASSET_ROOT ?? '.', filename));
  const bundledFonts = async () => ({
    arabic: await asset('public/fonts/NotoNaskhArabic-Regular.ttf'),
    latin: await asset('public/fonts/NotoSans-Regular.ttf'),
  });

  it('checks 420 shaped stamp bounds for offset portrait, landscape and all page rotations', async () => {
    const shaper = createShaper(await bundledFonts(), 'auto');
    const geometry = fc.record({
      x: fc.integer({ min: -200, max: 200 }), y: fc.integer({ min: -200, max: 200 }),
      width: fc.integer({ min: 90, max: 1000 }), height: fc.integer({ min: 90, max: 1000 }),
      rotation: fc.constantFrom(0, 90, 180, 270), angle: fc.constantFrom(-45 as const, 0 as const, 45 as const),
    });
    const samples = fc.constantFrom('DRAFT', 'CONFIDENTIAL', 'مَسْوَدَّة', 'سِرِّي', 'DRAFT / مَسْوَدَّة', '00123 سَلْمَى');
    await verify(fc.asyncProperty(samples, geometry, async (text, { angle, rotation, ...box }) => {
      const line = shaper.line(text)!;
      const { size, origin, baseline, matrix, margin } = watermarkLayout(line, box, rotation, angle);
      const [a, b, c, d, e, f] = matrix;
      const actual = Math.atan2(b, a) * 180 / Math.PI;
      expect(Math.sin((actual - rotation - angle) * Math.PI / 180)).toBeCloseTo(0, 9);
      expect(Math.cos((actual - rotation - angle) * Math.PI / 180)).toBeCloseTo(1, 9);
      for (const inkX of line.inkX) {
        for (const inkY of [line.bounds.minY, line.bounds.maxY]) {
          const x = origin + size * inkX;
          const y = baseline + size * inkY;
          expect(a * x + c * y + e).toBeGreaterThanOrEqual(box.x + margin - 1e-7);
          expect(a * x + c * y + e).toBeLessThanOrEqual(box.x + box.width - margin + 1e-7);
          expect(b * x + d * y + f).toBeGreaterThanOrEqual(box.y + margin - 1e-7);
          expect(b * x + d * y + f).toBeLessThanOrEqual(box.y + box.height - margin + 1e-7);
        }
      }
    }), 420);
  });

  it('checks 340 per-widget capacity estimates against the same sample ink and Unicode MaxLen', async () => {
    const fonts = await bundledFonts();
    const arabic = createShaper(fonts, 'arabic');
    const latin = createShaper(fonts, 'latin');
    const geometry = fc.record({
      innerWidth: fc.integer({ min: 1, max: 250 }), innerHeight: fc.integer({ min: 1, max: 50 }),
      maxLength: fc.option(fc.integer({ min: 0, max: 80 }), { nil: undefined }),
      multiline: fc.boolean(), min: fc.constantFrom(6, 8, 10),
    });
    await verify(fc.asyncProperty(geometry, async ({ innerWidth, innerHeight, maxLength, multiline, min }) => {
      const widget = { x: 0, y: 0, width: innerWidth + 3.2, height: innerHeight + 3.2,
        rotation: 0, defaultFontSize: 12, usable: true, visibleInPreview: true, innerWidth, innerHeight, pageIndex: 0 };
      const report = await inspectTemplateCapacities({
        pages: [{ width: 300, height: 100, rotation: 0, visibleBox: { x: 0, y: 0, width: 300, height: 100 },
          printBounds: [0, 0, 300, 100], userUnit: 1 }],
        fields: [{ name: 'Name', kind: 'text', readOnly: false, required: false, multiline, maxLength,
          defaultFontSize: 12, supportsTextCapacity: true, value: '', widgets: [widget] }],
      }, fonts, min);
      const row = report.rows[0]!;
      for (const [count, shaper, sample] of [[row.arabicCharacters!, arabic, 'مُحَمَّد سَالِم '],
        [row.latinCharacters!, latin, 'Marwan Salem ']] as const) {
        expect(count).toBeGreaterThanOrEqual(0);
        expect(count).toBeLessThanOrEqual(maxLength ?? CAPACITY_SAMPLE_LIMIT);
        if (!count) continue;
        const text = sample.repeat(Math.ceil(count / sample.length)).slice(0, count);
        expect(Array.from(text)).toHaveLength(count);
        expect(fitText(shaper, text, multiline, { innerWidth, innerHeight, padding: 0, min, max: min })).not.toHaveProperty('code');
      }
    }), 340);
  }, 180_000);

  it('checks 180 chunked Worker state sequences with mixed checkbox outcomes around every 25-row boundary', async () => {
    const document = await PDFDocument.create();
    const field = document.getForm().createCheckBox('Consent');
    field.addToPage(document.addPage(), { x: 20, y: 40 });
    const template = await document.save();
    const fonts = { arabic: new Uint8Array(), latin: new Uint8Array() };
    const inputValues = fc.array(fc.constantFrom('true', 'false', 'invalid', 'نعم', 'لا'), { minLength: 1, maxLength: 78 });
    await verify(fc.asyncProperty(inputValues, fc.nat(), async (values, index) => {
      const process = createBatchProcessor();
      const observed: number[] = [];
      const rows = values.map((Consent) => ({ Consent }));
      const rowIndex = index % rows.length;
      const roster = encoder.encode(['Consent', ...values].join('\n'));
      const result = await process({ phase: 'preflight', input: { template, roster, rows, options: { fonts } } },
        ({ completed }) => observed.push(completed));
      expect(observed).toEqual([0, ...Array.from({ length: Math.ceil(rows.length / 25) }, (_, chunk) =>
        Math.min(rows.length, (chunk + 1) * 25))]);
      if (!result || !('rows' in result)) throw new Error('Expected metadata');
      expect(result.rows.map(({ status }) => status)).toEqual(values.map((value) => value === 'invalid' ? 'flagged' : 'pass'));
      expect(result.rows.every((row) => !Object.hasOwn(row, 'pdfBytes'))).toBe(true);
      if (values[rowIndex] === 'invalid' || index % 5 === 0) {
        const bytes = await process({ phase: 'preview', rowIndex }, () => {});
        expect(bytes instanceof Uint8Array).toBe(values[rowIndex] !== 'invalid');
      }
    }), 180);
  }, 180_000);
});

describe('seeded custody receipts and physical print margins', () => {
  const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

  it('checks 800 raw input pairs and subviews against independent SHA-256', async () => {
    expect(await sha256(new Uint8Array())).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    await verify(fc.asyncProperty(fc.uint8Array({ maxLength: 8192 }), fc.uint8Array({ maxLength: 8192 }),
      fc.integer({ min: 1, max: 23 }), async (template, roster, offset) => {
        const wrapper = new Uint8Array(template.length + offset + 7).fill(0xaf);
        wrapper.set(template, offset);
        const view = wrapper.subarray(offset, offset + template.length);
        const sources = await hashCustodySources(view, Uint8Array.from(roster).buffer);
        expect(sources).toEqual({ templateSha256: digest(template), rosterSha256: digest(roster) });
        const sourceOnly = createCustodyManifest(sources);
        expect(sourceOnly).toBe(createCustodyManifest(await hashCustodySources(template, roster)));
        expect(JSON.parse(sourceOnly)).toEqual({ version: 1, ...sources });
        if (view.length) {
          view[view.length - 1] = view[view.length - 1]! ^ 1;
          const changed = await sha256(view);
          expect(changed).toBe(digest(view));
          expect(changed).not.toBe(sources.templateSha256);
        }
      }), 800);
  }, 180_000);

  it('checks 300 ZIP receipts against extracted PDF bytes and rejects device names and traversal before generation', async () => {
    const templates = await Promise.all([120, 160, 200].map(async (width) => {
      const doc = await PDFDocument.create();
      const field = doc.getForm().createTextField('ID');
      field.addToPage(doc.addPage([width, 80]), { x: 20, y: 24, width: 56, height: 22 });
      field.setText(String(width).padStart(5, '0'));
      return doc.save();
    }));
    const unsafeName = fc.constantFrom('../case.pdf', '..\\case.pdf', 'C:case.pdf', '/case.pdf', 'CON.pdf', 'ＣＯＮ.txt.pdf',
      'LPT².form.pdf', 'COM9.pdf', 'NUL..pdf', 'AUX.txt.pdf', 'ＰＲＮ.pdf', 'x\u202ey.pdf');
    await verify(fc.asyncProperty(fc.array(fc.integer({ min: 0, max: templates.length - 1 }), { minLength: 1, maxLength: 5 }),
      fc.nat({ max: 100_000 }), unsafeName, async (indices, id, unsafe) => {
        const staged: string[] = [];
        const rows = indices.map((pdfIndex, index) => {
          const filename = `${String(id).padStart(5, '0')}-سَالِم ${index + 1}.pdf`;
          return { filename, getPdfBytes: async () => {
            staged.push(filename);
            return templates[pdfIndex]!;
          } };
        });
        await expect(createGeneratedZip([{ ...rows[0]!, filename: unsafe }])).rejects.toThrow('invalid-export-filename');
        expect(staged).toEqual([]);
        const archive = await createGeneratedZip(rows);
        const exact = Object.entries(unzipSync(archive.bytes));
        expect(staged).toEqual(rows.map(({ filename }) => filename));
        expect(exact.map(([filename]) => filename)).toEqual(staged);
        expect(exact.every(([, bytes], index) => Buffer.from(bytes).equals(Buffer.from(templates[indices[index]!]!)))).toBe(true);
        expect(archive.entries).toEqual(exact.map(([filename, bytes]) => ({ filename, sha256: digest(bytes), bytes: bytes.length })));
      }), 300);
  }, 180_000);

  it('checks 450 actual page boxes for exact physical fractional clearances through crop, scale and rotation', async () => {
    const geometry = fc.record({
      x: fc.integer({ min: -400, max: 400 }).map((value) => value / 4),
      y: fc.integer({ min: -400, max: 400 }).map((value) => value / 4),
      crop: fc.constantFrom('none', 'inside', 'partial', 'disjoint'),
      angle: fc.constantFrom(-90, 0, 90, 180, 270, 360, 450),
      userUnit: fc.constantFrom(0.5, 1, 2, 4), indirect: fc.boolean(),
      side: fc.constantFrom('left', 'right', 'bottom', 'top'),
      clearancePt: fc.oneof(fc.constantFrom(-0.25, 0, 8.75, 8.9990234375, 9, 9.0009765625),
        fc.integer({ min: 0, max: 80 }).map((value) => value / 4)),
    });
    const edges = ['top', 'right', 'bottom', 'left'];
    await verify(fc.asyncProperty(geometry, async ({ x, y, angle, crop, clearancePt, userUnit, indirect, side }) => {
      const doc = await PDFDocument.create();
      const page = doc.addPage([220, 180]);
      page.setMediaBox(x, y, 220, 180);
      page.setRotation(degrees(angle));
      const unit = PDFNumber.of(userUnit);
      page.node.set(key('UserUnit'), indirect ? doc.context.register(unit) : unit);
      let left = x;
      let bottom = y;
      let right = x + 220;
      let top = y + 180;
      if (crop === 'inside') {
        page.setCropBox(x + 10, y + 13, 180, 130);
        left += 10;
        bottom += 13;
        right = x + 190;
        top = y + 143;
      } else if (crop === 'partial') {
        page.setCropBox(x - 20, y + 13, 280, 130);
        bottom += 13;
        top = y + 143;
      } else if (crop === 'disjoint') page.setCropBox(x + 230, y + 190, 100, 100);
      const gap = clearancePt / userUnit;
      const widgetX = side === 'left' ? left + gap : side === 'right' ? right - gap - 26 : left + 75;
      const widgetY = side === 'bottom' ? bottom + gap : side === 'top' ? top - gap - 16 : bottom + 57;
      const form = doc.getForm();
      form.createTextField('قرب').addToPage(page, { x: widgetX, y: widgetY, width: 26, height: 16, borderWidth: 0 });
      form.createCheckBox('Unmapped').addToPage(page, { x: left + 1, y: bottom + 38, width: 15, height: 15, borderWidth: 0 });
      const metadata = await inspectTemplate(await doc.save());
      const displayedSide = edges[(edges.indexOf(side) + angle / 90 + 4) % edges.length];
      const expected = { code: 'margin-near-edge', field: 'قرب', pageNumber: 1, widgetIndex: 0, edge: displayedSide, clearancePt };
      expect(inspectPrintMargins(metadata, [])).toEqual([]);
      expect(inspectPrintMargins(metadata, ['قرب', 'missing'])).toEqual(clearancePt < 9 ? [expected] : []);
      expect(inspectPrintMargins(metadata, ['Unmapped'])).toHaveLength(1);
    }), 450);
  }, 180_000);

  it('keeps an exact 9 pt gap between decimal PDF coordinates out of the advisory', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([240, 180]);
    page.setCropBox(7.08, 9.67, 200, 150);
    const form = doc.getForm();
    for (const [name, x] of [['Below', 16.07999999], ['At', 16.08], ['Above', 16.08000001]] as const) {
      form.createTextField(name).addToPage(page, { x, y: 50, width: 40, height: 20, borderWidth: 0 });
    }
    const metadata = await inspectTemplate(await doc.save());
    expect(inspectPrintMargins(metadata, ['Below', 'At', 'Above'])).toEqual([
      { code: 'margin-near-edge', field: 'Below', pageNumber: 1, widgetIndex: 0, edge: 'left', clearancePt: 8.99999999 },
    ]);
  });
});

describe('seeded subset exports', () => {
  const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

  it('checks 450 selection models across audits and paginated print indexes', async () => {
    const geometry = fc.array(fc.record({ status: fc.constantFrom('pass' as const, 'flagged' as const),
      height: fc.integer({ min: 8, max: 42 }), pageCount: fc.integer({ min: 1, max: 5 }) }), { maxLength: 120 });
    const selection = fc.oneof(fc.constant('all-ready' as const), fc.array(fc.integer({ min: -4, max: 127 }), { maxLength: 140 }));
    await verify(fc.asyncProperty(geometry, selection, async (rows, requested) => {
      const scope = resolveRowSelection(rows, requested);
      const modeled = rows.map((row, index) => ({ ...row, rowNumber: index + 1 }));
      const exported = modeled.filter(({ status, rowNumber }) => status === 'pass'
        && (requested === 'all-ready' || requested.includes(rowNumber)));
      expect(scope).toEqual({ exportScope: requested === 'all-ready' ? 'all-ready' : 'selected-subset',
        selectedRowNumbers: exported.map(({ rowNumber }) => rowNumber) });
      const audit = modeled.map(({ rowNumber, status }) => ({ rowNumber, status, filename: `row-${rowNumber}.pdf`,
        diagnostics: [], fontSizes: {} }));
      if (requested !== 'all-ready' && !exported.length) {
        expect(() => createAudit(audit, scope)).toThrow('empty-export');
      } else {
        const wanted = requested === 'all-ready' ? audit : exported.map(({ rowNumber }) => audit[rowNumber - 1]!);
        const report = createAudit(audit, scope);
        expect(JSON.parse(report.json)).toEqual(wanted);
        expect(Papa.parse<string[]>(report.csv, { skipEmptyLines: true }).data.slice(1).map(([rowNumber]) => Number(rowNumber)))
          .toEqual(wanted.map(({ rowNumber }) => rowNumber));
      }

      const firstCapacity = 46;
      const nextCapacity = 60;
      const covers = paginateCoverRows(exported, firstCapacity, nextCapacity, 0);
      let firstFormPage = covers.length + 1;
      const indexRows = covers.flat();
      expect(indexRows).toHaveLength(exported.length);
      for (const [index, { pageCount }] of exported.entries()) {
        expect(indexRows[index]).toMatchObject({ index, startPage: firstFormPage, endPage: firstFormPage + pageCount - 1 });
        firstFormPage += pageCount;
      }
      covers.forEach((page, index) => {
        const capacity = index === 0 ? firstCapacity : nextCapacity;
        const used = page.reduce((sum, entry) => sum + exported[entry.index]!.height, 0);
        expect(used).toBeLessThanOrEqual(capacity);
        const nextIndex = covers[index + 1]?.[0]?.index;
        if (nextIndex !== undefined) expect(used + exported[nextIndex]!.height).toBeGreaterThan(capacity);
      });
    }), 450);
  });

  it('checks 60 actual subset ZIP and merged PDF job receipts against extracted bytes and source fingerprints', async () => {
    const doc = await PDFDocument.create();
    const field = doc.getForm().createCheckBox('Consent');
    for (const size of [[160, 110], [200, 120]] as [number, number][]) {
      field.addToPage(doc.addPage(size), { x: 20, y: 34 });
    }
    const template = await doc.save();
    const options = { fonts: { arabic: new Uint8Array(), latin: new Uint8Array() } };
    const rosters = fc.array(fc.constantFrom('yes', 'no', 'invalid', 'نعم', 'لا'), { minLength: 2, maxLength: 9 });
    const selections = fc.array(fc.integer({ min: -1, max: 11 }), { maxLength: 14 });
    await verify(fc.asyncProperty(rosters, selections, async (values, rowSelection) => {
      const rows = values.map((Consent) => ({ Consent }));
      const roster = encoder.encode(['Consent', ...values].join('\r\n'));
      const filenames = makeFilenames(rows, 'Consent.pdf');
      const expectedRows = values.flatMap((value, index) => value !== 'invalid' && rowSelection.includes(index + 1) ? [index + 1] : []);
      const batch = createBatchProcessor();
      const notify = () => {};
      const checked = await batch({ phase: 'preflight', input: { rows, template, roster, options } }, notify);
      if (!checked || !('rows' in checked)) throw new Error('Expected preflight results');
      const scope = resolveRowSelection(checked.rows, rowSelection);
      expect(scope.selectedRowNumbers).toEqual(expectedRows);
      const sourceHashes = { templateSha256: digest(template), rosterSha256: digest(roster) };
      const exportZip = () => batch({ phase: 'zip', filenames, rowSelection }, notify);
      const exportMerged = () => batch({ phase: 'merged', rowSelection }, notify);
      if (!expectedRows.length) {
        await expect(exportZip()).rejects.toThrow('empty-export');
        await expect(exportMerged()).rejects.toThrow('empty-export');
        expect(JSON.parse(createCustodyManifest(checked.custody, undefined, scope)))
          .toEqual({ version: 1, ...sourceHashes, exportScope: 'selected-subset', selectedRowNumbers: [] });
        return;
      }

      const zip = await exportZip();
      const merged = await exportMerged();
      if (!zip || zip instanceof Uint8Array || !('entries' in zip) || !merged || !('mergedPdfSha256' in merged)) {
        throw new Error('Expected PDF exports');
      }
      const members = Object.entries(unzipSync(zip.bytes));
      expect(members.map(([filename]) => filename)).toEqual(expectedRows.map((rowNumber) => filenames[rowNumber - 1]));
      for (const [index, [, bytes]] of members.entries()) {
        const row = await PDFDocument.load(bytes);
        const expectedChecked = ['yes', 'نعم'].includes(values[expectedRows[index]! - 1]!);
        expect(row.getPageCount()).toBe(2);
        expect(row.getForm().getCheckBox('Consent').isChecked()).toBe(expectedChecked);
      }
      expect((await PDFDocument.load(merged.bytes)).getPageCount()).toBe(expectedRows.length * 2);
      expect(JSON.parse(createCustodyManifest(checked.custody, { entries: zip.entries, mergedPdfSha256: merged.mergedPdfSha256 }, scope)))
        .toEqual({ version: 1, ...sourceHashes, exportScope: 'selected-subset', selectedRowNumbers: expectedRows,
          entries: members.map(([filename, bytes]) => ({ filename, sha256: digest(bytes), bytes: bytes.length })),
          mergedPdfSha256: digest(merged.bytes) });
    }), 60);
  }, 180_000);
});

// M19 verifies page totals independently of the cover layout and then reopens
// emitted PDFs so the count contract is exercised through the real print paths.
describe('seeded boundary rows and print sheet estimates', () => {
  const exportedAt = '2026-11-27';
  const templateName = 'Certificate نموذج مُحَمَّد 00007.pdf';
  const longName = 'مُحَمَّد سَالم بن يَاسِين Certificate ' + 'W'.repeat(55);
  const coverLanguage = fc.constantFrom('auto', 'en', 'ar', 'bilingual');
  const locale = fc.constantFrom('en', 'ar');
  const imposition = fc.constantFrom('1-up', '2-up');
  const choices = [{ value: 'AR', label: 'مَكَّة المُكَرَّمَة' }, { value: 'EN', label: 'UK' }];
  const fields = [{ name: 'Recipient', kind: 'text' }, { name: 'Serial', kind: 'text' },
    { name: 'Office', kind: 'dropdown', choices }, { name: 'Accepted', kind: 'checkbox' }] as const;

  async function bundledFonts() {
    return {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
  }

  function assertTotals(
    totals: PrintSheetTotals, records: number, templatePages: number, coverPages: number, recordSheets: number | null, mode: '1-up' | '2-up',
  ) {
    const one = records * templatePages + coverPages;
    const two = recordSheets === null ? null : recordSheets + coverPages;
    const saved = two === null ? null : one - two;
    const percentage = saved === null ? null : one ? Math.floor((20_000 * saved + one) / (2 * one)) / 100 : 0;
    expect(totals).toMatchObject({
      totalRecords: records, templatePagesPerRecord: templatePages, coverPages, oneUpPhysicalSheets: one, twoUpPhysicalSheets: two,
      activePhysicalSheets: mode === '2-up' ? two : one, sheetsSavedByTwoUp: saved, percentPaperSaved: percentage,
    });
  }

  it('ranks 1,500 effective rosters by Unicode length, painted font and original row order', async () => {
    const value = fc.oneof(mixedText, fc.constantFrom('', '   ', '𐍈', 'مَ', 'A', ' A ', '0007', 'أ'));
    const candidateRows = fc.array(fc.record({
      Recipient: value, serial: fc.boolean(),
      Office: fc.constantFrom('', ' AR', 'AR', 'UK', 'EN', 'invalid'),
      status: fc.constantFrom('pass', 'flagged'), size: fc.option(fc.integer({ min: 600, max: 1_200 }), { nil: undefined }),
    }), { maxLength: 48 });
    await verify(fc.asyncProperty(candidateRows, async (records) => {
      const input = records.map(({ Recipient, Office, serial }, index) => ({
        Recipient, Office, Accepted: 'ignore '.repeat(100),
        ...serial && { Serial: resolveVirtualMapping({ column: 'PADDED_ROW_001', template: '[{{PADDED_ROW_001}}]' }, index + 1, exportedAt) },
      }));
      const results = records.map(({ status, size }) => ({ status, smallestInkFontSizePt: size === undefined ? undefined : size / 100 }));
      const length = (s: string) => [...s.trim()].length;
      const ranked = input.map((row, index) => ({
        number: index + 1,
        length: Math.max(length(row.Recipient), length(row.Serial ?? ''),
          length(({ AR: choices[0]!.label, EN: choices[1]!.label, UK: choices[1]!.label } as Record<string, string>)[row.Office.trim()] ?? '')),
      })).filter(({ length }) => length > 0);
      const fonts = results.flatMap(({ status, smallestInkFontSizePt }, index) => status === 'pass' && smallestInkFontSizePt !== undefined
        ? [{ size: smallestInkFontSizePt, number: index + 1 }] : []);
      const firstFlagged = results.findIndex(({ status }) => status === 'flagged');
      const expected = {
        longestMappedTextRow: ranked.toSorted((a, b) => b.length - a.length || a.number - b.number)[0]?.number,
        smallestFontRow: fonts.toSorted((a, b) => a.size - b.size || a.number - b.number)[0]?.number,
        firstFlaggedRow: firstFlagged < 0 ? undefined : firstFlagged + 1,
        shortestMappedTextRow: ranked.toSorted((a, b) => a.length - b.length || a.number - b.number)[0]?.number,
      };
      expect(selectBoundaryRows(input, results, fields)).toEqual(expected);
      expect(selectBoundaryRows(input.map((row) => ({ ...row })), results, [...fields].reverse())).toEqual(expected);
    }), 1_500);
  });

  it('lays out actual localized cover text at every record count from 1 through 500', async () => {
    const fonts = await bundledFonts();
    const variants = fc.record({
      coverLanguage, locale, imposition, includeCustody: fc.boolean(), templatePages: fc.constantFrom(1, 1, 2, 4), denseNames: fc.boolean(),
    });
    const cases = fc.sample(variants, { seed, numRuns: 500 }).map((variant, index): [number, typeof variant] => [index + 1, variant]);
    const custody = { templateSha256: 'ab'.repeat(32), rosterSha256: 'cd'.repeat(32) };
    const visited: number[] = [];
    await verify(fc.asyncProperty(fc.integer({ min: 1, max: 500 }), variants, async (count, settings) => {
      visited.push(count);
      const { imposition, templatePages, includeCustody, denseNames, locale, coverLanguage } = settings;
      const rows = Array.from({ length: count }, () => ({ status: 'pass' as const }));
      const filenames = rows.map((_, index) => denseNames
        ? longName + '-' + (index % 7) + '.pdf'
        : (index % 2 ? 'مَرْيَم' : 'Layla') + '-' + (index % 11) + '.pdf');
      const input = { rows, preflight: { fonts }, exportedAt, templatePagesPerRecord: templatePages, custody, imposition };
      const estimate = estimatePrintJob({ ...input, coverSheet: { templateName, locale, coverLanguage, filenames, includeCustody } });
      expect(estimate.coverPages).toBeGreaterThanOrEqual(Math.ceil(count / 33));
      const validTwoUp = templatePages === 1;
      const active = validTwoUp ? imposition : '1-up';
      expect(estimate.imposition).toBe(active);
      assertTotals(estimate, count, templatePages, estimate.coverPages, validTwoUp ? Math.ceil(count / 2) : null, active);
      assertTotals(estimatePrintJob(input), count, templatePages, 0, validTwoUp ? Math.ceil(count / 2) : null, active);
    }), 500, cases);
    expect(visited).toEqual(Array.from({ length: 500 }, (_, index) => index + 1));
  }, 180_000);

  it('conserves physical sheets across 500 grouped and selected jobs including empty exports', async () => {
    const settings = fc.record({
      Clinic: fc.constantFrom('A', 'B', 'جَدَّة', '', '_Ungrouped', '../A'),
      status: fc.constantFrom('pass', 'flagged'), selected: fc.boolean(),
    });
    const fonts = { arabic: new Uint8Array(), latin: new Uint8Array() };
    await verify(fc.asyncProperty(fc.array(settings, { maxLength: 100 }), fc.boolean(), imposition, fc.constantFrom(1, 1, 2, 5),
      async (rows, useSubset, imposition, templatePagesPerRecord) => {
        const grouping = planGroupedOutput(rows.map(({ Clinic }) => ({ Clinic })), 'Clinic');
        const rowSelection = useSubset ? rows.flatMap(({ selected }, index) => selected ? [index + 1, index + 1] : []).reverse() : 'all-ready';
        const selected = rows.flatMap(({ status, selected }, index) => status === 'pass' && (!useSubset || selected) ? [index + 1] : []);
        const estimate = estimatePrintJob({ rows, grouping, rowSelection, imposition, templatePagesPerRecord, exportedAt, preflight: { fonts } });
        const groups = estimate.split!.groupBreakdowns;
        const twoUp = templatePagesPerRecord === 1;
        const active = twoUp ? imposition : '1-up';
        assertTotals(estimate, selected.length, templatePagesPerRecord, 0, twoUp ? Math.ceil(selected.length / 2) : null, active);
        const selectedGroups = [...new Set(selected.map((number) => rows[number - 1]!.Clinic))];
        expect(groups).toHaveLength(selectedGroups.length);
        for (const group of groups) {
          const members = selected.filter((number) => (rows[number - 1]!.Clinic || null) === group.groupValue);
          expect(group.rowNumbers).toEqual(members);
          expect(group.filename).toBe(group.folder + '-merged.pdf');
          assertTotals(group, members.length, templatePagesPerRecord, 0, twoUp ? Math.ceil(members.length / 2) : null, active);
        }
        const sheets = groups.reduce((sum, { rowNumbers }) => sum + Math.ceil(rowNumbers.length / 2), 0);
        assertTotals(estimate.split!, selected.length, templatePagesPerRecord, 0, twoUp ? sheets : null, active);
      }), 500);
  });

  it('reopens merged and split PDF bytes for 24 print jobs, including a 500-record bilingual run', async () => {
    const fonts = await bundledFonts();
    const templates = await Promise.all([1, 2, 3].map(async (pageCount) => {
      const document = await PDFDocument.create({ updateMetadata: false });
      const first = document.addPage([200, 170]);
      document.getForm().createCheckBox('Accepted').addToPage(first, { x: 25, y: 30, width: 18, height: 18 });
      for (let index = 1; index < pageCount; index++) document.addPage([200, 170]);
      return document.save();
    }));
    const scenarios = fc.record({ coverLanguage, locale, includeCustody: fc.boolean(), subset: fc.boolean() });
    const sizes = [1, 2, 3, 4, 5, 7, 8, 11, 15, 16, 23, 24, 25, 27, 31, 35, 41, 42, 43, 48, 50, 80, 101, 500];
    const jobs = fc.sample(scenarios, { seed, numRuns: sizes.length }).map((scenario, index) => ({
      count: sizes[index]!, templatePages: index % 4 === 2 ? 2 : index % 4 === 0 && index > 0 ? 3 : 1,
      mode: index % 4 === 3 ? '2-up' as const : '1-up' as const,
      enabled: index === 23 || index % 6 !== 0,
      ...scenario, ...(index === 23 && { coverLanguage: 'bilingual' as const, subset: false, includeCustody: true }),
    }));
    await verify(fc.asyncProperty(fc.integer({ min: 0, max: jobs.length - 1 }), async (index) => {
      const job = jobs[index]!;
      const values = Array.from({ length: job.count }, (_, ordinal) => ({
        Division: ['First', 'حَرَم أ', ''][ordinal % 3]!,
        Filename: ordinal % 2 ? longName + (ordinal % 5) : 'ليلى - Certificate ' + ordinal,
        Accepted: ordinal % 11 === 10 && job.count !== 500 ? 'invalid' : 'yes',
      }));
      const rows = values.map(({ Accepted }) => ({ Accepted }));
      const template = templates[job.templatePages - 1]!;
      const batch = createBatchProcessor();
      const idle = () => {};
      await batch({ phase: 'preflight', input: { template, roster: encoder.encode(Papa.unparse(values)), rows, options: { fonts } } }, idle);
      const grouping = planGroupedOutput(values, 'Division', '{{Filename}}.pdf');
      const filenames = makeFilenames(values, '{{Filename}}.pdf');
      const coverSheet = job.enabled ? { templateName, filenames, exportedAt, locale: job.locale,
        coverLanguage: job.coverLanguage, includeCustody: job.includeCustody } : undefined;
      const rowSelection: RowSelection = job.subset ? rows.flatMap((_, ordinal) => ordinal % 5 === 4 ? [] : [ordinal + 1]).reverse() : 'all-ready';
      const print = { coverSheet, rowSelection, imposition: job.mode };
      const estimate = await batch({ phase: 'estimate', grouping, ...print }, idle);
      const merged = await batch({ phase: 'merged', ...print }, idle);
      const split = await batch({ phase: 'split', grouping, ...print }, idle);
      if (!estimate || !('activePhysicalSheets' in estimate) || !estimate.split
        || !merged || !('mergedPdfSha256' in merged) || !split || !('groups' in split)) throw new Error('Missing print outputs');
      const readback = async (bytes: Uint8Array) => {
        const document = await PDFDocument.load(bytes, { updateMetadata: false });
        const coverPages = document.getPages().filter((page) => page.node.Resources()?.lookupMaybe(key('Font'), PDFDict)
          ?.has(key('ArabiFormCoverLatin'))).length;
        return { pages: document.getPageCount(), coverPages };
      };
      const combined = await readback(merged.bytes);
      expect(estimate.activePhysicalSheets).toBe(combined.pages);
      expect(estimate.coverPages).toBe(combined.coverPages);
      const archive = unzipSync(split.bytes);
      expect(estimate.split.groupBreakdowns.map(({ filename }) => filename)).toEqual(split.groups.map(({ filename }) => filename));
      let splitPages = 0;
      let splitCoverPages = 0;
      for (const [position, group] of split.groups.entries()) {
        const actual = await readback(archive[group.filename]!);
        expect(estimate.split.groupBreakdowns[position]).toMatchObject({ rowNumbers: group.rowNumbers,
          activePhysicalSheets: actual.pages, coverPages: actual.coverPages });
        splitPages += actual.pages;
        splitCoverPages += actual.coverPages;
      }
      expect(estimate.split.activePhysicalSheets).toBe(splitPages);
      expect(estimate.split.coverPages).toBe(splitCoverPages);
      if (job.count === 500) expect(estimate.totalRecords).toBe(500);
    }), jobs.length, jobs.map((_, index) => [index]));
  }, 180_000);
});

describe('seeded virtual columns, presets and canvas geometry', () => {
  it('checks 650 computed row/date values, exact padding and nonrecursive filename tokens', async () => {
    const originalRow = fc.oneof(fc.constantFrom(1, 9, 10, 500, 9999, 10_000), fc.integer({ min: 1, max: 10_000 }));
    const calendar = fc.record({ year: fc.integer({ min: 1990, max: 2100 }), month: fc.integer({ min: 1, max: 12 }), day: fc.integer({ min: 1, max: 28 }) });
    await verify(fc.asyncProperty(originalRow, calendar, fc.constantFrom(...VIRTUAL_COLUMNS), fc.boolean(), async (row, { year, month, day }, id, nearMidnight) => {
      const pad2 = (part: number) => part < 10 ? `0${part}` : String(part);
      const date = `${year}-${pad2(month)}-${pad2(day)}`;
      const snapshot = localVirtualDate(new Date(year, month - 1, day, nearMidnight ? 0 : 23, nearMidnight ? 1 : 59));
      expect(snapshot).toBe(date);
      const expected = (row: number) => ({ ROW_INDEX: String(row), PADDED_ROW_001: row < 10_000 ? String(10_000 + row).slice(1) : String(row),
        TODAY_ISO: date, TODAY_AR: Array.from(date, (part) => part === '-' ? part : String.fromCharCode(part.charCodeAt(0) - 48 + 0x0660)).join('') });
      expect(Object.fromEntries(VIRTUAL_COLUMNS.map((column) => [column, resolveVirtualColumn(column, row, snapshot)])))
        .toEqual(expected(row));
      const value = expected(row)[id];
      const pattern = `CERT-{{${id}}}-v1`;
      expect(resolveVirtualMapping({ column: id, template: pattern }, row, snapshot)).toBe(`CERT-${value}-v1`);
      const token = virtualFilenameToken(id);
      const rows = [{ [id]: 'real', [token]: 'raw', Literal: token }, { [id]: 'real', [token]: 'raw', Literal: token }];
      const filenames = planFilenames(rows, `{{${id}}}-{{${token}}}-{{Literal}}-${token}.pdf`, { localDate: snapshot });
      const wanted = [1, 2].map((position) => `real-raw-${token}-${expected(position)[id]}.pdf`);
      // Dates repeat within the snapshot, preserving the original collision order.
      if (id === 'TODAY_ISO' || id === 'TODAY_AR') wanted[1] = wanted[1]!.replace(/\.pdf$/, '-2.pdf');
      expect(filenames.map(({ filename }) => filename)).toEqual(wanted);
    }), 650);
  });

  it('checks 400 real PDF widget projections across rotated, shifted visible boxes', async () => {
    const geometry = fc.record({ x: fc.integer({ min: -400, max: 400 }), y: fc.integer({ min: -400, max: 400 }),
      quarterTurns: fc.integer({ min: 0, max: 3 }), shiftX: fc.integer({ min: -130, max: 190 }), shiftY: fc.integer({ min: -110, max: 160 }),
      crop: fc.constantFrom('inside', 'partial', 'disjoint'), flags: fc.constantFrom(0, 0, 0, 1, 2, 16, 32) });
    await verify(fc.asyncProperty(geometry, async ({ x, y, quarterTurns, shiftX, shiftY, crop, flags }) => {
      const doc = await PDFDocument.create();
      const page = doc.addPage([160, 140]);
      page.setMediaBox(x, y, 160, 140);
      page.setRotation(degrees(quarterTurns * 90));
      const visible: [number, number, number, number] = crop === 'inside' ? [x + 10, y + 20, x + 145, y + 125]
        : crop === 'partial' ? [x + 10, y, x + 160, y + 100] : [x, y, x + 160, y + 140];
      if (crop === 'inside') page.setCropBox(x + 10, y + 20, 135, 105);
      else if (crop === 'partial') page.setCropBox(x + 10, y - 15, 230, 115);
      else page.setCropBox(x + 180, y + 160, 100, 100);
      const field = doc.getForm().createTextField('Text');
      field.addToPage(page, { x: x + shiftX, y: y + shiftY, width: 30, height: 20, borderWidth: 0 });
      field.acroField.getWidgets()[0]!.dict.set(key('F'), PDFNumber.of(flags));
      const metadata = await inspectTemplate(await doc.save());
      const overlays = getWidgetOverlays(metadata);
      const [left, bottom, right, top] = visible;
      const [wx, wy] = [x + shiftX, y + shiftY];
      const clipped = [Math.max(left, wx), Math.max(bottom, wy), Math.min(right, wx + 30), Math.min(top, wy + 20)] as const;
      if (flags & 35 || clipped[2] <= clipped[0] || clipped[3] <= clipped[1]) {
        expect(overlays).toEqual([]);
        return;
      }
      const screenPoint = (px: number, py: number) => {
        let [sx, sy] = [(px - left) / (right - left), (top - py) / (top - bottom)];
        for (let turn = 0; turn < quarterTurns; turn++) [sx, sy] = [1 - sy, sx];
        return [sx, sy] as const;
      };
      const [sx1, sy1] = screenPoint(clipped[0], clipped[1]);
      const [sx2, sy2] = screenPoint(clipped[2], clipped[3]);
      const expected = [Math.min(sx1, sx2), Math.min(sy1, sy2), Math.abs(sx2 - sx1), Math.abs(sy2 - sy1)];
      expect(overlays).toEqual([{ pageNumber: 1, fieldName: 'Text', widgetIndex: 1, rect: expect.any(Array) }]);
      expect(overlays[0]!.rect.every((component) => component >= 0 && component <= 1)).toBe(true);
      for (const [index, component] of overlays[0]!.rect.entries()) expect(component).toBeCloseTo(expected[index]!, 12);
    }), 400);
  }, 180_000);

  it('checks 260 v1–v6 preset roundtrips and corrupted virtual or physical bindings', async () => {
    const corruption = fc.constantFrom('unknown-id', 'bad-template', 'extra-key', 'physical-conflict', 'orphan-alignment');
    await verify(fc.asyncProperty(fc.constantFrom(...VIRTUAL_COLUMNS), fc.string({ maxLength: 28 }), corruption, async (id, literal, corrupt) => {
      const affix = literal.replace(/[{}]/g, '');
      const token = virtualFilenameToken(id);
      const basic = { version: 1, mapping: { Physical: id, Other: token }, filenamePattern: `{{${token}}}.pdf`, minFontSize: 8, font: 'auto' };
      const v2 = { ...basic, version: 2, flattenZip: true };
      const v3 = { ...v2, version: 3, includeCoverSheet: true };
      const v4 = { ...v3, version: 4, alignOverrides: { Physical: 'ltr' } };
      const v5 = { ...v4, version: 5, watermark: { kind: 'none' } };
      const v6 = { ...v5, version: 6, filenamePattern: `{{${token}}}-${token}.pdf`, alignOverrides: { ...v4.alignOverrides, Computed: 'rtl' },
        virtualMappings: { Computed: { column: id, template: `${affix}{{${id}}}${affix}` } } };
      for (const preset of [basic, v2, v3, v4, v5, v6]) expect(validateMappingPreset(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
      const bad = {
        'unknown-id': { virtualMappings: { Computed: { column: token } } },
        'bad-template': { virtualMappings: { Computed: { column: id, template: `{{${id}}}{{${id}}}` } } },
        'extra-key': { virtualMappings: { Computed: { column: id, name: 'extra' } } },
        'physical-conflict': { mapping: { ...v6.mapping, Computed: id } },
        'orphan-alignment': { virtualMappings: {} },
      };
      expect(validateMappingPreset({ ...v6, ...bad[corrupt] })).toBeUndefined();
    }), 260);
  });

  it('checks 160 actual preflights that distinguish virtual prefix /MaxLen and ink overflow', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([180, 155]);
    const form = doc.getForm();
    const serial = form.createTextField('Limited');
    serial.setMaxLength(4);
    serial.addToPage(page, { x: 20, y: 85, width: 100, height: 20 });
    form.createTextField('Narrow').addToPage(page, { x: 20, y: 55, width: 30, height: 20 });
    const fonts = { arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), latin: await readFile('public/fonts/NotoSans-Regular.ttf') };
    const check = await prepareRowPreflight(await doc.save(), { fonts });
    await verify(fc.asyncProperty(fc.integer({ min: 1, max: 9999 }), fc.integer({ min: 10, max: 60 }), async (rowNumber, length) => {
      const localDate = '2026-11-27';
      const column = 'PADDED_ROW_001';
      const value = resolveVirtualMapping({ column }, rowNumber, localDate);
      const prefixed = resolveVirtualMapping({ column, template: `${'W'.repeat(length)}{{PADDED_ROW_001}}` }, rowNumber, localDate);
      expect((await check({ Limited: value, Narrow: value })).status).toBe('pass');
      expect(await check({ Limited: prefixed, Narrow: prefixed })).toMatchObject({ status: 'flagged', diagnostics: [
        { field: 'Limited', code: 'exceeds-maxlen', maxLengthExcess: length },
        { field: 'Narrow', code: 'too-narrow', widgetIndex: 0, pageNumbers: [1] },
      ] });
    }), 160);
  }, 180_000);
});

describe('seeded QR codewords, rotated print stamps and bilingual covers', () => {
  it('checks 1,200 locally encoded payloads and failures with independent Byte/ECI and RS readback', async () => {
    const shapes = fc.record({
      capacity: fc.constantFrom(14, 26, 42, 62, 84, 106),
      delta: fc.integer({ min: -2, max: 3 }),
      flavor: fc.constantFrom('ASCII', 'Arabic', 'supplementary', 'blank', 'malformed'),
      tail: fc.array(fc.constantFrom('0', 'z', '%', ' ', 'A', '#', '-'), { minLength: 6, maxLength: 16 }),
      row: fc.integer({ min: 1, max: 21_000 }),
    });
    await verify(fc.asyncProperty(shapes, async ({ capacity, delta, flavor, tail, row }) => {
      const length = capacity + delta;
      const prefix = flavor === 'Arabic' ? 'لِ' : flavor === 'supplementary' ? '𐍈' : 'A';
      const ascii = tail.join('').repeat(20);
      const payload = flavor === 'blank' ? ' \t ' : flavor === 'malformed' ? 'بد\ud800A'
        : prefix + ascii.slice(0, length - encoder.encode(prefix).length);
      const error = flavor === 'blank' ? 'qr-stamp-empty-payload' : flavor === 'malformed' ? 'qr-stamp-invalid-payload'
        : length > (flavor === 'ASCII' ? 106 : 105) ? 'qr-stamp-payload-too-long' : undefined;
      if (error) {
        expect(() => encodeQr(payload)).toThrow(error);
        expect(() => resolveQrPayload('{{ID}}', { ID: payload }, row, '2026-11-27')).toThrow(error);
      } else {
        expect(resolveQrPayload('{{ID}}', { ID: payload }, row, '2026-11-27')).toBe(payload);
        const symbol = encodeQr(payload);
        const cap = [14, 26, 42, 62, 84, 106].findIndex((limit) => length <= limit - Number(flavor !== 'ASCII'));
        expect(symbol.version).toBe(cap + 1);
        proveQrMatrix(symbol, payload);
      }
    }), 1_200);
  }, 180_000);

  it('checks 950 corner transforms including clipped crops, physical size and unsafe geometries', async () => {
    const geometry = fc.record({
      x: fc.integer({ min: -200, max: 200 }), y: fc.integer({ min: -200, max: 200 }),
      width: fc.integer({ min: 35, max: 240 }), height: fc.integer({ min: 35, max: 240 }),
      dx0: fc.integer({ min: -18, max: 18 }), dy0: fc.integer({ min: -18, max: 18 }),
      dx1: fc.integer({ min: -18, max: 18 }), dy1: fc.integer({ min: -18, max: 18 }),
      rotation: fc.constantFrom(0, 90, 180, 270), scale: fc.constantFrom(0.5, 1, 2, 4),
      corner: fc.constantFrom('top-left', 'top-right', 'bottom-left', 'bottom-right'),
      size: fc.integer({ min: 36, max: 72 }),
    });
    await verify(fc.asyncProperty(geometry, async ({ x, y, width, height, dx0, dy0, dx1, dy1, rotation, scale, corner, size }) => {
      const media: RectangleBounds = [x + 0.25, y + 0.5, x + width + 0.25, y + height + 0.5];
      const crop: RectangleBounds = [media[0] + dx0, media[1] + dy0, media[2] + dx1, media[3] + dy1];
      const [l, b, r, t] = [media[0] + Math.max(0, dx0), media[1] + Math.max(0, dy0),
        media[2] + Math.min(0, dx1), media[3] + Math.min(0, dy1)];
      if ((r! - l!) * scale < size + 18 || (t! - b!) * scale < size + 18) {
        expect(() => qrStampLayout(media, crop, rotation, scale, corner, size)).toThrow('qr-stamp-does-not-fit');
        return;
      }
      const { side, matrix } = qrStampLayout(media, crop, rotation, scale, corner, size);
      const [a, b0, c, d, tx, ty] = matrix;
      expect(side * scale).toBe(size);
      const [pageWidth, pageHeight] = rotation % 180 ? [t! - b!, r! - l!] : [r! - l!, t! - b!];
      for (const [u, v] of [[0, 0], [side, 0], [0, side], [side, side]] as const) {
        const px = a * u + c * v + tx;
        const py = b0 * u + d * v + ty;
        const displayed = rotation === 90 ? [py - b!, px - l!] : rotation === 180 ? [r! - px, py - b!]
          : rotation === 270 ? [t! - py, r! - px] : [px - l!, t! - py];
        const [displayX, displayY] = displayed.map((value) => value * scale);
        const expectedLeft = corner.endsWith('left') ? 9 : pageWidth! * scale - 9 - size;
        const expectedTop = corner.startsWith('top') ? 9 : pageHeight! * scale - 9 - size;
        expect(displayX).toBe(expectedLeft + u * scale);
        expect(displayY).toBe(expectedTop + size - v * scale);
      }
    }), 950);
  }, 180_000);

  it('checks 800 bilingual panel height and absolute printable index cases', async () => {
    const panel = fc.record({
      title: fc.integer({ min: 10, max: 26 }), summary: fc.integer({ min: 8, max: 18 }), settings: fc.integer({ min: 8, max: 18 }),
      details: fc.tuple(fc.integer({ min: 8, max: 25 }), fc.integer({ min: 8, max: 160 })),
    });
    const row = fc.record({ height: fc.integer({ min: 23, max: 500 }), pageCount: fc.integer({ min: 1, max: 16 }) });
    await verify(fc.asyncProperty(panel, panel, fc.array(row, { minLength: 1, maxLength: 72 }), fc.option(fc.integer({ min: 8, max: 20 })),
      async (en, ar, rows, footer) => {
        const layout = coverTableLayout([en, ar], footer ?? undefined);
        const nextTop = 801.89 - Math.max(en.title, ar.title) - 18 - 34;
        const headings = Math.max(en.details[0], ar.details[0]) + Math.max(en.details[1], ar.details[1]) + 16
          + Math.max(en.summary, ar.summary) + Math.max(en.settings, ar.settings) + 22;
        const firstTop = nextTop - headings;
        expect(layout.afterTitle - layout.tableHeader).toBeCloseTo(nextTop, 8);
        expect(layout.firstTable - layout.tableHeader).toBeCloseTo(firstTop, 8);
        const bottom = footer === null ? 41 : 49 + footer;
        expect(layout.bottom).toBe(bottom);
        const sheets = paginateCoverRows(rows, layout.firstTable - layout.tableHeader, layout.afterTitle - layout.tableHeader, bottom);
        let preceding = sheets.length;
        let index = 0;
        for (const [sheetIndex, sheet] of sheets.entries()) {
          let cursor = sheetIndex ? nextTop : firstTop;
          for (const position of sheet) {
            const { height, pageCount } = rows[index]!;
            expect(position.index).toBe(index++);
            expect(position.top).toBeCloseTo(cursor, 8);
            expect(position.startPage).toBe(preceding + 1);
            expect(position.endPage).toBe(preceding + pageCount);
            preceding += pageCount;
            cursor -= height;
          }
          expect(cursor).toBeGreaterThanOrEqual(bottom);
          if (index < rows.length) expect(cursor - rows[index]!.height).toBeLessThan(bottom);
        }
        expect(index).toBe(rows.length);
      }), 800);
  }, 180_000);
});

describe('seeded independent Excel tabs, two-up geometry and v8 presets', () => {
  it('checks 1,700 workbooks with shuffled visible and suppressed worksheets using exact stored values', async () => {
    const inputs = fc.record({
      order: fc.shuffledSubarray([0, 1, 2, 3, 4], { minLength: 5, maxLength: 5 }),
      name: fc.constantFrom('Roster_AR', 'الموظفون', 'العربية & English', 'Roster “A”', "O'Reilly staff", '  Roster  '),
      id: fc.integer({ min: 0, max: 9_999 }),
      physicalRow: fc.integer({ min: 2, max: 1_048_576 }),
      idType: fc.constantFrom('text', 'padded', 'number', 'scientific', 'uncached'),
      summary: fc.constantFrom('valid', 'duplicates', 'blank', 'missing'),
    });
    await verify(fc.asyncProperty(inputs, async ({ order, name, id, physicalRow, idType, summary }) => {
      const inline = (text: string, ref: string) => `<c t="inlineStr" r="${ref}"><is><t>${text}</t></is></c>`;
      const worksheet = (name: string, contents: string) => `<worksheet><sheetData><row r="1">${inline(name, 'A1')}${contents}</sheetData></worksheet>`;
      const idText = String(id).padStart(5, '0');
      const scientific = `${id}E+11`;
      const reference = `A${physicalRow}`;
      const cell = idType === 'text' ? inline(idText, reference) : idType === 'padded' ? `<c r="${reference}" s="1"><v>${id}</v></c>`
        : idType === 'number' ? `<c r="${reference}"><v>${id}</v></c>`
          : `<c r="${reference}"><f>1+2</f>${idType === 'scientific' ? `<v>${scientific}</v>` : ''}</c>`;
      const names = ['Summary', name, 'Internal', 'Confidential', 'Dashboard chart'];
      const parts = {
        'xl/workbook.xml': `<workbook><sheets>${order.map((index) =>
          `<sheet name="${names[index]!.replaceAll('&', '&amp;')}" id="${index}"${[' state="visible"', '', ' state="hidden"', ' state="veryHidden"', ''][index]}/>`).join('')}</sheets></workbook>`,
        'xl/_rels/workbook.xml.rels': `<Relationships>${[0, 1, 2, 3, 4].map((index) =>
          `<Relationship Id="${index}" Target="sheet${index}.xml" Type="urn:/${index === 4 ? 'chartsheet' : 'worksheet'}"/>`).join('')}</Relationships>`,
        'xl/styles.xml': '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="00000"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>',
        'xl/sheet1.xml': worksheet('ID', `</row><row r="${physicalRow}">${cell}</row>`),
        'xl/sheet2.xml': '<broken/>', 'xl/sheet3.xml': '<broken/>', 'xl/sheet4.xml': '<chartsheet/>',
        ...(summary !== 'missing' && { 'xl/sheet0.xml': summary === 'blank' ? '<worksheet><sheetData/></worksheet>'
          : worksheet('Topic', summary === 'duplicates' ? `${inline('ＴＯＰＩＣ', 'B1')}</row>` : '</row>') }),
      };
      const bytes = zipSync(Object.fromEntries(Object.entries(parts).map(([path, xml]) => [path, encoder.encode(xml)])), { level: 0 });
      const workbook = inspectRosterWorkbook(bytes);
      expect(workbook.sheetNames).toEqual(order.filter((index) => index < 2).map((index) => names[index]));
      const switchTo = workbook.readSheet(name);
      const error = summary === 'duplicates' ? 'invalid-roster-headers' : summary === 'missing' ? 'invalid-xlsx' : undefined;
      if (error) expect(() => workbook.readSheet('Summary')).toThrow(error);
      else expect(workbook.readSheet('Summary').headers).toEqual(summary === 'blank' ? [] : ['Topic']);
      if (workbook.sheetNames[0] === name) expect(workbook.readSheet()).toEqual(switchTo);
      else if (error) expect(() => workbook.readSheet()).toThrow(error);
      else expect(workbook.readSheet().name).toBe('Summary');
      expect(await readRoster(bytes, 'x.XLSX', { sheetName: name })).toEqual({ sheets: [switchTo] });
      expect(() => workbook.readSheet('Internal')).toThrow('invalid-xlsx');
      expect(() => workbook.readSheet('Confidential')).toThrow('invalid-xlsx');
      expect(() => workbook.readSheet('Dashboard chart')).toThrow('invalid-xlsx');
      expect(switchTo.name).toBe(name);
      expect(switchTo.rows[0]?.values.ID).toBe(idType === 'scientific' ? scientific : idType === 'uncached' ? '' : idType === 'number' ? String(id) : idText);
      const source = { row: physicalRow, column: 'A' };
      const expectedWarnings = [
        ...(idType === 'number' ? [{ column: 'ID', source, code: 'excel-numeric-identifier-warning' }] : []),
        ...(idType === 'scientific' ? [{ column: 'ID', source, code: 'excel-scientific-notation-warning' }] : []),
        ...(idType === 'scientific' || idType === 'uncached'
          ? [{ column: 'ID', source, code: 'excel-formula-warning', formulaHasCachedValue: idType === 'scientific' }] : []),
      ];
      expect(switchTo.rows[0]?.warnings).toEqual(expectedWarnings);
    }), 1_700);
  }, 180_000);

  it('checks 1,800 optimized pairs with margins, fixed order, odd slots and cover sheet offsets', async () => {
    await verify(fc.asyncProperty(
      fc.constantFrom(1, 2, 3, 25, 81), fc.integer({ min: 20, max: 1900 }), fc.integer({ min: 20, max: 1900 }),
      fc.constantFrom(0, 90, 180, 270), fc.constantFrom(0.5, 1, 1.25, 2, 4),
      fc.integer({ min: 18, max: 45 }), fc.integer({ min: 90, max: 670 }), fc.integer({ min: 20, max: 200 }),
      async (count, w, h, rotation, unit, height, capacity, continuation) => {
        const [width, pageHeight] = rotation % 180 ? [h * unit, w * unit] : [w * unit, h * unit];
        const { layout, slots } = impositionLayout(width, pageHeight);
        const possibleScales = [
          [393.945, 559.28], [559.28, 393.945], [270.64, 805.89], [805.89, 270.64],
        ].map(([w, h]) => Math.min(w! / width, h! / pageHeight));
        const scale = Math.max(...possibleScales);
        for (const slot of slots) {
          expect(slot.scale).toBeCloseTo(scale, 10);
          expect(slot.width / slot.height).toBeCloseTo(width / pageHeight, 10);
          expect(slot.x).toBeGreaterThanOrEqual(18 - 1e-9);
          expect(slot.y).toBeGreaterThanOrEqual(18 - 1e-9);
          expect(slot.x + slot.width).toBeLessThanOrEqual(layout.width - 18 + 1e-9);
          expect(slot.y + slot.height).toBeLessThanOrEqual(layout.height - 18 + 1e-9);
        }
        if (layout.sideBySide) {
          expect(slots[1].x - (slots[0].x + slots[0].width)).toBeGreaterThanOrEqual(18 - 1e-9);
          expect(slots[0].y).toBe(slots[1].y);
        } else {
          expect(slots[0].y - (slots[1].y + slots[1].height)).toBeGreaterThanOrEqual(18 - 1e-9);
          expect(slots[0].x).toBe(slots[1].x);
        }
        const rows = Array.from({ length: count }, (_, index) => ({ height: height + index % 3, pageCount: 1 }));
        const covers = paginateCoverRows(rows, capacity, capacity + continuation, 20, '2-up');
        const index = covers.flat();
        expect(index).toHaveLength(count);
        index.forEach((entry, index) => {
          const expectedSheet = covers.length + Math.trunc(index / 2) + 1;
          expect(entry).toMatchObject({ index, startPage: expectedSheet, endPage: expectedSheet });
        });
        const final = index.at(-1)!;
        expect(final.endPage - covers.length).toBe(Math.ceil(count / 2));
        expect(index.filter(({ endPage }) => endPage === final.endPage)).toHaveLength(count % 2 ? 1 : 2);
      }), 1_800);
  }, 180_000);

  it('checks 1,600 exact v1–v8 preset roundtrips and rejects mismatched print settings', async () => {
    const modes = fc.constantFrom('1-up', '2-up');
    const typography = fc.constantFrom('auto', 'latin', 'arabic');
    const languages = fc.constantFrom('auto', 'en', 'ar', 'bilingual');
    const invalidLayout = fc.constantFrom('duplex', 'two-up', 2, null, true, undefined, ['2-up'], { value: '2-up' });
    await verify(fc.asyncProperty(modes, typography, languages, invalidLayout, fc.integer({ min: 600, max: 1000 }),
      fc.boolean(), fc.boolean(), fc.string({ minLength: 1, maxLength: 20 }), async (imposition, font, coverLanguage, invalid, minimum, flattenZip, includeCoverSheet, name) => {
        const v1 = { version: 1, filenamePattern: `${name}-{{ID}}`, mapping: { Record: 'ID' }, font, minFontSize: minimum / 100 };
        const v2 = { ...v1, version: 2, flattenZip };
        const v3 = { ...v2, version: 3, includeCoverSheet };
        const v4 = { ...v3, version: 4, alignOverrides: { Record: 'center' } };
        const v5 = { ...v4, version: 5, watermark: { kind: 'draft-ar', opacity: 0.22, angle: -45 } };
        const v6 = { ...v5, version: 6, virtualMappings: { Serial: { column: 'PADDED_ROW_001', template: 'AR-{{PADDED_ROW_001}}' } } };
        const v7 = { ...v6, version: 7, coverLanguage, qrStamp: { placement: 'top-right', sizePt: 54, pattern: '{{ID}}' } };
        const v8 = { ...v7, version: 8, imposition };
        for (const preset of [v1, v2, v3, v4, v5, v6, v7, v8]) {
          expect(validateMappingPreset(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
        }
        expect(validateMappingPreset({ ...v8, imposition: invalid })).toBeUndefined();
        expect(validateMappingPreset({ ...v7, imposition })).toBeUndefined();
        expect(validateMappingPreset({ ...v7, version: 8 })).toBeUndefined();
      }), 1_600);
  }, 180_000);
});


describe('seeded AcroForm extraction and string-safe spreadsheet custody', () => {
  const pieces = fc.array(fc.constantFrom('مُحَمَّد', 'سَالِم', 'ىَ', 'يِ', 'نُ', 'قّ', '00', '٠١٢', '𐍈', '🙂', 'é',
    'e\u0301', '#00123', ' (A) ', '؛،', '\u061c', '\u200e', '\u200f', '\u202e', '\u2067', '\u2069',
    '\r\n', '\n', '\r', '\"', ',', ' ', '&<>', '_x0041_', '_x000D_x000A_', '\x00', '\x1f', '\ufeff'), { maxLength: 18 });
  const formulaStart = fc.constantFrom(
    '\u061c=', '  ＝', '\u00a0\u200e＋', '\x01-\u202e', '\u2066＠', '\t', '\r\n', '\n', '\ufeff@', '+', '-', '=',
  );
  const exactDigest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

  it('checks 1,300 exact XML string cells and formula-safe CSV cells against adversarial Unicode prefixes', async () => {
    await verify(fc.asyncProperty(pieces, formulaStart, fc.integer({ min: 0, max: 99_999 }), async (chunks, prefix, id) => {
      const formula = prefix + '1' + chunks.join('');
      const plain = '00' + String(id).padStart(5, '0') + chunks.join('');
      const filename = prefix + 'private.pdf';
      const { csv, xlsx } = makeSpreadsheets(
        [{ name: 'ID', kind: 'text' }, { name: 'Unicode', kind: 'text' }],
        [{ filename, sourceSha256: '0'.repeat(64), status: 'extracted',
          fields: { ID: { kind: 'text', value: plain }, Unicode: { kind: 'text', value: formula } } }],
      );
      const xml = decoder.decode(unzipSync(xlsx)['xl/worksheets/sheet1.xml']!);
      expect(xml).toContain('<c r="E2" t="inlineStr">');
      expect(xml).not.toMatch(/<f(?:\s|>)/);
      const { values, warnings } = inspectRosterWorkbook(xlsx).readSheet().rows[0]!;
      expect([values.Filename, values.ID, values.Unicode, warnings]).toEqual([filename, plain, formula, []]);
      expect([...csv.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
      const parsed = Papa.parse<string[]>(decoder.decode(csv), { newline: '\r\n' });
      expect(parsed.errors).toEqual([]);
      expect(parsed.data[1]).toEqual(["'" + filename, '0'.repeat(64), 'extracted', plain, "'" + formula]);
    }), 1300);
  }, 180_000);

  it('checks 700 saved AcroForm documents with exact UTF-16BE, PDFDocEncoding and native checkbox values', async () => {
    const spellings = [
      ['', ''], ['\\200\\223\\240', '•ﬁ€'], ['A\\(00\\)\\226', 'A(00)Œ'],
      ['sl\\351\\202\\201', 'slé‡†'], ['\\101\\tB\\r\\nC', 'A\tB\r\nC'], ['A\\\r\nB\\fC', 'AB\fC'],
    ] as const;
    await verify(fc.asyncProperty(pieces, fc.integer({ min: 0, max: 99_999 }), fc.constantFrom(...spellings),
      fc.constantFrom('Yes', 'Approved#2000007', 'Off'), fc.boolean(), async (chunks, id, [legacyRaw, legacy], state, compressed) => {
        const doc = await PDFDocument.create({ updateMetadata: false });
        doc.addPage();
        const form = doc.getForm();
        const exact = 'نُور ٠٠٧ ' + chunks.join('') + '\r\n' + String(id).padStart(7, '0');
        form.createTextField('Text').acroField.dict.set(key('V'), PDFHexString.fromText(exact));
        form.createTextField('Legacy').acroField.dict.set(key('V'), PDFString.of(legacy ? legacyRaw : ''));
        form.createCheckBox('Consent').acroField.dict.set(key('V'), key(state));
        const bytes = await doc.save({ updateFieldAppearances: false, useObjectStreams: compressed });
        const result = await extractBatch([{ filename: 'مِلَف ' + id + '.pdf', bytes }]);
        const row = result.rows[0]!;
        const nativeValue = state === 'Approved#2000007' ? 'Approved 00007' : state;
        expect(row.status).toBe('extracted');
        expect(row.sourceSha256).toBe(exactDigest(bytes));
        expect(row.fields).toEqual({
          Text: { kind: 'text', value: exact }, Legacy: { kind: 'text', value: legacy },
          Consent: { kind: 'checkbox', value: state === 'Off' ? 'unchecked' : 'checked', nativeValue },
        });
        const xlsx = inspectRosterWorkbook(result.artifacts.xlsx).readSheet().rows[0]!.values;
        expect([xlsx.Text, xlsx.Legacy, xlsx['Consent (native export)']]).toEqual([exact, legacy, nativeValue]);
        const audit = JSON.parse(decoder.decode(result.artifacts.audit));
        expect(audit.csvSha256).toBe(exactDigest(result.artifacts.csv));
        expect(audit.xlsxSha256).toBe(exactDigest(result.artifacts.xlsx));
      }), 700);
  }, 180_000);

  it('checks 500 mixed batches with malformed and restricted files, distinct per-file digests and schema warnings', async () => {
    const formats = ['flat', 'encrypted', 'xfa', 'signed'] as const;
    const fixtures = await Promise.all(formats.map(async (format) => ({
      filename: format + '.pdf', bytes: await readFile('fixtures/golden/' + format + '.pdf'),
    })));
    const ordered = await Promise.all([
      ['Name', 'Code'], ['Name', 'Consent'], ['Code', 'Name'], ['Choice', 'Code'],
    ].map(async (names) => {
      const doc = await PDFDocument.create({ updateMetadata: false });
      doc.addPage();
      for (const name of names) {
        if (name === 'Consent') doc.getForm().createCheckBox(name);
        else if (name === 'Choice') doc.getForm().createDropdown(name);
        else doc.getForm().createTextField(name).acroField.dict.set(key('V'), PDFString.of('00007'));
      }
      return { names, bytes: await doc.save({ updateFieldAppearances: false }) };
    }));
    await verify(fc.asyncProperty(
      fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 3 }),
      fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 4 }),
      fc.uint8Array({ minLength: 1, maxLength: 44 }), fc.boolean(),
      async (firstIndex, nextIndex, badIndices, invalidTail, reverse) => {
        const first = ordered[firstIndex]!;
        const next = ordered[nextIndex]!;
        const invalid = new Uint8Array(invalidTail.length + 1);
        invalid.set(invalidTail, 1);
        invalid[0] = 0xff;
        const restricted = badIndices.map((index) => fixtures[index]!);
        const inputs = [{ filename: 'broken.pdf', bytes: invalid }, ...restricted,
          { filename: 'first.pdf', bytes: first.bytes }, { filename: 'second.pdf', bytes: next.bytes }];
        if (reverse) inputs.reverse();
        const primary = reverse ? next : first;
        const later = reverse ? first : next;
        const missing = primary.names.filter((name) => !later.names.includes(name));
        const extra = later.names.filter((name) => !primary.names.includes(name));
        const result = await extractBatch(inputs);
        expect(result.columns.map(({ name }) => name)).toEqual([...new Set([...primary.names, ...later.names])]);
        const selected = result.rows.filter(({ status }) => status === 'extracted' || status === 'warning-schema-mismatch');
        expect(selected[0]?.status).toBe('extracted');
        expect(selected[1]?.status).toBe(missing.length || extra.length ? 'warning-schema-mismatch' : 'extracted');
        if (missing.length || extra.length) expect(selected[1]?.schema).toEqual({ missing, extra, typeChanged: [] });
        for (const [index, row] of result.rows.entries()) {
          const input = inputs[index]!;
          expect(row.sourceSha256).toBe(exactDigest(input.bytes));
          if (input.filename === 'broken.pdf') expect(row.status).toBe('blocked-invalid');
          const item = formats.find((format) => input.filename === format + '.pdf');
          if (item) {
            expect(row.status).toBe('blocked-' + item);
            expect(Object.keys(row.fields)).toEqual([]);
          }
        }
      }), 500);
  }, 180_000);
});

describe('seeded flat-PDF field designer', () => {
  const turns = [0, 90, 180, 270] as const;
  const rotations = fc.constantFrom(...turns);

  it('projects 1,080 clipped viewport drags across crop offsets, quarter turns, and page units', async () => {
    await verify(fc.asyncProperty(rotations,
      fc.tuple(fc.integer({ min: -200, max: 200 }), fc.integer({ min: -200, max: 200 })),
      fc.tuple(fc.integer({ min: 48, max: 1_500 }), fc.integer({ min: 48, max: 1_500 })),
      fc.tuple(fc.integer({ min: -100, max: 120 }), fc.integer({ min: -100, max: 120 }),
        fc.integer({ min: 1, max: 150 }), fc.integer({ min: 1, max: 150 })),
      fc.integer({ min: 1, max: 16 }), async (rotation, [x, y], [width, height], drag, unit) => {
        const page: DesignerPage = { visibleBox: { x: x / 3, y: y / 3, width, height }, rotation, userUnit: unit / 4 };
        const rect = drag.map((item) => item / 100) as unknown as NormalizedRect;
        const clipped = clampDisplayRect(rect);
        expect(clipped.every((item) => item >= 0 && item <= 1)).toBe(true);
        expect(clipped[0] + clipped[2]).toBeLessThanOrEqual(1 + 1e-10);
        expect(clipped[1] + clipped[3]).toBeLessThanOrEqual(1 + 1e-10);
        const pdf = displayToSource(clipped, page);
        for (const [index, item] of sourceToDisplay(pdf, page).entries()) expect(item).toBeCloseTo(clipped[index]!, 10);
        const quarter = rotation % 180 !== 0;
        if (pdf[2] === 0 || pdf[3] === 0) {
          expect(() => validateFieldRect(pdf, page, 'text')).toThrow('invalid-field-rect');
        } else if ((quarter ? pdf[3] : pdf[2]) * page.userUnit < 12 - 1e-9 ||
          (quarter ? pdf[2] : pdf[3]) * page.userUnit < 10 - 1e-9) {
          expect(() => validateFieldRect(pdf, page, 'text')).toThrow('field-too-small');
        } else {
          const validated = validateFieldRect(pdf, page, 'text');
          for (const [index, item] of sourceToDisplay(validated, page).entries()) expect(item).toBeCloseTo(clipped[index]!, 10);
        }
      }), 1_080);
  });

  it('rejects 780 invalid JSON, PDF placement, and colliding field-name drafts with a precise code', async () => {
    const source = await inspectFlatPdf(await readFile('fixtures/golden/flat.pdf'));
    await verify(fc.asyncProperty(fc.integer({ min: 0, max: 99_999 }),
      fc.constantFrom('duplicate-field-name', 'field-name-conflict', 'invalid-field-name', 'invalid-field-rect', 'field-out-of-bounds',
        'invalid-field-options', 'invalid-field-page', 'field-too-small', 'invalid-layout', 'layout-source-mismatch'),
      fc.boolean(), async (id, code, reverse) => {
        const name = `Participant${id}`;
        const spec: FieldDraftSpec = { name, kind: 'text', pageIndex: 0, rectPdf: [20, 40, 100, 30] };
        const fields: unknown[] = [spec];
        if (code === 'duplicate-field-name') fields.push({ ...spec, kind: 'checkbox' });
        if (code === 'field-name-conflict') fields.push({ ...spec, name: name + '.Child' });
        if (code === 'invalid-field-name') fields.push({ ...spec, name: reverse ? name + '..Child' : name + '.\u202eChild' });
        if (code === 'invalid-field-rect') fields.push({ ...spec, name: name + '-2', rectPdf: [20, 40, 0, 30] });
        if (code === 'field-out-of-bounds') fields.push({ ...spec, name: name + '-2', rectPdf: [-1 - id, 40, 100, 30] });
        if (code === 'invalid-field-options') fields.push({ ...spec, name: name + '-2', ...(reverse ? { maxLen: 2.5 } : { kind: 'checkbox', fontSize: 12 }) });
        if (code === 'invalid-field-page') fields.push({ ...spec, name: name + '-2', pageIndex: id + 1 });
        if (code === 'field-too-small') fields.push({ ...spec, name: name + '-2', rectPdf: [20, 40, 11, 10] });
        if (reverse) fields.reverse();
        const sourceSha256 = code === 'layout-source-mismatch' ? '0'.repeat(64) : source.sourceSha256;
        const version = code === 'invalid-layout' ? 0 : 1;
        await expect(loadFieldLayout(JSON.stringify({ version, sourceSha256, fields }), source)).rejects.toMatchObject({ code });
      }), 780);
  });

  it('authors, reopens, fills, and extracts 700 exact Arabic and checkbox records from SHA-bound layouts', async () => {
    const samples = await Promise.all(turns.map(async (rotation) => {
      const doc = await PDFDocument.create({ updateMetadata: false });
      const page = doc.addPage([720, 550]);
      page.setCropBox(23.25, 17.125, 630.5, 510.25);
      page.setRotation(degrees(rotation));
      const bytes = await doc.save();
      return { bytes, source: await inspectFlatPdf(bytes) };
    }));
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    await verify(fc.asyncProperty(
      fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 9_999 }), fc.boolean(),
      fc.constantFrom('مُحَمَّد سَالِم', 'بَنِي يَمَن', 'اَلْعَرَبِيَّةُ', 'نَجْوَى', 'قَمَرٌ'),
      fc.constantFrom('auto', 'rtl', 'ltr', 'center'), fc.integer({ min: 0, max: 16 }),
      async (sampleIndex, id, checked, name, alignment, offset) => {
        const { source, bytes } = samples[sampleIndex]!;
        const page = source.pages[0]!;
        const value = `${name} #0${String(id).padStart(4, '0')}`;
        const textName = 'الشهادة.الاسم';
        const boxName = 'الشهادة.Verified';
        const fields: FieldDraftSpec[] = [
          { name: textName, kind: 'text', pageIndex: 0, rectPdf: displayToSource([0.08 + offset / 1_000, 0.14, 0.58, 0.09], page),
            alignment, multiline: true, maxLen: Array.from(value).length, fontSize: 12 },
          { name: boxName, kind: 'checkbox', pageIndex: 0, rectPdf: displayToSource([0.75, 0.14 + offset / 1_000, 0.035, 0.04], page) },
        ];
        const layoutJson = await saveFieldLayout(source, fields);
        const loaded = await loadFieldLayout(layoutJson, source);
        expect(loaded).toEqual(fields);
        const authored = await authorFlatPdf(bytes, loaded);
        const template = await inspectTemplate(authored);
        expect(template.fields.map(({ name, kind, value }) => [name, kind, value])).toEqual([
          [textName, 'text', ''], [boxName, 'checkbox', 'Off'],
        ]);
        expect(template.fields[0]?.widgets[0]?.rotation).toBe(turns[sampleIndex]);
        expect(template.fields[0]?.maxLength).toBe(Array.from(value).length);
        const filled = await preflightRow(authored, { [textName]: value, [boxName]: checked ? 'نعم' : 'لا' }, { fonts });
        expect(filled.diagnostics).toEqual([]);
        expect(filled.pdfBytes).toBeDefined();
        const readback = await extractBatch([{ filename: 'authored.pdf', bytes: filled.pdfBytes! }]);
        expect(readback.rows[0]?.fields).toEqual({
          [textName]: { kind: 'text', value },
          [boxName]: { kind: 'checkbox', value: checked ? 'checked' : 'unchecked', nativeValue: checked ? 'Yes' : 'Off' },
        });
      }), 700);
  }, 180_000);
});

describe('seeded grouping plans, split cover indexes, v9 presets and authored choices', () => {
  it('checks 850 grouped ZIP plans against traversal, case and Unicode collisions, blank groups and exact row order', async () => {
    const hostile = fc.oneof(mixedText, fc.constantFrom(
      '_Ungrouped', '_UNGROUPED', '', ' \t ', '...', '..//', '../الرياض', 'الرياض', 'x\u202Ey', 'x／y',
      'CON', 'ＬＰＴ².aux', 'AUX .doc', 'NUL', 'COM9', '\udc00', 'x\\y', 'e\u0301', 'é', 'EU', 'eu', 'EU-2',
    ));
    await verify(fc.asyncProperty(hostile, fc.array(hostile, { minLength: 1, maxLength: 17 }), fc.boolean(), async (raw, inputs, serial) => {
      const values = [raw, raw.normalize('NFKC'), ...inputs, raw, '_Ungrouped', ''].map((Dept) => ({ Dept, ID: '00123' }));
      const pattern = serial ? virtualFilenameToken('PADDED_ROW_001') + '.pdf' : '{{ID}}.pdf';
      const options = { localDate: '2026-11-27' };
      const plan = planGroupedOutput(values, 'Dept', pattern, options);
      expect(planGroupedOutput(values, 'Dept', pattern, options)).toEqual(plan);
      expect(() => validateGroupingPlan(plan, values.length)).not.toThrow();
      expect(new Set(plan.rows.map(({ zipPath }) => filenameKey(zipPath))).size).toBe(values.length);
      expect(new Set(plan.groups.map(({ folder }) => filenameKey(folder))).size).toBe(plan.groups.length);
      const observed = values.map(({ Dept }) => Dept.trim() ? Dept : null);
      expect(plan.groups.map(({ groupValue }) => groupValue)).toEqual([...new Set(observed)]);
      for (const { groupValue, folder, rowNumbers } of plan.groups) {
        expect(rowNumbers).toEqual(observed.flatMap((value, index) => value === groupValue ? [index + 1] : []));
        expect(folder === '_Ungrouped').toBe(groupValue === null);
        rowNumbers.forEach((number, index) => {
          const path = plan.rows[number - 1]!.zipPath;
          expect(isSafeGroupedPdfPath(path)).toBe(true);
          expect(posix.normalize(path)).toBe(path);
          expect(win32.normalize(path)).toBe(path.replace('/', '\\'));
          expect(path).toBe(folder + '/' + (serial ? String(number).padStart(4, '0') : (index ? '00123-' + (index + 1) : '00123')) + '.pdf');
        });
      }
    }), 850);
  }, 180_000);

  it('checks 620 split-group indexes conserve selected records and physical pages through cover continuations', async () => {
    const group = fc.constantFrom('A', 'B', 'جَدَّة', '', '_Ungrouped', '../A');
    await verify(fc.asyncProperty(fc.array(fc.record({
      Clinic: group, pages: fc.integer({ min: 1, max: 8 }), height: fc.integer({ min: 8, max: 23 }),
      status: fc.constantFrom('pass', 'flagged'), selected: fc.boolean(),
    }), { minLength: 1, maxLength: 70 }), fc.boolean(), async (records, twoUp) => {
      const plan = planGroupedOutput(records.map(({ Clinic }) => ({ Clinic })), 'Clinic');
      const scope = resolveRowSelection(records, records.flatMap(({ selected }, index) => selected ? [index + 1] : []));
      const printed = new Set(scope.selectedRowNumbers);
      const seen: number[] = [];
      for (const { rowNumbers } of plan.groups) {
        const members = rowNumbers.filter((number) => printed.has(number));
        if (!members.length) continue;
        seen.push(...members);
        const rows = members.map((number) => ({
          height: records[number - 1]!.height, pageCount: twoUp ? 1 : records[number - 1]!.pages,
        }));
        const covers = paginateCoverRows(rows, 90, 125, 20, twoUp ? '2-up' : '1-up');
        const ordered = covers.flat();
        expect(ordered.map(({ index }) => members[index])).toEqual(members);
        let completed = 0;
        for (const [index, { startPage, endPage }] of ordered.entries()) {
          const pageCount = rows[index]!.pageCount;
          if (twoUp) {
            expect(startPage).toBe(covers.length + Math.ceil((index + 1) / 2));
            expect(endPage).toBe(startPage);
          } else {
            expect(startPage).toBe(covers.length + completed + 1);
            expect(endPage).toBe(startPage + pageCount - 1);
            completed += pageCount;
          }
        }
        expect(ordered.at(-1)?.endPage).toBe(covers.length + (twoUp ? Math.ceil(members.length / 2) : completed));
      }
      expect(seen.sort((a, b) => a - b)).toEqual(scope.selectedRowNumbers);
    }), 620);
  }, 180_000);

  it('checks 800 v9 preset and source-bound drafts preserve exact physical grouping columns and reject invalid values', async () => {
    const columns = fc.constantFrom('Clinic', 'CLINIC', 'فرع', 'Équipe', 'E\u0301quipe', '__proto__', 'PADDED_ROW_001');
    const invalid = fc.constantFrom(undefined, '', ' \t ', 4, [], {}, false);
    await verify(fc.asyncProperty(columns, invalid, fc.boolean(), fc.integer({ min: 600, max: 1000 }), async (column, bad, group, size) => {
      const v8 = {
        version: 8, mapping: { ID: 'Record' }, filenamePattern: '{{Record}}.pdf', minFontSize: size / 100, font: 'auto',
        flattenZip: false, includeCoverSheet: true, alignOverrides: {}, watermark: { kind: 'none' }, virtualMappings: {},
        qrStamp: { placement: 'none' }, coverLanguage: 'bilingual', imposition: '2-up',
      } as const;
      const v9 = { ...v8, version: 9, groupByColumn: group ? column : null } as const;
      expect(validateMappingPreset(JSON.parse(JSON.stringify(v8)))).toEqual(v8);
      expect(validateMappingPreset(JSON.parse(JSON.stringify(v9)))).toEqual(v9);
      expect(validateMappingPreset({ ...v9, groupByColumn: bad })).toBeUndefined();
      expect(validateMappingPreset({ ...v8, groupByColumn: column })).toBeUndefined();
      const source = { templateSha256: 'a'.repeat(64), rosterSha256: 'b'.repeat(64), fields: ['ID'], columns: ['Record', column], sheetName: 'Roster', rowCount: 1 };
      const draft = { kind: 'arabiform-batch-draft', version: 1, source, edits: {}, hygiene: [], settings: v9, customFontSha256: null } satisfies BatchDraft;
      expect(parseBatchDraft(serializeBatchDraft(draft), source)).toEqual(draft);
      expect(() => serializeBatchDraft({ ...draft, settings: { ...v9, groupByColumn: column + '\u200e' } })).toThrow('invalid-batch-draft');
    }), 800);
  }, 180_000);

  it('roundtrips 250 genuinely authored rotated dropdown and grouped radio fills with exact Unicode exports', async () => {
    const pages = await Promise.all([0, 90, 180, 270].map(async (rotation) => {
      const flat = await PDFDocument.create({ updateMetadata: false });
      const page = flat.addPage([470, 410]);
      page.setRotation(degrees(rotation));
      page.setCropBox(11.5, 34.25, 410, 345);
      const bytes = await flat.save();
      return { bytes, source: await inspectFlatPdf(bytes) };
    }));
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    await verify(fc.asyncProperty(fc.integer({ min: 0, max: 3 }), fc.boolean(),
      fc.constantFrom('أَبْهَا', 'جَدَّة', 'الرِّيَاض', 'مَكَّة'), fc.integer({ min: 0, max: 99_999 }),
      async (turn, selectArabic, arabic, id) => {
        const { source, bytes } = pages[turn]!;
        const page = source.pages[0]!;
        const latin = 'Clinic 00' + String(id);
        const radio = [arabic, 'MAIL (' + String(id) + ')'];
        const options = [arabic + ' 00123', latin];
        const fields: FieldDraftSpec[] = [
          { name: 'Clinic', kind: 'dropdown', pageIndex: 0, rectPdf: displayToSource([0.1, 0.18, 0.58, 0.11], page), options },
          ...radio.map((exportValue, index): FieldDraftSpec => ({
            name: 'Contact', kind: 'radio', pageIndex: 0, rectPdf: displayToSource([0.12 + 0.3 * index, 0.44, 0.06, 0.08], page), exportValue,
          })),
        ];
        const restored = await loadFieldLayout(await saveFieldLayout(source, fields), source);
        const authored = await authorFlatPdf(bytes, restored);
        const info = await inspectTemplate(authored);
        expect(info.fields.map(({ choices }) => choices)).toEqual([options, radio].map((values) => values.map((value) => ({ value, label: value }))));
        expect(info.fields[1]?.widgets.map(({ rotation }) => rotation)).toEqual([page.rotation, page.rotation]);
        const index = selectArabic ? 0 : 1;
        const result = await preflightRow(authored, { Clinic: options[index]!, Contact: radio[index]! }, { fonts });
        expect(result.diagnostics).toEqual([]);
        const readback = await extractBatch([{ filename: 'authored.pdf', bytes: result.pdfBytes! }]);
        expect(readback.rows[0]?.fields).toEqual({
          Clinic: { kind: 'dropdown', value: options[index] },
          Contact: { kind: 'radio', value: radio[index], nativeValue: String(index) },
        });
      }), 250);
  }, 180_000);
});

describe('seeded offline CLI boundaries', () => {
  const date = '2026-11-27';

  it('checks 1,100 literal POSIX and Windows arguments against path aliases and flag substitutions', async () => {
    const safeUnit = fc.constantFrom('c', 'ن', '3', 'د', 'é', 'Ö', 'X', '۴', '-', '_', "'");
    const component = fc.array(safeUnit, { minLength: 1, maxLength: 24 }).map((parts) => 'Run ' + parts.join(''));
    const unsafe = fc.constantFrom('..', '．．', '.. ', 'CON', ' ＮＵＬ.', 'LPT².txt', 'NUL.json', 'a:ads', 'a：ads', 'COM0.tmp',
      'a＊b', 'a\0b', 'a\nb', 'a\uD800b', 'a\uFF0Fb', 'tail.', 'tail ', 'x//y', 'x\\\\y');
    const prefix = fc.constantFrom('', './', 'D:\\', 'D:/', '/');
    await verify(fc.asyncProperty(component, component, unsafe, prefix, fc.boolean(), async (outer, inner, alias, start, win) => {
      const divider = win ? '\\' : '/';
      const good = start + outer + divider + inner;
      const flags = ['--mode', 'studio', '--template', 'visitor-badge-a6', '--out-dir'];
      expect(isSafeLocalPath(good)).toBe(true);
      expect(parseCliArgs([...flags, good])).toMatchObject({ mode: 'studio', outDir: good });
      for (const bad of [start + outer + divider + alias + divider + inner, '//server/share/' + inner,
        '\\\\?\\D:\\' + inner, '\\\\.\\' + inner, 'D:' + inner]) {
        expect(isSafeLocalPath(bad)).toBe(false);
        expect(() => parseCliArgs([...flags, bad])).toThrow('Unsafe local path');
      }
      const name = outer + ' $(echo NO)  & %PATH% ! ' + inner;
      const encoded = Buffer.from(name).toString('base64url');
      const batch = ['--mode', 'fill', '--template', 'form.pdf', '--roster', 'roster.xlsx', '--out-dir', good];
      expect(parseCliArgs([...batch, '--sheet-base64url', encoded, '--group-by-base64url', encoded]))
        .toMatchObject({ files: { sheet: name, groupBy: name } });
      expect(() => parseCliArgs([...batch, '--sheet', inner, '--sheet-base64url', encoded])).toThrow('either');
      expect(() => parseCliArgs([...batch, '--group-by-base64url', encoded + '='])).toThrow('base64url');
      expect(() => parseCliArgs([...flags, good, '--template', 'certificate-bilingual'])).toThrow('Duplicate');
    }), 1_100);
  });

  it('checks 1,050 actual blocked intakes and strict flagged outcomes with exit code 2 and no exports', async () => {
    const failures = [['xfa', 'xfa-unsupported'], ['encrypted', 'encrypted-pdf'], ['signed', 'signed-pdf-warning'],
      ['flat', 'flat-scanned-no-fields']] as const;
    const invalid = await Promise.all(failures.map(async ([name, code]) => ({
      template: await readFile('fixtures/golden/' + name + '.pdf'), code,
    })));
    const filled = await PDFDocument.create({ updateMetadata: false });
    const field = filled.getForm().createTextField('ID');
    field.setMaxLength(3);
    field.addToPage(filled.addPage([200, 200]), { x: 35, y: 50, width: 110, height: 30 });
    const keep = await filled.save();
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    await verify(fc.asyncProperty(fc.nat({ max: 999_999 }), fc.integer({ min: 0, max: invalid.length }), fc.boolean(),
      async (id, type, preflight) => {
        const mode = preflight ? 'preflight' : 'fill';
        const command = parseCliArgs(['--mode', mode, '--template', 'input.pdf', '--roster', 'records.csv', '--out-dir', 'out',
          ...(preflight ? [] : ['--strict'])]);
        if (command.mode !== 'fill' && command.mode !== 'preflight') throw new Error('unexpected CLI command');
        const sample = invalid[type];
        const result = await dispatchCli({ mode, command, sources: {
          template: sample?.template ?? keep, roster: encoder.encode('ID\n' + id.toString().padStart(6, '0') + '\n'),
          rosterName: 'records.csv', templateName: 'input.pdf', date, fonts,
        } });
        expect(result.exitCode).toBe(2);
        if (sample) expect(result.report).toMatchObject({ status: 'blocked', issues: [{ code: sample.code }] });
        else expect(result.report).toMatchObject({ status: 'flagged', rows: [{ diagnostics: [{ code: 'exceeds-maxlen' }] }] });
        expect(result.artifacts.map(({ name }) => name)).toEqual(preflight ? ['arabiform-preflight.csv', 'arabiform-preflight.json'] : []);
      }), 1_050);
  }, 180_000);

  it('checks 200 byte-exact CSV, XLSX and audit pairs from the native dispatcher and extraction engine', async () => {
    const base = await PDFDocument.create({ updateMetadata: false });
    base.getForm().createTextField('ID').addToPage(base.addPage([200, 200]), { x: 40, y: 45, width: 100, height: 30 });
    const bytes = await base.save();
    await verify(fc.asyncProperty(fc.nat({ max: 99_999 }), fc.boolean(), async (number, prefixed) => {
      const doc = await PDFDocument.load(bytes, { updateMetadata: false });
      const value = number.toString().padStart(7, '0');
      doc.getForm().getTextField('ID').setText(value);
      const filename = (prefixed ? 'ملف-' : '') + value + '.pdf';
      const inputs = [{ filename, bytes: await doc.save() }];
      const expected = await extractBatch(inputs);
      const cli = await dispatchCli({ mode: 'extract', inputs });
      expect(expected.rows[0]?.fields.ID?.value).toBe(value);
      expect(cli.exitCode).toBe(0);
      expect(cli.artifacts.map(({ data }) => data)).toEqual([expected.artifacts.csv, expected.artifacts.xlsx, expected.artifacts.audit]);
    }), 200);
  }, 180_000);

  it('checks 50 byte-exact editable, flattened and merged exports against the browser batch worker', async () => {
    const template = await readFile('fixtures/golden/template.pdf');
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    const command = parseCliArgs(['--mode', 'fill', '--template', 'input.pdf', '--roster', 'records.csv', '--out-dir', 'out', '--strict']);
    if (command.mode !== 'fill') throw new Error('unexpected CLI command');
    await verify(fc.asyncProperty(fc.nat({ max: 99_999 }), fc.constantFrom('مُحَمَّد سَالِم', 'ليلى حسن', 'Riyadh', 'مازن (A 0090)'),
      async (id, Name) => {
        const ID = String(id).padStart(6, '0');
        const rows = [{ Name, ID }];
        const roster = encoder.encode(Papa.unparse(rows));
        const cli = await dispatchCli({ mode: 'fill', command, sources: {
          template, roster, rosterName: 'records.csv', templateName: 'input.pdf', date, fonts,
        } });
        expect(cli.exitCode).toBe(0);
        const worker = createBatchProcessor();
        const idle = () => {};
        const filenames = makeFilenames(rows);
        await worker({ phase: 'preflight', input: { rows, template, roster, options: { fonts } } }, idle);
        const editable = await worker({ phase: 'zip', filenames }, idle);
        const flattened = await worker({ phase: 'zip', filenames, flattenZip: true }, idle);
        const merged = await worker({ phase: 'merged' }, idle);
        if (!editable || editable instanceof Uint8Array || !('entries' in editable)
          || !flattened || flattened instanceof Uint8Array || !('entries' in flattened)
          || !merged || !('mergedPdfSha256' in merged)) {
          throw new Error('Missing batch exports');
        }
        for (const [index, bytes] of [editable.bytes, flattened.bytes, merged.bytes].entries()) {
          expect(Buffer.compare(cli.artifacts[index]!.data as Uint8Array, bytes)).toBe(0);
        }
        const receipt = await parseCustodyManifest(cli.artifacts[3]!.data as string);
        expect(receipt.outputs.map(({ sha256 }) => sha256)).toEqual([editable.entries[0]!.sha256, flattened.entries[0]!.sha256, merged.mergedPdfSha256]);
      }), 50);
  }, 180_000);

  it('checks 150 exact variant proofs and fails closed on cross-variant or modified PDF bytes', async () => {
    await verify(fc.asyncProperty(fc.uint8Array({ minLength: 1, maxLength: 80 }), fc.nat({ max: 99_999 }), fc.boolean(),
      async (content, id, grouped) => {
        const filename = id + '.pdf';
        const zipPath = grouped ? 'Batch/' + filename : undefined;
        const fullName = zipPath ?? filename;
        const editable = Uint8Array.of(1, ...content);
        const flattened = Uint8Array.of(2, ...content);
        const merged = Uint8Array.of(3, ...content);
        const altered = Uint8Array.of(4, ...content);
        const [templateSha256, rosterSha256, mergedPdfSha256] = await Promise.all([sha256(content), sha256(content), sha256(merged)]);
        const entry = async (bytes: Uint8Array) => ({ filename, zipPath, bytes: bytes.length, sha256: await sha256(bytes) });
        const receipt = createCustodyManifest({ templateSha256, rosterSha256 }, {
          entries: [await entry(editable)], flattenedEntries: [await entry(flattened)], mergedPdfSha256,
          groupByColumn: grouped ? 'Division' : undefined,
        }, { exportScope: 'all-ready', selectedRowNumbers: [1] });
        const check = async (bytes: Uint8Array, variant?: 'editable' | 'flattened') => dispatchCli({
          mode: 'verify', manifestJson: receipt, source: { variant, inputs: [{ bytes, filename, parentFolder: grouped ? 'Batch' : undefined }] },
        });
        expect(await check(editable)).toMatchObject({ exitCode: 0, report: {
          status: 'VERIFIED_EXACT_MATCH', verdicts: [{ variant: 'editable', memberPath: fullName }],
        } });
        expect(await check(flattened, 'flattened')).toMatchObject({ exitCode: 0, report: {
          status: 'VERIFIED_EXACT_MATCH', verdicts: [{ variant: 'flattened', memberPath: fullName }],
        } });
        expect(await check(flattened, 'editable')).toMatchObject({ exitCode: 2, report: { status: 'TAMPERED_BYTE_MISMATCH' } });
        expect(await check(altered)).toMatchObject({ exitCode: 2, report: { status: 'TAMPERED_BYTE_MISMATCH' } });
        const mismatched = JSON.parse(receipt);
        mismatched.flattenedEntries[0].filename = 'other.pdf';
        await expect(parseCustodyManifest(JSON.stringify(mismatched))).rejects.toThrow('custody-invalid-manifest');
      }), 150);
  }, 180_000);
});

describe('seeded M35 cross-batch custody ledger consolidation', () => {
  const digest = (value: number) => value.toString(16).padStart(64, '0');
  const structuredBatch = (index: number, size: number, salt: number, version: 1 | 2, drift = false) => {
    const entries = Array.from({ length: size }, (_, row) => ({
      filename: `${index}-${row}-مُحَمَّد.pdf`, sha256: digest(100 + index * 100 + row), bytes: 8192 + row,
    }));
    return {
      version, templateSha256: digest(drift ? 2 : 1), rosterSha256: digest(1 + salt * 19 + index),
      entries, ...(version === 2 && {
        flattenedEntries: entries.map((entry, row) => ({ ...entry, sha256: digest(10_000 + index * 100 + row), bytes: 4096 + row })),
        mergedPdfSha256: digest(20_000 + index),
      }),
      exportScope: 'selected-subset', selectedRowNumbers: entries.map((_, row) => 2 + row * 3),
    };
  };
  const encode = (name: string, value: unknown) => ({ name, bytes: encoder.encode(JSON.stringify(value)) });

  it('conserves logical rows across 1,300 mixed v1/v2 sets of 2 to 12 batches', async () => {
    await verify(fc.asyncProperty(fc.integer({ min: 2, max: 12 }), fc.integer({ min: 1, max: 350_000 }), fc.nat(65_000),
      async (count, salt, pattern) => {
        const batches = Array.from({ length: count }, (_, index) =>
          structuredBatch(index, 1 + ((pattern >>> index) % 5), salt, index % 2 ? 1 : 2));
        const result = await consolidateCustodyLedgers(batches.map((batch, index) => encode('Batch ' + index, batch)));
        expect(result.status).toBe('ready');
        expect(result.issues).toEqual([]);
        expect(result.recordCount).toBe(batches.reduce((sum, batch) => sum + batch.selectedRowNumbers.length, 0));
        expect(result.rows.map(({ sourceRowNumber }) => sourceRowNumber)).toEqual(batches.flatMap(({ selectedRowNumbers }) => selectedRowNumbers));
        expect(result.rows.map(({ pdfs }) => Object.keys(pdfs))).toEqual(
          batches.flatMap((batch) => batch.entries.map(() => batch.version === 2 ? ['editable', 'flattened'] : ['receipt'])));
      }), 1_300);
  }, 180_000);

  it('keeps collision keys and template drift deterministic across 700 input rotations', async () => {
    await verify(fc.asyncProperty(fc.integer({ min: 2, max: 12 }), fc.nat(350_000), fc.nat(90_000), fc.boolean(),
      async (count, salt, offset, strict) => {
        const entries = Array.from({ length: count }, (_, index) => {
          const batch = structuredBatch(index, 2, salt, index % 2 ? 1 : 2, index === 0);
          if (index < 2) {
            batch.entries[0] = { filename: index ? '٠٠١٢٣.pdf' : '00123.pdf', sha256: digest(55_000 + salt), bytes: 8192 };
            if (batch.flattenedEntries) batch.flattenedEntries[0] = { ...batch.flattenedEntries[0]!, filename: batch.entries[0].filename };
            batch.entries[1] = { ...batch.entries[1]!, filename: index ? 'SHARED.pdf' : 'shared.pdf' };
            if (batch.flattenedEntries) batch.flattenedEntries[1] = { ...batch.flattenedEntries[1]!, filename: batch.entries[1].filename };
          }
          return encode('Batch ' + index, batch);
        });
        const rotate = 1 + (offset % (count - 1));
        const policy = { strictCollisions: strict, requireSingleTemplate: strict };
        const [forward, rotated] = await Promise.all([
          consolidateCustodyLedgers(entries, policy),
          consolidateCustodyLedgers([...entries.slice(rotate), ...entries.slice(0, rotate)], policy),
        ]);
        const signature = (result: typeof forward) => result.issues.map((issue) => ({
          code: issue.code, batches: issue.batches.map(({ name }) => name), severity: issue.severity,
          ...(issue.code === 'CROSS_BATCH_RECORD_COLLISION' && { kind: issue.kind, key: issue.key,
            witnesses: issue.witnesses.map(({ batchName, position, sourceRowNumber, filename }) => [batchName, position, sourceRowNumber, filename]) }),
        }));
        expect(signature(forward)).toEqual(signature(rotated));
        expect(forward.status).toBe(strict ? 'blocked' : 'ready');
        expect(forward.issues.map((issue) => issue.code === 'CROSS_BATCH_RECORD_COLLISION' ? issue.kind : issue.code))
          .toEqual(['TEMPLATE_HASH_DRIFT', 'filename', 'serial', 'pdf-sha256']);
      }), 700);
  }, 180_000);

  it('blocks 600 malformed, duplicate, truncated, and oversized-batch-count submissions', async () => {
    await verify(fc.asyncProperty(fc.nat(350_000), fc.integer({ min: 0, max: 6 }), fc.integer({ min: 1, max: 32 }),
      async (salt, mutation, amount) => {
        const original = structuredBatch(0, 2, salt, 2);
        const good = encode('First.json', original);
        const second = structuredBatch(1, 2, salt, 2);
        let bad = encode('Second.json', second);
        let code = 'INVALID_MANIFEST';
        if (mutation === 0) {
          bad = { name: bad.name, bytes: bad.bytes.subarray(0, bad.bytes.length - amount) };
        } else if (mutation === 1) {
          bad.bytes[1 + amount] = 0xff;
        } else if (mutation === 2) {
          bad = encode(bad.name, { ...second, selectedRowNumbers: [2] });
        } else if (mutation === 3) {
          bad = { name: bad.name, bytes: good.bytes };
          code = 'DUPLICATE_BATCH_DIGEST';
        } else if (mutation === 4) {
          bad = encode(bad.name, { ...second, templateSha256: digest(salt).slice(amount) });
        } else if (mutation === 5) {
          bad = { ...bad, bytes: encoder.encode('{"version":1,' + decoder.decode(bad.bytes).slice(1)) };
        } else code = 'INVALID_BATCH_COUNT';
        const sources = mutation === 6 ? [good, ...Array.from({ length: 12 + amount }, () => bad)] : [good, bad];
        const result = await consolidateCustodyLedgers(sources);
        expect(result.status).toBe('blocked');
        expect(result.issues.some((issue) => issue.code === code && issue.severity === 'blocking')).toBe(true);
      }), 600);
  }, 180_000);
});
