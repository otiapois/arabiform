import type { PdfStampAnchor } from '../../core/commercial/index';
import {
  CustomTemplateError, decodeCustomTemplatePdf, parseCustomTemplateStore, serializeCustomTemplateStore, validateCustomTemplate,
  type CustomTemplateId, type CustomTemplateRecord, type CustomTemplateStampMode,
} from '../../core/custom-template/template-store';
import { validateFieldSpecs, type FieldDraftSpec } from '../../core/designer/spec';
import { displayToSource } from '../../core/pdf/page-geometry';
import type { SimpleLocale } from './simple-i18n';
import type { CustomUserTemplate } from './simple-templates';

export const CUSTOM_TEMPLATE_STORAGE_KEY = 'arabiform.custom-templates.v1';

export type CustomTemplateStorageIssue = 'unavailable' | 'read-failed' | 'invalid-data' | 'write-failed';

interface LibrarySnapshot {
  readonly templates: readonly CustomTemplateRecord[];
  readonly persistence: 'local' | 'session';
  readonly reason?: CustomTemplateStorageIssue;
}

export class CustomTemplateDuplicateError extends Error {
  constructor() {
    super('duplicate-template');
    this.name = 'CustomTemplateDuplicateError';
  }
}

export function createCustomTemplateLibrary(getStorage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage) {
  let storage: ReturnType<typeof getStorage> | undefined;
  let templates: readonly CustomTemplateRecord[] = [];
  let issue: CustomTemplateStorageIssue | undefined;

  function refresh() {
    // After a storage error, use this tab's snapshot. In particular, preserve unreadable stored data.
    if (issue) return;
    if (!storage) {
      try {
        storage = getStorage();
      } catch {
        issue = 'unavailable';
        return;
      }
    }
    let json: string | null;
    try {
      json = storage.getItem(CUSTOM_TEMPLATE_STORAGE_KEY);
    } catch {
      issue = 'read-failed';
      return;
    }
    try {
      templates = json === null ? [] : parseCustomTemplateStore(json);
    } catch {
      issue = 'invalid-data';
    }
  }

  function snapshot(): LibrarySnapshot {
    return {
      templates: structuredClone(templates),
      persistence: issue ? 'session' : 'local',
      ...(issue && { reason: issue }),
    };
  }

  function commit(next: readonly CustomTemplateRecord[]): LibrarySnapshot {
    const json = serializeCustomTemplateStore(next);
    if (!issue) {
      try {
        storage!.setItem(CUSTOM_TEMPLATE_STORAGE_KEY, json);
      } catch {
        issue = 'write-failed';
      }
    }
    templates = next;
    return snapshot();
  }

  return {
    list(): LibrarySnapshot {
      refresh();
      return snapshot();
    },
    save(record: CustomTemplateRecord): LibrarySnapshot {
      const template = validateCustomTemplate(record);
      refresh();
      if (templates.some(({ id }) => id === template.id)) throw new CustomTemplateDuplicateError();
      return commit([template, ...templates]);
    },
    remove(id: CustomTemplateId): LibrarySnapshot {
      refresh();
      const next = templates.filter((template) => template.id !== id);
      return next.length === templates.length ? snapshot() : commit(next);
    },
    async load(id: CustomTemplateId): Promise<LoadedCustomTemplate | undefined> {
      refresh();
      const record = templates.find((template) => template.id === id);
      return record && materializeCustomTemplate(structuredClone(record));
    },
  };
}

const library = createCustomTemplateLibrary();
export const listCustomTemplates = library.list;
export const saveCustomTemplate = library.save;
export const deleteCustomTemplate = library.remove;
export const loadCustomTemplate = library.load;

export interface LoadedCustomTemplate extends CustomUserTemplate {
  readonly direction: 'rtl' | 'ltr';
  readonly defaultStamp: CustomTemplateStampMode;
  readonly stampAnchor?: PdfStampAnchor;
}

