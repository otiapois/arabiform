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

export default function ArchivePathStudio({ desk, arabic }: { desk: ReturnType<typeof useWorkbench>; arabic: boolean }) {
  const copy = arabic ? ar : en;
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
