import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import fc from 'fast-check';
import { PDFDocument } from 'pdf-lib';
import { expect } from 'vitest';
import { createP2PdfDownload } from '../../src/core/commercial/index';
import {
  parseCustomTemplate, parseCustomTemplateStore, serializeCustomTemplate, serializeCustomTemplateStore,
  validateCustomTemplate, type CustomTemplateBox, type CustomTemplateRecord,
} from '../../src/core/custom-template/template-store';
import { computeSaudiGosi, validateWpsPayrollRow } from '../../src/core/saudi-payroll/gosi-wps';
import { pdfOperators, textWidgetStream } from './m29-proof';

const gosiCeiling = 4_500_000n;
const decimal = (halalas: bigint) => `${halalas / 100n}.${String(halalas % 100n).padStart(2, '0')}`;
const nationality = fc.constantFrom('saudi' as const, 'non-saudi' as const);

function gosiModel(basic: bigint, housing: bigint, saudi: boolean) {
  const wage = basic + housing < gosiCeiling ? basic + housing : gosiCeiling;
  const rounded = (numerator: bigint, denominator: bigint) =>
    numerator / denominator + (numerator % denominator * 2n >= denominator ? 1n : 0n);
  return {
    contributoryWageHalalas: wage,
    employeeContributionHalalas: saudi ? rounded(wage * 39n, 400n) : 0n,
    employerContributionHalalas: saudi ? rounded(wage * 47n, 400n) : rounded(wage, 50n),
  };
}

function markUnique(seen: Set<string>, input: unknown) {
  const key = JSON.stringify(input);
  expect(seen.has(key), `duplicate generated input ${key}`).toBe(false);
  seen.add(key);
}

export function gosiHalalaProperty() {
  const seen = new Set<string>();
  return fc.asyncProperty(
    fc.bigInt({ min: 0n, max: 900_000_000n }), fc.noBias(fc.bigInt({ min: 0n, max: 900_000_000n })),
    fc.constantFrom('uncapped', 'cap-window', 'above-cap'), nationality,
    async (basicSeed, housingSeed, band, citizenship) => {
      const housing = housingSeed % 2_250_000n;
      const basic = {
        'cap-window': gosiCeiling + basicSeed % 21n - 10n - housing,
        uncapped: basicSeed % 2_250_000n,
        'above-cap': gosiCeiling + 1n + basicSeed,
      }[band];
      const expected = gosiModel(basic, housing, citizenship === 'saudi');
      const input = Object.freeze({ basic: decimal(basic), housing: decimal(housing), nationality: citizenship });
      markUnique(seen, input);
      expect(computeSaudiGosi(input)).toEqual(expected);
      expect(computeSaudiGosi({ ...input, basic: ` 000${input.basic} ` })).toEqual(expected);
      expect(computeSaudiGosi({ ...input, basic: decimal(basic + housing), housing: undefined })).toEqual(expected);
      expect(() => computeSaudiGosi({ ...input, basic: `-${input.basic}` }))
        .toThrow(expect.objectContaining({ code: 'invalid-amount', field: 'Basic' }));
      expect(() => computeSaudiGosi({ ...input, housing: input.housing + '1' }))
        .toThrow(expect.objectContaining({ code: 'invalid-amount', field: 'Housing' }));
    },
  );
}

// Use one BigInt decimal expansion to avoid sharing the production streaming modulo calculation.
function ibanModel(account: string) {
  const expanded = account.replace(/[A-Z]/gu, (digit) => String(digit.charCodeAt(0) - 55));
  const check = 98n - BigInt(expanded + '281000') % 97n;
  return `SA${String(check).padStart(2, '0')}${account}`;
}

const identityCase = fc.record({
  serial: fc.integer({ min: 0, max: 999_999_999 }), bank: fc.integer({ min: 0, max: 99 }),
  account: fc.bigInt({ min: 0n, max: 9_999_999_999_999_999n }),
  token: fc.constantFrom('B1', '1B', 'AA', '00', '9Z'), resident: fc.boolean(),
});

type IdentityCase = typeof identityCase extends fc.Arbitrary<infer Value> ? Value : never;

function identity({ serial, bank, account, token, resident }: IdentityCase) {
  const digits = String(serial).padStart(9, '0');
  return {
    employeeId: `00${digits}`,
    nationalId: `${resident ? '2' : '1'}${digits}`,
    iban: ibanModel(String(bank).padStart(2, '0') + token + String(account).padStart(16, '0')),
  };
}

