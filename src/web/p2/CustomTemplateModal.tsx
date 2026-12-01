import { useEffect, useId, useRef, useState } from 'react';
import {
  BLANK_SECTION_FIELDS, CUSTOM_TEMPLATE_LIMITS, CustomTemplateError, encodeCustomTemplatePdf,
  parseCustomTemplate, serializeCustomTemplate, validateCustomTemplate,
  type CustomTemplateBox, type CustomTemplateField, type CustomTemplateId, type CustomTemplateRecord,
} from '../../core/custom-template/template-store';
import { saveDownload } from '../resources';
import {
  CustomTemplateDuplicateError, customTemplateLibraryCopy, customTemplateNotice, deleteCustomTemplate,
  listCustomTemplates, loadCustomTemplate, materializeCustomTemplate, saveCustomTemplate, type LoadedCustomTemplate,
} from './custom-template-library';
import { fmt, SIMPLE_STRINGS, type DocLanguage, type SimpleLocale, type SimpleUiStrings } from './simple-i18n';

type BoxKind = CustomTemplateBox['kind'];
type PlacedBox = CustomTemplateBox & { id: number };

const BOX_COLORS: Record<BoxKind, string> = {
  text: '#0F4C3A',
  amount: '#0369A1',
  date: '#9A3412',
  stamp: '#B91C1C',
};

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

async function imageFileToA4PdfBytes(file: File): Promise<{ bytes: Uint8Array; previewUrl: string }> {
  const raw = new Uint8Array(await file.arrayBuffer());
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
  const isPng = /\.png$/i.test(file.name) || file.type === 'image/png';
  const embedded = isPng ? await doc.embedPng(raw) : await doc.embedJpg(raw);
  const scale = Math.min((A4_WIDTH - 40) / embedded.width, (A4_HEIGHT - 40) / embedded.height);
  const w = embedded.width * scale;
  const h = embedded.height * scale;
  page.drawImage(embedded, { x: (A4_WIDTH - w) / 2, y: (A4_HEIGHT - h) / 2, width: w, height: h });
  return { bytes: await doc.save(), previewUrl: URL.createObjectURL(file) };
}

async function createSyntheticDemoPdf(kind: 'fillable' | 'scan', docLang: DocLanguage): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
  const font = doc.embedStandardFont(StandardFonts.Helvetica);
  page.drawText(kind === 'fillable' ? 'Custom Fillable Form Demo' : 'Scanned Flat Form Demo', {
    x: 48, y: 780, size: 18, font, color: rgb(0.06, 0.3, 0.23),
  });
  if (kind === 'fillable') {
    const form = doc.getForm();
    const specs = docLang === 'zh'
      ? [['ClientName', '客户名称'], ['DocNo', '单据编号'], ['IssueDate', '开单日期'], ['Amount', '金额']]
      : docLang === 'ar'
        ? [['ClientName', 'اسم العميل'], ['DocNo', 'رقم المستند'], ['IssueDate', 'التاريخ'], ['Amount', 'المبلغ']]
        : [['ClientName', 'Customer name'], ['DocNo', 'Document number'], ['IssueDate', 'Issue date'], ['Amount', 'Amount']];
    specs.forEach(([name], idx) => {
      const y = 700 - idx * 68;
      page.drawText(name!, { x: 48, y: y + 26, size: 10, font, color: rgb(0.3, 0.36, 0.42) });
      const field = form.createTextField(name!);
      field.addToPage(page, { x: 48, y, width: 320, height: 22 });
    });
  } else {
    for (let i = 0; i < 6; i++) {
      page.drawRectangle({ x: 48, y: 700 - i * 62, width: 490, height: 18, color: rgb(0.92, 0.94, 0.95) });
    }
  }
  return doc.save();
}

