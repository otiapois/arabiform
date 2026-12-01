import { PDFArray, PDFBool, PDFCheckBox, PDFDict, PDFDocument, PDFDropdown, PDFHexString, PDFName, PDFRadioGroup, PDFRef, PDFStream, PDFString, PDFTextField, type PDFObject } from 'pdf-lib';
import { applyNumeralPolicy } from '../shaping/numerals';
import { tashkeel } from '../prepress/bidi-tokens';
import { maskText, type MaskPolicy } from '../shaping/redaction';
import type { ConditionalFieldEvaluation, RuleApplication } from '../rules/conditional-fields';
import type { TafqeetErrorCode } from '../tafqeet/engine';
import { explicitQuadding, type AlignOverride } from './alignment';
import { installAppearance, widgetTextMatrix, type AppearanceFont } from './appearances';
import type { ColorMode } from './monochrome';
import { applyButton, parseCheckbox, planCheckbox, planRadio } from './buttons';
import { copyBundledFont } from './bundled-fonts';
import { matchChoice, type FieldChoice } from './choice-match';
import { embedCustomFont, loadCustomFont } from './custom-font';
import { preparePrintWidgetCheck } from './exports';
import type { FieldTypographyMap } from './field-typography';
import { createShaper, DEFAULT_MIN_FONT_SIZE, fitText, MAX_FONT_SIZE, MIN_FONT_SIZE, textInputDiagnostic, type FontBytes, type FontKey, type Placement } from './shaping';
import { fieldAttributes, key, number, openTemplate, PdfIntakeError, type TemplateMetadata, type WidgetTarget } from './template';

export type { AlignOverride } from './alignment';
export { createAudit, createFlattenedZip, createMergedPdf, createZip } from './exports';
export { matchChoice } from './choice-match';
export type { FieldChoice } from './choice-match';
export { inspectCustomFont, MAX_CUSTOM_FONT_BYTES } from './custom-font';
export type { AuditRow, Imposition, PdfExportRow, PrintWatermarkOptions } from './exports';
export type { FourUpOptions, ImpositionUnavailableReason } from './imposition-settings';
export type { MergeCoverOptions } from './merge-cover';
export { PdfIntakeError } from './template';
export type { FieldMetadata, PdfIntakeCode, TemplateMetadata, WidgetMetadata } from './template';
export { getWidgetOverlays, type WidgetOverlay } from './widget-overlays';

export type DiagnosticCode = 'too-narrow' | 'too-low' | 'exceeds-maxlen' | 'unsupported-glyph' | 'widget-rotated-unsupported'
  | 'missing-required' | 'unknown-field' | 'no-widget' | 'readonly-field' | 'unsupported-field-mode' | 'unsupported-line-break'
  | 'unsupported-widget' | 'unsupported-bidi' | 'invalid-checkbox-value' | 'unsupported-checkbox-appearance' | 'missing-glyphs'
  | 'invalid-choice' | 'unsupported-radio-appearance' | 'invalid-conditional-rule' | 'hijri-invalid-gregorian-date' | 'payroll-invalid-amount' | TafqeetErrorCode;

export interface FieldDiagnostic {
  field: string;
  code: DiagnosticCode;
  pageNumbers: number[];
  choices?: FieldChoice[];
  ruleIndex?: number;
  widgetIndex?: number;
  requiredFontSizePt?: number;
  maxLengthExcess?: number;
}
export interface RowPreflightResult {
  status: 'pass' | 'flagged';
  diagnostics: FieldDiagnostic[];
  pageNumbers: number[];
  fontSizes: Record<string, number[]>;
  smallestInkFontSizePt?: number;
  inkClearancePt?: number;
  mappedInkOutsidePrint?: true;
  ruleApplied?: RuleApplication[];
  redactedFields?: string[];
  pdfBytes?: Uint8Array;
}

export interface PreflightOptions {
  colorMode?: ColorMode;
  fonts: FontBytes;
  minFontSize?: number;
  preferredFont?: 'auto' | keyof FontBytes;
  customFont?: Uint8Array;
  cjkFallbackFont?: Uint8Array;
  alignOverrides?: Readonly<Record<string, AlignOverride>>;
  fieldTypography?: FieldTypographyMap;
  maskPolicies?: Readonly<Record<string, MaskPolicy>>;
}

export async function inspectTemplate(bytes: Uint8Array | ArrayBuffer): Promise<TemplateMetadata> {
  const { fields, pages } = await openTemplate(bytes);
  return { fields: fields.map(({ meta }) => meta), pages };
}

