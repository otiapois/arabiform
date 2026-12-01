import { useRef, useState, type CSSProperties } from 'react';
import { validateApprovalSealSettings, type ApprovalSealSettings } from '../core/pdf/approval-seal-settings';
import {
  BUILT_IN_SEAL_PRESETS, MAX_SEAL_PRESET_BYTES, SEAL_GEOMETRIES, SEAL_INKS, SEAL_INK_HEX,
  SEAL_PRESET_FILENAME, SEAL_PRESET_IDS, SEAL_PRESET_MIME, parseSealPreset, serializeSealPreset,
  type SealPreset,
} from '../core/pdf/seal-presets';
import { printProblem } from './ExportError';
import { chooseLocalFile } from './FilePicker';
import { saveDownload } from './resources';
import type { useWorkbench } from './useWorkbench';
import './approval-seal.css';

const en = {
  gallery: 'Seal presets', enable: 'Add official approval seal', clear: 'Clear seal',
  labelEn: 'English label', labelAr: 'Arabic label', issueDate: 'Issue date', corner: 'Corner',
  primary: 'Primary line (Arabic)', secondary: 'Secondary line (English)', frame: 'Frame', ink: 'Ink',
  subline: 'Subline', none: 'None', date: 'Date', batch: 'Batch ID',
  scope: 'Appears in the record preview, printable PDFs and flattened ZIP copies.',
  fonts: 'Printed in Noto Naskh Arabic and Noto Sans.',
  import: 'Import Seal Preset', export: 'Export Seal Preset',
  imported: 'Seal preset loaded.', invalidFile: 'Choose a valid seal preset JSON file (up to 4 KB).',
  invalid: 'Enter both labels (up to 32 characters each) and a valid issue date to save settings or print.',
  invalidReusable: 'Enter both lines (up to 32 characters each) to save the preset or print.',
  waiting: 'The seal will appear after a ready row is available.',
  checking: 'Checking the seal on the current PDF…',
  other: 'The printed preview is unavailable. Review the print settings.',
  preview: 'View seal on PDF', field: 'Field', page: 'Page',
};

const ar: typeof en = {
  gallery: 'قوالب الأختام', enable: 'إضافة ختم الاعتماد الرسمي', clear: 'مسح الختم',
  labelEn: 'الاسم بالإنجليزية', labelAr: 'الاسم بالعربية', issueDate: 'تاريخ الإصدار', corner: 'الزاوية',
  primary: 'السطر الرئيسي (بالعربية)', secondary: 'السطر الثانوي (بالإنجليزية)', frame: 'الإطار', ink: 'الحبر',
  subline: 'السطر الإضافي', none: 'بدون', date: 'التاريخ', batch: 'معرّف الدفعة',
  scope: 'يظهر الختم في معاينة السجل وملفات PDF المخصصة للطباعة ونسخ ZIP المسطّحة.',
  fonts: 'يُطبع بخط نوتو نسخ عربي وخط نوتو سانس.',
  import: 'استورد قالب ختم', export: 'صدّر قالب الختم',
  imported: 'تم تحميل قالب الختم.', invalidFile: 'اختر ملف JSON صالحًا لقالب ختم بحجم لا يتجاوز ٤ كيلوبايت.',
  invalid: 'أدخل الاسمين، حتى ٣٢ حرفًا لكل اسم، وتاريخ إصدار صالحًا لحفظ الإعدادات أو الطباعة.',
  invalidReusable: 'أدخل السطرين، حتى ٣٢ حرفًا لكل سطر، لحفظ القالب أو الطباعة.',
  waiting: 'سيظهر الختم حين يصبح أحد الصفوف جاهزًا.',
  checking: 'جارٍ فحص موضع الختم في ملف PDF الحالي…',
  other: 'معاينة الطباعة غير متاحة. راجع إعدادات الطباعة.',
  preview: 'عرض الختم على ملف PDF', field: 'الحقل', page: 'الصفحة',
};

