import { useEffect, useId, useRef, useState } from 'react';
import type { FieldDraftSpec } from '../../core/commercial/index';
import { fmt, type DocLanguage, type SimpleUiStrings } from './simple-i18n';
import type { CustomUserTemplate } from './simple-templates';

type BoxKind = 'text' | 'amount' | 'date' | 'stamp';

interface PlacedBox {
  id: number;
  kind: BoxKind;
  name: string;
  // Normalized display fractions [0..1]
  nx: number;
  ny: number;
  nw: number;
  nh: number;
}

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
  const previewUrl = URL.createObjectURL(file);
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
  const isPng = /\.png$/i.test(file.name) || file.type === 'image/png';
  const embedded = isPng ? await doc.embedPng(raw) : await doc.embedJpg(raw);
  const scale = Math.min((A4_WIDTH - 40) / embedded.width, (A4_HEIGHT - 40) / embedded.height);
  const w = embedded.width * scale;
  const h = embedded.height * scale;
  page.drawImage(embedded, { x: (A4_WIDTH - w) / 2, y: (A4_HEIGHT - h) / 2, width: w, height: h });
  return { bytes: await doc.save(), previewUrl };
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
  strings,
  advancedDesignerHref,
  onClose,
  onSave,
}: {
  open: boolean;
  docLang: DocLanguage;
  strings: SimpleUiStrings;
  advancedDesignerHref: string;
  onClose: () => void;
  onSave: (template: CustomUserTemplate, toastMsg: string) => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const nextBoxId = useRef(1);

  const [pathMode, setPathMode] = useState<'a' | 'b'>('a');
  const [inspecting, setInspecting] = useState(false);
  const [error, setError] = useState('');
  const [templateName, setTemplateName] = useState(strings.customTemplateDefaultName);

  // Path A state
  const [uploaded, setUploaded] = useState<{
    filename: string;
    kind: 'acroform' | 'flat' | 'image';
    pdfBytes: Uint8Array;
    pageWidth: number;
    pageHeight: number;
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
    setError('');
    setInspecting(true);
    try {
      const { inspectCustomTemplate } = await import('../../core/commercial/index');
      const info = await inspectCustomTemplate(bytes);
      if (info.kind === 'editable' && info.metadata.fields.length > 0) {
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
          imageUrl,
        });
        setPlacedBoxes([]);
      }
      setTemplateName(filename.replace(/\.[^.]+$/, '') || strings.customTemplateDefaultName);
    } catch {
      setError(strings.customBadFile);
    } finally {
      setInspecting(false);
    }
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setError('');
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await inspectPdfBytes(bytes, file.name);
      return;
    }
    if (/\.(?:png|jpe?g)$/i.test(file.name) || /^image\/(?:png|jpeg)$/i.test(file.type)) {
      setInspecting(true);
      try {
        const { bytes, previewUrl } = await imageFileToA4PdfBytes(file);
        await inspectPdfBytes(bytes, file.name, previewUrl);
      } catch {
        setError(strings.customBadFile);
        setInspecting(false);
      }
      return;
    }
    setError(strings.customBadFile);
  }

  async function runDemo(kind: 'fillable' | 'scan') {
    setError('');
    setInspecting(true);
    try {
      const bytes = await createSyntheticDemoPdf(kind, docLang);
      const name = kind === 'fillable' ? 'fillable-demo.pdf' : 'scanned-demo.pdf';
      await inspectPdfBytes(bytes, name);
    } finally {
      setInspecting(false);
    }
  }

  function handlePageClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!uploaded || uploaded.kind === 'acroform') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = (event.clientX - rect.left) / rect.width;
    const clickY = (event.clientY - rect.top) / rect.height;
    const isStamp = activeTool === 'stamp';
    const nw = isStamp ? 0.2 : activeTool === 'amount' || activeTool === 'date' ? 0.28 : 0.36;
    const nh = isStamp ? nw / 1.414 : 0.055;
    const nx = Math.max(0.03, Math.min(1 - nw - 0.03, clickX - nw / 2));
    const ny = Math.max(0.03, Math.min(1 - nh - 0.03, clickY - nh / 2));
    const id = nextBoxId.current++;
    const labelPrefix = activeTool === 'amount'
      ? strings.customToolAmt
      : activeTool === 'date'
        ? strings.customToolDate
        : activeTool === 'stamp'
          ? strings.customToolStamp
          : strings.customToolText;
    setPlacedBoxes((prev) => [...prev, { id, kind: activeTool, name: `${labelPrefix} ${prev.length + 1}`, nx, ny, nw, nh }]);
    setError('');
  }

  async function handleSavePathA() {
    if (!uploaded) return;
    const cleanName = templateName.trim() || strings.customTemplateDefaultName;
    if (uploaded.kind === 'acroform' && uploaded.acroFields) {
      const fields = uploaded.acroFields.map((f, idx) => ({
        key: f.key,
        label: f.label.trim() || f.key,
        required: idx < 2,
      }));
      const defaults: Record<string, string> = {};
      fields.forEach((f) => { defaults[f.key] = ''; });
      const tpl: CustomUserTemplate = {
        id: `custom:${Date.now()}`,
        name: cleanName,
        kind: 'acroform',
        docLang,
        pdfBytes: uploaded.pdfBytes,
        fields,
        defaults,
      };
      onSave(tpl, fmt(strings.customSavedToast, { name: cleanName, n: fields.length }));
      return;
    }

    if (placedBoxes.length === 0) {
      setError(strings.customNeedBox);
      return;
    }
    const { displayToSource } = await import('../../core/commercial/index');
    const pageMeta = {
      visibleBox: { x: 0, y: 0, width: uploaded.pageWidth, height: uploaded.pageHeight },
      rotation: 0 as const,
      userUnit: 1,
    };
    const draftSpecs: FieldDraftSpec[] = placedBoxes.map((box, idx) => ({
      name: `Field_${idx + 1}`,
      kind: 'text',
      pageIndex: 0,
      rectPdf: displayToSource([box.nx, box.ny, box.nw, box.nh], pageMeta),
    }));
    const fields = placedBoxes.map((box, idx) => ({
      key: `Field_${idx + 1}`,
      label: box.name,
      required: idx < 2,
      kind: box.kind === 'amount' ? 'number' as const : box.kind === 'date' ? 'date' as const : 'text' as const,
    }));
    const defaults: Record<string, string> = {};
    fields.forEach((f) => { defaults[f.key] = ''; });
    const tpl: CustomUserTemplate = {
      id: `custom:${Date.now()}`,
      name: cleanName,
      kind: 'flat',
      docLang,
      pdfBytes: uploaded.pdfBytes,
      draftSpecs,
      fields,
      defaults,
    };
    onSave(tpl, fmt(strings.customSavedToast, { name: cleanName, n: fields.length }));
  }

  function handleSavePathB() {
    const selectedCount = Object.values(sections).filter(Boolean).length;
    if (selectedCount === 0) {
      setError(strings.customNeedSection);
      return;
    }
    const cleanName = templateName.trim() || strings.customTemplateDefaultName;
    const fields: CustomUserTemplate['fields'][number][] = [];
    if (sections.header) fields.push({ key: 'companyName', label: strings.fields.companyName! });
    if (sections.party) fields.push({ key: 'clientOrEmployee', label: strings.fields.clientOrEmployee!, required: true });
    if (sections.items) fields.push({ key: 'itemDescription', label: strings.fields.itemDescription!, required: true });
    if (sections.totals) fields.push({ key: 'unitPrice', label: strings.fields.unitPrice!, required: true, kind: 'number' });
    if (sections.stamp) fields.push({ key: 'signerRight', label: strings.fields.signerRight! });
    if (fields.length === 0) fields.push({ key: 'notes', label: strings.fields.notes!, required: true });

    const defaults: Record<string, string> = { date: '2026-11-30' };
    fields.forEach((f) => { defaults[f.key] = ''; });
    const tpl: CustomUserTemplate = {
      id: `custom:${Date.now()}`,
      name: cleanName,
      kind: 'blank',
      docLang,
      fields,
      blankSections: { ...sections },
      defaults,
    };
    onSave(tpl, fmt(strings.customBlankSavedToast, { name: cleanName, n: selectedCount }));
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
        {error ? <p className="p2-alert" role="alert">{error}</p> : null}

        {pathMode === 'a' ? (
          !uploaded ? (
            <div>
              <label className="p2-cx-drop">
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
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
                <button type="button" className="p2-link" data-testid="p2-custom-demo-fillable" onClick={() => void runDemo('fillable')}>
                  {strings.customDemoFillable}
                </button>
                <button type="button" className="p2-link" data-testid="p2-custom-demo-scan" onClick={() => void runDemo('scan')}>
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
                  <div className="p2-cx-sheet">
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
                            left: `${box.nx * 100}%`,
                            top: `${box.ny * 100}%`,
                            width: `${box.nw * 100}%`,
                            height: `${box.nh * 100}%`,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlacedBoxes((prev) => prev.filter((item) => item.id !== box.id));
                          }}
                        >
                          {box.name}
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
                        onChange={(e) => setSections((prev) => ({ ...prev, [key]: e.currentTarget.checked }))}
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
                data-testid="p2-custom-blank-gen"
                onClick={handleSavePathB}
              >
                {strings.customBlankGenBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