type OpenTemplate = Awaited<ReturnType<typeof openTemplate>>;
type CheckedRow = Omit<RowPreflightResult, 'pdfBytes'>;
type AppliedRules = Pick<ConditionalFieldEvaluation, 'ruleApplied' | 'diagnostics'>;
type MarkSession = ReturnType<typeof import('./tashkeel-integrity').prepareTashkeelSession>;

function layoutOptions({ fonts, minFontSize = DEFAULT_MIN_FONT_SIZE, preferredFont = 'auto', customFont, cjkFallbackFont, alignOverrides = {}, fieldTypography = {}, maskPolicies = {} }: PreflightOptions) {
  if (!Number.isFinite(minFontSize) || minFontSize < MIN_FONT_SIZE || minFontSize > MAX_FONT_SIZE) throw new Error('invalid-min-font-size');
  const custom = customFont && loadCustomFont(customFont);
  const fallback = !custom && cjkFallbackFont ? loadCustomFont(cjkFallbackFont) : undefined;
  return { fonts, minFontSize, preferredFont, custom, fallback, alignOverrides, fieldTypography, maskPolicies };
}

function needsMarkShaping(template: OpenTemplate, values: Record<string, string>) {
  return Object.values(values).some((value) => tashkeel.test(value)) || template.fields.some(({ meta }) =>
    Object.hasOwn(values, meta.name) && meta.choices?.some(({ label }) => tashkeel.test(label)));
}

async function prepareMarkedLayout(layout: ReturnType<typeof layoutOptions>) {
  const { prepareTashkeelEngine, prepareTashkeelSession, embedTashkeelFont } = await import('./tashkeel-integrity');
  const engine = await prepareTashkeelEngine(layout.fonts, layout.custom);
  return { session: () => prepareTashkeelSession(engine, layout.custom), embedTashkeelFont };
}

