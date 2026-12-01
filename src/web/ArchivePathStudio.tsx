import type { ArchivePathSanitization, ArchivePathSettings } from '../core/archive/path-planner';
import { Filename } from './Filename';
import { fillLabel } from './labels';
import type { ArchivePathProblem, useWorkbench } from './useWorkbench';
import './archive-path-studio.css';

const en = {
  enabled: 'Use custom archive paths',
  grouped: 'Set “Group files by column” to None to use custom paths.',
  folder: 'Folder pattern',
  help: 'Separate folders with /, up to four levels. Use exact roster headers inside braces. Leave blank for the ZIP root.',
  localDate: 'The date chip uses the day the roster was opened when there is no Date column.',
  mode: 'Filename character mode',
  preserve: 'Preserve Arabic',
  ascii: 'ASCII-safe',
  scope: 'First five paths in the current ZIP selection',
  provisional: 'First five planned paths. ZIP export uses the rows that pass preflight.',
  addRoster: 'Add a roster to preview ZIP paths.',
  noSelection: 'Select at least one ready row to preview its ZIP path.',
  adjustments: '{count} of {total} paths adjusted',
  row: 'Row',
  problems: {
    loading: 'Loading the archive path planner…',
    unavailable: 'The archive path planner could not load. Reopen the workbench and try again.',
    invalid: 'Check the folder pattern. Use up to four levels and remove empty levels, absolute paths, and . or .. segments.',
    missing: 'The folder pattern refers to a column missing from this roster. Use a current roster header.',
    protected: 'The folder pattern uses a protected column. Remove it to preview and export review copies.',
  } satisfies Record<ArchivePathProblem, string>,
  reasons: {
    sanitized: 'Unsafe characters removed',
    'reserved-name': 'Reserved name adjusted',
    transliterated: 'Converted to ASCII',
    truncated: 'Path shortened',
    'collision-dedup': 'Duplicate suffix added',
  } satisfies Record<ArchivePathSanitization, string>,
};

const ar: typeof en = {
  enabled: 'استخدم مسارات مخصّصة للأرشيف',
  grouped: 'اختر «بلا تجميع» في إعداد التجميع حسب العمود لاستخدام المسارات المخصّصة.',
  folder: 'نمط مسار المجلدات',
  help: 'افصل بين المجلدات بالشرطة المائلة، بحد أقصى أربعة مستويات. ضع أسماء أعمدة الجدول كما هي بين الأقواس. اترك النمط فارغًا لحفظ الملفات في جذر الأرشيف.',
  localDate: 'عند غياب عمود التاريخ، يضيف زر التاريخ تاريخ فتح الجدول.',
  mode: 'أحرف أسماء الملفات',
  preserve: 'احتفظ بالأحرف العربية',
  ascii: 'استخدم أحرف ASCII فقط',
  scope: 'أول خمسة مسارات في تحديد التصدير الحالي',
  provisional: 'أول خمسة مسارات مخططة. يشمل التصدير الصفوف التي تجتاز الفحص المسبق.',
  addRoster: 'أضف جدولًا لمعاينة مسارات الأرشيف.',
  noSelection: 'حدّد صفًا جاهزًا على الأقل لمعاينة مساره في الأرشيف.',
  adjustments: 'عُدّل {count} من أصل {total} مسارًا',
  row: 'الصف',
  problems: {
    loading: 'جارٍ تحميل أداة تخطيط مسارات الأرشيف…',
    unavailable: 'تعذّر تحميل أداة تخطيط مسارات الأرشيف. أعد فتح التطبيق ثم حاول مجددًا.',
    invalid: 'راجع نمط المجلدات. استخدم أربعة مستويات على الأكثر، وتجنّب المستويات الفارغة والمسارات المطلقة ومجلدات النقطة والنقطتين.',
    missing: 'يتضمن نمط المجلدات عمودًا غير موجود في الجدول الحالي. استخدم اسم عمود من هذا الجدول.',
    protected: 'يتضمن نمط المجلدات عمودًا محميًا. أزله لمعاينة نسخ المراجعة وتصديرها.',
  },
  reasons: {
    sanitized: 'أُزيلت أحرف غير صالحة',
    'reserved-name': 'عُدّل اسم محجوز',
    transliterated: 'حُوّل إلى أحرف ASCII',
    truncated: 'اختُصر المسار',
    'collision-dedup': 'أُضيف رقم لتمييز المسار المكرّر',
  },
};

const zh: typeof en = {
  enabled: '启用自定义归档路径',
  grouped: '将「按列分组」设为无后才能启用自定义归档路径。',
  folder: '文件夹路径规则',
  help: '用 / 分隔最多四级子目录，在双大括号中填写准确的表格列名；留空则直接放入 ZIP 根目录。',
  localDate: '没有日期列时，日期占位符默认采用打开表格当天的本地日期。',
  mode: '文件名字符模式',
  preserve: '保留阿拉伯语字符',
  ascii: '仅限 ASCII 字符',
  scope: '当前 ZIP 选中范围的前五条路径预览',
  provisional: '前五条预计路径（导出 ZIP 时仅包含通过预检的记录）。',
  addRoster: '请先添加表格以预览 ZIP 归档路径。',
  noSelection: '请至少选择一条通过预检的记录以预览归档路径。',
  adjustments: '已自动规范 {count} / {total} 条路径',
  row: '行',
  problems: {
    loading: '正在加载归档路径规划器…',
    unavailable: '未能加载归档路径规划器，请重新打开工作台后重试。',
    invalid: '请检查文件夹规则：最多四级目录，移除空层级、绝对路径以及 . 或 .. 片段。',
    missing: '文件夹规则引用了当前表格不存在的列，请使用现有列名。',
    protected: '文件夹规则引用了受保护的隐藏列，请先移除该列再预览或导出审阅版。',
  },
  reasons: {
    sanitized: '已移除非法字符',
    'reserved-name': '已调整系统保留名称',
    transliterated: '已转为 ASCII 字符',
    truncated: '路径已缩短',
    'collision-dedup': '已添加重名序号',
  },
};

