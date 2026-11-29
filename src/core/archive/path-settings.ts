import { filenameTokenMatches, physicalFilenameColumns } from '../roster/filenames';

export type ArchivePathSettings = { folderPattern: string; filenameMode: 'preserve-arabic' | 'ascii-safe' };

export const MAX_ARCHIVE_FOLDERS = 4;

export function archiveFolderTemplates(pattern: string): string[] {
  if (pattern === '') return [];
  // A slash inside a token can be part of an exact roster header.
  let masked = '';
  let start = 0;
  for (const match of filenameTokenMatches(pattern)) {
    masked += pattern.slice(start, match.index) + 'x'.repeat(match[0].length);
    start = match.index + match[0].length;
  }
  masked += pattern.slice(start);
  const parts = masked.split('/');
  if (parts.length > MAX_ARCHIVE_FOLDERS || parts.some((part) => {
    const literal = part.normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu, '').trim();
    return !literal || literal === '.' || literal === '..' || /^[a-z]:/i.test(literal)
      || /[\\/]|\{\{|\}\}|\[\[@/.test(literal);
  })) throw new Error('invalid-archive-folder-pattern');

  let offset = 0;
  return parts.map(({ length }) => {
    const template = pattern.slice(offset, offset + length);
    offset += length + 1;
    return template;
  });
}

export function validateArchiveFolderPattern(pattern: string): void {
  archiveFolderTemplates(pattern);
}

export function archiveFolderColumns(pattern: string): string[] {
  return [...new Set(archiveFolderTemplates(pattern).flatMap(physicalFilenameColumns))];
}

export function isArchiveFilenameMode(mode: unknown): mode is ArchivePathSettings['filenameMode'] {
  return mode === 'preserve-arabic' || mode === 'ascii-safe';
}

export function readArchivePathSettings(value: unknown): ArchivePathSettings | undefined {
  if (typeof value !== 'object' || value === null || Object.keys(value).length !== 2
    || !Object.hasOwn(value, 'folderPattern') || !Object.hasOwn(value, 'filenameMode')) return undefined;
  const { folderPattern, filenameMode } = value as Record<string, unknown>;
  if (typeof folderPattern !== 'string' || !isArchiveFilenameMode(filenameMode)) return undefined;
  try {
    validateArchiveFolderPattern(folderPattern);
  } catch {
    return undefined;
  }
  return { folderPattern, filenameMode };
}