const zh: typeof en = {
  gallery: '印章预设', enable: '添加正式审批印章', clear: '清除印章',
  labelEn: '英文标签', labelAr: '阿语标签', issueDate: '签发日期', corner: '角落位置',
  primary: '主行（阿拉伯语）', secondary: '副行（英语）', frame: '边框样式', ink: '印泥颜色',
  subline: '附加行', none: '无', date: '日期', batch: '批次号',
  scope: '会显示在记录预览、合并打印 PDF 以及扁平化 ZIP 副本中。',
  fonts: '使用内置阿拉伯语与无衬线字体打印。',
  import: '导入印章预设', export: '导出印章预设',
  imported: '已载入印章预设。', invalidFile: '请选择有效的印章预设 JSON 文件（不超过 4 KB）。',
  invalid: '请输入中/阿标签（各不超过 32 字符）及有效签发日期后再保存或打印。',
  invalidReusable: '请输入两行印章文字（各不超过 32 字符）后再保存预设或打印。',
  waiting: '有通过预检的记录后将显示印章。',
  checking: '正在检查当前 PDF 上的印章位置…',
  other: '当前无法生成打印预览，请核对打印设置。',
  preview: '在 PDF 上查看印章', field: '字段', page: '页',
};

const corners = {
  'top-left': ['Top left', 'أعلى اليسار', '左上'],
  'top-right': ['Top right', 'أعلى اليمين', '右上'],
  'bottom-left': ['Bottom left', 'أسفل اليسار', '左下'],
  'bottom-right': ['Bottom right', 'أسفل اليمين', '右下'],
} satisfies Record<ApprovalSealSettings['placement'], readonly [string, string, string]>;

const frames = {
  'rectangular-double-border': ['Double rectangle', 'مستطيل مزدوج', '双线矩形'],
  'rounded-badge': ['Rounded badge', 'مستطيل مستدير', '圆角徽章'],
  'circular-ring': ['Circular ring', 'حلقة دائرية', '圆形印环'],
} satisfies Record<SealPreset['geometry'], readonly [string, string, string]>;

const inks = {
  'deep-navy': ['Deep navy', 'كحلي داكن', '深藏青'],
  'forest-green': ['Forest green', 'أخضر داكن', '森林绿'],
  'crimson-red': ['Crimson red', 'أحمر قرمزي', '印章红'],
  charcoal: ['Charcoal', 'رمادي فحمي', '炭灰'],
} satisfies Record<SealPreset['ink'], readonly [string, string, string]>;

type Props = { desk: ReturnType<typeof useWorkbench>; arabic: boolean };