export function wpsIdentityAndNetProperty() {
  const seen = new Set<string>();
  return fc.asyncProperty(identityCase,
    fc.bigInt({ min: 0n, max: 999_999_999n }), fc.bigInt({ min: 0n, max: 999_999_999n }),
    fc.bigInt({ min: 0n, max: 999_999_999n }), fc.constantFrom('negative', 'precision', 'range'),
    async (person, basic, allowances, seed, invalidAmount) => {
      const identifiers = identity(person);
      const gross = basic + allowances;
      const deductions = seed % (gross + 1n);
      const net = gross - deductions;
      const input = Object.freeze({
        ...identifiers, basic: decimal(basic), allowances: decimal(allowances), deductions: decimal(deductions), netPay: decimal(net),
      });
      markUnique(seen, input);
      expect(validateWpsPayrollRow(input)).toEqual({ ...identifiers, basicHalalas: basic, allowancesHalalas: allowances,
        deductionsHalalas: deductions, netPayHalalas: net });
      const lastCheck = Number(input.iban[3]);
      const mismatchedIban = input.iban.slice(0, 3) + (lastCheck + 1) % 10 + input.iban.slice(4);
      expect(() => validateWpsPayrollRow({ ...input, iban: mismatchedIban }))
        .toThrow(expect.objectContaining({ code: 'wps-iban-checksum', field: 'IBAN' }));
      expect(() => validateWpsPayrollRow({ ...input, iban: input.iban.toLowerCase() }))
        .toThrow(expect.objectContaining({ code: 'wps-iban-format', field: 'IBAN' }));
      if (person.token === 'B1' || person.token === '1B') {
        // These adjacent swaps have the same decimal expansion. A checksum does not verify ownership.
        const swapped = input.iban.slice(0, 6) + (person.token === 'B1' ? '1B' : 'B1') + input.iban.slice(8);
        expect(validateWpsPayrollRow({ ...input, iban: swapped }).iban).toBe(swapped);
      }
      expect(() => validateWpsPayrollRow({ ...input, nationalId: `3${input.nationalId.slice(1)}` }))
        .toThrow(expect.objectContaining({ code: 'wps-national-id', field: 'NationalID' }));
      expect(() => validateWpsPayrollRow({ ...input, netPay: decimal(net + 1n) }))
        .toThrow(expect.objectContaining({ code: 'wps-net-pay-mismatch', field: 'NetPay' }));
      expect(() => validateWpsPayrollRow({ ...input, deductions: decimal(gross + 1n) }))
        .toThrow(expect.objectContaining({ code: 'negative-net-pay', field: 'NetPay' }));
      const amount = invalidAmount === 'negative' ? `-${input.basic}` : invalidAmount === 'precision'
        ? input.basic + '1' : decimal(100_000_000_000_000n + seed);
      expect(() => validateWpsPayrollRow({ ...input, basic: amount }))
        .toThrow(expect.objectContaining({ code: invalidAmount === 'range' ? 'amount-out-of-range' : 'invalid-amount', field: 'Basic' }));
    },
  );
}