function planRow(
  { fields, pages }: OpenTemplate, valuesByField: Record<string, string>,
  { fonts, minFontSize, preferredFont, custom, fallback, alignOverrides, fieldTypography, maskPolicies }: ReturnType<typeof layoutOptions>,
  conditional?: AppliedRules, marks?: MarkSession,
) {
  let shaper: ReturnType<typeof createShaper> | undefined;
  const knownFields = new Set(fields.map(({ meta }) => meta.name));
  const blockedFields = conditional?.diagnostics.length ? new Set(conditional.diagnostics.map(({ field }) => field)) : undefined;
  const diagnostics: FieldDiagnostic[] = [
    ...(conditional?.diagnostics ?? []),
    ...Object.keys(valuesByField).filter((field) => !knownFields.has(field) && !blockedFields?.has(field))
      .map((field) => ({ field, code: 'unknown-field' as const, pageNumbers: [] })),
  ];
  const plans: {
    field: PDFTextField | PDFDropdown;
    canonicalValue: PDFString | PDFHexString;
    choiceIndex?: number;
    quadding?: number;
    discardOriginal: boolean;
    placed: { widget: WidgetTarget; placement: Placement }[];
  }[] = [];
  const buttonPlans: { canonical: PDFDict; widgets: WidgetTarget[]; state: PDFName; selectedIndex?: number }[] = [];
  const sizes: [string, number[]][] = [];
  const redactedFields: string[] = [];
  const fontKeys = new Set<FontKey>();
  const customGlyphIds = new Set<number>();
  let smallestInkFontSizePt = Infinity;
  let inkClearancePt = Infinity;
  let mappedInkOutsidePrint = false;

  for (const { field, widgets, meta, alignment, completeWidgetList, pageNumbers, dropdownOptions } of fields) {
    const { name } = meta;
    if (blockedFields?.has(name)) continue;
    const mapped = Object.hasOwn(valuesByField, name);
    let value = mapped ? valuesByField[name]! : meta.value;
    const canonical = field.acroField.dict;
    const flag = (issue: Omit<FieldDiagnostic, 'field' | 'pageNumbers'>) => {
      const widgetPage = issue.widgetIndex === undefined ? undefined : widgets[issue.widgetIndex]!.meta.pageIndex;
      diagnostics.push({ field: name, ...issue, pageNumbers: widgetPage === undefined ? pageNumbers : widgetPage < 0 ? [] : [widgetPage + 1] });
    };
    if (mapped && meta.readOnly) {
      flag({ code: 'readonly-field' });
      continue;
    }
    if (field instanceof PDFCheckBox && mapped) {
      const checked = parseCheckbox(value);
      if (checked === undefined) flag({ code: 'invalid-checkbox-value' });
      else if (!completeWidgetList) flag({ code: 'unsupported-checkbox-appearance' });
      else if (!pageNumbers.length) flag({ code: 'no-widget' });
      else {
        const { problems, state } = planCheckbox(canonical, widgets, checked);
        if (problems.length) {
          for (const widgetIndex of problems) flag({ widgetIndex, code: 'unsupported-checkbox-appearance' });
        } else buttonPlans.push({ canonical, widgets, state: state! });
      }
      continue;
    }
    if (field instanceof PDFTextField && meta.required && !value.trim()) {
      flag({ code: 'missing-required' });
      continue;
    }
    if (!mapped) continue;
    const typography = field instanceof PDFTextField && Object.hasOwn(fieldTypography, name) ? fieldTypography[name] : undefined;
    if (field instanceof PDFRadioGroup) {
      if (!completeWidgetList) {
        flag({ code: 'unsupported-radio-appearance' });
        continue;
      }
      if (!pageNumbers.length) {
        flag({ code: 'no-widget' });
        continue;
      }
      const { states, problems, consistent } = planRadio(canonical, widgets);
      if (!consistent) flag({ code: 'unsupported-radio-appearance' });
      for (const widgetIndex of problems) flag({ code: 'unsupported-radio-appearance', widgetIndex });
      if (!consistent || problems.length) continue;
      const choices = meta.choices!;
      const selectedIndex = matchChoice(choices, value);
      if (!choices.length) flag({ code: 'unsupported-radio-appearance' });
      else if (selectedIndex === undefined) flag({ code: 'invalid-choice', choices });
      else buttonPlans.push({ canonical, widgets, state: states[selectedIndex]!, selectedIndex });
      continue;
    }
    let canonicalValue: PDFString | PDFHexString;
    let choiceIndex: number | undefined;
    const policy = Object.hasOwn(maskPolicies, name) ? maskPolicies[name] : undefined;
    const review = field instanceof PDFTextField && policy !== undefined && policy !== 'none';
    const discardOriginal = review || (field instanceof PDFTextField && value === '');
    const redacted = review && value.length > 0;
    if (field instanceof PDFDropdown) {
      if (field.isMultiselect() || !dropdownOptions?.length) {
        flag({ code: 'unsupported-field-mode' });
        continue;
      }
      const choices = meta.choices!;
      const index = matchChoice(choices, value);
      if (index === undefined) {
        flag({ code: 'invalid-choice', choices });
        continue;
      }
      const selected = dropdownOptions[index]!;
      value = selected.label;
      canonicalValue = selected.exportString;
      // Keep the index in sync if the template uses it or two labels share an export value.
      if (canonical.has(key('I')) || widgets.some(({ widget }) => widget.dict.has(key('I')))
        || choices.some((choice, ordinal) => ordinal !== index && choice.value === selected.value)) choiceIndex = index;
    } else if (field instanceof PDFTextField) {
      if (review) value = maskText(value, policy);
      value = applyNumeralPolicy(value, typography?.numeralPolicy);
      const excess = meta.maxLength === undefined ? 0 : Array.from(value).length - meta.maxLength;
      // A shared parent value can belong to another field that must remain intact.
      const parent = discardOriginal ? canonical.lookupMaybe(key('Parent'), PDFDict) : undefined;
      const inheritedValue = parent && ['V', 'DV', 'RV'].some((attribute) => fieldAttributes(parent, attribute) !== undefined);
      const unsupportedMode = !meta.supportsTextCapacity || inheritedValue;
      if (excess > 0) flag({ code: 'exceeds-maxlen', maxLengthExcess: excess });
      if (unsupportedMode) flag({ code: 'unsupported-field-mode' });
      if (excess > 0 || unsupportedMode) continue;
      canonicalValue = PDFHexString.fromText(value);
    } else continue;
    const reason = textInputDiagnostic(value) ?? (!completeWidgetList ? 'unsupported-widget' : !pageNumbers.length ? 'no-widget' : undefined);
    if (reason) {
      flag({ code: reason });
      continue;
    }

    const alignOverride = field instanceof PDFTextField && Object.hasOwn(alignOverrides, name) ? alignOverrides[name] : undefined;
    const quadding = alignOverride && alignOverride !== 'auto' ? explicitQuadding[alignOverride] : undefined;
    const placed: { widget: WidgetTarget; placement: Placement }[] = [];
    for (const [widgetIndex, widget] of widgets.entries()) {
      const { rotation, defaultFontSize, usable, width, height, pageIndex } = widget.meta;
      let { innerWidth, innerHeight } = widget.meta;
      let { padding } = widget;
      if (usable && typography?.paddingPt !== undefined) {
        padding = widget.border + typography.paddingPt / pages[pageIndex]!.userUnit;
        const quarterTurn = rotation % 180 !== 0;
        innerWidth = Math.max(0, (quarterTurn ? height : width) - 2 * padding);
        innerHeight = Math.max(0, (quarterTurn ? width : height) - 2 * padding);
      }
      let placement;
      try {
        placement = !usable || !Number.isFinite(padding) ? { code: 'unsupported-widget' as const }
          : rotation % 90 !== 0 ? { code: 'widget-rotated-unsupported' as const }
          : fitText(shaper ??= createShaper(fonts, preferredFont, custom?.face, undefined, marks?.layout, fallback?.face), value, meta.multiline, {
            innerWidth: innerWidth!, innerHeight: innerHeight!,
            padding, alignment, alignOverride, min: minFontSize, max: defaultFontSize, lineHeightScale: typography?.lineHeightScale,
          });
      } catch (cause) {
        if (custom || fallback) throw new Error('invalid-custom-font', { cause });
        throw cause;
      }
      if ('code' in placement) flag({ widgetIndex, ...placement });
      else placed.push({ widget, placement });
    }
    if (placed.length !== widgets.length) continue;
    sizes.push([name, placed.map(({ placement }) => placement.size)]);
    for (const { widget, placement: { size, lines } } of placed) {
      const { x, y, width, height, rotation, pageIndex } = widget.meta;
      const quarterTurn = rotation % 180 !== 0;
      const outerWidth = quarterTurn ? height : width;
      const outerHeight = quarterTurn ? width : height;
      const { userUnit, printBounds: [pageLeft, pageBottom, pageRight, pageTop] } = pages[pageIndex]!;
      const widgetWithinPrint = x >= pageLeft && y >= pageBottom && x + width <= pageRight && y + height <= pageTop;
      for (const { line, origin, baseline } of lines) {
        if (line.painted) {
          const [left, right] = line.inkX;
          const inkLeft = origin + left * size;
          const inkRight = origin + right * size;
          const inkBottom = baseline + line.bounds.minY * size;
          const inkTop = baseline + line.bounds.maxY * size;
          const clearance = Math.min(inkLeft, outerWidth - inkRight, inkBottom, outerHeight - inkTop);
          if (!widgetWithinPrint && !mappedInkOutsidePrint) {
            const [a, b, c, d, e, f] = widgetTextMatrix(rotation, width, height);
            for (const localX of [inkLeft, inkRight]) for (const localY of [inkBottom, inkTop]) {
              const pageX = x + a * localX + c * localY + e;
              const pageY = y + b * localX + d * localY + f;
              if (pageX < pageLeft || pageX > pageRight || pageY < pageBottom || pageY > pageTop) mappedInkOutsidePrint = true;
            }
          }
          smallestInkFontSizePt = Math.min(smallestInkFontSizePt, size * userUnit);
          inkClearancePt = Math.min(inkClearancePt, clearance * userUnit);
        }
        for (const glyph of line.glyphs) {
          fontKeys.add(glyph.font);
          if (glyph.font === 'custom') customGlyphIds.add(glyph.id);
        }
      }
    }
    if (redacted) redactedFields.push(name);
    plans.push({ field, canonicalValue, choiceIndex, quadding, placed, discardOriginal });
  }

  const fontSizes = Object.fromEntries(sizes);
  const pageNumbers = [...new Set(diagnostics.flatMap((issue) => issue.pageNumbers))].sort((first, second) => first - second);
  const result: CheckedRow = { status: diagnostics.length ? 'flagged' : 'pass', diagnostics, pageNumbers, fontSizes,
    ...(conditional && { ruleApplied: conditional.ruleApplied }),
    ...(!diagnostics.length && redactedFields.length > 0 && { redactedFields }),
    ...(mappedInkOutsidePrint && { mappedInkOutsidePrint: true }),
  };
  if (result.status === 'pass' && Number.isFinite(smallestInkFontSizePt) && Number.isFinite(inkClearancePt)) {
    result.smallestInkFontSizePt = smallestInkFontSizePt;
    result.inkClearancePt = inkClearancePt;
  }
  return { result, plans, buttonPlans, fontKeys, customGlyphIds };
}