export default function ApprovalSealControl({ desk, arabic }: Props) {
  const { approvalSeal, sealSettingsBlocked, exporting } = desk;
  const reusable = approvalSeal && 'version' in approvalSeal ? approvalSeal : undefined;
  const isZh = !arabic && typeof document !== 'undefined' && document.documentElement.lang === 'zh-CN';
  const copy = arabic ? ar : isZh ? zh : en;
  const locale = arabic ? 1 : isZh ? 2 : 0;
  const read = useRef(0);
  const [importStatus, setImportStatus] = useState<'loaded' | 'invalid'>();

  function setSeal(value: ApprovalSealSettings | null) {
    read.current++;
    setImportStatus(undefined);
    desk.changeApprovalSeal(value, validateApprovalSealSettings(value) !== undefined);
  }

  async function importSeal(file: File) {
    const request = ++read.current;
    setImportStatus(undefined);
    let preset: SealPreset | undefined;
    if (file.size <= MAX_SEAL_PRESET_BYTES) {
      try {
        preset = parseSealPreset(new Uint8Array(await file.arrayBuffer()));
      } catch {
        // Treat unreadable input as a rejected file and preserve the current seal.
      }
    }
    if (read.current !== request) return;
    if (preset) {
      if (desk.changeApprovalSeal(preset, true)) setImportStatus('loaded');
    } else {
      setImportStatus('invalid');
    }
  }

  return (
    <fieldset className="approval-seal-options" disabled={exporting}
      aria-labelledby="approval-seal-heading" aria-describedby="approval-seal-status">
      <p className="quiet">{copy.scope}</p>
      <div className="seal-gallery" role="group" aria-label={copy.gallery} data-testid="seal-preset-gallery">
        {SEAL_PRESET_IDS.map((id) => {
          const preset = BUILT_IN_SEAL_PRESETS[id];
          const selected = reusable?.version === preset.version
            && reusable.labelAr === preset.labelAr && reusable.labelEn === preset.labelEn
            && reusable.geometry === preset.geometry && reusable.ink === preset.ink
            && reusable.placement === preset.placement && reusable.subline === preset.subline;
          return <button key={id} type="button" className="seal-card" data-testid={`seal-preset-${id}`}
            aria-label={arabic ? `${preset.labelAr} / ${preset.labelEn}` : `${preset.labelEn} / ${preset.labelAr}`}
            aria-pressed={selected} onClick={() => setSeal({ ...preset })}>
            <span className="seal-card-mark" data-frame={preset.geometry}
              style={{ '--seal-ink': SEAL_INK_HEX[preset.ink] } as CSSProperties} aria-hidden="true">
              <bdi dir="rtl" lang="ar">{preset.labelAr}</bdi>
              <bdi dir="ltr" lang="en">{preset.labelEn}</bdi>
            </span>
          </button>;
        })}
      </div>
      <label className="output-mode">
        <input type="checkbox" data-testid="approval-seal-enabled" checked={Boolean(approvalSeal)}
          onChange={(event) => setSeal(event.currentTarget.checked
            ? { placement: 'bottom-right', labelEn: '', labelAr: '', issueDate: '' } : null)} />
        <span>{copy.enable}</span>
      </label>
      {approvalSeal && <>
        {reusable && <label className="full-control">
          {copy.primary}
          <input dir="rtl" lang="ar" required type="text" data-testid="approval-seal-label-ar" value={reusable.labelAr}
            onChange={(event) => setSeal({ ...reusable, labelAr: event.currentTarget.value })} />
        </label>}
        <label className="full-control">
          {reusable ? copy.secondary : copy.labelEn}
          <input dir="ltr" lang="en" required type="text" data-testid="approval-seal-label-en" value={approvalSeal.labelEn}
            onChange={(event) => setSeal({ ...approvalSeal, labelEn: event.currentTarget.value })} />
        </label>
        {'issueDate' in approvalSeal && <>
          <label className="full-control">
            {copy.labelAr}
            <input dir="rtl" lang="ar" required type="text" data-testid="approval-seal-label-ar" value={approvalSeal.labelAr}
              onChange={(event) => setSeal({ ...approvalSeal, labelAr: event.currentTarget.value })} />
          </label>
          <label className="full-control">
            {copy.issueDate}
            <input dir="ltr" required type="date" data-testid="approval-seal-issue-date" value={approvalSeal.issueDate}
              onChange={(event) => setSeal({ ...approvalSeal, issueDate: event.currentTarget.value })} />
          </label>
        </>}
        <div className="seal-settings-grid">
          {reusable && <>
            <label className="full-control">
              {copy.frame}
              <select data-testid="seal-preset-geometry" value={reusable.geometry}
                onChange={(event) => setSeal({ ...reusable, geometry: event.currentTarget.value as SealPreset['geometry'] })}>
                {SEAL_GEOMETRIES.map((geometry) => <option key={geometry} value={geometry}>{frames[geometry][locale]}</option>)}
              </select>
            </label>
            <label className="full-control">
              {copy.ink}
              <select data-testid="seal-preset-ink" value={reusable.ink}
                onChange={(event) => setSeal({ ...reusable, ink: event.currentTarget.value as SealPreset['ink'] })}>
                {SEAL_INKS.map((ink) => <option key={ink} value={ink}>{inks[ink][locale]}</option>)}
              </select>
            </label>
            <label className="full-control">
              {copy.subline}
              <select data-testid="seal-preset-subline" value={reusable.subline ?? ''}
                onChange={(event) => setSeal({ ...reusable, subline: (event.currentTarget.value || null) as SealPreset['subline'] })}>
                <option value="">{copy.none}</option>
                <option value="{{Date}}">{copy.date}</option>
                <option value="{{BatchId}}">{copy.batch}</option>
              </select>
            </label>
          </>}
          <label className="full-control">
            {copy.corner}
            <select data-testid="approval-seal-corner" value={approvalSeal.placement}
              onChange={(event) => setSeal({ ...approvalSeal, placement: event.currentTarget.value as ApprovalSealSettings['placement'] })}>
              {Object.entries(corners).map(([value, names]) => <option key={value} value={value}>{names[locale]}</option>)}
            </select>
          </label>
        </div>
        {reusable && <small className="quiet">{copy.fonts}</small>}
      </>}
      <div className="seal-file-actions">
        <label className="button secondary preset-picker">
          <span>{copy.import}{' '}<bdi dir="ltr">(.json)</bdi></span>
          <input type="file" data-testid="seal-preset-upload" aria-label={`${copy.import} (.json)`}
            accept={`.json,${SEAL_PRESET_MIME}`} onChange={(event) => chooseLocalFile(event, (file) => void importSeal(file))} />
        </label>
        <button type="button" className="button secondary" data-testid="seal-preset-download" disabled={!reusable || sealSettingsBlocked}
          onClick={() => reusable && saveDownload(serializeSealPreset(reusable), SEAL_PRESET_FILENAME, SEAL_PRESET_MIME)}>
          <span>{copy.export}{' '}<bdi dir="ltr">(.json)</bdi></span>
        </button>
      </div>
      {importStatus && <p data-testid="seal-preset-import-status" role={importStatus === 'invalid' ? 'alert' : 'status'}
        className={importStatus === 'invalid' ? 'alert' : 'quiet'}>
        {importStatus === 'invalid' ? copy.invalidFile : copy.imported}
      </p>}
      <div className="seal-preview-actions">
        <button type="button" className="text-button" data-testid="approval-seal-clear" disabled={!approvalSeal}
          onClick={() => setSeal(null)}>{copy.clear}</button>
        {approvalSeal && desk.previewBytes && <a href="#preview">{copy.preview}</a>}
      </div>
    </fieldset>
  );
}

