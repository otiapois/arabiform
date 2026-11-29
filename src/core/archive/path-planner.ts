import type { RosterRow } from '../roster';
import { DEFAULT_FILENAME_PATTERN, filenameKey, filenameRowValues, isIllegalPathCharacter, isSafePathStem,
  physicalFilenameColumns, resolveFilenamePattern, type FilenamePlan } from '../roster/filenames';
import { escapeSpreadsheetCell } from '../roster/spreadsheet-csv';
import { isReservedArchiveStem, MAX_ARCHIVE_PATH_LENGTH, MAX_ARCHIVE_SEGMENT_BYTES, type ArchivePathPlan,
  type ArchivePathSanitization } from './path-contract';
import { archiveFolderTemplates, type ArchivePathSettings } from './path-settings';

export { archivePathReport, isSafeArchivePdfPath, validateArchivePathPlan,
  type ArchivePathPlan, type ArchivePathReport, type ArchivePathRow, type ArchivePathSanitization } from './path-contract';
export { archiveFolderColumns, validateArchiveFolderPattern, type ArchivePathSettings } from './path-settings';

const encoder = new TextEncoder();
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const dotOrSpace = /[.\s\u2024-\u2026\ufe52\uff0e]/u;

const arabicLetters: Record<string, string> = {
  ء: '', ا: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z',
  س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l',
  م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ى: 'a', ة: 'h', ٱ: 'a', پ: 'p', چ: 'ch', ژ: 'zh', گ: 'g',
  ک: 'k', ی: 'y', ہ: 'h', ں: 'n', ھ: 'h', ے: 'y', ٹ: 't', ڈ: 'd', ڑ: 'r', ـ: '',
};

function asciiSlug(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[\u0621-\u06ff]/g, (character) => {
      const code = character.charCodeAt(0);
      if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
      if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
      return arabicLetters[character] ?? '-';
    })
    .replace(/[^a-zA-Z0-9._-]+/g, '-');
}

function cleanRequested(requested: string, mode: ArchivePathSettings['filenameMode'], isFolder: boolean) {
  const raw = isFolder ? requested : requested.trimEnd().replace(/\.pdf$/i, '');
  const clean = Array.from(raw, (character) => isIllegalPathCharacter(character) ? '' : character).join('').normalize('NFC');
  const slug = mode === 'ascii-safe' ? asciiSlug(clean) : clean;
  const stem = slug.replace(/^[.\s\u2024-\u2026\ufe52\uff0e-]+|[.\s\u2024-\u2026\ufe52\uff0e-]+$/gu, '');
  const reasons = new Set<ArchivePathSanitization>();
  if (clean !== raw || stem !== slug || !stem || !isFolder && requested !== requested.trimEnd()) reasons.add('sanitized');
  if (slug !== clean) reasons.add('transliterated');
  return { stem, reasons };
}

function fitStem(stem: string, maxLength: number, byteBudget: number): string {
  if (stem.length <= maxLength && encoder.encode(stem).length <= byteBudget) return stem;
  let prefix = '';
  let bytes = 0;
  for (const { segment } of graphemes.segment(stem)) {
    bytes += encoder.encode(segment).length;
    if (prefix.length + segment.length > maxLength || bytes > byteBudget) break;
    prefix += segment;
  }
  while (dotOrSpace.test(prefix.at(-1) ?? '')) prefix = prefix.slice(0, -1);
  return prefix;
}

interface PlannedFolder {
  name: string;
  reasons: ArchivePathSanitization[];
  children: Directory;
}

interface Directory {
  used: Set<string>;
  folders: Map<string, PlannedFolder>;
  nextSuffix: Map<string, number>;
}

function createDirectory(): Directory {
  return { used: new Set(), folders: new Map(), nextSuffix: new Map() };
}

