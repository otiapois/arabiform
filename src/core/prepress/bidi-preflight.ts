import type { RosterRow } from '../roster';
import { bidiControlState, bidiControls, cleanSafeBidiIssues, hasArabicLetters, tashkeel, verifiedBidiTokens, type TokenCategory } from './bidi-tokens';

export { cleanSafeBidiIssues };
export type PrepressSeverity = 'RED' | 'YELLOW' | 'GREEN';
export type FontIntegrity = 'verified-subset' | 'verified-full' | 'fallback-full' | 'unsupported' | 'unavailable';
export type BidiCategory = TokenCategory | 'hidden-controls' | 'brackets-quotes' | 'mixed-digit-scripts' | 'tashkeel';
export type LocalizedSummary = { en: string; ar: string; zh: string };
export const wording = (en: string, ar: string, zh: string): LocalizedSummary => ({ en, ar, zh });

export interface BidiFinding {
  section: 'bidi';
  code: string;
  category: BidiCategory;
  severity: PrepressSeverity;
  summary: LocalizedSummary;
  autoFixable: boolean;
  rowIndex?: number;
  sourceRowNumber?: number;
  fieldName: string;
  fontIntegrity?: FontIntegrity;
}

const hidden = wording('Hidden direction marks can change copy and search.', 'قد تغيّر علامات الاتجاه الخفية نتيجة النسخ والبحث.', '隐藏的方向标记会影响复制和搜索。');
const brackets = wording('Check these brackets or quotes against the original wording.', 'طابق الأقواس أو علامات الاقتباس مع النص الأصلي.', '请对照原文检查括号或引号。');
const mixedDigits = wording('This column uses more than one kind of digit. Check the original values.', 'يضم هذا العمود أكثر من نوع من الأرقام. راجع القيم الأصلية.', '本列混用了不同写法的数字，请核对原值。');
const tokenMessages: Record<TokenCategory, LocalizedSummary> = {
  'phone-iban': wording('A phone or bank number may read in the wrong order.', 'قد يظهر رقم الهاتف أو الحساب المصرفي بترتيب مختلف.', '电话号码或银行账号的显示顺序可能错乱。'),
  'currency-decimal': wording('Check the order of the currency, digits and decimal point.', 'تحقّق من ترتيب العملة والأرقام والفاصلة العشرية.', '请核对币种、数字和小数点的顺序。'),
  'signed-percent': wording('A sign or percent mark may move to the other end.', 'قد تنتقل إشارة العدد أو النسبة المئوية إلى الطرف الآخر.', '正负号或百分号可能移到另一端。'),
  'numeric-date': wording('Check the order of the parts of this date.', 'تحقّق من ترتيب أجزاء هذا التاريخ.', '请核对日期各部分的显示顺序。'),
  'sku-model': wording('A product or model code may read in the wrong order.', 'قد يظهر رمز المنتج أو الطراز بترتيب مختلف.', '产品型号或 SKU 的显示顺序可能错乱。'),
  'url-email': wording('Arabic punctuation can move next to a link or email address.', 'قد يتغيّر موضع الترقيم العربي المجاور لرابط أو بريد إلكتروني.', '链接或邮箱旁的阿语标点可能换位置。'),
};

const integrityMessages: Record<FontIntegrity, LocalizedSummary> = {
  'verified-subset': wording('The embedded font subset preserved the Arabic vowel marks.', 'حافظ جزء الخط المضمّن على التشكيل العربي.', '嵌入的字体子集保留了阿语元音标记。'),
  'verified-full': wording('The full embedded font preserved the Arabic vowel marks.', 'حافظ الخط الكامل المضمّن على التشكيل العربي.', '嵌入的完整字体保留了阿语元音标记。'),
  'fallback-full': wording('The full font is used to preserve the Arabic vowel marks.', 'يُستخدَم الخط الكامل للحفاظ على التشكيل العربي.', '使用完整字体保留阿语元音标记。'),
  unsupported: wording('The active font could not preserve every Arabic vowel mark.', 'تعذّر الحفاظ على كل علامات التشكيل بالخط الحالي.', '当前字体无法保留全部阿语元音标记。'),
  unavailable: wording('Select the active font to check the Arabic vowel marks.', 'حدّد الخط المستخدم لفحص التشكيل العربي.', '请选择当前使用的字体以核对阿语元音标记。'),
};