export async function portableTemplateProperty() {
  const fixture = await PDFDocument.create({ updateMetadata: false });
  const page = fixture.addPage();
  const flatPdf = Buffer.from(await fixture.save()).toString('base64');
  fixture.getForm().createTextField('Name').addToPage(page);
  const acroformPdf = Buffer.from(await fixture.save()).toString('base64');
  const seen = new Set<string>();
  return fc.asyncProperty(fc.uuid(), fc.constantFrom('ar' as const, 'en' as const, 'zh' as const),
    fc.constantFrom('ltr' as const, 'rtl' as const), fc.constantFrom('hidden' as const, 'blank-slot' as const),
    fc.integer({ min: 1, max: 1023 }), fc.integer({ min: 1, max: 1023 }),
    fc.constantFrom('__proto__', 'constructor', 'prototype'), fc.constantFrom('bounds', 'width', 'precision', 'pollution', 'cap'),
    async (id, docLang, direction, stampMode, xUnits, yUnits, forbidden, mutation) => {
      const header = { schemaVersion: 1 as const, id: `custom:${id}` as const,
        name: `قالب الرواتب 工资模板 ${id.slice(0, 8)}`, docLang, direction, stampMode };
      const fields = [{ key: 'Name', label: 'اسم الموظف', required: true }] as const;
      const blank: CustomTemplateRecord = {
        ...header, id: `${header.id}-blank`, kind: 'blank', fields: [{ ...fields[0], key: 'clientOrEmployee' }],
        sections: { header: false, party: true, items: false, totals: false, stamp: false },
      };
      const acroform: CustomTemplateRecord = { ...header, id: `${header.id}-fields`, kind: 'acroform', fields, pdfBase64: acroformPdf };
      const x = xUnits / 1024;
      const y = yUnits / 1024;
      const box: CustomTemplateBox = { label: fields[0].label, kind: 'text', x, y, w: 1 - x, h: 1 - y };
      const stamp: CustomTemplateBox = { label: 'ختم', kind: 'stamp', x: 0, y: 0, w: x, h: y };
      const flat: CustomTemplateRecord = { ...header, kind: 'flat', boxes: [box, stamp], pdfBase64: flatPdf };
      markUnique(seen, flat);
      const records = [blank, acroform, flat];
      expect(parseCustomTemplateStore(serializeCustomTemplateStore(records))).toEqual(records);
      const invalid = expect.objectContaining({ code: 'invalid-template' });
      const limit = expect.objectContaining({ code: 'limit-exceeded' });
      for (const record of records) {
        expect(parseCustomTemplate(serializeCustomTemplate(record))).toEqual(record);
        expect(() => parseCustomTemplate(JSON.stringify({ ...record, [forbidden]: { polluted: true } }))).toThrow(invalid);
      }
      expect(() => validateCustomTemplate({ ...flat, direction: 'auto' })).toThrow(invalid);
      expect(() => validateCustomTemplate({ ...flat, boxes: [box, stamp, stamp] })).toThrow(invalid);
      expect(() => parseCustomTemplateStore(JSON.stringify({ schemaVersion: 1, templates: [blank, blank] }))).toThrow(invalid);
      if (mutation === 'cap') {
        const full = Array.from({ length: 24 }, (_, index): CustomTemplateRecord => ({ ...flat, id: `${flat.id}-${index}` }));
        expect(parseCustomTemplateStore(serializeCustomTemplateStore(full))).toEqual(full);
        expect(() => serializeCustomTemplateStore([...full, flat])).toThrow(limit);
        expect(() => validateCustomTemplate({ ...acroform, fields: Array.from({ length: 65 }, () => fields[0]) })).toThrow(limit);
        expect(() => validateCustomTemplate({ ...flat, boxes: Array.from({ length: 65 }, () => box) })).toThrow(limit);
      } else {
        const badBox = {
          bounds: { ...box, w: box.w + 1 / 1024 },
          width: { ...box, w: 0 },
          precision: { ...box, w: Number.MIN_VALUE },
          pollution: { ...box, [forbidden]: true },
        }[mutation];
        expect(() => validateCustomTemplate({ ...flat, boxes: [badBox, stamp] })).toThrow(invalid);
        expect(() => validateCustomTemplate({ ...blank, sections: { ...blank.sections, [forbidden]: true } })).toThrow(invalid);
        expect(() => validateCustomTemplate({ ...acroform, fields: [{ ...fields[0], key: forbidden }] })).toThrow(invalid);
      }
    },
  );
}

export async function savedSaudiPayslipProperty() {
  const [arabic, latin] = await Promise.all([
    readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf'),
  ]);
  const seen = new Set<string>();
  return fc.asyncProperty(identityCase, nationality,
    fc.bigInt({ min: 120_000n, max: 4_650_000n }), fc.bigInt({ min: 0n, max: 150_000n }),
    fc.bigInt({ min: 0n, max: 33_000n }), fc.bigInt({ min: 0n, max: 17_000n }),
    async (person, citizenship, basic, housing, transport, deductions) => {
      const identifiers = identity(person);
      const estimate = gosiModel(basic, housing, citizenship === 'saudi');
      const net = basic + housing + transport - deductions - estimate.employeeContributionHalalas;
      const values = Object.freeze({
        EmployeeName: 'مُحَمَّد سَالِم', EmployeeID: identifiers.employeeId, Currency: 'SAR',
        Basic: decimal(basic), Housing: decimal(housing), Transport: decimal(transport), Deductions: decimal(deductions),
        PaySlipNo: 'PS-' + identifiers.employeeId,
      });
      const payroll = Object.freeze({ nationality: citizenship, nationalId: identifiers.nationalId, iban: identifiers.iban, netPay: decimal(net) });
      markUnique(seen, { values, payroll });
      const result = await createP2PdfDownload({ kind: 'mena', templateId: 'salary-payslip', input: {
        values, saudiPayroll: payroll, stamp: { mode: 'hidden' },
      } }, { fonts: { arabic, latin } });
      expect(result.warnings).toEqual([]);
      const doc = await PDFDocument.load(result.bytes);
      const form = doc.getForm();
      expect(doc.getPageCount()).toBe(1);
      expect(form.getFieldMaybe('NationalID')).toBeUndefined();
      expect(form.getFieldMaybe('IBAN')).toBeUndefined();
      const expected = {
        EmployeeName: values.EmployeeName, EmployeeID: values.EmployeeID, Basic: values.Basic, Amount: decimal(net),
        GOSI: decimal(estimate.employeeContributionHalalas), GosiEmployer: decimal(estimate.employerContributionHalalas),
        GosiWage: decimal(estimate.contributoryWageHalalas),
      };
      for (const [name, value] of Object.entries(expected)) {
        expect(form.getTextField(name).getText()).toBe(value);
        expect(pdfOperators(textWidgetStream(doc, name))).toMatch(/<[0-9a-f]+>\s*Tj/iu);
      }
    },
  );
}
