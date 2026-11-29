import { filenameKey, isSafePathStem, isSafePdfFilename, reservedStem, type FilenamePlan } from '../roster/filenames';
import { escapeSpreadsheetCell } from '../roster/spreadsheet-csv';
import { MAX_ARCHIVE_FOLDERS } from './path-settings';

export const MAX_ARCHIVE_PATH_LENGTH = 180;
export const MAX_ARCHIVE_SEGMENT_BYTES = 255;
const encoder = new TextEncoder();

export const ARCHIVE_PATH_SANITIZATIONS = ['sanitized', 'reserved-name', 'transliterated', 'truncated', 'collision-dedup'] as const;
export type ArchivePathSanitization = typeof ARCHIVE_PATH_SANITIZATIONS[number];
export type ArchivePathRow = FilenamePlan & { zipPath: string; pathSanitizations: ArchivePathSanitization[] };
export interface ArchivePathPlan {
  rows: ArchivePathRow[];
  folderColumns: string[];
}
export interface ArchivePathReport {
  plannedArchivePaths: { rowNumber: number; path: string }[];
  pathSanitizations: { rowNumber: number; path: string; reasons: ArchivePathSanitization[] }[];
}

export function isReservedArchiveStem(stem: string): boolean {
  // The received-ZIP reader also excludes COM0/LPT0 and a device followed by a space.
  return reservedStem(stem) || /^(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9]|CONIN\$|CONOUT\$)(?:[ .]|$)/.test(filenameKey(stem));
}

export function isSafeArchivePdfPath(path: string, filename = path.slice(path.lastIndexOf('/') + 1)): boolean {
  if (path.length > MAX_ARCHIVE_PATH_LENGTH || path !== path.normalize('NFC')) return false;
  const folders = path.split('/');
  return folders.pop() === filename && isSafePdfFilename(filename) && !isReservedArchiveStem(filename.slice(0, -4))
    && folders.length <= MAX_ARCHIVE_FOLDERS
    && folders.every((folder) => encoder.encode(folder).length <= MAX_ARCHIVE_SEGMENT_BYTES
      && isSafePathStem(folder) && !isReservedArchiveStem(folder) && escapeSpreadsheetCell(folder) === folder);
}

export function areDistinctArchivePaths(paths: readonly string[]): boolean {
  const files = new Set<string>();
  const directories = new Map<string, string>();
  for (const path of paths) {
    const fileKey = filenameKey(path);
    if (files.has(fileKey) || directories.has(fileKey)) return false;
    files.add(fileKey);
    for (let slash = path.indexOf('/'); slash >= 0; slash = path.indexOf('/', slash + 1)) {
      const directory = path.slice(0, slash);
      const key = filenameKey(directory);
      if (files.has(key) || directories.has(key) && directories.get(key) !== directory) return false;
      directories.set(key, directory);
    }
  }
  return true;
}

export function validateArchivePathPlan(plan: ArchivePathPlan, rosterLength: number): void {
  if (plan.rows.length !== rosterLength
    || plan.rows.some(({ zipPath, filename }) => !isSafeArchivePdfPath(zipPath, filename))
    || !areDistinctArchivePaths(plan.rows.map(({ zipPath }) => zipPath))) throw new Error('invalid-archive-path-plan');
}

export function archivePathReport(plan: ArchivePathPlan, rowNumbers: readonly number[] = plan.rows.map((_, index) => index + 1)): ArchivePathReport {
  const plannedArchivePaths: ArchivePathReport['plannedArchivePaths'] = [];
  const pathSanitizations: ArchivePathReport['pathSanitizations'] = [];
  for (const rowNumber of rowNumbers) {
    const { zipPath: path, pathSanitizations: reasons } = plan.rows[rowNumber - 1]!;
    plannedArchivePaths.push({ rowNumber, path });
    if (reasons.length) pathSanitizations.push({ rowNumber, path, reasons });
  }
  return { plannedArchivePaths, pathSanitizations };
}
