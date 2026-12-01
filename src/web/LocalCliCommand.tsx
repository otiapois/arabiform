import { lazy, Suspense, useRef, useState } from 'react';
import type { useWorkbench } from './useWorkbench';
import './local-cli-command.css';

const CliRecipeSlot = lazy(() => import('./components/CliRecipeSlot'));

const en = {
  setup: 'Run this from your local ArabiForm checkout with the npm bundled with Node.js. Replace the example PDF, roster, and output paths.',
  preset: 'Choose the PDF and roster and use Export mapping preset. Update the JSON path if needed and export a fresh preset after changing settings.',
  blocked: 'Resolve the current worksheet, grouping, mapping, or print settings before using this command.',
  archiveBlocked: 'Resolve the archive path settings before exporting a preset for this command.',
  scope: 'The command checks the entire source roster and writes PDFs only if all rows pass. Apply any browser edits to your source roster first.',
  tabOnly: 'Custom fonts and source fingerprints on the cover are tab settings. The mapping preset does not carry them to the CLI.',
  date: 'For a future run, update or remove the date to control date-based values.',
  command: 'Fill command',
  sheet: 'Worksheet',
  grouping: 'Group by',
  copy: 'Copy command',
  copied: 'Command copied.',
  copyFailed: 'Clipboard unavailable. The command is selected for manual copying.',
  lookup: 'A lookup table is attached. Run the local CLI with both sources, both key columns, and any selected worksheets.',
};

const ar: typeof en = {
  setup: 'شغّل الأمر من مجلد مشروع ArabiForm على جهازك باستخدام npm المرفق مع Node.js، واستبدل مسارات القالب والجدول ومجلد النتائج.',
  preset: 'اختر ملف PDF والجدول ثم اضغط «صدّر إعدادات الربط». عدّل مسار ملف JSON عند الحاجة، وصدّر ملف إعدادات جديدًا بعد كل تغيير.',
  blocked: 'صحّح ورقة العمل أو التجميع أو ربط الحقول أو إعدادات الطباعة قبل تشغيل هذا الأمر.',
  archiveBlocked: 'صحّح إعدادات مسار الأرشيف قبل تصدير إعدادات الربط لهذا الأمر.',
  scope: 'يفحص الأمر جميع صفوف الجدول الأصلي، ويُنشئ ملفات PDF فقط إذا اجتازت جميع الصفوف الفحص. طبّق تعديلات المتصفح على الجدول الأصلي أولًا.',
  tabOnly: 'تبقى الخطوط المخصصة وبصمات ملفات المصدر على الغلاف ضمن إعدادات علامة التبويب، ولا ينقلها ملف إعدادات الربط إلى سطر الأوامر.',
  date: 'في الدفعات المقبلة، غيّر التاريخ أو احذفه لتحديد كيفية حساب القيم المعتمدة على التاريخ.',
  command: 'أمر التعبئة',
  sheet: 'ورقة العمل',
  grouping: 'التجميع حسب',
  copy: 'انسخ الأمر',
  copied: 'تم نسخ الأمر.',
  copyFailed: 'تعذّر الوصول إلى الحافظة. حُدّد نص الأمر لنسخه يدويًا.',
  lookup: 'جدول البحث مرفق. عند تشغيل سطر الأوامر، حدّد الملفين وعمودي المفتاح وأوراق العمل التي اخترتها.',
};

const zh: typeof en = {
  setup: '请在本机 ArabiForm 项目目录运行以下命令，并把示例 PDF、表格与输出目录替换为实际路径。',
  preset: '选择 PDF 和表格后点击「导出映射预设」；修改设置后请重新导出最新的 JSON 预设文件。',
  blocked: '请先修正当前工作表、分组、字段映射或打印设置，再使用命令行导出。',
  archiveBlocked: '请先修正归档路径设置，再导出命令行所需的映射预设。',
  scope: '命令会检查源表格的全部行，仅在所有行均通过预检时写入 PDF；浏览器内的修改需先同步回源表格。',
  tabOnly: '自定义字体与封面指纹仅在当前标签页生效，不会随映射预设写入命令行。',
  date: '后续批次运行时，可修改或移除日期参数以控制基于日期的计算值。',
  command: '批量填表命令',
  sheet: '工作表',
  grouping: '分组列',
  copy: '复制命令',
  copied: '命令已复制。',
  copyFailed: '无法访问剪贴板，已选中命令以便手动复制。',
  lookup: '当前已附加查找表，运行本地命令行时请同时传入两份源文件、关联列及对应工作表。',
};

