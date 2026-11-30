import { generateQuickStarterCsv } from '../core/ux/quick-starter';
import { saveDownload } from './resources';

export function downloadQuickStarter() {
  saveDownload(generateQuickStarterCsv(), 'arabiform-synthetic-starter.csv', 'text/csv;charset=utf-8');
}