function suspectBrackets(value: string): boolean {
  const closing: Record<string, string> = { '(': ')', '[': ']', '{': '}', '«': '»', '“': '”', '"': '"' };
  const stack: { closer: string; start: number }[] = [];
  for (const match of value.matchAll(/[()[\]{}«»“”"]/gu)) {
    const char = match[0];
    const current = stack.at(-1);
    if (current?.closer === char) {
      stack.pop();
      const inside = value.slice(current.start, match.index).replace(/\u2068[^\u2068\u2069]+\u2069/gu, '');
      if (hasArabicLetters(value) && /[A-Za-z0-9]/u.test(inside)) return true;
    } else if (Object.hasOwn(closing, char)) stack.push({ closer: closing[char]!, start: match.index + char.length });
    else return true;
  }
  return stack.length > 0;
}

function digitScripts(value: string): number {
  return Number(/[0-9]/u.test(value)) | Number(/[٠-٩]/u.test(value)) * 2 | Number(/[۰-۹]/u.test(value)) * 4;
}

type BidiCell = Pick<BidiFinding, 'fieldName' | 'rowIndex' | 'sourceRowNumber'> & { value: string };
type VerifyFont = (value: string) => Promise<FontIntegrity>;

export async function auditBidiRows(
  rows: readonly RosterRow[],
  saved: readonly { fieldName: string; value: string }[] = [],
  verifyFont?: VerifyFont,
): Promise<BidiFinding[]> {
  const columns = new Map<string, { scripts: number; moneyOrCode: boolean }>();
  const roster: BidiCell[] = rows.flatMap(({ values, sourceRowNumber }, rowIndex) => Object.keys(values).sort().map((fieldName) => ({
    fieldName, rowIndex, ...(sourceRowNumber !== undefined && { sourceRowNumber }), value: values[fieldName]!,
  })));
  for (const { fieldName, value } of roster) {
    const column = columns.get(fieldName) ?? { scripts: 0, moneyOrCode: /(?:currency|price|amount|sku|model|سعر|عملة|مبلغ|طراز|价格|金额|币种|型号)/iu.test(fieldName) };
    column.scripts |= digitScripts(value);
    column.moneyOrCode ||= verifiedBidiTokens(value.replace(bidiControls, '')).some(({ category }) => category === 'currency-decimal' || category === 'sku-model');
    columns.set(fieldName, column);
  }
  const findings: BidiFinding[] = [];
  const cells: BidiCell[] = [...roster, ...saved];
  for (const { value, ...location } of cells) {
    const report = (category: BidiCategory, severity: PrepressSeverity, summary: LocalizedSummary, autoFixable = false, fontIntegrity?: FontIntegrity) => {
      findings.push({ section: 'bidi', code: category.toUpperCase().replaceAll('-', '_'), category, severity, summary, autoFixable, ...location,
        ...(fontIntegrity && { fontIntegrity }) });
    };
    const controls = bidiControlState(value);
    const canFix = location.rowIndex !== undefined;
    if (controls.unsafe) report('hidden-controls', 'RED', hidden, canFix);
    // Strip invalid controls before recognizing split tokens. Keep canonical isolation,
    // which covers complete tokens but is never part of a diagnostic string.
    const logical = controls.unsafe ? Array.from(value).reduce((state, char) => {
      if (char.search(bidiControls) < 0 || controls.isolated.has(state.offset)) state.text += char;
      state.offset += char.length;
      return state;
    }, { text: '', offset: 0 }).text : value;
    if (hasArabicLetters(logical)) {
      const categories = new Set<TokenCategory>();
      for (const { category, start, end } of verifiedBidiTokens(logical)) {
        if (logical[start - 1] !== '\u2068' || logical[end] !== '\u2069') categories.add(category);
      }
      for (const category of categories) report(category, 'YELLOW', tokenMessages[category], canFix);
    }
    if (suspectBrackets(logical)) report('brackets-quotes', 'YELLOW', brackets);
    const column = columns.get(location.fieldName);
    if (canFix && column?.moneyOrCode && (column.scripts & (column.scripts - 1)) && digitScripts(logical)) {
      report('mixed-digit-scripts', 'YELLOW', mixedDigits);
    }
    if (tashkeel.test(logical)) {
      const integrity = await verifyFont?.(logical) ?? 'unavailable';
      report('tashkeel', integrity === 'unsupported' ? 'RED' : integrity === 'unavailable' ? 'YELLOW' : 'GREEN',
        integrityMessages[integrity], false, integrity);
    }
  }
  return findings;
}
