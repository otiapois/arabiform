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
  const mapping = new Map<string, string>();
  const matchKinds = new Map<string, MappingMatchKind>();
  const claimedHeaders = new Set<string>();
  const ambiguousFields = new Set<string>();
  const ambiguousHeaders = new Set<string>();

  function matchUnique(kind: 'exact' | 'alias' | 'suggested', candidatesFor: (name: string) => readonly string[]) {
    const candidatesByField = new Map<string, string[]>();
    const fieldCountByHeader = new Map<string, number>();
    for (const { name } of fields) {
      if (mapping.has(name) || ambiguousFields.has(name)) continue;
      const matches = candidatesFor(name).filter((header) => !claimedHeaders.has(header));
      if (!matches.length) continue;
      candidatesByField.set(name, matches);
      for (const header of matches) fieldCountByHeader.set(header, (fieldCountByHeader.get(header) ?? 0) + 1);
    }
    for (const [name, matches] of candidatesByField) {
      const header = matches[0]!;
      if (matches.length === 1 && fieldCountByHeader.get(header) === 1 && !ambiguousHeaders.has(header)) {
        mapping.set(name, header);
        matchKinds.set(name, kind);
        claimedHeaders.add(header);
      } else {
        ambiguousFields.add(name);
        for (const match of matches) ambiguousHeaders.add(match);
      }
    }
  }

  matchUnique('exact', (name) => {
    const normalized = normalizeBatchColumn(name);
    return normalized ? headers.filter((header) => normalizeBatchColumn(header) === normalized) : [];
  });
  matchUnique('alias', (name) => {
    const group = aliasGroupIndex(normalizeBatchColumn(name));
    return group === -1 ? [] : headers.filter((header) => aliasGroupIndex(normalizeBatchColumn(header)) === group);
  });
  matchUnique('suggested', (name) => {
    const tokens = new Set(columnTokens(name));
    return headers.filter((header) => columnTokens(header).some((token) => tokens.has(token)));
  });

  if (!mapping.size && !ambiguousFields.size) {
    fields.forEach((field, idx) => {
      const header = headers[idx];
      if (header) {
        mapping.set(field.name, header);
        matchKinds.set(field.name, 'suggested');
      }
    });
  }

  return {
    mapping: Object.fromEntries(mapping),
    matchKinds: Object.fromEntries(fields.map(({ name }) => [name, matchKinds.get(name) ?? 'unmapped'])),
    needsConfirmation: !mapping.size || ambiguousFields.size > 0 || [...matchKinds.values()].includes('suggested'),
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
  const mappedFields = pdf.fields.filter((f) => Object.hasOwn(mapping, f.name) && Boolean(mapping[f.name]));
  const mappedNames = new Set(mappedFields.map(({ name }) => name));
  const mappedHeaders = new Set(mappedFields.map((f) => mapping[f.name]!));
  const unmappedFields = pdf.fields.filter((f) => !mappedNames.has(f.name)).map((f) => f.name);
  const unmappedFieldsWithValue = pdf.fields
    .filter((f) => !mappedNames.has(f.name) && Boolean(f.value?.trim()))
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
    const fillValues: Record<string, string> = Object.create(null);
    let nonEmptyCount = 0;
    let cannotClear = false;
    let missingRequired = false;

    for (const field of mappedFields) {
      const header = mapping[field.name]!;
      const val = row[header] ?? '';
      if (val.trim()) {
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
