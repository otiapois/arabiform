import { findBuiltinTemplate, type SimpleTemplateSpec } from './simple-templates';

export function readTemplateQuery(search: string): SimpleTemplateSpec | undefined {
  if (!search.startsWith('?') || search.includes('#')) return undefined;
  const [id, duplicate] = new URLSearchParams(search).getAll('template');
  return id && duplicate === undefined ? findBuiltinTemplate(id === 'ar-payslip' ? 'salary-payslip' : id) : undefined;
}
