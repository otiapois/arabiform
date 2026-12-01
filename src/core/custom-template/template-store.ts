export const CUSTOM_TEMPLATE_LIMITS = {
  templates: 24,
  fields: 64,
  boxes: 64,
  pdfBytes: 1_500_000,
  templateBytes: 2_100_000,
  storeBytes: 2_300_000,
  name: 120,
  label: 160,
  key: 160,
} as const;

export type CustomTemplateId = `custom:${string}`;
export type CustomTemplateStampMode = 'hidden' | 'blank-slot';

export interface CustomTemplateField {
  readonly key: string;
  readonly label: string;
  readonly required?: boolean;
  readonly kind?: 'text' | 'number' | 'date';
}

export interface CustomTemplateBox {
  readonly label: string;
  readonly kind: 'text' | 'amount' | 'date' | 'stamp';
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const BLANK_SECTION_FIELDS = {
  header: 'companyName',
  party: 'clientOrEmployee',
  items: 'itemDescription',
  totals: 'unitPrice',
  stamp: 'signerRight',
} as const;

export type CustomTemplateSections = Readonly<Record<keyof typeof BLANK_SECTION_FIELDS, boolean>>;

interface CustomTemplateHeader {
  readonly schemaVersion: 1;
  readonly id: CustomTemplateId;
  readonly name: string;
  readonly docLang: 'ar' | 'en' | 'zh';
  readonly direction: 'rtl' | 'ltr';
  readonly stampMode?: CustomTemplateStampMode;
}

export type CustomTemplateRecord = CustomTemplateHeader & (
  { readonly kind: 'blank'; readonly sections: CustomTemplateSections; readonly fields: readonly CustomTemplateField[] } |
  { readonly kind: 'acroform'; readonly pdfBase64: string; readonly fields: readonly CustomTemplateField[] } |
  { readonly kind: 'flat'; readonly pdfBase64: string; readonly boxes: readonly CustomTemplateBox[] }
);

export class CustomTemplateError extends Error {
  constructor(readonly code: 'invalid-template' | 'limit-exceeded') {
    super(code);
    this.name = 'CustomTemplateError';
  }
}

const limits = CUSTOM_TEMPLATE_LIMITS;
const encoder = new TextEncoder();
const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype']);
const headerKeys = ['schemaVersion', 'id', 'name', 'docLang', 'direction', 'stampMode', 'kind'];
const base64Digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function invalid(): never {
  throw new CustomTemplateError('invalid-template');
}

function assertSize(size: number, max: number) {
  if (size > max) throw new CustomTemplateError('limit-exceeded');
}

function boundedText(value: unknown, max: number): string {
  if (typeof value !== 'string') invalid();
  assertSize(value.length, max);
  if (!value.trim() || /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value)) invalid();
  return value;
}

function strictObject(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) invalid();
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) invalid();
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || forbiddenKeys.has(key) || !keys.includes(key)) invalid();
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    if (!descriptor?.enumerable || !('value' in descriptor) || descriptor.value === undefined) invalid();
    result[key] = descriptor.value;
  }
  return result;
}

function strictArray(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) invalid();
  assertSize(value.length, max);
  if (Reflect.ownKeys(value).length !== value.length + 1) invalid();
  return Array.from({ length: value.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, index);
    if (!descriptor?.enumerable || !('value' in descriptor)) invalid();
    return descriptor.value;
  });
}

function validateFields(value: unknown): CustomTemplateField[] {
  const fields = strictArray(value, limits.fields).map((entry): CustomTemplateField => {
    const { key, label, required, kind } = strictObject(entry, ['key', 'label', 'required', 'kind']);
    const name = boundedText(key, limits.key);
    if (forbiddenKeys.has(name) || (required !== undefined && typeof required !== 'boolean') ||
        (kind !== undefined && kind !== 'text' && kind !== 'number' && kind !== 'date')) invalid();
    return {
      key: name, label: boundedText(label, limits.label),
      ...(required !== undefined && { required }), ...(kind !== undefined && { kind }),
    };
  });
  if (!fields.length || new Set(fields.map(({ key }) => key)).size !== fields.length) invalid();
  return fields;
}

function fraction(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) invalid();
  return value === 0 ? 0 : value;
}

function validateBoxes(value: unknown): CustomTemplateBox[] {
  const boxes = strictArray(value, limits.boxes).map((entry): CustomTemplateBox => {
    const { label, kind, x, y, w, h } = strictObject(entry, ['label', 'kind', 'x', 'y', 'w', 'h']);
    if (kind !== 'text' && kind !== 'amount' && kind !== 'date' && kind !== 'stamp') invalid();
    const rect = { x: fraction(x), y: fraction(y), w: fraction(w), h: fraction(h) };
    const right = rect.x + rect.w;
    const bottom = rect.y + rect.h;
    if (right <= rect.x || bottom <= rect.y || right > 1 || bottom > 1) invalid();
    return { label: boundedText(label, limits.label), kind, ...rect };
  });
  const stampCount = boxes.filter(({ kind }) => kind === 'stamp').length;
  if (stampCount > 1 || boxes.length === stampCount) invalid();
  return boxes;
}

