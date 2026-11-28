import { PDFDocument, rgb } from 'pdf-lib';
import { inspectFillTemplate } from './fill-template-source';
import { inspectLookup, type LookupAttachment } from './lookup-source';
import { restorePresetSettings } from './presets';
import { loadRosterSource } from './roster-source';

const employees = 'ID,Name,DeptCode\n00007,لَيْلَى نُور / Layla Nour,007\n00008,عُمَر مَنصور / Omar Mansour,7\n';
const departments = 'Code,Department,Signatory\n007,شُؤُون الموظفين / People,مَرْيَم حَسَن / Maryam Hasan\n7,العَمَلِيّات / Operations,يُوسُف سَعيد / Yusuf Said\n';
const mapping = { ID: 'ID', Name: 'Name', Department: 'Lookup.Department', Signatory: 'Lookup.Signatory' };

export async function loadLookupDemo(openedAt: Date, locale: 'en' | 'ar') {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([480, 330]);
  const ink = rgb(0.13, 0.29, 0.22);
  page.drawText('Synthetic Sample | Employee department record', { x: 30, y: 289, size: 17, color: ink });
  const form = pdf.getForm();
  const fields = new Map(['Department', 'Signatory', 'ID', 'Name'].map((name) => [name, form.createTextField(name)]));
  for (const [index, name] of Object.keys(mapping).entries()) {
    const y = 236 - index * 56;
    page.drawText(name, { x: 30, y: y + 32, size: 10, color: ink });
    fields.get(name)!.addToPage(page, { x: 30, y, width: 420, height: 27, borderColor: ink, borderWidth: 1 });
  }
  const [template, roster, source] = await Promise.all([
    pdf.save().then((bytes) => inspectFillTemplate('synthetic-employee-department-record.pdf', bytes)),
    loadRosterSource(new File([employees], 'synthetic-employees.csv'), openedAt),
    inspectLookup(new File([departments], 'synthetic-departments.csv')),
  ]);
  const lookup: LookupAttachment = { status: 'loaded', source, primaryKeyColumn: 'DeptCode', lookupKeyColumn: 'Code', unmatchedPolicy: 'block-unmatched' };
  return {
    template, roster, lookup,
    restoredSettings: restorePresetSettings({ version: 1, mapping, filenamePattern: '{{ID}}.pdf', minFontSize: 8, font: 'auto' }),
    notice: locale === 'ar' ? 'بيانات اصطناعية. يربط الرمزان 007 و7 صفّين بقسمين مختلفين.'
      : 'Synthetic data. Exact keys 007 and 7 match two different departments.',
  };
}
