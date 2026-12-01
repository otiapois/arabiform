import FilePicker from './FilePicker';
import { errorCode } from './resources';
import { sourceProblem } from './source-problems';
import type { useWorkbench } from './useWorkbench';
import './lookup-join.css';

const en = {
  table: 'Lookup table', choose: 'Choose lookup table', empty: 'No lookup table selected',
  worksheet: 'Lookup worksheet', primaryKey: 'Primary Key', lookupKey: 'Lookup Key', placeholder: 'Choose an exact column',
  chooseKeys: 'Choose both keys to check exact matches. Leading zeros are kept.',
  choosePrimary: 'Choose a primary roster to compare with the lookup table.',
  policy: 'Unmatched Primary Keys', hold: 'Hold unmatched rows', allow: 'Allow blank joined fields',
  demo: 'Synthetic Bilingual HR Employees + Departments Lookup Demo', remove: 'Remove lookup table',
  readError: 'The lookup table could not be read. Replace or remove it to continue.',
  blocked: 'Lookup blocked', ready: 'Lookup ready', matches: 'matched',
  duplicate: 'Duplicate lookup key', unmatched: 'Unmatched primary key', blank: 'Blank lookup key',
  missing: 'A selected key column is missing. Select a column from the active worksheet.',
  row: 'Row', rows: 'Rows', emptyKey: '(blank)',
};

const ar: typeof en = {
  table: 'جدول البحث', choose: 'اختر جدول البحث', empty: 'لم يُختَر جدول بحث بعد',
  worksheet: 'ورقة جدول البحث', primaryKey: 'مفتاح الجدول الأساسي', lookupKey: 'مفتاح جدول البحث', placeholder: 'اختر عمودًا',
  chooseKeys: 'اختر المفتاحين لفحص التطابق الحرفي. تُحفظ الأصفار في بداية القيم.',
  choosePrimary: 'اختر جدولًا أساسيًا لمقارنته بجدول البحث.',
  policy: 'مفاتيح الجدول الأساسي غير المطابقة', hold: 'حجز الصفوف غير المطابقة', allow: 'السماح بحقول ربط فارغة',
  demo: 'نموذج اصطناعي ثنائي اللغة للموظفين والأقسام', remove: 'إزالة جدول البحث',
  readError: 'تعذّرت قراءة جدول البحث. استبدله أو أزله للمتابعة.',
  blocked: 'الربط متوقّف', ready: 'الربط جاهز', matches: 'تطابق',
  duplicate: 'مفتاح بحث مكرّر', unmatched: 'مفتاح أساسي غير مطابق', blank: 'مفتاح بحث فارغ',
  missing: 'عمود المفتاح المحدد غير موجود. اختر عمودًا من ورقة العمل الحالية.',
  row: 'الصف', rows: 'الصفوف', emptyKey: '(فارغ)',
};

const zh: typeof en = {
  table: '查找表', choose: '选择查找表', empty: '未选择查找表',
  worksheet: '查找工作表', primaryKey: '主表关联列', lookupKey: '查找表关联列', placeholder: '选择精确匹配列',
  chooseKeys: '选择两侧关联列以执行精确匹配，保留前导零。',
  choosePrimary: '请先选择主名单表以与查找表关联。',
  policy: '未匹配主表键值处理', hold: '暂扣未匹配行', allow: '允许关联字段留空',
  demo: '试用双语人事员工与部门查找表样例', remove: '移除查找表',
  readError: '无法读取该查找表，请替换或移除后继续。',
  blocked: '查找关联已阻断', ready: '查找关联已就绪', matches: '已匹配',
  duplicate: '查找键重复', unmatched: '主表键值未匹配', blank: '查找键为空',
  missing: '所选关联列缺失，请从当前工作表重新选择。',
  row: '行', rows: '行号', emptyKey: '（空白）',
};

type Desk = ReturnType<typeof useWorkbench>;

