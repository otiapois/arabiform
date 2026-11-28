import type { QrCorner } from './qr-settings';
import { textInputDiagnostic } from './text-input';

export const SEAL_GEOMETRIES = ['rectangular-double-border', 'rounded-badge', 'circular-ring'] as const;
export const SEAL_INKS = ['deep-navy', 'forest-green', 'crimson-red', 'charcoal'] as const;
export const SEAL_INK_HEX = {
  'deep-navy': '#16334a', 'forest-green': '#184c38', 'crimson-red': '#8e2440', charcoal: '#34343a',
} as const;
export const SEAL_PRESET_IDS = ['approved', 'confidential', 'draft', 'paid', 'certified-copy'] as const;
export const MAX_SEAL_PRESET_BYTES = 4096;
export const MAX_SEAL_LABEL_CODE_POINTS = 32;
export const SEAL_PRESET_FILENAME = 'arabiform-seal-preset.json';
export const SEAL_PRESET_MIME = 'application/json';

export type SealGeometry = typeof SEAL_GEOMETRIES[number];
export type SealInk = typeof SEAL_INKS[number];
export type SealPresetId = typeof SEAL_PRESET_IDS[number];
export type SealSubline = null | '{{Date}}' | '{{BatchId}}';

export interface SealPreset {
  version: 1;
  labelAr: string;
  labelEn: string;
  geometry: SealGeometry;
  ink: SealInk;
  placement: QrCorner;
  subline: SealSubline;
}

const builtInDefaults = { version: 1, placement: 'bottom-right', subline: null } as const;
export const BUILT_IN_SEAL_PRESETS = {
  approved: { ...builtInDefaults, labelAr: 'معتمد', labelEn: 'APPROVED', geometry: 'rectangular-double-border', ink: 'deep-navy' },
  confidential: { ...builtInDefaults, labelAr: 'سري للغاية', labelEn: 'CONFIDENTIAL', geometry: 'rectangular-double-border', ink: 'crimson-red' },
  draft: { ...builtInDefaults, labelAr: 'مسودة', labelEn: 'DRAFT', geometry: 'rounded-badge', ink: 'charcoal' },
  paid: { ...builtInDefaults, labelAr: 'مدفوع', labelEn: 'PAID', geometry: 'circular-ring', ink: 'forest-green' },
  'certified-copy': { ...builtInDefaults, labelAr: 'صورة طبق الأصل', labelEn: 'CERTIFIED COPY', geometry: 'rounded-badge', ink: 'deep-navy' },
} as const satisfies Record<SealPresetId, SealPreset>;

export function isSealLabel(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 2 * MAX_SEAL_LABEL_CODE_POINTS && Boolean(value.trim())
    && Array.from(value).length <= MAX_SEAL_LABEL_CODE_POINTS && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value) && !textInputDiagnostic(value);
}

const keys = ['version', 'labelAr', 'labelEn', 'geometry', 'ink', 'placement', 'subline'] as const;

export function validateSealPreset(value: unknown): SealPreset | undefined {
  if (typeof value !== 'object' || !value || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return undefined;
  const data = value as Record<string, unknown>;
  if (Object.keys(data).length !== keys.length || !keys.every((key) => Object.hasOwn(data, key))) return undefined;
  const { version, labelAr, labelEn, geometry, ink, placement, subline } = data;
  if (version !== 1 || !isSealLabel(labelAr) || !isSealLabel(labelEn)
    || !SEAL_GEOMETRIES.some((candidate) => candidate === geometry) || !SEAL_INKS.some((candidate) => candidate === ink)
    || (placement !== 'top-left' && placement !== 'top-right' && placement !== 'bottom-left' && placement !== 'bottom-right')
    || (subline !== null && subline !== '{{Date}}' && subline !== '{{BatchId}}')) return undefined;
  return { version, labelAr, labelEn, geometry: geometry as SealGeometry, ink: ink as SealInk, placement, subline };
}

export function parseSealPreset(bytes: Uint8Array): SealPreset | undefined {
  if (bytes.byteLength > MAX_SEAL_PRESET_BYTES) return undefined;
  try {
    const json = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    const preset = validateSealPreset(JSON.parse(json));
    if (!preset) return undefined;
    // At this point the object has only scalar values. Count key separators
    // outside JSON strings to detect duplicates that JSON.parse discarded.
    const separators = [...json.matchAll(/"(?:[^"\\]|\\[\s\S])*"|:/g)].filter(([token]) => token === ':');
    return separators.length === keys.length ? preset : undefined;
  } catch {
    return undefined;
  }
}

export function serializeSealPreset(preset: SealPreset): Uint8Array<ArrayBuffer> {
  const valid = validateSealPreset(preset);
  if (!valid) throw new Error('approval-seal-invalid-settings');
  return new TextEncoder().encode(JSON.stringify(valid, null, 2) + '\n');
}
