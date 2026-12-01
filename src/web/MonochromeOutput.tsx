import type { useWorkbench } from './useWorkbench';

export default function MonochromeOutput({ desk, arabic }: { desk: ReturnType<typeof useWorkbench>; arabic: boolean }) {
  const isZh = !arabic && typeof document !== 'undefined' && document.documentElement.lang === 'zh-CN';
  const checked = desk.colorMode === 'monochrome-print';
  return <div className="monochrome-output">
    <label className="output-mode">
      <input type="checkbox" data-testid="monochrome-print-output" checked={checked} disabled={desk.exporting}
        aria-describedby={checked ? 'monochrome-output-scope' : undefined}
        onChange={(event) => desk.changeColorMode(event.currentTarget.checked ? 'monochrome-print' : 'color')} />
      <span>{arabic ? <>تصدير ملفات <bdi dir="ltr">PDF</bdi> أحادية اللون للطباعة <bdi dir="ltr">(DeviceGray)</bdi></>
        : isZh ? '导出灰度打印 PDF' : 'Emit DeviceGray monochrome print PDFs'}</span>
    </label>
    {checked && <>
      <p className="quiet" id="monochrome-output-scope">{arabic ? 'تحتفظ رسومات القالب الأصلي بألوانها. نسب التباين أدناه تخص عناصر الطباعة التي يضيفها ArabiForm على ورق أبيض.'
        : isZh ? '原模板图案保持原色；下方对比度适用于 ArabiForm 在白纸上新增的打印元素。'
          : 'Original template artwork keeps its colors. Contrast below applies to print elements added by ArabiForm on white paper.'}</p>
      <p className="tag tag-pass" role="status" data-testid="monochrome-contrast">
        {arabic ? <>رمز <bdi dir="ltr">QR 21:1</bdi> · النص <bdi dir="ltr">21:1</bdi> · الختم <bdi dir="ltr">≥ 10:1</bdi></>
          : isZh ? '二维码 21:1 · 文本 21:1 · 印章 ≥ 10:1' : 'QR 21:1 · Text 21:1 · Seal ≥ 10:1'}
      </p>
    </>}
  </div>;
}