function validatePdfBase64(value: unknown): string {
  if (typeof value !== 'string') invalid();
  assertSize(value.length, Math.ceil(limits.pdfBytes / 3) * 4);
  if (value.length < 8 || value.length % 4) invalid();
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  const digits = value.slice(0, value.length - padding);
  if (/[^A-Za-z0-9+/]/u.test(digits) || (padding && base64Digits.indexOf(digits.at(-1)!) % (padding === 2 ? 16 : 4))) invalid();
  assertSize(value.length / 4 * 3 - padding, limits.pdfBytes);
  if (!atob(value.slice(0, 8)).startsWith('%PDF-')) invalid();
  return value;
}

export function encodeCustomTemplatePdf(bytes: Uint8Array): string {
  assertSize(bytes.byteLength, limits.pdfBytes);
  const chunks: string[] = [];
  for (let start = 0; start < bytes.length; start += 0x6000) {
    chunks.push(String.fromCharCode(...bytes.subarray(start, start + 0x6000)));
  }
  return validatePdfBase64(btoa(chunks.join('')));
}

export function decodeCustomTemplatePdf(pdfBase64: string): Uint8Array {
  return Uint8Array.from(atob(validatePdfBase64(pdfBase64)), (character) => character.charCodeAt(0));
}

export function validateCustomTemplate(value: unknown): CustomTemplateRecord {
  // Treat each level as a closed schema before reading its values, including the kind tag.
  const data = strictObject(value, [...headerKeys, 'sections', 'fields', 'pdfBase64', 'boxes']);
  const { schemaVersion, id, name, docLang, direction, stampMode, kind } = data;
  if (schemaVersion !== 1 || typeof id !== 'string' || id.length > limits.key ||
      !/^custom:[A-Za-z0-9_-]+$/u.test(id) || /\s/u.test(id) ||
      (docLang !== 'ar' && docLang !== 'en' && docLang !== 'zh') || (direction !== 'rtl' && direction !== 'ltr') ||
      (stampMode !== undefined && stampMode !== 'hidden' && stampMode !== 'blank-slot')) invalid();
  const header: CustomTemplateHeader = {
    schemaVersion, id: id as CustomTemplateId, name: boundedText(name, limits.name), docLang, direction,
    ...(stampMode !== undefined && { stampMode }),
  };

  if (kind === 'blank') {
    if (Object.hasOwn(data, 'pdfBase64') || Object.hasOwn(data, 'boxes')) invalid();
    const sections = strictObject(data.sections, Object.keys(BLANK_SECTION_FIELDS));
    const keys = Object.entries(BLANK_SECTION_FIELDS).flatMap(([section, field]) => {
      if (typeof sections[section] !== 'boolean') invalid();
      return sections[section] ? [field] : [];
    });
    const fields = validateFields(data.fields);
    if (fields.length !== keys.length || fields.some(({ key }) => !keys.some((sectionKey) => sectionKey === key))) invalid();
    return { ...header, kind, sections: { ...sections } as CustomTemplateSections, fields };
  }

  if (Object.hasOwn(data, 'sections')) invalid();
  if (kind === 'acroform') {
    if (Object.hasOwn(data, 'boxes')) invalid();
    return { ...header, kind, pdfBase64: validatePdfBase64(data.pdfBase64), fields: validateFields(data.fields) };
  }
  if (kind === 'flat') {
    if (Object.hasOwn(data, 'fields')) invalid();
    return { ...header, kind, pdfBase64: validatePdfBase64(data.pdfBase64), boxes: validateBoxes(data.boxes) };
  }
  return invalid();
}

function checkPayload(json: string, max: number) {
  assertSize(json.length, max);
  assertSize(encoder.encode(json).byteLength, max);
}

function parseJson(json: string, max: number): unknown {
  if (typeof json !== 'string') invalid();
  checkPayload(json, max);
  try {
    return JSON.parse(json);
  } catch {
    return invalid();
  }
}

function stringify(value: unknown, max: number): string {
  const json = JSON.stringify(value);
  checkPayload(json, max);
  return json;
}

export function parseCustomTemplate(json: string): CustomTemplateRecord {
  return validateCustomTemplate(parseJson(json, limits.templateBytes));
}

export function serializeCustomTemplate(record: CustomTemplateRecord): string {
  return stringify(validateCustomTemplate(record), limits.templateBytes);
}

function validateTemplates(value: unknown): CustomTemplateRecord[] {
  const records = strictArray(value, limits.templates).map(validateCustomTemplate);
  if (new Set(records.map(({ id }) => id)).size !== records.length) invalid();
  return records;
}

export function parseCustomTemplateStore(json: string): CustomTemplateRecord[] {
  const { schemaVersion, templates } = strictObject(parseJson(json, limits.storeBytes), ['schemaVersion', 'templates']);
  if (schemaVersion !== 1) invalid();
  return validateTemplates(templates);
}

export function serializeCustomTemplateStore(templates: readonly CustomTemplateRecord[]): string {
  const records = validateTemplates(templates);
  const prefix = '{"schemaVersion":1,"templates":[';
  const suffix = ']}';
  let total = prefix.length + suffix.length + Math.max(0, records.length - 1);
  const entries = records.map((record) => {
    const json = JSON.stringify(record);
    const bytes = encoder.encode(json).byteLength;
    assertSize(bytes, limits.templateBytes);
    total += bytes;
    assertSize(total, limits.storeBytes);
    return json;
  });
  return prefix + entries.join(',') + suffix;
}
