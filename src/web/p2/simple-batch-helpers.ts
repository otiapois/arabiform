import type { P2PdfRequest } from '../../core/commercial/index';
import type { FieldMetadata } from '../../core/pdf/template';
import type { RosterRow } from '../../core/roster/index';
import type { SimpleLocale } from './simple-i18n';

export type BatchRowIssue = { code: string } | 'sheet-cell' | 'cannot-clear' | 'missing-required';

export interface BatchRowItem {
  readonly rowNumber: number;
  readonly name: string;
  readonly detail: string;
  readonly ready: boolean;
  readonly request?: P2PdfRequest;
  readonly issue?: BatchRowIssue;
}

export interface UploadedPdfInfo {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly fields: readonly FieldMetadata[];
}

export interface UploadedSheetInfo {
  readonly name: string;
  readonly headers: readonly string[];
  readonly rows: readonly RosterRow[];
}

export type MappingMatchKind = 'exact' | 'alias' | 'suggested' | 'unmapped';

export interface FieldMappingPlan {
  readonly mapping: Record<string, string>;
  readonly matchKinds: Record<string, MappingMatchKind>;
  readonly needsConfirmation: boolean;
}

export interface UploadedBatchResult {
  readonly rows: readonly BatchRowItem[];
  readonly readyCount: number;
  readonly skippedCount: number;
  readonly unmappedFields: readonly string[];
  readonly unmappedFieldsWithValue: readonly string[];
}

const KNOWN_ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['name', 'fullname', 'employeename', 'recipient', 'customername', 'clientname', 'payer', 'الاسم', 'اسمالموظف', 'اسمالمستلم', 'اسمالعميل', '姓名', '员工姓名', '客户名称', '获证人'],
  ['id', 'employeeid', 'empid', 'staffid', 'memberid', 'الرقمالوظيفي', 'رقمالموظف', '编号', '员工编号', '工号'],
  ['reference', 'ref', 'refno', 'docno', 'documentno', 'serial', 'serialnumber', 'المرجع', 'رقمالمستند', '参考号', '单据编号'],
  ['date', 'issuedate', 'gregoriandate', 'التاريخ', 'تاريخالإصدار', '日期', '开单日期', '颁发日期'],
  ['amount', 'total', 'price', 'netpay', 'salary', 'المبلغ', 'الإجمالي', '金额', '合计'],
  ['department', 'dept', 'القسم', '部门'],
  ['position', 'title', 'jobtitle', 'role', 'المسمىالوظيفي', '职位'],
  ['email', 'emailaddress', 'البريدالإلكتروني', '邮箱'],
  ['phone', 'mobile', 'telephone', 'الجوال', 'الهاتف', '电话', '手机'],
  ['notes', 'remarks', 'description', 'ملاحظات', 'البيان', '备注', '说明'],
];

export function normalizeBatchColumn(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff\u4e00-\u9fff]/g, '');
}

function columnTokens(s: string): string[] {
  return s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9\u0600-\u06ff\u4e00-\u9fff]+/u)
    .filter(Boolean);
}

function aliasGroupIndex(normalized: string): number {
  return KNOWN_ALIAS_GROUPS.findIndex((group) => group.includes(normalized));
}

export function isClearableBlankField(
  field: Pick<FieldMetadata, 'kind' | 'readOnly' | 'required' | 'supportsTextCapacity'>,
): boolean {
  return field.kind === 'text' && !field.readOnly && !field.required && field.supportsTextCapacity;
}

/**
 * Deterministic 3-pass column mapper:
 * 1) Unique normalized exact match (e.g. `ID` -> `ID`, never `Paid`)
 * 2) Unique known bilingual alias match
 * 3) Optional whole-token or positional suggestion, ALWAYS marked `needsConfirmation = true`
 */
export function planUploadedMapping(
  fields: readonly Pick<FieldMetadata, 'name'>[],
  headers: readonly string[],
): FieldMappingPlan {
  const mapping: Record<string, string> = {};
  const matchKinds: Record<string, MappingMatchKind> = {};
  const claimedHeaders = new Set<string>();
  const matchedFields = new Set<string>();

  // Pass 1: unique normalized exact match
  for (const field of fields) {
    const nf = normalizeBatchColumn(field.name);
    if (!nf) continue;
    const matches = headers.filter((h) => !claimedHeaders.has(h) && normalizeBatchColumn(h) === nf);
    if (matches.length === 1) {
      mapping[field.name] = matches[0]!;
      matchKinds[field.name] = 'exact';
      claimedHeaders.add(matches[0]!);
      matchedFields.add(field.name);
    }
  }

  // Pass 2: unique known alias group match
  for (const field of fields) {
    if (matchedFields.has(field.name)) continue;
    const groupIdx = aliasGroupIndex(normalizeBatchColumn(field.name));
    if (groupIdx < 0) continue;
    const matches = headers.filter((h) => !claimedHeaders.has(h) && aliasGroupIndex(normalizeBatchColumn(h)) === groupIdx);
    if (matches.length === 1) {
      mapping[field.name] = matches[0]!;
      matchKinds[field.name] = 'alias';
      claimedHeaders.add(matches[0]!);
      matchedFields.add(field.name);
    }
  }

  // Pass 3a: whole-word token suggestion (never arbitrary substring like "id" inside "paid")
  let hasSuggested = false;
  for (const field of fields) {
    if (matchedFields.has(field.name)) continue;
    const fieldToks = new Set(columnTokens(field.name));
    if (fieldToks.size === 0) continue;
    const matches = headers.filter((h) => {
      if (claimedHeaders.has(h)) return false;
      const hToks = columnTokens(h);
      return hToks.length > 0 && hToks.some((t) => fieldToks.has(t));
    });
    if (matches.length === 1) {
      mapping[field.name] = matches[0]!;
      matchKinds[field.name] = 'suggested';
      claimedHeaders.add(matches[0]!);
      matchedFields.add(field.name);
      hasSuggested = true;
    }
  }

  // Pass 3b: positional suggestion ONLY if zero matches found across passes 1..3a, always flagged for confirmation
  if (matchedFields.size === 0 && fields.length > 0 && headers.length > 0) {
    fields.forEach((field, idx) => {
      const header = headers[idx];
      if (header) {
        mapping[field.name] = header;
        matchKinds[field.name] = 'suggested';
        matchedFields.add(field.name);
        hasSuggested = true;
      }
    });
  }

  for (const field of fields) {
    if (!matchKinds[field.name]) matchKinds[field.name] = 'unmapped';
  }

  return {
    mapping,
    matchKinds,
    needsConfirmation: hasSuggested || matchedFields.size === 0,
  };
}