function removeUnreferencedObjects(doc: PDFDocument) {
  const { context } = doc;
  const seen = new Set<PDFObject>();
  const pending: (PDFObject | undefined)[] = Object.values(context.trailerInfo);
  while (pending.length) {
    const object = pending.pop();
    if (!object || seen.has(object)) continue;
    seen.add(object);
    if (object instanceof PDFRef) pending.push(context.lookup(object));
    else if (object instanceof PDFArray) for (const value of object.asArray()) pending.push(value);
    else if (object instanceof PDFDict) for (const [, value] of object.entries()) pending.push(value);
    else if (object instanceof PDFStream) pending.push(object.dict);
  }
  // pdf-lib serializes all registered objects, including replaced appearances.
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!seen.has(ref)) context.delete(ref);
  }
}

export async function prepareRowPreflight(bytes: Uint8Array | ArrayBuffer, options: PreflightOptions) {
  return (await prepareTemplatePreflight(bytes, options)).check;
}

export async function prepareTemplatePreflight(bytes: Uint8Array | ArrayBuffer, options: PreflightOptions) {
  const template = await openTemplate(bytes);
  const layout = layoutOptions(options);
  let markedLayout: ReturnType<typeof prepareMarkedLayout> | undefined;
  const check = async (valuesByField: Record<string, string>, conditional?: AppliedRules,
    maskPolicies?: PreflightOptions['maskPolicies']): Promise<CheckedRow> => {
    const marked = layout.custom && needsMarkShaping(template, valuesByField) ? await (markedLayout ??= prepareMarkedLayout(layout)) : undefined;
    const marks = marked?.session();
    const { result, customGlyphIds } = planRow(template, valuesByField, maskPolicies ? { ...layout, maskPolicies } : layout, conditional, marks);
    if (result.status === 'pass' && customGlyphIds.size) {
      // The custom subset encoder reads parts of untrusted fonts lazily, after layout.
      // Exercise that exact encoder with a scratch document and no row PDF serialization.
      const extraFont = layout.custom ?? layout.fallback!;
      try {
        const scratch = await PDFDocument.create();
        if (marks && layout.custom) await marked!.embedTashkeelFont(scratch, layout.custom, 'ArabiFormCustomPreflight', customGlyphIds, marks);
        else await embedCustomFont(scratch, extraFont, 'ArabiFormCustomPreflight', customGlyphIds, Boolean(layout.fallback));
      } catch (cause) {
        throw new Error('invalid-custom-font', { cause });
      }
    }
    return result;
  };
  const { context } = template.doc;
  const info = context.lookup(context.trailerInfo.Info);
  const subject = info instanceof PDFDict ? info.lookup(PDFName.Subject) : undefined;
  return { check, fields: template.fields.map(({ meta }) => meta),
    subject: subject instanceof PDFString || subject instanceof PDFHexString ? subject.decodeText() : undefined };
}

