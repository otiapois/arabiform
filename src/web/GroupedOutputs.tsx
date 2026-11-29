import { fillLabel } from './labels';
import type { useWorkbench } from './useWorkbench';
import './grouped-outputs.css';

type Desk = ReturnType<typeof useWorkbench>;

const en = {
  label: 'Group files by column',
  none: 'None (single folder)',
  missing: 'This column is missing from the active roster. Choose an available column or None to enable ZIP export and audits.',
  protected: 'Choose another grouping column or turn off grouping to export review copies.',
  customPaths: 'Turn off custom archive paths to group files by a column.',
  summary: '{rows} ready rows in {groups} groups. The Clean PDFs ZIP puts each group in its own folder.',
  details: 'Group folders and row counts',
  blank: 'Ready rows with a blank group value go into',
  split: 'Download Split Merged PDFs by Group',
};

const ar: typeof en = {
  label: 'تجميع الملفات حسب العمود',
  none: 'بلا تجميع (مجلد واحد)',
  missing: 'هذا العمود غير موجود في الجدول الحالي. اختر عمودًا متاحًا أو «بلا تجميع» لتتمكن من تنزيل ملف ZIP وتقارير الفحص.',
  protected: 'اختر عمود تجميع آخر أو أوقف التجميع لتصدير نسخ المراجعة.',
  customPaths: 'أوقف مسارات الأرشيف المخصّصة لتجميع الملفات حسب عمود.',
  summary: 'الصفوف الجاهزة: {rows}، المجموعات: {groups}. يضع ملف ZIP كل مجموعة في مجلد مستقل.',
  details: 'مجلدات المجموعات وعدد صفوفها',
  blank: 'للصفوف الجاهزة التي لا تحمل قيمة للمجموعة مجلد خاص.',
  split: 'تنزيل ملفات PDF المدمجة لكل مجموعة',
};

export function GroupingControl({ desk, arabic }: { desk: Desk; arabic: boolean }) {
  const copy = arabic ? ar : en;
  const missing = desk.groupingBlocked && !desk.groupProtected;
  const problem = desk.groupProtected ? 'grouping-column-protected' : missing ? 'grouping-column-missing' : undefined;
  const customPaths = Boolean(desk.archivePathSettings);
  return (
    <>
      <label className="full-control">
        {copy.label}
        <select data-testid="group-by-column" value={desk.groupByColumn ?? ''} disabled={desk.exporting || customPaths}
          aria-invalid={desk.groupingBlocked || undefined}
          aria-describedby={customPaths ? 'grouping-custom-paths' : problem}
          onChange={(event) => desk.changeGrouping(event.currentTarget.value || null)}>
          <option value="">{copy.none}</option>
          {missing && <option value={desk.groupByColumn!} dir="auto" disabled>{desk.groupByColumn}</option>}
          {desk.sheet?.headers.map((header) => <option key={header} value={header} dir="auto">{header}</option>)}
        </select>
      </label>
      {customPaths && <p id="grouping-custom-paths" className="quiet">{copy.customPaths}</p>}
      {problem && <p role="alert" className="alert" id={problem} data-testid={problem}>{desk.groupProtected ? copy.protected : copy.missing}</p>}
    </>
  );
}

export function GroupedSummary({ desk, arabic }: { desk: Desk; arabic: boolean }) {
  const copy = arabic ? ar : en;
  const scope = new Set(desk.exportScope.selectedRowNumbers);
  const groups = desk.grouping!.groups.flatMap((group) => {
    const count = group.rowNumbers.filter((row) => scope.has(row)).length;
    return count ? [{ ...group, count }] : [];
  });
  const blank = groups.find(({ groupValue }) => groupValue === null);
  return (
    <div className="grouped-summary" data-testid="grouped-export-summary">
      <p role="status">{fillLabel(copy.summary, { rows: scope.size, groups: groups.length })}</p>
      {blank && <p>{copy.blank}{' '}{arabic && <>اسم المجلد{' '}</>}<bdi dir="ltr">{blank.folder}</bdi>{!arabic && '.'}</p>}
      {groups.length > 0 && (
        <details>
          <summary>{copy.details}</summary>
          <ul>
            {groups.map(({ folder, groupValue, count }) => (
              <li key={folder}>
                <bdi dir="auto">{folder}</bdi>
                {groupValue !== null && groupValue !== folder && <> (<bdi dir="auto">{groupValue}</bdi>)</>}
                {' · '}{count}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function SplitDownload({ desk, arabic }: { desk: Desk; arabic: boolean }) {
  return (
    <button type="button" className="button secondary split-download" data-testid="download-split"
      disabled={!desk.exportCount || desk.exporting || desk.printSettingsBlocked} onClick={() => desk.download('split')}>
      {(arabic ? ar : en).split}{' '}<bdi dir="ltr">(.zip)</bdi>
    </button>
  );
}