function nameArgument(flag: '--sheet' | '--group-by', value: string): string {
  // Bare arguments must survive both POSIX shells and the Windows npm.cmd wrapper.
  if (/^[A-Za-z0-9]/.test(value) && !/[^A-Za-z0-9_.-]/.test(value)) return `${flag} ${value}`;
  const bytes = Array.from(new TextEncoder().encode(value), (byte) => String.fromCharCode(byte)).join('');
  const encoded = btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${flag}-base64url ${encoded}`;
}

export default function LocalCliCommand({ desk, arabic }: { desk?: ReturnType<typeof useWorkbench>; arabic: boolean }) {
  const chinese = !arabic && typeof document !== 'undefined' && document.documentElement.lang === 'zh-CN';
  const labels = arabic ? ar : chinese ? zh : en;
  const sourceDate = desk?.roster?.localDate;
  const sheetName = desk?.roster?.sheetName;
  const groupBy = desk?.groupByColumn;
  const command = [
    'npm run arabiform-cli -- --mode fill --template template.pdf',
    sheetName === undefined ? '--roster roster.csv' : '--roster roster.xlsx',
    '--preset arabiform-mapping-preset.json --out-dir output',
    sheetName ? nameArgument('--sheet', sheetName) : undefined,
    `--imposition ${desk?.printLayout ?? '1-up'}`,
    groupBy ? nameArgument('--group-by', groupBy) : undefined,
    desk?.includeCoverSheet ? '--cover' : undefined,
    desk?.colorMode === 'monochrome-print' ? '--monochrome-print' : undefined,
    sourceDate?.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(sourceDate) ? `--date ${sourceDate}` : undefined,
    '--strict',
  ].filter(Boolean).join(' ');
  const commandField = useRef<HTMLTextAreaElement>(null);
  const [notice, setNotice] = useState<{ command: string; text: string }>();
  const [recipeOpen, setRecipeOpen] = useState(false);
  const starter = desk?.template?.starter;

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      setNotice({ command, text: labels.copied });
    } catch {
      commandField.current?.focus();
      commandField.current?.select();
      setNotice({ command, text: labels.copyFailed });
    }
  }

  if (desk?.lookup) return <p className="quiet cli-command-content" role="status">{labels.lookup}</p>;

  return (
    <div className="cli-command-content">
      <p className="quiet">{labels.setup}</p>
      <p className="quiet">{labels.preset}</p>
      {arabic && desk?.includeCoverSheet && desk?.coverLanguage === 'auto' && <p className="quiet">
        يستخدم الأمر الإنجليزية للغلاف عند اختيار «لغة واجهة التطبيق». اختر «العربية» أو «ثنائي اللغة» قبل تصدير إعدادات الربط.
      </p>}
      {(desk?.roster?.sheetError || desk?.groupingBlocked || desk?.printSettingsBlocked || desk?.virtualTemplateBlocked || desk?.conditionalSaveBlocked) && (
        <p className="alert" role="status">{desk.archivePathBlocked ? labels.archiveBlocked : labels.blocked}</p>
      )}
      {(sheetName || groupBy) && <p className="quiet">
        {sheetName && <span>{labels.sheet}{' '}<bdi dir="auto">{sheetName}</bdi></span>}
        {sheetName && groupBy && ' · '}
        {groupBy && <span>{labels.grouping}{' '}<bdi dir="auto">{groupBy}</bdi></span>}
      </p>}
      <label className="full-control">
        {labels.command}
        <textarea ref={commandField} data-testid="cli-command-code" readOnly spellCheck={false} dir="ltr" lang="en" rows={5} value={command} />
      </label>
      <div className="actions compact">
        <button type="button" className="button secondary" data-testid="cli-command-copy" onClick={() => void copyCommand()}>{labels.copy}</button>
      </div>
      <p className="quiet cli-command-status" role="status" data-testid="cli-command-status">{notice?.command === command ? notice.text : ''}</p>
      <p className="quiet">{labels.scope}</p>
      {(desk?.customFont || desk?.includeCustody) && <p className="quiet">{labels.tabOnly}</p>}
      {sourceDate && <p className="quiet">{labels.date}</p>}
      <section data-testid="starter-cli-recipe">
        <button type="button" aria-expanded={recipeOpen} aria-controls="starter-cli-recipe-fields" onClick={() => setRecipeOpen(open => !open)}>
          {chinese ? '模板命令行配方' : arabic ? 'وصفة سطر الأوامر للقالب الجاهز' : 'Starter CLI recipe'}
        </button>
        <div id="starter-cli-recipe-fields" hidden={!recipeOpen}>
          {recipeOpen && <Suspense>
            <CliRecipeSlot key={`${desk?.sourceRevision}:${desk?.roster?.name}:${starter}`} locale={chinese ? 'zh-CN' : arabic ? 'ar' : 'en'}
              starter={starter} desk={desk} />
          </Suspense>}
        </div>
      </section>
    </div>
  );
}
