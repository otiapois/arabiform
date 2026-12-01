import { degrees, PDFDocument } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import {
  CUSTOM_TEMPLATE_LIMITS, encodeCustomTemplatePdf, parseCustomTemplate, parseCustomTemplateStore,
  serializeCustomTemplate, serializeCustomTemplateStore, type CustomTemplateRecord,
} from '../../src/core/custom-template/template-store';
import { authorFlatPdf } from '../../src/core/designer/author';
import {
  createCustomTemplateLibrary, CUSTOM_TEMPLATE_STORAGE_KEY, CustomTemplateDuplicateError, materializeCustomTemplate,
} from '../../src/web/p2/custom-template-library';

const blank = {
  schemaVersion: 1, id: 'custom:blank', name: 'نموذج عرض السعر', docLang: 'ar', direction: 'ltr',
  kind: 'blank', stampMode: 'hidden',
  sections: { header: false, party: true, items: false, totals: false, stamp: false },
  fields: [{ key: 'clientOrEmployee', label: 'اسم المستفيد', required: true }],
} as const satisfies CustomTemplateRecord;

async function flatSource() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([400, 600]);
  page.setCropBox(10, 20, 300, 500);
  page.setRotation(degrees(90));
  return pdf.save();
}

function fakeStorage(raw: string | null = null) {
  return {
    getItem: vi.fn(() => raw),
    setItem: vi.fn((key: string, json: string) => {
      expect(key).toBe(CUSTOM_TEMPLATE_STORAGE_KEY);
      raw = json;
    }),
  };
}

describe('v1 portable custom templates', () => {
  it('restores source bytes for a real AcroForm and keeps its original values out of input defaults', async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595.28, 841.89]);
    const field = pdf.getForm().createTextField('EmployeeId');
    field.addToPage(page, { x: 70, y: 700, width: 200, height: 20 });
    field.setText('00007');
    const bytes = await pdf.save();
    const record = {
      schemaVersion: 1, id: 'custom:acroform', name: '工资单样式', kind: 'acroform', docLang: 'zh', direction: 'rtl',
      pdfBase64: encodeCustomTemplatePdf(bytes), fields: [{ key: 'EmployeeId', label: '工号' }],
    } as const satisfies CustomTemplateRecord;

    const portable = serializeCustomTemplate(record);
    expect(parseCustomTemplate(portable)).toEqual(record);
    const restored = await materializeCustomTemplate(parseCustomTemplate(portable));
    expect(restored).toMatchObject({ docLang: 'zh', direction: 'rtl', defaultStamp: 'hidden' });
    expect(restored.defaults).toEqual({});
    expect(restored.pdfBytes).toEqual(bytes);
    expect((await PDFDocument.load(restored.pdfBytes!)).getForm().getTextField('EmployeeId').getText()).toBe('00007');
    expect(JSON.parse(portable)).not.toHaveProperty('defaults');
  });

  it('recreates amount and date fields from normalized boxes on the original rotated and cropped page', async () => {
    const bytes = await flatSource();
    const flat = {
      schemaVersion: 1, id: 'custom:flat', name: 'كشف', kind: 'flat', docLang: 'ar', direction: 'rtl',
      stampMode: 'hidden', pdfBase64: encodeCustomTemplatePdf(bytes),
      boxes: [
        { label: 'المبلغ', kind: 'amount', x: 0.1, y: 0.2, w: 0.3, h: 0.1 },
        { label: 'التاريخ', kind: 'date', x: 0.2, y: 0.4, w: 0.25, h: 0.1 },
      ],
    } as const satisfies CustomTemplateRecord;

    const restored = await materializeCustomTemplate(parseCustomTemplate(serializeCustomTemplate(flat)));
    expect(restored.fields.map(({ key, kind }) => [key, kind])).toEqual([['Field_1', 'number'], ['Field_2', 'date']]);
    expect(restored.draftSpecs?.[0]).toEqual({
      name: 'Field_1', kind: 'text', alignment: 'rtl', pageIndex: 0, rectPdf: [70, 70, 30, 150],
    });
    const authored = await PDFDocument.load(await authorFlatPdf(restored.pdfBytes!, restored.draftSpecs!));
    const widget = authored.getForm().getTextField('Field_1').acroField.getWidgets()[0]!;
    expect(widget.getRectangle()).toEqual({ x: 70, y: 70, width: 30, height: 150 });
  });

  it('restores an authored empty stamp slot separately from fillable fields', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([400, 600]);
    const record = {
      schemaVersion: 1, id: 'custom:stamp', name: 'Approval form', kind: 'flat', docLang: 'en', direction: 'ltr',
      stampMode: 'blank-slot', pdfBase64: encodeCustomTemplatePdf(await pdf.save()),
      boxes: [
        { label: 'Approval', kind: 'stamp', x: 0.7, y: 0.65, w: 0.1, h: 0.1 },
        { label: 'Name', kind: 'text', x: 0.1, y: 0.2, w: 0.3, h: 0.1 },
      ],
    } as const satisfies CustomTemplateRecord;
    const restored = await materializeCustomTemplate(parseCustomTemplate(serializeCustomTemplate(record)));
    expect(restored.defaultStamp).toBe('blank-slot');
    expect(restored.stampAnchor).toEqual({ pageIndex: 0, x: 300, y: 180 });
    expect(restored.fields).toEqual([{ key: 'Field_1', label: 'Name', kind: 'text', required: true }]);
    expect(() => parseCustomTemplate(JSON.stringify({ ...record, stampMode: 'image' }))).toThrow('invalid-template');
  });

  it('fails closed on malformed or excess data before any record can enter the library', () => {
    const polluted = JSON.stringify(blank).replace('"required":true', '"required":true,"__proto__":{"polluted":true}');
    expect(() => parseCustomTemplate(polluted)).toThrow('invalid-template');
    expect(Object.prototype).not.toHaveProperty('polluted');
    expect(() => parseCustomTemplate(JSON.stringify({ ...blank, roster: [['private entry']] }))).toThrow('invalid-template');
    expect(() => parseCustomTemplate(' '.repeat(CUSTOM_TEMPLATE_LIMITS.templateBytes + 1))).toThrow('limit-exceeded');
    expect(() => serializeCustomTemplateStore(Array.from({ length: CUSTOM_TEMPLATE_LIMITS.templates + 1 }, (_, index) => ({
      ...blank, id: `custom:${index}`,
    })))).toThrow('limit-exceeded');
    expect(() => parseCustomTemplateStore(JSON.stringify({ schemaVersion: 1, templates: [blank, blank] }))).toThrow('invalid-template');
  });
});

