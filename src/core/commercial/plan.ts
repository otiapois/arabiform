import { gregorianToHijri, HijriDateError } from '../calculators/hijri-converter';
import { textInputDiagnostic } from '../pdf/text-input';
import { makeFilenames } from '../roster/filenames';
import { parseGregorianDate } from '../roster/iso-date';
import { applyNumeralPolicy } from '../shaping/numerals';
import { defaultStampModeForTemplate, type StampInput } from '../stamp/embed-stamp';
import { roundHalfUp } from '../statement/data';
import { appreciationLabels } from './certificate-templates';
import { spellChineseCents } from './chinese-rmb';
import { CommercialError, assertCommercialCents, decimalUnits, formatCommercialCents, parseCommercialCents } from './decimal';
import { parseEnglishCurrency, spellEnglishCents } from './english-words';
import { COMMERCIAL_TEMPLATES, commercialLabels, type CommercialLanguage, type CommercialPdfInput,
  type CommercialTemplateDefinition, type CommercialTemplateId } from './templates';

export interface CommercialPlanField { key: string; label: string; value: string }
export interface CommercialPlanRow { key: string; description: string; quantity?: string; unitPrice?: string; amount: string }

export interface CommercialDocumentPlan {
  definition: CommercialTemplateDefinition;
  title: string;
  filename: string;
  companyName?: string;
  currency?: string;
  fields: readonly CommercialPlanField[];
  rows: readonly CommercialPlanRow[];
  totals: readonly CommercialPlanField[];
  amountInWords?: string;
  certificateBody?: string;
  appreciation?: { recipient: string; issuer: string; citation: string };
  notes?: string;
  signatureFields: readonly CommercialPlanField[];
  stamp: StampInput;
}

const forbiddenScripts = /\p{Script_Extensions=Arabic}/u;
const invalidEnglish = /[^\p{Script=Latin}\p{M}\p{N}\p{P}\p{Zs}\p{Sc}\p{Sm}\n]/u;
const invalidChinese = /[^\p{Script=Latin}\p{Script=Han}\p{M}\p{N}\p{P}\p{Zs}\p{Sc}\p{Sm}\n]/u;
const invalidArabic = /[^\p{Script=Latin}\p{Script=Arabic}\p{M}\p{N}\p{P}\p{Zs}\p{Sm}\n\u200c\u200d\u2068\u2069]/u;
const maxRows = 100;

function cleanText(value: unknown, field: string, language: CommercialLanguage, required = false): string {
  if (value === undefined) {
    if (required) throw new CommercialError('required-field', field);
    return '';
  }
  if (typeof value !== 'string' || value.length > 1024) throw new CommercialError('invalid-text', field);
  const clean = value.normalize('NFC').replace(/\r\n?|\t/gu, (space) => space === '\t' ? ' ' : '\n').trim();
  const invalid = language === 'ar' ? invalidArabic.test(clean) || textInputDiagnostic(clean) :
    forbiddenScripts.test(clean) || (language === 'en' ? invalidEnglish : invalidChinese).test(clean);
  if (invalid) {
    throw new CommercialError('invalid-text', field);
  }
  if (required && !clean) throw new CommercialError('required-field', field);
  return clean;
}

const blank = (value: unknown): boolean => value === undefined || typeof value === 'string' && !value.trim();

function requiredAmount(value: string | undefined, field: string): bigint {
  if (blank(value)) throw new CommercialError('required-field', field);
  return parseCommercialCents(value!, field);
}

function decimalLabel(value: bigint, places: number): string {
  const digits = String(value).padStart(places + 1, '0');
  const fraction = digits.slice(-places).replace(/0+$/u, '');
  return digits.slice(0, -places) + (fraction ? '.' + fraction : '');
}

function commercialFilename(title: string, identifier: string): string {
  return makeFilenames([{ title: title.replace(/ /gu, '-'), identifier }], '{{title}}-{{identifier}}.pdf')[0]!;
}