export async function materializeCustomTemplate(record: CustomTemplateRecord): Promise<LoadedCustomTemplate> {
  const { id, name, docLang, direction, kind } = record;
  const base = { id, name, docLang, direction, kind };
  if (record.kind === 'blank') {
    return {
      ...base,
      fields: record.fields,
      blankSections: record.sections,
      defaults: Object.fromEntries(record.fields.map(({ key }) => [key, ''])),
      defaultStamp: record.stampMode ?? (record.sections.stamp ? 'blank-slot' : 'hidden'),
    };
  }

  const pdfBytes = decodeCustomTemplatePdf(record.pdfBase64);
  const { inspectCustomTemplate } = await import('../../core/commercial/index');
  const source = await inspectCustomTemplate(pdfBytes);
  if (record.kind === 'acroform') {
    if (source.kind !== 'editable' || record.stampMode === 'blank-slot') throw new CustomTemplateError('invalid-template');
    const availableFields = new Map(source.metadata.fields.map(({ name, required }) => [name, required]));
    if (record.fields.some(({ key }) => !availableFields.has(key))) throw new CustomTemplateError('invalid-template');
    return {
      ...base, pdfBytes, fields: record.fields.map((field) => ({ ...field, required: availableFields.get(field.key)! })),
      defaultStamp: 'hidden',
      // Only explicit edits are sent back to an existing form, including an edit to empty.
      defaults: {},
    };
  }

  if (source.kind !== 'flat') throw new CustomTemplateError('invalid-template');
  const page = source.metadata.pages[0]!;
  const fields: CustomUserTemplate['fields'][number][] = [];
  const drafts: FieldDraftSpec[] = [];
  let stampAnchor: PdfStampAnchor | undefined;
  for (const box of record.boxes) {
    const rectPdf = displayToSource([box.x, box.y, box.w, box.h], page);
    if (box.kind === 'stamp') {
      if (page.rotation === 0) {
        const [x, y, width, height] = rectPdf;
        stampAnchor = { pageIndex: 0, x: x + width / 2, y: y + height / 2 };
      }
      continue;
    }
    const key = `Field_${fields.length + 1}`;
    const kind = box.kind === 'amount' ? 'number' : box.kind;
    fields.push({ key, label: box.label, required: fields.length < 2, kind });
    drafts.push({ name: key, kind: 'text', pageIndex: 0, rectPdf, alignment: direction });
  }
  const defaultStamp = record.stampMode ?? (stampAnchor ? 'blank-slot' : 'hidden');
  if (defaultStamp === 'blank-slot' && !stampAnchor) throw new CustomTemplateError('invalid-template');
  return {
    ...base, pdfBytes, fields, defaultStamp, stampAnchor,
    draftSpecs: validateFieldSpecs(drafts, source.metadata.pages),
    defaults: Object.fromEntries(fields.map(({ key }) => [key, ''])),
  };
}

const notices: Record<SimpleLocale, Record<CustomTemplateStorageIssue, string>> = {
  en: {
    unavailable: 'Browser storage is unavailable. Changes are kept in this tab only.',
    'read-failed': 'The browser library could not be read. Changes are kept in this tab only.',
    'invalid-data': 'The saved library could not be opened. Its data was kept, and changes apply to this tab only.',
    'write-failed': 'The browser library could not be updated. Changes are kept in this tab only.',
  },
  ar: {
    unavailable: 'التخزين في المتصفح غير متاح. تُحفظ التغييرات في علامة التبويب هذه فقط.',
    'read-failed': 'تعذّرت قراءة مكتبة المتصفح. تُحفظ التغييرات في علامة التبويب هذه فقط.',
    'invalid-data': 'تعذّر فتح المكتبة المحفوظة. بقيت بياناتها كما هي، وتُطبّق التغييرات في علامة التبويب هذه فقط.',
    'write-failed': 'تعذّر تحديث مكتبة المتصفح. تُحفظ التغييرات في علامة التبويب هذه فقط.',
  },
  'zh-CN': {
    unavailable: '浏览器存储不可用。更改仅在当前标签页保留。',
    'read-failed': '无法读取浏览器模板库。更改仅在当前标签页保留。',
    'invalid-data': '无法打开保存的模板库，原有数据已保留。更改仅在当前标签页生效。',
    'write-failed': '无法更新浏览器模板库。更改仅在当前标签页保留。',
  },
};

export function customTemplateNotice(locale: SimpleLocale, issue: CustomTemplateStorageIssue | undefined): string {
  return issue ? notices[locale][issue] : '';
}

export const customTemplateLibraryCopy = {
  en: {
    title: 'Saved templates', import: 'Import template JSON', load: 'Use template', export: 'Export template JSON', remove: 'Delete',
    sourceNote: 'Saving keeps the template and its source file in this browser. Entries and uploaded stamp images stay out of the library.',
    invalid: 'This template could not be opened. Check the file, fields, and placement.',
    duplicate: 'A template with this ID is already saved.', limit: 'This exceeds the template library’s file size or item limit.',
    loaded: 'Template opened.', removed: 'Template deleted.', needField: 'Place at least one text, amount, or date field.',
  },
  ar: {
    title: 'القوالب المحفوظة', import: 'استيراد قالب JSON', load: 'استخدام القالب', export: 'تصدير قالب JSON', remove: 'حذف',
    sourceNote: 'يُحفظ القالب وملفه الأصلي في هذا المتصفح. تبقى القيم المدخلة وصور الأختام المرفوعة خارج المكتبة.',
    invalid: 'تعذّر فتح القالب. تحقّق من الملف والحقول ومواضعها.',
    duplicate: 'يوجد قالب محفوظ بهذا المعرّف.', limit: 'تجاوزت حجم الملف أو عدد العناصر المسموح به في مكتبة القوالب.',
    loaded: 'تم فتح القالب.', removed: 'تم حذف القالب.', needField: 'ضع حقلًا واحدًا على الأقل للنص أو المبلغ أو التاريخ.',
  },
  'zh-CN': {
    title: '已保存模板', import: '导入模板 JSON', load: '使用模板', export: '导出模板 JSON', remove: '删除',
    sourceNote: '保存后，模板和源文件会保留在此浏览器中。填写的内容和上传的印章图片留在模板库之外。',
    invalid: '无法打开此模板。请检查文件、字段和摆放位置。',
    duplicate: '已保存同一 ID 的模板。', limit: '已超出模板库的文件大小或项目数量上限。',
    loaded: '模板已打开。', removed: '模板已删除。', needField: '请至少放置一个文本、金额或日期字段。',
  },
} as const satisfies Record<SimpleLocale, Record<string, string>>;
