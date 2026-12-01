import { Suspense } from 'react';
import DeferredFillView from './DeferredFillView';
import FilePicker from './FilePicker';
import type { translator } from './labels';
import type { useWorkbench } from './useWorkbench';
import { WatermarkControls } from './WatermarkControls';

export default function WorkbenchSettings({ desk, language }: {
  desk: ReturnType<typeof useWorkbench>;
  language: ReturnType<typeof translator>;
}) {
  const { arabic, labels } = language;
  const { customFont } = desk;
  return (
    <>
      {(desk.template || desk.colorMode === 'monochrome-print') &&
        <Suspense><DeferredFillView view="MonochromeOutput" desk={desk} arabic={arabic} /></Suspense>}
      <label className="full-control">
        <span className="range-label">
          <span>{labels.minSize}</span>
          <output htmlFor="min-font-size">{desk.minFontSize} {labels.points}</output>
        </span>
        <input id="min-font-size" aria-label={labels.minSize} type="range" min={6} max={10} step={0.01} value={desk.minFontSize} onChange={(event) => desk.changeSize(Number(event.currentTarget.value))} />
      </label>
      <label className="full-control">
        {labels.font}
        <select value={desk.font} disabled={Boolean(customFont)} onChange={(event) => desk.changeFont(event.currentTarget.value as typeof desk.font)}>
          <option value="auto">{labels.fontAuto}</option>
          <option value="arabic">{labels.fontNaskh}</option>
          <option value="latin">{labels.fontSans}</option>
        </select>
      </label>
      <div className="custom-font">
        <FilePicker
          id="custom-font-upload"
          label={labels.customFont}
          pickerLabel={labels.chooseFont}
          accept=".ttf,.otf"
          filename={customFont?.status === 'ready' ? customFont.family : undefined}
          placeholder={labels.noCustomFont}
          isLoading={customFont?.status === 'loading'}
          loadingLabel={labels.customFontLoading}
          onChoose={desk.loadCustomFont}
        />
        <div className="custom-font-help">
          <small>{labels.customFontLocal}</small>
          {customFont && <button type="button" className="text-button" data-testid="custom-font-clear" onClick={desk.clearCustomFont}>{labels.clearFont}</button>}
        </div>
        {customFont && customFont.status !== 'loading' && (
          <Suspense><DeferredFillView view="CustomFontFeedback" customFont={customFont} desk={desk} arabic={arabic} /></Suspense>
        )}
      </div>
      {(desk.template || desk.roster || desk.groupByColumn !== null) && <Suspense><DeferredFillView view="FilenameOptions" desk={desk} arabic={arabic} /></Suspense>}
      <label className="output-mode zip-mode">
        <input type="checkbox" data-testid="flatten-zip" checked={desk.flattenZip} disabled={desk.exporting}
          onChange={(event) => desk.changeFlattenZip(event.currentTarget.checked)} />
        <span>{labels.flattenZip}</span>
      </label>
      {desk.template && <Suspense><DeferredFillView view="PrintLayout" desk={desk} arabic={arabic} /></Suspense>}
      <label className="output-mode">
        <input type="checkbox" data-testid="include-cover-sheet" checked={desk.includeCoverSheet} disabled={desk.exporting}
          onChange={(event) => desk.changeIncludeCoverSheet(event.currentTarget.checked)} />
        <span>{labels.includeCoverSheet}</span>
      </label>
      {desk.includeCoverSheet && (
        <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
          <DeferredFillView view="CoverOptions" desk={desk} language={language} />
        </Suspense>
      )}
      <WatermarkControls settings={desk.watermark} change={desk.changeWatermark} disabled={desk.exporting}
        invalid={desk.watermarkBlocked} arabic={arabic} />
      <details className="qr-stamp" open={desk.qrOpen} onToggle={(event) => desk.setQrOpen(event.currentTarget.open)}>
        <summary data-testid="qr-stamp-toggle">
          {arabic ? 'رمز QR للطباعة (اختياري)' : language.locale === 'zh-CN' ? '打印二维码印章（可选）' : 'Print QR stamp (optional)'}
        </summary>
        {desk.qrOpen && (
          <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
            <DeferredFillView view="QrStampOptions" desk={desk} arabic={arabic} />
          </Suspense>
        )}
      </details>
      {(desk.template || desk.roster) && <Suspense><DeferredFillView view="ReviewAndDispatchOptions" desk={desk} language={language} /></Suspense>}
      {desk.template && desk.sheet && (
        <Suspense>
          <DeferredFillView view="BatchDraftControls" key={desk.sourceRevision} desk={desk} arabic={arabic} />
        </Suspense>
      )}
    </>
  );
}