export function ApprovalSealStatus({ desk, arabic }: Props) {
  const { approvalSeal, sealSettingsBlocked, qrSettingsBlocked, sealCheckPending, sealProblem, exportCount } = desk;
  const copy = arabic ? ar : en;
  const code = !approvalSeal ? undefined : sealSettingsBlocked ? 'approval-seal-invalid-settings'
    : sealProblem?.code ?? (qrSettingsBlocked ? 'qr-stamp-invalid-settings' : undefined);
  const error = sealSettingsBlocked ? approvalSeal && 'version' in approvalSeal ? copy.invalidReusable : copy.invalid
    : code ? printProblem(code, arabic) ?? copy.other : undefined;
  const progress = approvalSeal && !error ? sealCheckPending ? copy.checking : !exportCount ? copy.waiting : undefined : undefined;

  return <div id="approval-seal-status" data-testid="approval-seal-status" data-code={code}>
    <p role="alert" className={error ? 'approval-seal-status alert' : undefined}>
      {error}
      {error && sealProblem?.fieldName && <> {copy.field} <bdi>{sealProblem.fieldName}</bdi>.</>}
      {error && sealProblem?.pageNumber && <> {copy.page} <bdi dir="ltr">{sealProblem.pageNumber}</bdi>.</>}
    </p>
    <p role="status" className={progress ? 'approval-seal-status quiet' : undefined}>{progress}</p>
  </div>;
}