export default function ArchivePathStudio({ desk, arabic }: { desk: ReturnType<typeof useWorkbench>; arabic: boolean }) {
  const isZh = !arabic && typeof document !== 'undefined' && document.documentElement.lang === 'zh-CN';
  const copy = arabic ? ar : isZh ? zh : en;
  const { archivePathSettings: settings, archivePathProblem: problem, changeArchivePathSettings: change, exporting } = desk;
  const headers = desk.sheet?.headers ?? [];
  const header = (english: string, localized: string) => headers.find(value => value.toLowerCase() === english) ?? headers.find(value => value === localized);
  const department = header('department', 'القسم');
  const date = header('date', 'التاريخ');
  const id = header('id', 'المعرّف');
  const tokens = [department && `{{${department}}}`, date ? `{{${date}}}` : '[[@TODAY_ISO]]', id && `{{${id}}}`]
    .filter(token => token !== undefined);
  const plan = desk.output.archivePaths;
  const scope = desk.results ? desk.exportScope.selectedRowNumbers : undefined;
  const total = scope?.length ?? plan?.rows.length ?? 0;
  let adjusted = 0;
  const display: { rowNumber: number; path: NonNullable<typeof plan>['rows'][number] }[] = [];
  if (plan) {
    for (let index = 0; index < total; index++) {
      const rowNumber = scope?.[index] ?? index + 1;
      const path = plan.rows[rowNumber - 1]!;
      if (path.pathSanitizations.length) adjusted++;
      if (index < 5) display.push({ rowNumber, path });
    }
  }
  const grouped = desk.groupByColumn !== null;
  const error = problem && problem !== 'loading';

  return <div className="archive-path-controls">
    <label className="output-mode">
      <input type="checkbox" data-testid="archive-path-enabled" checked={Boolean(settings)} disabled={exporting || grouped}
        aria-describedby={grouped ? 'archive-path-grouped' : undefined}
        onChange={(event) => change(event.currentTarget.checked ? { folderPattern: '', filenameMode: 'preserve-arabic' } : undefined)} />
      <span>{copy.enabled}</span>
    </label>
    {grouped && <p id="archive-path-grouped" className="quiet">{copy.grouped}</p>}
    {settings && <>
      <label className="full-control">
        {copy.folder}
        <input type="text" dir="ltr" data-testid="archive-folder-pattern" value={settings.folderPattern} disabled={exporting}
          aria-describedby={error ? 'archive-folder-help archive-path-problem' : 'archive-folder-help'}
          aria-invalid={error || undefined} spellCheck={false}
          onChange={(event) => change({ ...settings, folderPattern: event.currentTarget.value })} />
      </label>
      <small id="archive-folder-help">{copy.help}</small>
      <div className="actions compact archive-token-chips">
        {tokens.map(token => <button type="button" className="button secondary" key={token} disabled={exporting}
          onClick={() => {
            const separator = settings.folderPattern && !settings.folderPattern.endsWith('/') ? '/' : '';
            change({ ...settings, folderPattern: settings.folderPattern + separator + token });
          }}>
          <bdi dir="ltr">{token}</bdi>
        </button>)}
      </div>
      {!date && <small>{copy.localDate}</small>}
      <label className="full-control">
        {copy.mode}
        <select data-testid="archive-filename-mode" value={settings.filenameMode} disabled={exporting}
          onChange={(event) => change({ ...settings, filenameMode: event.currentTarget.value as ArchivePathSettings['filenameMode'] })}>
          <option value="preserve-arabic">{copy.preserve}</option>
          <option value="ascii-safe">{copy.ascii}</option>
        </select>
      </label>
      {problem ? <p id="archive-path-problem" role={error ? 'alert' : 'status'} className={error ? 'alert' : 'quiet'}>{copy.problems[problem]}</p>
        : display.length ? <div className="archive-path-preview">
          <p className="quiet">{scope ? copy.scope : copy.provisional}</p>
          <p role="status" className={adjusted ? 'archive-path-warning' : 'quiet'} data-testid="archive-adjustment-count" data-count={adjusted}>
            {fillLabel(copy.adjustments, { count: adjusted, total })}
          </p>
          <ol className="archive-path-list" role="list">
            {display.map(({ rowNumber, path }) => <li key={rowNumber}>
              <div data-testid="archive-preview-path"><Filename name={path.zipPath} /></div>
              <small>{copy.row}{' '}{rowNumber}{path.pathSanitizations.map(reason => ` · ${copy.reasons[reason]}`)}</small>
            </li>)}
          </ol>
        </div> : <p className="quiet" role="status">{desk.rows.length ? copy.noSelection : copy.addRoster}</p>}
    </>}
  </div>;
}
