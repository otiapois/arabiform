import { useState } from 'react';
import type { BatchDraftSource } from '../core/draft/batch-draft';
import { prepareConditionalFields } from '../core/rules/conditional-fields';
import * as presetCodec from './presets';
import { errorCode, saveDownload } from './resources';
import type { useWorkbench } from './useWorkbench';

const en = {
  title: 'Batch draft',
  save: 'Save Draft',
  load: 'Load Draft',
  help: 'Save changes and settings to a local file. No cloud or browser storage. Load it with the original PDF, roster, and worksheet selected.',
  saved: 'Draft saved.',
  restored: 'Draft loaded. The batch will be checked with the restored changes.',
  saving: 'Preparing draft…',
  loading: 'Checking draft…',
  saveError: 'The draft could not be saved.',
  invalid: 'This is not a valid ArabiForm draft. Your batch is unchanged.',
  sources: 'The draft belongs to a different PDF, roster, or worksheet. Choose the original files and worksheet to load it.',
  font: 'This draft uses a different custom font. Choose the original font file and load the draft again.',
  changed: 'The batch changed while checking the draft. Try again with the current files.',
  lookup: 'Remove the lookup table to save or load a batch draft. Drafts only record the primary roster.',
};

const ar: typeof en = {
  title: 'مسودة الدفعة',
  save: 'احفظ المسودة',
  load: 'حمّل المسودة',
  help: 'احفظ التعديلات والإعدادات في ملف محلي. لا تُخزّن في السحابة أو في المتصفح. لتحميل المسودة، اختر ملف PDF والجدول وورقة العمل الأصلية.',
  saved: 'تم حفظ المسودة.',
  restored: 'تم تحميل المسودة. سيُعاد فحص الدفعة بالتعديلات المستعادة.',
  saving: 'جارٍ تجهيز المسودة…',
  loading: 'جارٍ التحقّق من المسودة…',
  saveError: 'تعذّر حفظ المسودة.',
  invalid: 'هذا الملف ليس مسودة ArabiForm صالحة. بقيت دفعتك كما هي.',
  sources: 'ترتبط المسودة بملف PDF أو جدول أو ورقة عمل أخرى. اختر الملفات الأصلية وورقة العمل المرتبطة بها.',
  font: 'تستخدم هذه المسودة خطًا مخصصًا مختلفًا. اختر ملف الخط الأصلي وحمّل المسودة مجددًا.',
  changed: 'تغيّرت الدفعة أثناء التحقّق من المسودة. حاول مجددًا بالملفات الحالية.',
  lookup: 'أزل جدول البحث لحفظ المسودة أو تحميلها. تحفظ المسودة معلومات الجدول الأساسي فقط.',
};

const zh: typeof en = {
  title: '批次草稿',
  save: '保存草稿',
  load: '载入草稿',
  help: '将修改和设置保存到本机文件，不写入云端或浏览器存储；恢复时请先选择原 PDF、表格及工作表。',
  saved: '草稿已保存。',
  restored: '草稿已载入，将按恢复后的修改重新检查批次。',
  saving: '正在准备草稿…',
  loading: '正在校验草稿…',
  saveError: '未能保存草稿。',
  invalid: '这不是有效的 ArabiForm 批次草稿，当前批次保持不变。',
  sources: '该草稿对应不同的 PDF、表格或工作表，请先选择原始文件和工作表再载入。',
  font: '该草稿使用了不同的自定义字体，请先选择原字体文件再重新载入。',
  changed: '校验草稿期间批次内容已变化，请使用当前文件重试。',
  lookup: '请先移除查找表再保存或载入批次草稿（草稿仅记录主表）。',
};

type Notice = Exclude<keyof typeof en, 'title' | 'save' | 'load' | 'help' | 'lookup'>;

