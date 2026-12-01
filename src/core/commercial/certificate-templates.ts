import type { CommercialTemplateDefinition } from './templates';

export const APPRECIATION_CERTIFICATE_IDS = ['ar-certificate-appreciation', 'en-certificate', 'zh-appreciation'] as const;

export type AppreciationCertificateId = typeof APPRECIATION_CERTIFICATE_IDS[number];

export function isAppreciationCertificate(id: string): id is AppreciationCertificateId {
  return (APPRECIATION_CERTIFICATE_IDS as readonly string[]).includes(id);
}

const certificateFields = {
  kind: 'appreciation',
  requiredFields: ['clientOrEmployee', 'companyName', 'description', 'date'],
  optionalFields: ['hours', 'docNo', 'signerRight', 'stamp'],
} as const;

export const CERTIFICATE_TEMPLATES = {
  'ar-certificate-appreciation': {
    id: 'ar-certificate-appreciation', language: 'ar', title: 'شهادة شكر وتقدير', ...certificateFields,
  },
  'en-certificate': {
    id: 'en-certificate', language: 'en', title: 'Certificate of Appreciation', ...certificateFields,
  },
  'zh-appreciation': {
    id: 'zh-appreciation', language: 'zh', title: '荣誉证书', ...certificateFields,
  },
} as const satisfies Record<AppreciationCertificateId, CommercialTemplateDefinition>;

export const appreciationLabels = {
  ar: { recipient: 'تُمنح إلى', date: 'تاريخ الإصدار الميلادي', hijri: 'تاريخ الإصدار الهجري (حسابي)',
    hours: 'ساعات التدريب', docNo: 'رقم الشهادة', signerRight: 'صفة الموقّع' },
  en: { recipient: 'Presented to', date: 'Issue date', hours: 'Training hours', docNo: 'Certificate number', signerRight: 'Signatory title' },
  zh: { recipient: '颁发给', date: '签发日期', hours: '培训学时', docNo: '证书编号', signerRight: '签发人职务' },
} as const;