export function planCommercialDocument(templateId: CommercialTemplateId, input: CommercialPdfInput): CommercialDocumentPlan {
  if (!Object.hasOwn(COMMERCIAL_TEMPLATES, templateId)) throw new CommercialError('invalid-template');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new CommercialError('invalid-request');
  const definition = COMMERCIAL_TEMPLATES[templateId];
  const { language, kind, title: templateTitle } = definition;
  const text = (key: keyof CommercialPdfInput, required = false) => cleanText(input[key], key, language, required);
  const optionalFields = (specs: readonly (readonly [keyof CommercialPdfInput, string])[]) => specs.flatMap(([key, label]) => {
    const value = text(key);
    return value ? [{ key, label, value }] : [];
  });
  const stamp = input.stamp === undefined ? { mode: defaultStampModeForTemplate(templateId) } : input.stamp;
  if (kind === 'appreciation') {
    const recipient = text('clientOrEmployee', true);
    const issuer = text('companyName', true);
    const citation = text('description', true);
    const date = text('date', true);
    const labels = appreciationLabels[language];
    const fields: CommercialPlanField[] = [{ key: 'date', label: labels.date, value: date }];
    if (language === 'ar') {
      try {
        fields.push({ key: 'hijriDate', label: appreciationLabels.ar.hijri, value: gregorianToHijri(date).hijriArabic });
      } catch (cause) {
        if (!(cause instanceof HijriDateError)) throw cause;
        throw new CommercialError('invalid-text', 'date', { cause });
      }
    } else if (!parseGregorianDate(date)) {
      throw new CommercialError('invalid-text', 'date');
    }
    const hours = text('hours');
    if (hours) {
      const decimal = applyNumeralPolicy(hours, 'western-ascii').replace('٫', '.');
      if (!/^[0-9]+(?:\.[0-9]+)?$/u.test(decimal)) {
        throw new CommercialError('invalid-text', 'hours');
      }
      fields.push({ key: 'hours', label: labels.hours, value: hours });
    }
    fields.push(...optionalFields([['docNo', labels.docNo]]));
    const signatureFields = optionalFields([['signerRight', labels.signerRight]]);
    const identifier = fields.find(({ key }) => key === 'docNo')?.value ?? date;
    return { definition, title: templateTitle, filename: commercialFilename(templateTitle, identifier), companyName: issuer,
      appreciation: { recipient, issuer, citation }, fields, rows: [], totals: [], signatureFields, stamp };
  }

  const labels = commercialLabels[language];
  let title = templateTitle;
  const companyName = text('companyName');
  const notes = text('notes');
  const signatureFields = optionalFields([['signerLeft', labels.signerLeft], ['signerRight', labels.signerRight]]);
  const fields = optionalFields([['taxId', labels.taxId], ['docNo', labels.docNo], ['date', labels.date]]);
  const party = text('clientOrEmployee', kind !== 'items');
  if (party && kind !== 'certificate') fields.push({ key: 'clientOrEmployee', value: party,
    label: kind === 'items' ? labels.client : kind === 'receipt' ? labels.payer : labels.employee });
  fields.push(...optionalFields([['address', labels.address]]));
  const rows: CommercialPlanRow[] = [];
  const totals: CommercialPlanField[] = [];
  const currency = kind === 'certificate' ? undefined : language === 'en' ? parseEnglishCurrency(input.currency ?? 'USD') : 'CNY';
  if (currency === 'CNY' && input.currency !== undefined && input.currency !== 'CNY') throw new CommercialError('invalid-currency', 'currency');
  const prefix = currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : `${currency} `;
  const money = (cents: bigint) => prefix + formatCommercialCents(cents);
  let amount: bigint | undefined;
  let certificateBody: string | undefined;

  if (kind === 'items') {
    const { lineItems = [] } = input;
    if (!Array.isArray(lineItems) || lineItems.length > maxRows) throw new CommercialError('invalid-request', 'lineItems');
    if (!lineItems.length) throw new CommercialError('required-field', 'lineItems.description');
    fields.push(...optionalFields([['dueDate', templateId.endsWith('quotation') ? labels.validUntil : labels.dueDate],
      ['paymentTerms', labels.paymentTerms]]));
    let subtotal = 0n;
    for (const [index, item] of lineItems.entries()) {
      const field = `lineItems.${index}`;
      if (!item || typeof item !== 'object') throw new CommercialError('invalid-request', field);
      const description = cleanText(item.description, `${field}.description`, language, true);
      const price = requiredAmount(item.unitPrice, `${field}.unitPrice`);
      const hasQuantity = !blank(item.quantity);
      const quantity = hasQuantity ? decimalUnits(item.quantity!, 3, 'invalid-quantity', `${field}.quantity`) : 1000n;
      if (quantity <= 0n || quantity > 999_999_999n) throw new CommercialError('invalid-quantity', `${field}.quantity`);
      const line = assertCommercialCents(roundHalfUp(price * quantity, 1000n), field);
      subtotal = assertCommercialCents(subtotal + line, 'subtotal');
      rows.push({ key: field, description, unitPrice: money(price), amount: money(line),
        ...(hasQuantity && { quantity: decimalLabel(quantity, 3) }) });
    }
    const rate = blank(input.taxRatePct) ? 0n : decimalUnits(input.taxRatePct!, 2, 'invalid-tax-rate', 'taxRatePct');
    if (rate > 10_000n) throw new CommercialError('invalid-tax-rate', 'taxRatePct');
    const tax = roundHalfUp(subtotal * rate, 10_000n);
    amount = assertCommercialCents(subtotal + tax, 'total');
    if (rate) totals.push({ key: 'subtotal', label: labels.subtotal, value: money(subtotal) },
      { key: 'taxRatePct', label: labels.taxRatePct, value: decimalLabel(rate, 2) + '%' },
      { key: 'tax', label: labels.tax, value: money(tax) });
    totals.push({ key: 'total', label: labels.total, value: money(amount) });
  }

  if (kind === 'receipt') {
    amount = requiredAmount(input.amount, 'amount');
    fields.push(...optionalFields([['paymentMethod', labels.paymentMethod], ['paymentTerms', labels.paymentTerms],
      ['description', labels.description]]));
    totals.push({ key: 'total', label: labels.paid, value: money(amount) });
  }

  if (kind === 'payslip') {
    amount = requiredAmount(input.baseSalary, 'baseSalary');
    fields.push(...optionalFields([['employeeId', labels.employeeId], ['department', labels.department],
      ['position', labels.position], ['payPeriod', labels.payPeriod]]));
    rows.push({ key: 'baseSalary', description: labels.basic, amount: money(amount) });
    for (const key of ['allowances', 'deductions'] as const) {
      const components = input[key] ?? [];
      if (!Array.isArray(components) || components.length > maxRows) throw new CommercialError('invalid-request', key);
      for (const [index, item] of components.entries()) {
        const field = `${key}.${index}`;
        if (!item || typeof item !== 'object') throw new CommercialError('invalid-request', field);
        if (blank(item.amount)) continue;
        const addend = parseCommercialCents(item.amount!, `${field}.amount`);
        if (!addend) continue;
        const credit = key === 'allowances';
        const description = cleanText(item.description, `${field}.description`, language) || (credit ? labels.allowance : labels.deduction);
        rows.push({ key: field, description, amount: (credit ? '' : '-') + money(addend) });
        amount += credit ? addend : -addend;
      }
    }
    if (amount < 0n) throw new CommercialError('negative-net-pay', 'deductions');
    totals.push({ key: 'total', label: labels.net, value: money(assertCommercialCents(amount, 'netPay')) });
  }

  if (kind === 'certificate') {
    const position = text('position', true);
    const { certificateType = 'employment' } = input;
    if (certificateType !== 'employment' && certificateType !== 'departure') throw new CommercialError('invalid-certificate', 'certificateType');
    const departure = certificateType === 'departure';
    if (departure) title = '离职证明';
    fields.push(...optionalFields([['employeeId', labels.employeeId], ['department', labels.department],
      ['startDate', labels.startDate], ['endDate', labels.endDate]]));
    certificateBody = `兹证明${party}${departure ? '曾' : ''}担任${position}。`;
  }

  const amountInWords = amount === undefined || currency === undefined ? undefined :
    currency === 'CNY' ? spellChineseCents(amount) : spellEnglishCents(amount, currency);
  const identifier = fields.find(({ key }) => key === 'docNo')?.value ??
    fields.find(({ key }) => key === 'date')?.value ?? new Date().toISOString().slice(0, 10);
  return { definition, title, filename: commercialFilename(title, identifier), ...(companyName && { companyName }), fields, rows, totals, currency,
    amountInWords, certificateBody, notes, signatureFields, stamp };
}