export default function BatchDraftControls({ desk, arabic }: { desk: ReturnType<typeof useWorkbench>; arabic: boolean }) {
  const isZh = !arabic && typeof document !== 'undefined' && document.documentElement.lang === 'zh-CN';
  const labels = arabic ? ar : isZh ? zh : en;
  const [notice, setNotice] = useState<Notice>();
  const pending = notice === 'saving' || notice === 'loading';
  const alert = notice === 'invalid' || notice === 'sources' || notice === 'font' || notice === 'saveError' || notice === 'changed';
  const saveBlocked = desk.fontBlocked || desk.settingsSaveBlocked || desk.virtualTemplateBlocked || desk.groupingBlocked || desk.conditionalSaveBlocked;

  async function run(file?: File) {
    if (desk.lookup || pending || desk.exporting || (!file && saveBlocked)) return;
    const current = desk.beginDraft(Boolean(file));
    const { template, roster, sheet, customFont } = desk;
    setNotice(file ? 'loading' : 'saving');
    try {
      const engine = await import('../core/draft/batch-draft');
      const [templateSha256, rosterSha256, fontSha256, text] = await Promise.all([
        engine.hashBatchDraftInput(template!.bytes),
        engine.hashBatchDraftInput(roster!.bytes),
        customFont?.status === 'ready' ? engine.hashBatchDraftInput(customFont.bytes) : undefined,
        file?.text(),
      ]);
      if (!current()) {
        setNotice('changed');
        return;
      }
      const source: BatchDraftSource = {
        templateSha256, rosterSha256, fields: desk.fields.map(({ name }) => name),
        sheetName: sheet!.name, columns: sheet!.headers, rowCount: sheet!.rows.length,
      };
      if (text !== undefined) {
        const draft = engine.parseBatchDraft(text, source, fontSha256);
        const textFields = new Set(desk.fields.filter(({ kind }) => kind === 'text').map(({ name }) => name));
        if (Object.keys(draft.settings.alignOverrides).some((field) => !textFields.has(field))
          || ('virtualMappings' in draft.settings && Object.keys(draft.settings.virtualMappings).some((field) => !textFields.has(field)))
          || ('fieldTypography' in draft.settings && Object.keys(draft.settings.fieldTypography).some((field) => !textFields.has(field)))) {
          throw new Error('invalid-batch-draft');
        }
        if ('conditionalRules' in draft.settings && draft.settings.conditionalRules.length) {
          const { mapping, virtualMappings, conditionalRules } = draft.settings;
          const mapped = Object.fromEntries(source.fields.filter((field) =>
            (Object.hasOwn(mapping, field) && mapping[field]) || Object.hasOwn(virtualMappings, field))
            .map((field) => [field, '']));
          const columns = Object.fromEntries(source.columns.map((column) => [column, '']));
          const evaluate = prepareConditionalFields(conditionalRules, source.columns, desk.fields);
          if (evaluate(mapped, columns).diagnostics.length) throw new Error('invalid-batch-draft');
        }
        desk.restoreDraft(draft, presetCodec);
        setNotice('restored');
      } else {
        const data = engine.serializeBatchDraft({
          kind: 'arabiform-batch-draft', version: 1, source, customFontSha256: fontSha256 ?? null,
          edits: desk.edits, hygiene: desk.hygiene, settings: presetCodec.makeDraftSettings(...desk.presetInputs()),
        });
        saveDownload(data, 'arabiform-batch-draft.json', 'application/json');
        setNotice('saved');
      }
    } catch (error) {
      const code = errorCode(error, 'invalid-batch-draft');
      setNotice(!current() ? 'changed' : !file ? 'saveError'
        : code === 'batch-draft-source-mismatch' ? 'sources' : code === 'batch-draft-custom-font-mismatch' ? 'font' : 'invalid');
    }
  }

  return (
    <div className="preset-controls">
      <h3>{labels.title}</h3>
      <p className="quiet">{desk.lookup ? labels.lookup : labels.help}</p>
      <div className="actions compact">
        <button type="button" className="button secondary" data-testid="draft-download" aria-label={`${labels.save} (.json)`}
          disabled={Boolean(desk.lookup) || pending || desk.exporting || saveBlocked} onClick={() => void run()}>{labels.save}{'\u00A0'}<bdi dir="ltr">(.json)</bdi></button>
        <label className="button secondary preset-picker">
          {labels.load}{'\u00A0'}<bdi dir="ltr">(.json)</bdi>
          <input type="file" data-testid="draft-upload" aria-label={`${labels.load} (.json)`} accept=".json,application/json"
            disabled={Boolean(desk.lookup) || pending || desk.exporting || desk.customFont?.status === 'loading'} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void run(file);
            }} />
        </label>
      </div>
      {notice && <p className={alert ? 'alert' : 'quiet'} role={alert ? 'alert' : 'status'} data-testid="draft-status">{labels[notice]}</p>}
    </div>
  );
}