export default function LookupJoinDrawer({ desk, arabic, loading }: { desk: Desk; arabic: boolean; loading: string }) {
  const isZh = !arabic && typeof document !== 'undefined' && document.documentElement.lang === 'zh-CN';
  const copy = arabic ? ar : isZh ? zh : en;
  const { lookup, lookupResult: result } = desk;
  const selected = lookup?.status === 'loaded' ? lookup : undefined;
  const source = selected?.source;
  const primary = desk.primarySheet;
  const issue = source?.sheetError || (lookup?.status === 'error' && lookup.error);
  const status = result?.status;
  const total = primary?.rows.length ?? 0;
  const matched = result?.matchedRowsCount ?? 0;
  const matchRate = new Intl.NumberFormat(arabic ? 'ar' : 'en', { style: 'percent', maximumFractionDigits: 1 })
    .format(total ? matched / total : 0);

  async function loadLookup(file: File) {
    const publish = desk.beginLookup(file.name);
    try {
      const { inspectLookup } = await import('./lookup-source');
      const source = await inspectLookup(file);
      publish({ status: 'loaded', source, primaryKeyColumn: '', lookupKeyColumn: '', unmatchedPolicy: 'block-unmatched' });
    } catch (error) {
      publish({ status: 'error', name: file.name, error: errorCode(error, 'loadError') });
    }
  }

  return (
    <div className="lookup-join-drawer" data-testid="lookup-join-drawer">
      <FilePicker id="lookup-upload" label={copy.table} pickerLabel={copy.choose}
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        filename={lookup && (lookup.status === 'loaded' ? lookup.source.name : lookup.name)} placeholder={copy.empty}
        isLoading={lookup?.status === 'loading'} loadingLabel={loading} onChoose={loadLookup} />
      {source?.sheetName !== undefined && <label className="full-control">
        {copy.worksheet}
        <select dir="auto" data-testid="lookup-worksheet" value={source.sheetName} onChange={(event) => {
          const sheet = source.workbook?.select(event.currentTarget.value);
          if (sheet) desk.changeLookupSettings({ source: { ...source, ...sheet }, lookupKeyColumn: '', unmatchedPolicy: 'block-unmatched' });
        }}>
          {(source.workbook?.sheetNames ?? [source.sheetName]).map((name) => <option key={name} value={name} dir="auto">{name}</option>)}
        </select>
      </label>}
      {issue && <p className="alert" role="alert" data-testid="lookup-source-error">{sourceProblem(issue, arabic) ?? copy.readError}</p>}
      {selected && <>
        <div className="lookup-keys">
          <label className="full-control">
            {copy.primaryKey}
            <select dir="auto" data-testid="lookup-primary-key" value={selected.primaryKeyColumn} disabled={!primary}
              onChange={(event) => desk.changeLookupSettings({ primaryKeyColumn: event.currentTarget.value, unmatchedPolicy: 'block-unmatched' })}>
              <option value="">{copy.placeholder}</option>
              {primary?.headers.map((name) => <option key={name} value={name} dir="auto">{name}</option>)}
            </select>
          </label>
          <label className="full-control">
            {copy.lookupKey}
            <select dir="auto" data-testid="lookup-table-key" value={selected.lookupKeyColumn} disabled={!source?.sheet}
              onChange={(event) => desk.changeLookupSettings({ lookupKeyColumn: event.currentTarget.value, unmatchedPolicy: 'block-unmatched' })}>
              <option value="">{copy.placeholder}</option>
              {source?.sheet?.headers.map((name) => <option key={name} value={name} dir="auto">{name}</option>)}
            </select>
          </label>
        </div>
        {!result && !issue && <p className="quiet" role="status">{primary ? copy.chooseKeys : copy.choosePrimary}</p>}
        {result && <>
          <div data-testid="lookup-match-rate" data-lookup-status={status} data-matched={matched} data-total={total}
            className={`lookup-match ${status === 'blocked' ? 'tag-flagged' : 'tag-pass'}`} role="status">
            <strong>{status === 'blocked' ? copy.blocked : copy.ready}</strong>
            <span><bdi>{matchRate}</bdi> {copy.matches} <bdi dir="ltr">({matched}/{total})</bdi></span>
          </div>
          {result.issues.length > 0 && <ul className={`alert lookup-issues${status === 'ready' ? ' warning' : ''}`}
            data-testid="lookup-issues" role={status === 'blocked' ? 'alert' : undefined}>
            {result.issues.map((entry, index) => <li key={index} data-lookup-issue={entry.code}>
              {entry.code === 'duplicate-lookup-key' ? <>
                {copy.duplicate} <bdi className="lookup-key-value" dir="auto">{entry.key}</bdi> · {copy.rows} <bdi dir="ltr">{entry.rowNumbers.join(', ')}</bdi>
              </> : entry.code === 'unmatched-primary-key' ? <>
                {copy.unmatched} <bdi className="lookup-key-value" dir="auto">{entry.key || copy.emptyKey}</bdi> · {copy.row} <bdi dir="ltr">{entry.rowNumber}</bdi>
              </> : entry.code === 'empty-lookup-key' ? <>{copy.blank} · {copy.row} <bdi dir="ltr">{entry.rowNumber}</bdi></> : copy.missing}
            </li>)}
          </ul>}
          <label className="full-control">
            {copy.policy}
            <select data-testid="lookup-unmatched-policy" value={selected.unmatchedPolicy} onChange={(event) =>
              desk.changeLookupSettings({ unmatchedPolicy: event.currentTarget.value === 'allow-blank' ? 'allow-blank' : 'block-unmatched' })}>
              <option value="block-unmatched">{copy.hold}</option>
              <option value="allow-blank">{copy.allow}</option>
            </select>
          </label>
        </>}
      </>}
      <div className="actions compact">
        <button type="button" className="button secondary" data-testid="lookup-demo" disabled={desk.busy.pdf || desk.busy.roster}
          onClick={() => void desk.loadSample('lookup')}>{copy.demo}</button>
        {lookup && <button type="button" className="text-button" data-testid="lookup-remove" onClick={() => {
          desk.removeLookup();
          document.getElementById('lookup-upload')?.focus();
        }}>{copy.remove}</button>}
      </div>
    </div>
  );
}
