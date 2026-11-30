import { useRef, useState } from 'react';
import { buildCliRecipe, CliRecipeError, getCliRecipeDefaults } from '../../core/cli/recipe-builder';
import type { MenaStarterId } from '../../core/templates/mena-starter-ids';
import type { WorkbenchLocale } from '../labels';
import { saveDownload } from '../resources';
import type { useWorkbench } from '../useWorkbench';

const copy = {
  en: {
    choose: 'Load a MENA starter template and a roster to build its command.',
    setup: 'Run from your local ArabiForm checkout. Set the roster path relative to that folder or enter an absolute path.',
    roster: 'Local roster path', directory: 'Output directory', naming: 'Workbench filename pattern',
    tokens: 'Automatic fields', currency: 'Currency', perRow: 'From each source row', none: 'None',
    shell: 'Shell', command: 'Starter command', build: 'Build command', copy: 'Copy starter command',
    download: 'Download command', copied: 'Starter command copied.', manual: 'Select and copy the command manually.',
    invalid: 'Check the roster path, output directory, and filename pattern. Remove unsupported characters and use a valid .csv or .xlsx roster path.',
    invalidCurrency: 'Correct the roster currency values before generating a recipe.',
  },
  ar: {
    choose: 'حمّل قالبًا جاهزًا للشرق الأوسط وشمال أفريقيا وجدولًا لإنشاء أمر التشغيل.',
    setup: 'شغّل الأمر من مجلد ArabiForm المحلي. أدخل مسار الجدول بالنسبة إلى هذا المجلد أو أدخل مساره الكامل.',
    roster: 'مسار الجدول المحلي', directory: 'مجلد النتائج', naming: 'نمط اسم الملف في مساحة العمل',
    tokens: 'الحقول التلقائية', currency: 'العملة', perRow: 'من كل صف في الجدول', none: 'لا يوجد',
    shell: 'واجهة الأوامر', command: 'أمر تشغيل القالب', build: 'أنشئ أمر التشغيل', copy: 'انسخ أمر تشغيل القالب',
    download: 'نزّل أمر التشغيل', copied: 'تم نسخ أمر تشغيل القالب.', manual: 'حدّد الأمر وانسخه يدويًا.',
    invalid: 'راجع مسار الجدول ومجلد النتائج ونمط اسم الملف. أزل الأحرف غير المدعومة واستخدم مسار ملف CSV أو XLSX.',
    invalidCurrency: 'صحّح رموز العملة في الجدول قبل إنشاء الوصفة.',
  },
  'zh-CN': {
    choose: '载入中东和北非常用模板与表格以生成命令。',
    setup: '在本机 ArabiForm 项目目录运行命令。填写相对于该目录的表格路径或绝对路径。',
    roster: '本机表格路径', directory: '输出目录', naming: '工作区文件命名规则',
    tokens: '自动计算字段', currency: '币种', perRow: '按表格各行取值', none: '无',
    shell: '终端类型', command: '模板命令', build: '生成命令', copy: '复制模板命令',
    download: '下载命令', copied: '已复制模板命令。', manual: '请手动选择并复制命令。',
    invalid: '核对表格路径、输出目录和命名规则。移除不支持的字符，并填写有效的 CSV 或 XLSX 路径。',
    invalidCurrency: '请先修正表格中的币种，再生成命令。',
  },
};

type Desk = ReturnType<typeof useWorkbench>;

