import { Fragment, useEffect, useRef, useState } from 'react';
import type { PageViewport, PDFDocumentProxy, RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PrepressAudit } from '../core/prepress/inspector';
import { PRINT_MARGIN_THRESHOLD_PT } from '../core/pdf/margin-preflight';
import type { getWidgetOverlays } from '../core/pdf/widget-overlays';
import { diagnosticText } from './Diagnostics';
import { fillLabel, type translator } from './labels';
import { openPreviewDocument } from './pdf-preview-document';
import type { RowResult, TemplateInfo } from './useWorkbench';

const en = {
  previewError: 'This PDF could not be previewed.',
  previewCanvas: 'Rendered PDF page',
  zoom: 'Preview zoom',
  fit: 'Fit',
  marginGuide: '9 pt margin guide',
  grayscaleProof: 'Grayscale print proof',
  grayscaleScope: 'Preview only. Source artwork keeps its original PDF colors.',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  pageCount: 'Page {page} of {total}',
  previewPages: 'Preview pages',
  pageNumber: 'Page {page}',
  issuePageOne: 'Page {page} · {count} issue',
  issuePageMany: 'Page {page} · {count} issues',
  widget: 'Page {page}, box {index}',
};

const ar: typeof en = {
  previewError: 'تعذّرت معاينة ملف PDF.',
  previewCanvas: 'صفحة PDF المعروضة',
  zoom: 'تكبير المعاينة',
  fit: 'ملاءمة الصفحة',
  marginGuide: 'دليل هامش 9 نقاط',
  grayscaleProof: 'معاينة الطباعة بتدرجات الرمادي',
  grayscaleScope: 'للمعاينة فقط. تحتفظ رسومات المصدر بألوانها الأصلية في ملف PDF.',
  previousPage: 'الصفحة السابقة',
  nextPage: 'الصفحة التالية',
  pageCount: 'الصفحة {page} من {total}',
  previewPages: 'صفحات المعاينة',
  pageNumber: 'الصفحة {page}',
  issuePageOne: 'الصفحة {page} · عدد التنبيهات {count}',
  issuePageMany: 'الصفحة {page} · عدد التنبيهات {count}',
  widget: 'الصفحة {page}، المربع {index}',
};

type PreviewProps = {
  bytes?: Uint8Array;
  fields: TemplateInfo['fields'];
  overlays: ReturnType<typeof getWidgetOverlays>;
  diagnostics?: RowResult['diagnostics'];
  minSize: number;
  unavailable: boolean;
  language: ReturnType<typeof translator>;
  requestedPage: number;
  onPageChange: (page: number) => void;
  fieldSelection?: { fieldName: string; widgetIndex?: number };
  onWidgetSelect?: (fieldName: string, widgetIndex: number) => void;
  canvasLabel?: string;
  compact?: boolean;
  pageFirst?: boolean;
  allowGrayscaleProof?: boolean;
  fitToBed?: boolean;
  prepressPages?: PrepressAudit['pages'];
};

type Position = {
  key: string;
  field: string;
  issues: RowResult['diagnostics'];
  left: string;
  top: string;
  width: string;
  height: string;
};

