import type { RosterSchemaRule } from '../core/validation/roster-schema';

export const schemaLabels = {
  en: {
    required: 'Required',
    'iban-mod97': 'IBAN (Mod-97)',
    'iso-date': 'ISO Date',
    'exact-digits': 'Exact digits',
    'email-format': 'Email',
    'allowed-values': 'Allowed list',
  },
  ar: {
    required: 'مطلوب',
    'iban-mod97': 'الآيبان (Mod-97)',
    'iso-date': 'تاريخ ISO',
    'exact-digits': 'عدد أرقام محدّد',
    'email-format': 'البريد الإلكتروني',
    'allowed-values': 'قائمة القيم المسموح بها',
  },
  'zh-CN': {
    required: '必填',
    'iban-mod97': 'IBAN 账号校验',
    'iso-date': 'ISO 日期',
    'exact-digits': '固定位数数字',
    'email-format': '电子邮箱',
    'allowed-values': '允许值列表',
  },
} satisfies Record<'en' | 'ar' | 'zh-CN', Record<RosterSchemaRule['kind'], string>>;
