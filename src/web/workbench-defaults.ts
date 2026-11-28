export const DEFAULT_FILENAME = '{{ID}}-{{Name}}.pdf';

export const samplePatterns = {
  workshop: DEFAULT_FILENAME,
  clinic: '{{ID}}-{{Name}}.pdf',
  hr: '{{Employee}}.pdf',
  badge: '{{Badge ID}}-{{Name}}.pdf',
};
export type SampleWorkflow = keyof typeof samplePatterns;
export const sampleWorkflows = Object.keys(samplePatterns) as SampleWorkflow[];