export default function CustomTemplateModal({
  open,
  docLang,
  locale,
  strings,
  advancedDesignerHref,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  docLang: DocLanguage;
  locale?: SimpleLocale;
  strings: SimpleUiStrings;
  advancedDesignerHref: string;
  onClose: () => void;
  onSave: (template: LoadedCustomTemplate, toastMsg: string) => void;
  onDelete?: (id: CustomTemplateId) => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const nextBoxId = useRef(1);
  const mounted = useRef(false);
  const uiLocale = locale ?? (docLang === 'zh' ? 'zh-CN' : docLang);
  const copy = customTemplateLibraryCopy[uiLocale];
  const docStrings = SIMPLE_STRINGS[docLang === 'zh' ? 'zh-CN' : docLang];

  const [pathMode, setPathMode] = useState<'a' | 'b'>('a');
  const [inspecting, setInspecting] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [library, setLibrary] = useState<ReturnType<typeof listCustomTemplates>>();
  const [templateName, setTemplateName] = useState(strings.customTemplateDefaultName);

  // Path A state
  const [uploaded, setUploaded] = useState<{
    filename: string;
    kind: 'acroform' | 'flat' | 'image';
    pdfBytes: Uint8Array;
    pageWidth: number;
    pageHeight: number;
    rotation?: number;
    imageUrl?: string;
    acroFields?: { key: string; label: string }[];
  } | null>(null);
  const [activeTool, setActiveTool] = useState<BoxKind>('text');
  const [placedBoxes, setPlacedBoxes] = useState<PlacedBox[]>([]);

  // Path B state
  const [sections, setSections] = useState({
    header: true,
    party: true,
    items: true,
    totals: true,
    stamp: false,
  });

  useEffect(() => {
    setTemplateName(strings.customTemplateDefaultName);
  }, [strings.customTemplateDefaultName]);

  useEffect(() => {
    if (!open) return;
    mounted.current = true;
    setLibrary(listCustomTemplates());
    return () => { mounted.current = false; };
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus({ preventScroll: true });
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => () => {
    if (uploaded?.imageUrl) URL.revokeObjectURL(uploaded.imageUrl);
  }, [uploaded?.imageUrl]);

  async function inspectPdfBytes(bytes: Uint8Array, filename: string, imageUrl?: string) {
    let keepImage = false;
    try {
      if (bytes.byteLength > CUSTOM_TEMPLATE_LIMITS.pdfBytes) throw new CustomTemplateError('limit-exceeded');
      const { inspectCustomTemplate } = await import('../../core/commercial/index');
      const info = await inspectCustomTemplate(bytes);
      if (!mounted.current) return;
      if (info.kind === 'editable' && info.metadata.fields.length > 0) {
        if (info.metadata.fields.length > CUSTOM_TEMPLATE_LIMITS.fields) throw new CustomTemplateError('limit-exceeded');
        const fields = info.metadata.fields.map((f, idx) => ({
          key: f.name,
          label: f.name || fmt(strings.customFieldPlaceholder, { n: idx + 1 }),
        }));
        setUploaded({
          filename,
          kind: 'acroform',
          pdfBytes: bytes,
          pageWidth: A4_WIDTH,
          pageHeight: A4_HEIGHT,
          acroFields: fields,
        });
      } else {
        const page = info.kind === 'flat' ? info.metadata.pages[0] : undefined;
        setUploaded({
          filename,
          kind: imageUrl ? 'image' : 'flat',
          pdfBytes: bytes,
          pageWidth: page?.visibleBox.width ?? A4_WIDTH,
          pageHeight: page?.visibleBox.height ?? A4_HEIGHT,
          rotation: page?.rotation,
          imageUrl,
        });
        keepImage = true;
        setActiveTool('text');
        setPlacedBoxes([]);
      }
      setTemplateName(filename.replace(/\.[^.]+$/, '').slice(0, CUSTOM_TEMPLATE_LIMITS.name) || strings.customTemplateDefaultName);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof CustomTemplateError ? copy.limit : strings.customBadFile);
    } finally {
      if (imageUrl && !keepImage) URL.revokeObjectURL(imageUrl);
    }
  }

  async function handleFileChange(file: File | undefined) {
    if (!file || inspecting || working) return;
    setError('');
    setInspecting(true);
    try {
      if (file.size > CUSTOM_TEMPLATE_LIMITS.pdfBytes) throw new CustomTemplateError('limit-exceeded');
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        await inspectPdfBytes(new Uint8Array(await file.arrayBuffer()), file.name);
      } else if (/\.(?:png|jpe?g)$/i.test(file.name) || /^image\/(?:png|jpeg)$/i.test(file.type)) {
        const { bytes, previewUrl } = await imageFileToA4PdfBytes(file);
        await inspectPdfBytes(bytes, file.name, previewUrl);
      } else {
        setError(strings.customBadFile);
      }
    } catch (cause) {
      if (mounted.current) setError(cause instanceof CustomTemplateError ? copy.limit : strings.customBadFile);
    } finally {
      if (mounted.current) setInspecting(false);
    }
  }

  async function runDemo(kind: 'fillable' | 'scan') {
    setError('');
    setInspecting(true);
    try {
      const bytes = await createSyntheticDemoPdf(kind, docLang);
      const name = kind === 'fillable' ? 'fillable-demo.pdf' : 'scanned-demo.pdf';
      await inspectPdfBytes(bytes, name);
    } catch {
      if (mounted.current) setError(strings.customBadFile);
    } finally {
      if (mounted.current) setInspecting(false);
    }
  }

  function handlePageClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!uploaded || uploaded.kind === 'acroform' || !sheetRef.current || working) return;
    if (activeTool === 'stamp' && uploaded.rotation !== 0) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const clickX = (event.clientX - rect.left) / rect.width;
    const clickY = (event.clientY - rect.top) / rect.height;
    const isStamp = activeTool === 'stamp';
    const w = isStamp ? 0.2 : activeTool === 'amount' || activeTool === 'date' ? 0.28 : 0.36;
    const h = isStamp ? w / 1.414 : 0.055;
    const x = Math.max(0.03, Math.min(1 - w - 0.03, clickX - w / 2));
    const y = Math.max(0.03, Math.min(1 - h - 0.03, clickY - h / 2));
    const id = nextBoxId.current++;
    const labelPrefix = activeTool === 'amount'
      ? docStrings.customToolAmt
      : activeTool === 'date'
        ? docStrings.customToolDate
        : activeTool === 'stamp'
          ? docStrings.customToolStamp
          : docStrings.customToolText;
    const previous = isStamp ? placedBoxes.filter(({ kind }) => kind !== 'stamp') : placedBoxes;
    if (previous.length >= CUSTOM_TEMPLATE_LIMITS.boxes) {
      setError(copy.limit);
      return;
    }
    setPlacedBoxes([...previous, { id, kind: activeTool, label: `${labelPrefix} ${previous.length + 1}`, x, y, w, h }]);
    setError('');
  }

  function describeError(cause: unknown) {
    if (cause instanceof CustomTemplateDuplicateError) return copy.duplicate;
    if (cause instanceof CustomTemplateError && cause.code === 'limit-exceeded') return copy.limit;
    return copy.invalid;
  }

  async function runLibraryAction(action: () => Promise<void>) {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (cause) {
      if (mounted.current) setError(describeError(cause));
    } finally {
      if (mounted.current) setWorking(false);
    }
  }

  function templateHeader() {
    return {
      schemaVersion: 1,
      id: `custom:${crypto.randomUUID()}`,
      name: templateName.trim() || strings.customTemplateDefaultName,
      docLang,
      direction: docLang === 'ar' ? 'rtl' : 'ltr',
    } as const;
  }

  async function saveAndUse(record: CustomTemplateRecord, toast: string) {
    const loaded = await materializeCustomTemplate(record);
    if (!mounted.current) return;
    const saved = saveCustomTemplate(record);
    setLibrary(saved);
    const storageNotice = customTemplateNotice(uiLocale, saved.reason);
    onSave(loaded, storageNotice ? `${toast} ${storageNotice}` : toast);
  }

  function handleSavePathA() {
    if (!uploaded) return;
    if (uploaded.kind !== 'acroform' && !placedBoxes.some(({ kind }) => kind !== 'stamp')) {
      setError(placedBoxes.length ? copy.needField : strings.customNeedBox);
      return;
    }
    void runLibraryAction(async () => {
      const source = { ...templateHeader(), pdfBase64: encodeCustomTemplatePdf(uploaded.pdfBytes) };
      const boxes = placedBoxes.map(({ kind, label, x, y, w, h }) => ({ kind, label, x, y, w, h }));
      const fields = uploaded.acroFields?.map(({ key, label }, idx) => ({ key, label: label.trim() || key, required: idx < 2 }));
      const record = validateCustomTemplate(fields
        ? { ...source, kind: 'acroform', stampMode: 'hidden', fields }
        : { ...source, kind: 'flat', stampMode: boxes.some(({ kind }) => kind === 'stamp') ? 'blank-slot' : 'hidden', boxes });
      await saveAndUse(record, fmt(strings.customSavedToast, { name: record.name, n: fields?.length ?? boxes.filter(({ kind }) => kind !== 'stamp').length }));
    });
  }

  function handleSavePathB() {
    const fields = Object.entries(BLANK_SECTION_FIELDS).flatMap(([section, key]): CustomTemplateField[] => {
      if (!sections[section as keyof typeof sections]) return [];
      return [{ key, label: docStrings.fields[key]!, required: section === 'party' || section === 'items' || section === 'totals',
        kind: section === 'totals' ? 'number' : 'text' }];
    });
    if (!fields.length) {
      setError(strings.customNeedSection);
      return;
    }
    void runLibraryAction(async () => {
      const record = validateCustomTemplate({
        ...templateHeader(), kind: 'blank', stampMode: sections.stamp ? 'blank-slot' : 'hidden', sections, fields,
      });
      await saveAndUse(record, fmt(strings.customBlankSavedToast, { name: record.name, n: fields.length }));
    });
  }

  function handleImport(file: File | undefined) {
    if (!file) return;
    void runLibraryAction(async () => {
      if (file.size > CUSTOM_TEMPLATE_LIMITS.templateBytes) throw new CustomTemplateError('limit-exceeded');
      const json = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      await saveAndUse(parseCustomTemplate(json), copy.loaded);
    });
  }

  function handleLoad(id: CustomTemplateId) {
    void runLibraryAction(async () => {
      const template = await loadCustomTemplate(id);
      if (!mounted.current) return;
      const latest = listCustomTemplates();
      setLibrary(latest);
      if (!template) throw new CustomTemplateError('invalid-template');
      const storageNotice = customTemplateNotice(uiLocale, latest.reason);
      onSave(template, storageNotice ? `${copy.loaded} ${storageNotice}` : copy.loaded);
    });
  }

  function handleDelete(id: CustomTemplateId) {
    setError('');
    setNotice('');
    try {
      setLibrary(deleteCustomTemplate(id));
      onDelete?.(id);
      setNotice(copy.removed);
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  function handleExport(record: CustomTemplateRecord) {
    setError('');
    try {
      const name = record.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/gu, '').slice(0, 64) || 'template';
      saveDownload(serializeCustomTemplate(record), `${name}.json`, 'application/json');
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className="p2-dialog p2-cx"
      aria-labelledby={titleId}
      data-testid="p2-custom-modal"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="p2-cx-h">
        <div>
          <h2 id={titleId}>{strings.customTitle}</h2>
          <p>{strings.customSub}</p>
        </div>
        <button
          ref={closeRef}
          type="button"
          className="p2-cx-x"
          aria-label={strings.customClose}
          data-testid="p2-custom-close"
          onClick={onClose}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div className="p2-cx-paths">
        <button
          type="button"
          className="p2-cx-path"
          aria-pressed={pathMode === 'a'}
          data-testid="p2-custom-path-a"
          onClick={() => { setPathMode('a'); setError(''); }}
        >
          <span className="p2-cx-k">A</span>
          <span>
            <b>{strings.customPathATitle}</b>
            <small>{strings.customPathADesc}</small>
          </span>
        </button>
        <button
          type="button"
          className="p2-cx-path"
          aria-pressed={pathMode === 'b'}
          data-testid="p2-custom-path-b"
          onClick={() => { setPathMode('b'); setError(''); }}
        >
          <span className="p2-cx-k">B</span>
          <span>
            <b>{strings.customPathBTitle}</b>
            <small>{strings.customPathBDesc}</small>
          </span>
        </button>
      </div>

      <div className="p2-cx-body">
        {error ? <p className="p2-alert" role="alert" data-testid="p2-custom-error">{error}</p> : null}

        {pathMode === 'a' ? (
          !uploaded ? (
            <div>
              <label className="p2-cx-drop">
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  disabled={inspecting || working}
                  data-testid="p2-custom-file-input"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    void handleFileChange(f);
                  }}
                />
                <span className="p2-up" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5" />
                    <path d="M4 14.5V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5" />
                  </svg>
                </span>
                <b>{inspecting ? strings.customInspecting : strings.customDropTitle}</b>
                <small>{strings.customDropFmts}</small>
              </label>
              <ul className="p2-cx-how">
                <li><i>1</i><span>{strings.customHow1}</span></li>
                <li><i>2</i><span>{strings.customHow2}</span></li>
              </ul>
              <div className="p2-cx-demo">
                <span>{strings.customDemoLabel}</span>
                <button type="button" className="p2-link" disabled={inspecting || working} data-testid="p2-custom-demo-fillable" onClick={() => void runDemo('fillable')}>
                  {strings.customDemoFillable}
                </button>
                <button type="button" className="p2-link" disabled={inspecting || working} data-testid="p2-custom-demo-scan" onClick={() => void runDemo('scan')}>
                  {strings.customDemoScan}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className={`p2-cx-det ${uploaded.kind === 'acroform' ? 'p2-cx-det-fill' : 'p2-cx-det-flat'}`}>
                <span>
                  {uploaded.kind === 'acroform'
                    ? fmt(strings.customDetFillable, { n: uploaded.acroFields?.length ?? 0 })
                    : uploaded.kind === 'image'
                      ? strings.customDetImage
                      : strings.customDetFlat}
                </span>
              </div>

              <div className="p2-cx-work">
                <div className="p2-cx-side">
                  <label className="p2-cx-name-field">
                    <span>{strings.customTemplateNameLabel}</span>
                    <input
                      type="text"
                      maxLength={CUSTOM_TEMPLATE_LIMITS.name}
                      data-testid="p2-custom-template-name"
                      value={templateName}
                      onChange={(e) => setTemplateName(e.currentTarget.value)}
                    />
                  </label>

                  {uploaded.kind === 'acroform' && uploaded.acroFields ? (
                    <div className="p2-cx-names">
                      {uploaded.acroFields.map((field, idx) => (
                        <label key={field.key}>
                          <i>{idx + 1}</i>
                          <input
                            type="text"
                            maxLength={CUSTOM_TEMPLATE_LIMITS.label}
                            value={field.label}
                            placeholder={fmt(strings.customFieldPlaceholder, { n: idx + 1 })}
                            onChange={(e) => {
                              const next = e.currentTarget.value;
                              setUploaded((prev) => prev && prev.acroFields ? {
                                ...prev,
                                acroFields: prev.acroFields.map((item, i) => i === idx ? { ...item, label: next } : item),
                              } : prev);
                            }}
                          />
                        </label>
                      ))}
                    </div>
                  ) : (
                    <>
                      <p>{strings.customToolHeading}</p>
                      <div className="p2-cx-tools">
                        {(['text', 'amount', 'date', 'stamp'] as const).map((kind) => (
                          <button
                            key={kind}
                            type="button"
                            className="p2-cx-tool"
                            style={{ ['--p2-c' as string]: BOX_COLORS[kind] }}
                            aria-pressed={activeTool === kind}
                            disabled={working || kind === 'stamp' && uploaded.rotation !== 0}
                            data-testid={`p2-box-tool-${kind}`}
                            onClick={() => setActiveTool(kind)}
                          >
                            <span className={kind === 'stamp' ? 'p2-cx-dot p2-cx-dot-st' : 'p2-cx-dot'} aria-hidden="true" />
                            <span>
                              {kind === 'text' ? strings.customToolText
                                : kind === 'amount' ? strings.customToolAmt
                                  : kind === 'date' ? strings.customToolDate
                                    : strings.customToolStamp}
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="p2-cx-placed-row">
                        <span className="p2-cx-placed" data-testid="p2-placed-count">
                          {fmt(strings.customPlaced, { n: placedBoxes.length })}
                        </span>
                        {placedBoxes.length > 0 ? (
                          <button type="button" className="p2-link" onClick={() => setPlacedBoxes([])}>
                            {strings.customClearBoxes}
                          </button>
                        ) : null}
                      </div>
                      <a className="p2-link p2-cx-designer-link" href={advancedDesignerHref}>
                        {strings.customOpenDesignerLink}
                      </a>
                    </>
                  )}
                </div>

                <div
                  className={`p2-cx-page ${uploaded.kind === 'acroform' ? 'p2-cx-page-fill' : 'p2-cx-page-scan'}`}
                  data-testid="p2-custom-page-canvas"
                  onClick={handlePageClick}
                >
                  <div
                    ref={sheetRef}
                    className="p2-cx-sheet"
                    style={uploaded.rotation === 90 || uploaded.rotation === 270
                      ? { aspectRatio: `${uploaded.pageHeight} / ${uploaded.pageWidth}` }
                      : { aspectRatio: `${uploaded.pageWidth} / ${uploaded.pageHeight}` }}
                  >
                    {uploaded.imageUrl ? (
                      <img src={uploaded.imageUrl} alt="" />
                    ) : (
                      <>
                        <span className="p2-cx-ln" style={{ top: '9%', left: '10%', width: '44%', height: '2.4%' }} />
                        <span className="p2-cx-ln" style={{ top: '14%', left: '10%', width: '78%', height: '1.2%' }} />
                        <span className="p2-cx-ln" style={{ top: '23%', left: '10%', width: '62%', height: '1.6%' }} />
                        <span className="p2-cx-ln" style={{ top: '34%', left: '10%', width: '74%', height: '1.6%' }} />
                        <span className="p2-cx-ln" style={{ top: '45%', left: '10%', width: '58%', height: '1.6%' }} />
                        <span className="p2-cx-ln" style={{ top: '58%', left: '10%', width: '80%', height: '1.6%' }} />
                      </>
                    )}
                    {uploaded.kind === 'acroform' && uploaded.acroFields ? (
                      uploaded.acroFields.map((field, idx) => (
                        <div
                          key={field.key}
                          className="p2-cx-box p2-cx-box-fl"
                          style={{
                            ['--p2-c' as string]: '#0F4C3A',
                            left: '10%',
                            top: `${20 + idx * 14}%`,
                            width: '72%',
                            height: '8%',
                          }}
                        >
                          {idx + 1}. {field.label}
                        </div>
                      ))
                    ) : (
                      placedBoxes.map((box) => (
                        <button
                          key={box.id}
                          type="button"
                          className={box.kind === 'stamp' ? 'p2-cx-box p2-cx-box-st' : 'p2-cx-box'}
                          style={{
                            ['--p2-c' as string]: BOX_COLORS[box.kind],
                            left: `${box.x * 100}%`,
                            top: `${box.y * 100}%`,
                            width: `${box.w * 100}%`,
                            height: `${box.h * 100}%`,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlacedBoxes((prev) => prev.filter((item) => item.id !== box.id));
                          }}
                        >
                          {box.label}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="p2-cx-foot">
                <button
                  type="button"
                  className="p2-ghost"
                  onClick={() => { setUploaded(null); setPlacedBoxes([]); setError(''); }}
                >
                  {strings.customBackBtn}
                </button>
                <button
                  type="button"
                  className="p2-btn p2-btn-primary"
                  disabled={working}
                  data-testid="p2-custom-save-btn"
                  onClick={() => void handleSavePathA()}
                >
                  {strings.customSaveBtn}
                </button>
              </div>
            </div>
          )
        ) : (
          <div>
            <div className="p2-cx-work">
              <div className="p2-cx-side">
                <label className="p2-cx-name-field">
                  <span>{strings.customTemplateNameLabel}</span>
                  <input
                    type="text"
                    maxLength={CUSTOM_TEMPLATE_LIMITS.name}
                    data-testid="p2-custom-template-name"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.currentTarget.value)}
                  />
                </label>
                <div className="p2-cx-secs">
                  {([
                    ['header', strings.customBlankSecHeader],
                    ['party', strings.customBlankSecParty],
                    ['items', strings.customBlankSecItems],
                    ['totals', strings.customBlankSecTotals],
                    ['stamp', strings.customBlankSecStamp],
                  ] as const).map(([key, label]) => (
                    <label className="p2-cx-chk" key={key}>
                      <input
                        type="checkbox"
                        checked={sections[key]}
                        onChange={(e) => {
                          const { checked } = e.currentTarget;
                          setSections((prev) => ({ ...prev, [key]: checked }));
                        }}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="p2-cx-page p2-cx-page-blank" aria-hidden="true">
                <div className="p2-bp">
                  {sections.header ? (
                    <div className="p2-bp-hd"><b /><span><i /><i style={{ width: '60%' }} /></span></div>
                  ) : null}
                  {sections.party ? (
                    <div className="p2-bp-info"><i /><i /><i /><i /></div>
                  ) : null}
                  {sections.items ? (
                    <div className="p2-bp-tb"><i /><i /><i /><i /></div>
                  ) : null}
                  {sections.totals ? (
                    <div className="p2-bp-tot"><i /><i /></div>
                  ) : null}
                  {sections.stamp ? (
                    <div className="p2-bp-sg"><i /><u /><i /></div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="p2-cx-foot">
              <button
                type="button"
                className="p2-btn p2-btn-primary"
                disabled={working || inspecting}
                data-testid="p2-custom-blank-gen"
                onClick={handleSavePathB}
              >
                {strings.customBlankGenBtn}
              </button>
            </div>
          </div>
        )}

        <section aria-label={copy.title} data-testid="p2-custom-library">
          <div className="p2-cx-demo">
            <strong>{copy.title}</strong>
            <input
              hidden
              ref={importRef}
              type="file"
              accept=".json,application/json"
              data-testid="p2-custom-import"
              aria-label={copy.import}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                handleImport(file);
              }}
            />
            <button type="button" className="p2-link" disabled={working || inspecting} onClick={() => importRef.current?.click()}>
              {copy.import}
            </button>
          </div>
          <p className="p2-local-note">{copy.sourceNote}</p>
          {library?.reason ? (
            <p className="p2-alert" role="status" data-testid="p2-custom-storage-status">
              {customTemplateNotice(uiLocale, library.reason)}
            </p>
          ) : null}
          {notice ? <p className="p2-local-note" role="status">{notice}</p> : null}
          {library?.templates.map((record) => (
            <div className="p2-cx-demo" key={record.id} data-testid="p2-custom-saved-item">
              <bdi dir={record.direction} lang={record.docLang === 'zh' ? 'zh-CN' : record.docLang} style={{ overflowWrap: 'anywhere' }}>
                {record.name}
              </bdi>
              <button type="button" className="p2-link" disabled={working || inspecting} data-testid="p2-custom-load" onClick={() => handleLoad(record.id)}>
                {copy.load}
              </button>
              <button type="button" className="p2-link" disabled={working} data-testid="p2-custom-export" onClick={() => handleExport(record)}>
                {copy.export}
              </button>
              <button type="button" className="p2-link" disabled={working} data-testid="p2-custom-delete" onClick={() => handleDelete(record.id)}>
                {copy.remove}
              </button>
            </div>
          ))}
        </section>
      </div>
    </dialog>
  );
}