export default function PdfPreview({
  bytes, fields, overlays, diagnostics, minSize, unavailable, language, requestedPage, onPageChange, fieldSelection, onWidgetSelect,
  canvasLabel, compact = false, pageFirst = false, allowGrayscaleProof = false, fitToBed = false, prepressPages,
}: PreviewProps) {
  const { arabic, labels } = language;
  const copy = arabic ? ar : en;
  const [loaded, setLoaded] = useState<{ bytes: Uint8Array; pdf?: PDFDocumentProxy }>();
  const [rendered, setRendered] = useState<{
    pdf: PDFDocumentProxy;
    page: number;
    size: number | string;
    width?: number;
    diagnostics?: RowResult['diagnostics'];
    complete: boolean;
    ratio?: number;
    viewport?: PageViewport;
    marginInset?: string;
    positions?: Position[];
  }>();
  const [zoom, setZoom] = useState('fit');
  const [marginGuide, setMarginGuide] = useState(false);
  const [grayscale, setGrayscale] = useState(false);
  const [frameWidth, setFrameWidth] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const pageRail = useRef<HTMLDivElement>(null);
  const activePill = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const firstHighlightedWidget = useRef<HTMLButtonElement>(null);
  const pdf = loaded && loaded.bytes === bytes ? loaded.pdf : undefined;
  const page = Math.min(requestedPage, pdf?.numPages ?? requestedPage);
  const pageCount = pdf?.numPages ?? 0;
  const size = zoom === 'fit' ? frameWidth && Math.min(470, Math.max(120, frameWidth - 32)) : zoom;
  const raster = rendered && rendered.pdf === pdf && rendered.page === page && rendered.size === size
    && rendered.diagnostics === diagnostics ? rendered : undefined;
  const failed = unavailable || (bytes && loaded?.bytes === bytes && !pdf) || (raster && !raster.complete);
  const pageWidgets = raster?.complete && onWidgetSelect ? overlays.filter(({ pageNumber }) => pageNumber === page) : [];
  const prepressPage = prepressPages?.[page - 1];
  const firstHighlight = pageWidgets.find(({ fieldName }) => fieldName === fieldSelection?.fieldName);
  const issueTitles = new Map(raster?.positions?.map(({ key, issues }) =>
    [key, issues.map((issue) => diagnosticText(issue, minSize, language)).join(' · ')]));
  const issuePages = new Map<number, number>();
  for (const issue of diagnostics ?? []) {
    for (const pageNumber of issue.pageNumbers) {
      issuePages.set(pageNumber, (issuePages.get(pageNumber) ?? 0) + 1);
    }
  }

  useEffect(() => {
    frame.current?.scrollTo(0, 0);
    const rail = pageRail.current;
    const pill = activePill.current;
    if (!rail || !pill) return;
    const railBox = rail.getBoundingClientRect();
    const pillBox = pill.getBoundingClientRect();
    const left = pillBox.left - railBox.left - 8;
    const right = pillBox.right - railBox.right + 8;
    if (left < 0 || right > 0) rail.scrollBy({ left: left < 0 ? left : right });
  }, [page, pageCount]);

  useEffect(() => {
    const host = frame.current;
    const target = firstHighlightedWidget.current;
    if (!host || !target || fieldSelection?.widgetIndex !== undefined) return;
    const bed = host.getBoundingClientRect();
    const widget = target.getBoundingClientRect();
    const left = widget.left - bed.left - 5;
    const top = widget.top - bed.top - 5;
    const right = widget.right - bed.left - host.clientWidth + 5;
    const bottom = widget.bottom - bed.top - host.clientHeight + 5;
    host.scrollBy({ left: left < 0 ? left : Math.max(0, right), top: top < 0 ? top : Math.max(0, bottom) });
  }, [fieldSelection, raster]);

  useEffect(() => {
    const host = frame.current!;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setFrameWidth(entry.contentRect.width);
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!bytes) {
      setLoaded(undefined);
      return;
    }
    const task = openPreviewDocument(bytes);
    let active = true;
    task.promise.then((pdf) => {
      if (active) setLoaded({ bytes, pdf });
    }, () => {
      if (active) setLoaded({ bytes });
    });
    return () => {
      active = false;
      void task.destroy().catch(() => undefined);
    };
  }, [bytes]);

  useEffect(() => {
    const target = canvas.current;
    if (!pdf || !target || size === 0) return;
    let active = true;
    let task: RenderTask | undefined;

    async function draw(document: PDFDocumentProxy, element: HTMLCanvasElement) {
      const docPage = await document.getPage(page);
      if (!active) return;
      const base = docPage.getViewport({ scale: 1 });
      const maxHeight = fitToBed && frame.current ? parseFloat(getComputedStyle(frame.current).maxHeight) - 16 : Infinity;
      const scale = typeof size === 'number' ? Math.min(size / base.width, maxHeight / base.height) : Number(size) * 96 / 72;
      const viewport = docPage.getViewport({ scale });
      const outputScale = Math.min(2, Math.max(1, window.devicePixelRatio || 1), 4096 / Math.max(viewport.width, viewport.height));
      element.width = Math.ceil(viewport.width * outputScale);
      element.height = Math.ceil(viewport.height * outputScale);

      task = docPage.render({
        canvas: element,
        viewport,
        transform: [outputScale, 0, 0, outputScale, 0, 0],
      });
      await task.promise;
      if (!active) return;

      const positions: Position[] = [];
      for (const field of fields) {
        field.widgets.forEach((widget, index) => {
          if (widget.pageIndex !== page - 1) return;
          const issues = diagnostics?.filter((issue) => issue.field === field.name
            && issue.pageNumbers.includes(page) && (issue.widgetIndex === undefined || issue.widgetIndex === index));
          if (!issues?.length) return;
          const [x1, y1] = viewport.convertToViewportPoint(widget.x, widget.y);
          const [x2, y2] = viewport.convertToViewportPoint(widget.x + widget.width, widget.y + widget.height);
          positions.push({
            key: `${field.name}-${index}`,
            field: field.name,
            issues,
            left: `${100 * Math.min(x1, x2) / viewport.width}%`,
            top: `${100 * Math.min(y1, y2) / viewport.height}%`,
            width: `${100 * Math.abs(x2 - x1) / viewport.width}%`,
            height: `${100 * Math.abs(y2 - y1) / viewport.height}%`,
          });
        });
      }
      // The scale-1 rotated CropBox viewport measures physical points, including /UserUnit.
      const margin = PRINT_MARGIN_THRESHOLD_PT;
      const marginInset = Math.min(base.width, base.height) > margin * 2
        ? `${100 * margin / base.height}% ${100 * margin / base.width}%` : '0';
      setRendered({ pdf: document, page, size, width: viewport.width, diagnostics, complete: true,
        ratio: viewport.width / viewport.height, viewport, positions, marginInset });
    }

    void draw(pdf, target).catch(() => {
      if (active) setRendered({ pdf, page, size, diagnostics, complete: false });
    });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [pdf, page, size, fields, diagnostics, fitToBed]);

  const controls = (
    <Fragment key="controls">
      {(!compact || pageCount > 1) && <div className="preview-toolbar">
        <div className="page-controls" role="group" aria-label={labels.preview}>
          <button type="button" className="icon-button" aria-label={copy.previousPage} disabled={page <= 1 || !pdf} onClick={() => onPageChange(page - 1)}>
            <span aria-hidden="true" className="chevron previous" />
          </button>
          <span className="page-counter">{fillLabel(copy.pageCount, { page: pdf ? page : 0, total: pageCount })}</span>
          <button type="button" className="icon-button" aria-label={copy.nextPage} disabled={!pdf || page >= pdf.numPages} onClick={() => onPageChange(page + 1)}>
            <span aria-hidden="true" className="chevron next" />
          </button>
        </div>
        {!compact && <><select aria-label={copy.zoom} value={zoom} onChange={(event) => setZoom(event.currentTarget.value)}>
          <option value="fit">{copy.fit}</option>
          <option value="1">100%</option>
          <option value="1.25">125%</option>
          <option value="1.5">150%</option>
        </select>
        <label className="margin-guide-option">
          <input type="checkbox" role="switch" checked={marginGuide} disabled={!pdf} data-testid="margin-guide-toggle"
            onChange={(event) => setMarginGuide(event.currentTarget.checked)} />
          <span>{copy.marginGuide}</span>
        </label></>}
      </div>}
      {allowGrayscaleProof && <div className="preview-proof">
        <label className="output-mode">
          <input type="checkbox" data-testid="grayscale-print-proof" checked={grayscale} disabled={!pdf}
            aria-describedby={grayscale ? 'grayscale-proof-scope' : undefined}
            onChange={(event) => setGrayscale(event.currentTarget.checked)} />
          <span>{copy.grayscaleProof}</span>
        </label>
        {grayscale && <p className="quiet" id="grayscale-proof-scope">{copy.grayscaleScope}</p>}
      </div>}
      {pageCount > (compact ? 1 : 0) && (
        <div className="preview-page-rail" ref={pageRail} role="group" aria-label={copy.previewPages} data-testid="preview-pages">
          {Array.from({ length: pageCount }, (_, index) => {
            const pageNumber = index + 1;
            const count = issuePages.get(pageNumber);
            const active = pageNumber === page;
            return (
              <button type="button" className={count ? 'page-pill issue-page' : 'page-pill'} ref={active ? activePill : undefined}
                data-testid={count ? 'issue-page' : undefined} data-page={pageNumber} key={pageNumber}
                aria-current={active ? 'page' : undefined} onClick={() => onPageChange(pageNumber)}>
                {count && <span className="page-issue-dot" aria-hidden="true" />}
                {count
                  ? fillLabel(count === 1 ? copy.issuePageOne : copy.issuePageMany, { page: pageNumber, count })
                  : fillLabel(copy.pageNumber, { page: pageNumber })}
              </button>
            );
          })}
        </div>
      )}
    </Fragment>
  );
  const surface = (
    <div className={pageFirst ? 'preview-bed preview-bed-first' : 'preview-bed'} key="page" ref={frame}>
      {failed && <p className="alert" role="alert">{copy.previewError}</p>}
      {!failed && !raster && <p className="preview-message" role="status">{labels.previewBusy}</p>}
      <div className="canvas-paper" style={{ width: raster?.width, aspectRatio: raster?.ratio }} hidden={!raster?.complete}>
        <canvas
          aria-label={canvasLabel ?? copy.previewCanvas}
          className={grayscale ? 'grayscale-proof-canvas' : undefined}
          dir="ltr"
          role="img"
          data-testid="pdf-canvas"
          data-rendered={raster?.complete ? 'true' : undefined}
          ref={canvas}
        />
        {marginGuide && raster?.marginInset && (
          <span className="margin-guide" style={{ inset: raster.marginInset }} aria-hidden="true" data-testid="margin-guide"
            data-inset-pt={PRINT_MARGIN_THRESHOLD_PT} data-all-margin={raster.marginInset === '0' || undefined} />
        )}
        {prepressPage && raster?.viewport && (
          <div className="prepress-guide-layer" data-testid="prepress-guide-layer" data-page={page}
            data-rotation={prepressPage.rotation} aria-hidden="true">
            {Object.entries({ trim: prepressPage.boxes.trim, bleed: prepressPage.boxes.bleed, safe: prepressPage.safeZone }).map(([name, box]) => {
              if (!box) return null;
              const viewport = raster.viewport!;
              const [x0, y0, x1, y1] = box.pdf;
              const [left = 0, top = 0] = viewport.convertToViewportPoint(x0, y0);
              const [right = 0, bottom = 0] = viewport.convertToViewportPoint(x1, y1);
              return <span className="prepress-guide" data-guide={name} key={name} style={{
                left: Math.min(left, right) / viewport.width * 100 + '%',
                top: Math.min(top, bottom) / viewport.height * 100 + '%',
                width: Math.abs(right - left) / viewport.width * 100 + '%',
                height: Math.abs(bottom - top) / viewport.height * 100 + '%',
              }} />;
            })}
          </div>
        )}
        {raster?.positions?.map(({ key, field, left, top, width, height }) => (
          <span
            key={key}
            className="widget-overlay"
            data-testid="flagged-widget"
            data-field={field}
            title={issueTitles.get(key)}
            style={{ left, top, width, height }}
          />
        ))}
        {pageWidgets.map((widget) => {
          const { fieldName, widgetIndex, rect: [x, y, width, height] } = widget;
          const active = fieldName === fieldSelection?.fieldName;
          return (
            <button type="button" key={JSON.stringify([fieldName, widgetIndex])}
              ref={widget === firstHighlight ? firstHighlightedWidget : undefined}
              aria-label={`${fieldName} · ${fillLabel(copy.widget, { page, index: widgetIndex })}`}
              title={issueTitles.get(`${fieldName}-${widgetIndex - 1}`)}
              aria-pressed={active && (fieldSelection?.widgetIndex === undefined || fieldSelection.widgetIndex === widgetIndex)}
              className="widget-target" data-testid="widget-overlay" data-field={fieldName} data-widget-index={widgetIndex}
              data-active={active || undefined}
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` }}
              onClick={() => onWidgetSelect?.(fieldName, widgetIndex)} />
          );
        })}
      </div>
    </div>
  );
  return <>{pageFirst ? [surface, controls] : [controls, surface]}</>;
}