function assignComponent(
  requested: string, mode: ArchivePathSettings['filenameMode'], budget: number, directory: Directory, isFolder: boolean,
) {
  const { stem, reasons } = cleanRequested(requested, mode, isFolder);
  const extension = isFolder ? '' : '.pdf';
  const suffixKey = (isFolder ? 'folder:' : 'pdf:') + stem;
  let number = directory.nextSuffix.get(suffixKey) ?? 1;
  if (number > 1) reasons.add('collision-dedup');
  while (true) {
    const suffix = number === 1 ? '' : '_' + String(number).padStart(2, '0');
    const length = budget - extension.length - suffix.length;
    const bytes = MAX_ARCHIVE_SEGMENT_BYTES - extension.length - suffix.length;
    let base = fitStem(stem, length, bytes);
    if (base !== stem) reasons.add('truncated');
    if (isReservedArchiveStem(base)) {
      base = '_' + fitStem(base, length - 1, bytes - 1);
      reasons.add('reserved-name');
    }
    if (isFolder && escapeSpreadsheetCell(base) !== base) {
      base = '_' + fitStem(base, length - 1, bytes - 1);
      reasons.add('sanitized');
    }
    if (!isSafePathStem(base)) {
      base = isFolder ? '_' : 'row';
      reasons.add('sanitized');
    }
    const name = base + suffix + extension;
    const key = filenameKey(name);
    if (!directory.used.has(key)) {
      directory.used.add(key);
      directory.nextSuffix.set(suffixKey, number + 1);
      return { name, reasons: [...reasons] };
    }
    reasons.add('collision-dedup');
    number++;
  }
}

export function planArchivePaths(
  rows: readonly (Record<string, string> | RosterRow)[], filenamePattern = DEFAULT_FILENAME_PATTERN,
  settings: ArchivePathSettings, context?: { localDate: string },
): ArchivePathPlan {
  const templates = archiveFolderTemplates(settings.folderPattern);
  const folderColumns = [...new Set(templates.flatMap(physicalFilenameColumns))];
  const cells = rows.map(filenameRowValues);
  if (cells.length && folderColumns.some((column) => !cells.some((row) => Object.hasOwn(row, column)))) {
    throw new Error('archive-unknown-folder-column');
  }
  const root = createDirectory();
  return {
    folderColumns,
    rows: cells.map((row, index) => {
      const reasons = new Set<ArchivePathSanitization>();
      let directory = root;
      let remaining = MAX_ARCHIVE_PATH_LENGTH;
      const folders = templates.map((template, depth) => {
        const requested = resolveFilenamePattern(template, row, index + 1, context);
        const key = requested.normalize('NFC');
        let folder = directory.folders.get(key);
        if (!folder) {
          const foldersLeft = templates.length - depth;
          // Give each remaining stem a share of the budget after reserving separators and .pdf.
          const budget = Math.floor((remaining - foldersLeft - 4) / (foldersLeft + 1));
          const component = assignComponent(key, settings.filenameMode, budget, directory, true);
          folder = { ...component, children: createDirectory() };
          directory.folders.set(key, folder);
        }
        if (key !== requested) reasons.add('sanitized');
        for (const reason of folder.reasons) reasons.add(reason);
        remaining -= folder.name.length + 1;
        directory = folder.children;
        return folder.name;
      });
      const file = assignComponent(resolveFilenamePattern(filenamePattern, row, index + 1, context),
        settings.filenameMode, remaining, directory, false);
      for (const reason of file.reasons) reasons.add(reason);
      const filenameAdjustReason = file.reasons.includes('collision-dedup') ? 'collision-dedup'
        : file.reasons.includes('reserved-name') ? 'reserved-name' : file.reasons.length ? 'sanitized' : undefined;
      const filenamePlan: FilenamePlan = filenameAdjustReason
        ? { filename: file.name, filenameAdjusted: true, filenameAdjustReason }
        : { filename: file.name, filenameAdjusted: false };
      return { ...filenamePlan, zipPath: [...folders, file.name].join('/'), pathSanitizations: [...reasons] };
    }),
  };
}