describe('browser custom template library', () => {
  it('saves, lists, reloads and deletes without exposing mutable internal state', async () => {
    const storage = fakeStorage();
    const library = createCustomTemplateLibrary(() => storage);
    const { templates } = library.save(blank);
    (templates[0] as { name: string }).name = 'Changed outside the library';
    expect(library.list()).toEqual({ templates: [blank], persistence: 'local' });
    expect(() => library.save({ ...blank, name: 'Overwrite' })).toThrow(CustomTemplateDuplicateError);
    const reopened = createCustomTemplateLibrary(() => storage);
    expect(await reopened.load(blank.id)).toMatchObject({ name: blank.name, direction: 'ltr', defaultStamp: 'hidden' });
    expect(reopened.remove(blank.id)).toEqual({ templates: [], persistence: 'local' });
    expect(library.list().templates).toEqual([]);
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

  it('reports initial storage denial and retains session entry operations', async () => {
    const blockedAccess = vi.fn(() => { throw new DOMException('Denied', 'SecurityError'); });
    const library = createCustomTemplateLibrary(blockedAccess);
    expect(library.list()).toEqual({ templates: [], persistence: 'session', reason: 'unavailable' });
    expect(library.save(blank).templates).toEqual([blank]);
    expect(await library.load(blank.id)).toMatchObject({ name: blank.name });
    expect(library.remove(blank.id).templates).toEqual([]);
    expect(blockedAccess).toHaveBeenCalledTimes(1);
  });

  it('uses session fallback on both failed reads and invalid data while preserving the saved string', () => {
    const invalidRaw = '{"schemaVersion":2,"templates":[]}';
    for (const reason of ['read-failed', 'invalid-data'] as const) {
      const storage = fakeStorage(invalidRaw);
      if (reason === 'read-failed') storage.getItem.mockImplementationOnce(() => { throw new Error('read denied'); });
      const library = createCustomTemplateLibrary(() => storage);
      expect(library.save(blank)).toEqual({ templates: [blank], persistence: 'session', reason });
      expect(library.remove(blank.id)).toEqual({ templates: [], persistence: 'session', reason });
      expect(storage.getItem()).toBe(invalidRaw);
      expect(storage.setItem).not.toHaveBeenCalled();
    }
  });

  it('retains existing data and new changes in the tab on a quota error', () => {
    const saved = serializeCustomTemplateStore([blank]);
    const storage = fakeStorage(saved);
    storage.setItem.mockImplementationOnce(() => { throw new DOMException('Quota', 'QuotaExceededError'); });
    const library = createCustomTemplateLibrary(() => storage);
    const newTemplate = { ...blank, id: 'custom:tab-only', name: 'Kept in this tab' } as const;
    expect(library.save(newTemplate)).toEqual({ templates: [newTemplate, blank], persistence: 'session', reason: 'write-failed' });
    expect(library.remove(blank.id).templates).toEqual([newTemplate]);
    expect(storage.getItem()).toBe(saved);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });
});
