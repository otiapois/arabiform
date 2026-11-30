export const DEFAULT_FILENAME = '{{ID}}-{{Name}}.pdf';

export const sampleWorkflows = ['workshop', 'clinic', 'hr', 'badge'] as const;
export type SampleWorkflow = typeof sampleWorkflows[number];
