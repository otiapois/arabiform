import type { StarterTemplate } from '../studio/templates';

const a4: [number, number] = [595.28, 841.89];
const employeeName = { name: 'EmployeeName', kind: 'text', label: ['Employee name', 'اسم الموظف'] } as const;
const employeeId = { name: 'EmployeeID', kind: 'text', label: ['Employee ID', 'الرقم الوظيفي'], alignment: 'ltr' } as const;
const iqama = { name: 'Iqama Number', kind: 'text', label: ['Iqama number', 'رقم الإقامة'], alignment: 'ltr' } as const;
const arabicEmployee = { name: 'سَلْمَى بِنْتُ يَاسِين', id: '00123', iqama: '0001234567' };
const englishEmployee = { name: 'Alex Taylor', id: '00007', iqama: '0007654321' };

const days = Array.from({ length: 31 }, (_, index) => {
  const label = String(index + 1).padStart(2, '0');
  return { label, fields: ['Arrival', 'Departure', 'Status'].map((field) => `Day${label}${field}`) };
});

function sampleAttendance(month: string, length: number, saturdayWeekend: boolean) {
  return days.flatMap(({ label }, index) => {
    if (index >= length) return ['', '', ''];
    const weekday = new Date(`${month}-${label}T00:00:00Z`).getUTCDay();
    if (weekday === 6 || weekday === (saturdayWeekend ? 5 : 0)) {
      return ['', '', saturdayWeekend ? 'رَاحَةٌ أُسْبُوعِيَّةٌ' : 'Weekly rest'];
    }
    if (label === '16') return ['', '', saturdayWeekend ? 'إِجَازَةٌ' : 'Leave'];
    return ['08:00', '17:00', saturdayWeekend ? 'حَاضِرٌ' : 'Present'];
  });
}

export const menaHrStarters = {
  'attendance-sheet': {
    size: a4,
    title: ['Monthly Attendance Sheet', 'سجلّ الحضور والانصراف الشهري'],
    introduction: ['Enter days for the selected month. Leave other days blank.', 'سجّل الحضور للشهر المحدد واترك الأيام الأخرى فارغة.'],
    rows: [
      [employeeName, { name: 'Month', kind: 'text', label: ['Month (YYYY-MM)', 'الشهر (سنة-شهر)'], alignment: 'ltr' }],
      [employeeId, iqama],
    ],
    monthGrid: {
      columns: [['Day', 'اليوم'], ['Arrival', 'الحضور'], ['Departure', 'الانصراف'], ['Status', 'الحالة']],
      days,
    },
    sampleRows: [
      [arabicEmployee.name, '2026-11', arabicEmployee.id, arabicEmployee.iqama, ...sampleAttendance('2026-11', 30, true)],
      [englishEmployee.name, '2026-12', englishEmployee.id, englishEmployee.iqama, ...sampleAttendance('2026-12', 31, false)],
    ],
  },
  'leave-request': {
    size: a4,
    title: ['Leave Request Form', 'نموذج طلب إجازة'],
    introduction: ['Enter the leave type, requested days and reason.', 'أدخل نوع الإجازة وعدد الأيام المطلوبة وسبب الطلب.'],
    rows: [
      [employeeName, { name: 'Department', kind: 'text', label: ['Department', 'القسم'] }],
      [employeeId, iqama],
      [{ name: 'LeaveType', kind: 'text', label: ['Leave type', 'نوع الإجازة'] },
        { name: 'RequestedDays', kind: 'text', label: ['Requested days', 'عدد الأيام المطلوبة'], alignment: 'center' }],
      [{ name: 'StartDate', kind: 'text', label: ['Leave start', 'بداية الإجازة'], alignment: 'ltr' },
        { name: 'EndDate', kind: 'text', label: ['Leave end', 'نهاية الإجازة'], alignment: 'ltr' }],
      [{ name: 'RequestDate', kind: 'text', label: ['Request date', 'تاريخ الطلب'], alignment: 'ltr' }],
      [{ name: 'Reason', kind: 'text', label: ['Reason', 'سبب الطلب'], multiline: true }],
    ],
    sampleRows: [
      [arabicEmployee.name, 'الْمَوَارِدُ الْبَشَرِيَّةُ', arabicEmployee.id, arabicEmployee.iqama,
        'إِجَازَةٌ سَنَوِيَّةٌ', '3', '2026-12-06', '2026-12-08', '2026-11-30', 'زِيَارَةٌ عَائِلِيَّةٌ خَارِجَ الْمَدِينَةِ'],
      [englishEmployee.name, 'Operations', englishEmployee.id, englishEmployee.iqama,
        'Personal leave', '2', '2026-12-10', '2026-12-11', '2026-12-01', 'Attend a family appointment'],
    ],
  },
} satisfies Record<'attendance-sheet' | 'leave-request', StarterTemplate>;