/**
 * Build batch rows from an uploaded PDF and roster sheet with:
 * - Physical source row numbers preserved (`sourceRowNumber ?? idx + 2`)
 * - Mapped-column spreadsheet warnings fail-closed (`issue: 'sheet-cell'`)
 * - Explicit three-state blank handling:
 *   1) Mapped non-empty -> write value
 *   2) Mapped blank -> clear clearable text field (`""`), else fail-closed (`issue: 'cannot-clear'`)
 *   3) Unmapped -> omit from `values` and report explicitly in `unmappedFields` / `unmappedFieldsWithValue`
 */
export function buildUploadedBatchResult(
  pdf: UploadedPdfInfo,
  sheet: UploadedSheetInfo,
  mapping: Readonly<Record<string, string>>,
  locale: SimpleLocale,
): UploadedBatchResult {
  const mappedFields = pdf.fields.filter((f) => Boolean(mapping[f.name]));
  const mappedHeaders = new Set(mappedFields.map((f) => mapping[f.name]!));
  const unmappedFields = pdf.fields.filter((f) => !mapping[f.name]).map((f) => f.name);
  const unmappedFieldsWithValue = pdf.fields
    .filter((f) => !mapping[f.name] && Boolean(f.value?.trim()))
    .map((f) => f.name);

  const primaryHeader = mappedFields[0] ? mapping[mappedFields[0].name]! : (sheet.headers[0] ?? '');
  const secondaryHeader = mappedFields[1] ? mapping[mappedFields[1].name]! : (sheet.headers[1] ?? '');
  const fieldsUnit = locale === 'zh-CN' ? '个字段' : locale === 'ar' ? 'حقول' : 'fields';
  const stem = pdf.name.replace(/\.pdf$/i, '');

  const rows: BatchRowItem[] = sheet.rows.map(({ values: row, warnings, sourceRowNumber }, idx) => {
    const rowNumber = sourceRowNumber ?? idx + 2;
    const primaryVal = (primaryHeader ? row[primaryHeader] : '')?.trim() ?? '';
    const secondaryVal = (secondaryHeader ? row[secondaryHeader] : '')?.trim() ?? '';

    const hasMappedWarning = warnings.some((w) => mappedHeaders.has(w.column));
    const fillValues: Record<string, string> = {};
    let nonEmptyCount = 0;
    let cannotClear = false;
    let missingRequired = false;

    for (const field of mappedFields) {
      const header = mapping[field.name]!;
      const val = (row[header] ?? '').trim();
      if (val) {
        fillValues[field.name] = val;
        nonEmptyCount++;
      } else if (field.required) {
        missingRequired = true;
      } else if (isClearableBlankField(field)) {
        fillValues[field.name] = '';
      } else {
        cannotClear = true;
      }
    }

    const baseRow = {
      rowNumber,
      name: primaryVal || '—',
      detail: secondaryVal || `${nonEmptyCount} ${fieldsUnit}`,
    };

    if (hasMappedWarning) {
      return { ...baseRow, ready: false, issue: 'sheet-cell' };
    }
    if (cannotClear) {
      return { ...baseRow, ready: false, issue: 'cannot-clear' };
    }
    if (missingRequired || nonEmptyCount === 0) {
      return { ...baseRow, ready: false, issue: 'missing-required' };
    }

    return {
      ...baseRow,
      ready: true,
      request: {
        kind: 'custom',
        input: {
          bytes: pdf.bytes,
          values: fillValues,
          filename: `${stem}-${String(idx + 1).padStart(3, '0')}.pdf`,
        },
      },
    };
  });

  const readyCount = rows.filter((r) => r.ready).length;
  return {
    rows,
    readyCount,
    skippedCount: rows.length - readyCount,
    unmappedFields,
    unmappedFieldsWithValue,
  };
}