export async function preparePacketFormPreflight(bytes: Uint8Array | ArrayBuffer, options: Pick<PreflightOptions, 'fonts'>) {
  const template = await openTemplate(bytes);
  const layout = layoutOptions(options);
  let checkPrint: ReturnType<typeof preparePrintWidgetCheck>;
  try {
    checkPrint = preparePrintWidgetCheck(template.doc);
  } catch (cause) {
    throw new PdfIntakeError('invalid-pdf', cause);
  }
  return {
    fields: template.fields.map(({ meta }) => meta),
    pageCount: template.pages.length,
    check(values: Record<string, string>) {
      const { result, plans, buttonPlans } = planRow(template, values, layout);
      const textWidgets = new Set(plans.flatMap(({ placed }) => placed.map(({ widget }) => widget.widget.dict)));
      const states = new Map(buttonPlans.flatMap(({ widgets, selectedIndex, state }) => widgets.map(({ widget }, index) =>
        [widget.dict, selectedIndex === undefined || index === selectedIndex ? state : key('Off')] as const)));
      return { diagnostics: result.diagnostics, printProblems: checkPrint(textWidgets, states) };
    },
  };
}

export async function preflightRow(
  bytes: Uint8Array | ArrayBuffer, valuesByField: Record<string, string>, options: PreflightOptions,
): Promise<RowPreflightResult> {
  const template = await openTemplate(bytes);
  const layout = layoutOptions(options);
  const marked = layout.custom && needsMarkShaping(template, valuesByField) ? await prepareMarkedLayout(layout) : undefined;
  const marks = marked?.session();
  const { result, plans, buttonPlans, fontKeys, customGlyphIds } = planRow(template, valuesByField, layout, undefined, marks);
  if (result.status === 'flagged') return result;
  if (!plans.length && !buttonPlans.length) {
    return { ...result, pdfBytes: bytes instanceof Uint8Array ? Uint8Array.from(bytes) : new Uint8Array(bytes.slice(0)) };
  }
  const { doc, rawForm } = template;
  const { custom, fallback, fonts } = layout;

  const embedded: Partial<Record<FontKey, AppearanceFont>> = {};
  const globalResources = rawForm.lookupMaybe(key('DR'), PDFDict)?.clone(doc.context) ?? doc.context.obj({});
  const globalFonts = globalResources.lookupMaybe(key('Font'), PDFDict)?.clone(doc.context) ?? doc.context.obj({});
  for (const family of fontKeys) {
    // Keep original glyph IDs. PDF appearance streams use fontkit's shaped CID sequence and offsets.
    const prefix = family === 'custom' ? 'ArabiFormCustom' : family === 'arabic' ? 'ArabiFormNaskh' : 'ArabiFormSans';
    let name = doc.context.addRandomSuffix(prefix, 8);
    while (globalFonts.has(key(name))) name = doc.context.addRandomSuffix(prefix, 8);
    if (family === 'custom') {
      const extraFont = custom ?? fallback!;
      try {
        embedded[family] = marks && custom ? (await marked!.embedTashkeelFont(doc, custom, name, customGlyphIds, marks)).font
          // The packaged CJK fallback is already a subset. Re-subsetting it can corrupt glyf outlines.
          : await embedCustomFont(doc, extraFont, name, customGlyphIds, Boolean(fallback));
      } catch (cause) {
        throw new Error('invalid-custom-font', { cause });
      }
    } else {
      embedded[family] = { name, ref: await copyBundledFont(doc, fonts, family, prefix) };
    }
    globalFonts.set(key(name), embedded[family].ref);
  }
  if (fontKeys.size) {
    globalResources.set(key('Font'), globalFonts);
    rawForm.set(key('DR'), globalResources);
  }
  rawForm.set(key('NeedAppearances'), PDFBool.False);
  for (const { canonical, widgets, state, selectedIndex } of buttonPlans) applyButton(canonical, widgets, state, selectedIndex);
  for (const { field, canonicalValue, choiceIndex, quadding, placed, discardOriginal } of plans) {
    const canonical = field.acroField.dict;
    canonical.set(key('V'), canonicalValue);
    if (discardOriginal) {
      canonical.delete(key('DV'));
      canonical.delete(key('RV'));
    }
    if (quadding !== undefined) canonical.set(key('Q'), number(quadding));
    const choiceIndices = choiceIndex === undefined ? undefined : doc.context.obj([choiceIndex]);
    if (choiceIndices) canonical.set(key('I'), choiceIndices);
    for (const { widget, placement } of placed) {
      const dict = widget.widget.dict;
      if (discardOriginal) {
        dict.delete(key('DV'));
        dict.delete(key('RV'));
        dict.delete(key('AP'));
      }
      if (dict !== canonical && dict.has(key('V'))) dict.set(key('V'), canonicalValue);
      if (quadding !== undefined && dict !== canonical && dict.has(key('Q'))) dict.set(key('Q'), number(quadding));
      if (choiceIndices && dict !== canonical && dict.has(key('I'))) dict.set(key('I'), choiceIndices);
      const mainGlyph = placement.lines.find(({ line }) => line.painted)?.line.glyphs[0];
      const mainFont = mainGlyph && embedded[mainGlyph.font];
      if (mainFont) widget.widget.setDefaultAppearance(`/${mainFont.name} ${placement.size} Tf 0 g`);
      installAppearance(doc, widget, placement, embedded, options.colorMode);
    }
    const first = placed[0];
    const mainGlyph = first?.placement.lines.find(({ line }) => line.painted)?.line.glyphs[0];
    const mainFont = mainGlyph && embedded[mainGlyph.font];
    if (first && mainFont) field.acroField.setDefaultAppearance(`/${mainFont.name} ${first.placement.size} Tf 0 g`);
  }
  if (plans.some(({ discardOriginal }) => discardOriginal)) removeUnreferencedObjects(doc);
  return { ...result, pdfBytes: await doc.save({ updateFieldAppearances: false }) };
}
