import type { CommercialPdfInput } from '../../src/core/commercial';

export const p25Certificates = {
  'ar-certificate-appreciation': {
    language: 'ar', title: 'شهادة شكر وتقدير', recipient: 'مُحَمَّد سَالِم',
    issuer: 'مركز التدريب', reason: 'إِتْمَامُ دَوْرَةِ التَّدْرِيبِ', signatory: 'مدير المركز',
  },
  'en-certificate': {
    language: 'en', title: 'Certificate of Appreciation', recipient: 'Alex Morgan',
    issuer: 'Northwind Studio', reason: 'Completion of the training course', signatory: 'Training Director',
  },
  'zh-appreciation': {
    language: 'zh', title: '荣誉证书', recipient: '王小明',
    issuer: '华星贸易有限公司', reason: '完成培训课程', signatory: '培训主管',
  },
} as const;

export function certificateProofInput(id: keyof typeof p25Certificates, full: boolean): CommercialPdfInput {
  const { recipient, issuer, reason, signatory } = p25Certificates[id];
  return {
    clientOrEmployee: recipient,
    companyName: issuer,
    description: reason,
    date: '2024-03-11',
    hours: full ? '12.5' : '',
    docNo: full ? '00123' : '  ',
    signerRight: full ? signatory : '',
  };
}