export default function CliRecipeSlot({ locale, starter, desk }: {
  locale: WorkbenchLocale;
  starter?: MenaStarterId;
  desk?: Desk;
}) {
  const labels = copy[locale];
  const [rosterPath, setRosterPath] = useState(desk?.roster?.name ?? '');
  const [outDir, setOutDir] = useState('output');
  const [shell, setShell] = useState<'posix' | 'powershell'>('posix');
  const [generated, setGenerated] = useState<{ key: string; recipe?: ReturnType<typeof buildCliRecipe>; failed?: boolean }>();
  const [copied, setCopied] = useState<{ command: string; ok: boolean }>();
  const commandField = useRef<HTMLTextAreaElement>(null);

  if (!starter || !desk?.roster || !desk.rows.length) return <p>{labels.choose}</p>;

  const { automaticTokens, supportedCurrencies } = getCliRecipeDefaults(starter);
  const allowedCurrencies: readonly string[] = supportedCurrencies;
  const rowCurrencies = supportedCurrencies.length ? [...new Set(desk.rows.map(row => row.values.Currency?.trim().toUpperCase()))] : [];
  const invalidCurrency = rowCurrencies.some(currency => !currency || !allowedCurrencies.includes(currency));
  const currency = !invalidCurrency && rowCurrencies.length === 1 ? rowCurrencies[0] : undefined;
  const filenamePattern = desk.pattern;
  const key = JSON.stringify([starter, rosterPath, outDir, filenamePattern, currency, invalidCurrency]);
  const current = generated?.key === key ? generated : undefined;
  const command = current?.recipe?.[shell];

  function build(templateId: MenaStarterId) {
    if (invalidCurrency) return;
    setCopied(undefined);
    try {
      const recipe = buildCliRecipe({ templateId, rosterPath, outDir, filenamePattern, currency });
      setGenerated({ key, recipe });
    } catch (error) {
      if (!(error instanceof CliRecipeError)) throw error;
      setGenerated({ key, failed: true });
    }
  }

  async function copyCommand() {
    if (!command) return;
    try {
      await navigator.clipboard.writeText(command);
      setCopied({ command, ok: true });
    } catch {
      commandField.current?.focus();
      commandField.current?.select();
      setCopied({ command, ok: false });
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); build(starter); }}>
      <p>{labels.setup}</p>
      <label className="full-control">{labels.roster}
        <input data-testid="starter-recipe-roster" dir="ltr" value={rosterPath} onChange={event => setRosterPath(event.target.value)} required />
      </label>
      <label className="full-control">{labels.directory}
        <input data-testid="starter-recipe-output-dir" dir="ltr" value={outDir} onChange={event => setOutDir(event.target.value)} required />
      </label>
      <dl>
        <dt>{labels.naming}</dt><dd><bdi dir="ltr">{filenamePattern}</bdi></dd>
        <dt>{labels.tokens}</dt><dd><bdi dir="ltr">{automaticTokens.join(', ') || labels.none}</bdi></dd>
        <dt>{labels.currency}</dt><dd><bdi dir="auto">{currency ?? (supportedCurrencies.length ? labels.perRow : labels.none)}</bdi></dd>
      </dl>
      <label className="full-control">{labels.shell}
        <select data-testid="starter-recipe-shell" value={shell} onChange={event => {
          setShell(event.target.value === 'powershell' ? 'powershell' : 'posix');
          setCopied(undefined);
        }}>
          <option value="posix">POSIX</option>
          <option value="powershell">PowerShell</option>
        </select>
      </label>
      <button type="submit" data-testid="starter-recipe-build" disabled={invalidCurrency}>{labels.build}</button>
      {command && <>
        <label className="full-control">{labels.command}
          <textarea ref={commandField} data-testid="starter-recipe-command" readOnly spellCheck={false} dir="ltr" lang="en" rows={4} value={command} />
        </label>
        <button type="button" data-testid="starter-recipe-copy" onClick={() => void copyCommand()}>{labels.copy}</button>{' '}
        <button type="button" data-testid="starter-recipe-download" onClick={() => saveDownload(command, starter + '-' + shell + '-command.txt', 'text/plain;charset=utf-8')}>
          {labels.download}
        </button>
      </>}
      <p role="status">{invalidCurrency ? labels.invalidCurrency : current?.failed ? labels.invalid
        : command && copied?.command === command ? (copied.ok ? labels.copied : labels.manual) : ''}</p>
    </form>
  );
}
