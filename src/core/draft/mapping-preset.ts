import { isAlignOverride, type AlignOverride } from '../pdf/alignment';
import { readArchivePathSettings, type ArchivePathSettings } from '../archive/path-settings';
import { validateLegacyApprovalSealSettings, type LegacyApprovalSealSettings } from '../pdf/approval-seal-settings';
import { validateSealPreset, type SealPreset } from '../pdf/seal-presets';
import { isImposition, validateFourUpOptions, type FourUpOptions, type Imposition } from '../pdf/imposition-settings';
import { isColorMode, type ColorMode } from '../pdf/monochrome';
import type { FieldTypographyMap } from '../pdf/field-typography';
import { isCoverLanguage, validateQrStampSettings, type CoverLanguage, type QrStampSettings } from '../pdf/qr-settings';
import { validateWatermarkSettings, type WatermarkSettings } from '../pdf/watermark-settings';
import { isVirtualColumnId, validateVirtualTemplate, type VirtualColumnMapping } from '../roster/virtual-columns';
import { readConditionalRules, type ConditionalFieldRule } from '../rules/conditional-fields';
import { readRosterSchemaRules, type RosterSchemaRule } from '../validation/roster-schema';

export type FontMode = 'auto' | 'arabic' | 'latin';

type PresetSettings = {
  mapping: Record<string, string>;
  filenamePattern: string;
  minFontSize: number;
  font: FontMode;
};

export type MappingPresetV4 = PresetSettings & {
  version: 4;
  flattenZip: boolean;
  includeCoverSheet: boolean;
  alignOverrides: Record<string, AlignOverride>;
};

export type MappingPresetV5 = Omit<MappingPresetV4, 'version'> & { version: 5; watermark: WatermarkSettings };
export type MappingPresetV6 = Omit<MappingPresetV5, 'version'> & { version: 6; virtualMappings: Record<string, VirtualColumnMapping> };

export type MappingPresetV7 = Omit<MappingPresetV6, 'version'> & { version: 7; qrStamp: QrStampSettings; coverLanguage: CoverLanguage };
export type MappingPresetV8 = Omit<MappingPresetV7, 'version'> & { version: 8; imposition: Imposition };
export type MappingPresetV9 = Omit<MappingPresetV8, 'version'> & { version: 9; groupByColumn: string | null };
export type MappingPresetV10 = Omit<MappingPresetV9, 'version'> & {
  version: 10; fieldTypography: FieldTypographyMap; approvalSeal: LegacyApprovalSealSettings | null;
};
export type MappingPresetV11 = Omit<MappingPresetV10, 'version'> & {
  version: 11; conditionalRules: ConditionalFieldRule[];
};
export type MappingPresetV12 = Omit<MappingPresetV11, 'version'> & FourUpOptions & { version: 12 };
export type MappingPresetV13 = Omit<MappingPresetV12, 'version'> & { version: 13; schemaRules: RosterSchemaRule[] };
export type MappingPresetV14 = Omit<MappingPresetV13, 'version' | 'approvalSeal'> & { version: 14; approvalSeal: SealPreset };
export type MappingPresetV15 = Omit<MappingPresetV14, 'version' | 'approvalSeal'> & {
  version: 15; approvalSeal: SealPreset | LegacyApprovalSealSettings | null; colorMode: ColorMode;
};
export type MappingPresetV16 = Omit<MappingPresetV15, 'version' | 'groupByColumn'> & {
  version: 16; groupByColumn: null; archivePathSettings: ArchivePathSettings;
};

export type MappingPreset = (PresetSettings & (
  | { version: 1 }
  | { version: 2; flattenZip: boolean }
  | { version: 3; flattenZip: boolean; includeCoverSheet: boolean }
)) | MappingPresetV4 | MappingPresetV5 | MappingPresetV6 | MappingPresetV7 | MappingPresetV8 | MappingPresetV9 | MappingPresetV10
  | MappingPresetV11 | MappingPresetV12 | MappingPresetV13 | MappingPresetV14 | MappingPresetV15 | MappingPresetV16;

const presetKeys = ['version', 'mapping', 'filenamePattern', 'minFontSize', 'font'];

export function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateVirtualMappings(value: unknown, mapping: PresetSettings['mapping']): MappingPresetV6['virtualMappings'] | undefined {
  if (!isRecord(value)) return undefined;
  const bindings: [string, VirtualColumnMapping][] = [];
  for (const [field, binding] of Object.entries(value)) {
    if (!field.trim() || Object.hasOwn(mapping, field) && mapping[field] || !isRecord(binding)
      || !Object.hasOwn(binding, 'column') || !isVirtualColumnId(binding.column)) return undefined;
    const { column, template } = binding;
    if (Object.hasOwn(binding, 'template')) {
      if (Object.keys(binding).length !== 2 || typeof template !== 'string' || !validateVirtualTemplate(column, template)) return undefined;
      bindings.push([field, { column, template }]);
    } else {
      if (Object.keys(binding).length !== 1) return undefined;
      bindings.push([field, { column }]);
    }
  }
  return Object.fromEntries(bindings);
}

function validateFieldTypography(value: unknown, mapping: PresetSettings['mapping'], virtualMappings: MappingPresetV6['virtualMappings']): FieldTypographyMap | undefined {
  if (!isRecord(value)) return undefined;
  const entries: [string, FieldTypographyMap[string]][] = [];
  for (const [field, typography] of Object.entries(value)) {
    const mapped = Object.hasOwn(mapping, field) && mapping[field] || Object.hasOwn(virtualMappings, field);
    if (!mapped || !isRecord(typography)) return undefined;
    const { numeralPolicy, lineHeightScale, paddingPt } = typography;
    const validated: FieldTypographyMap[string] = {};
    if (Object.hasOwn(typography, 'numeralPolicy')) {
      if (numeralPolicy !== 'preserve' && numeralPolicy !== 'eastern-arabic' && numeralPolicy !== 'western-ascii') return undefined;
      validated.numeralPolicy = numeralPolicy;
    }
    if (Object.hasOwn(typography, 'lineHeightScale')) {
      if (lineHeightScale !== 1 && lineHeightScale !== 1.15 && lineHeightScale !== 1.3) return undefined;
      validated.lineHeightScale = lineHeightScale;
    }
    if (Object.hasOwn(typography, 'paddingPt')) {
      if (paddingPt !== 2 && paddingPt !== 4 && paddingPt !== 6) return undefined;
      validated.paddingPt = paddingPt;
    }
    if (Object.keys(validated).length !== Object.keys(typography).length) return undefined;
    entries.push([field, validated]);
  }
  return Object.fromEntries(entries);
}

export function validateMappingPreset(data: unknown): MappingPreset | undefined {
  if (!isRecord(data) || (data.version !== 1 && data.version !== 2 && data.version !== 3 && data.version !== 4 && data.version !== 5
    && data.version !== 6 && data.version !== 7 && data.version !== 8 && data.version !== 9 && data.version !== 10 && data.version !== 11
    && data.version !== 12 && data.version !== 13 && data.version !== 14 && data.version !== 15 && data.version !== 16)
    || Object.keys(data).length !== presetKeys.length + Math.min(data.version, 13) - 1 + (data.version >= 7 ? 1 : 0)
      + (data.version >= 10 ? 1 : 0) + (data.version >= 12 ? 1 : 0) + (data.version >= 15 ? 1 : 0) + (data.version >= 16 ? 1 : 0)
    || !presetKeys.every((key) => Object.hasOwn(data, key))
    || typeof data.filenamePattern !== 'string'
    || typeof data.minFontSize !== 'number' || !Number.isFinite(data.minFontSize)
    || data.minFontSize < 6 || data.minFontSize > 10
    || (data.font !== 'auto' && data.font !== 'arabic' && data.font !== 'latin')
    || !isRecord(data.mapping)) return undefined;

  const mapping: [string, string][] = [];
  for (const [field, column] of Object.entries(data.mapping)) {
    if (!field.trim() || typeof column !== 'string' || (column && !column.trim())) return undefined;
    mapping.push([field, column]);
  }
  const settings: PresetSettings = {
    mapping: Object.fromEntries(mapping), filenamePattern: data.filenamePattern,
    minFontSize: data.minFontSize, font: data.font,
  };
  if (data.version === 1) return { version: 1, ...settings };
  const flattenZip = data.flattenZip;
  if (!Object.hasOwn(data, 'flattenZip') || typeof flattenZip !== 'boolean') return undefined;
  if (data.version === 2) return { version: 2, ...settings, flattenZip };
  const includeCoverSheet = data.includeCoverSheet;
  if (!Object.hasOwn(data, 'includeCoverSheet') || typeof includeCoverSheet !== 'boolean') return undefined;
  if (data.version === 3) return { version: 3, ...settings, flattenZip, includeCoverSheet };
  if (!Object.hasOwn(data, 'alignOverrides') || !isRecord(data.alignOverrides)) return undefined;
  if (data.version >= 6 && !Object.hasOwn(data, 'virtualMappings')) return undefined;
  const virtualMappings = data.version >= 6 ? validateVirtualMappings(data.virtualMappings, settings.mapping) : undefined;
  const alignOverrides: [string, AlignOverride][] = [];
  for (const [field, mode] of Object.entries(data.alignOverrides)) {
    const mapped = Object.hasOwn(settings.mapping, field) && settings.mapping[field]
      || virtualMappings && Object.hasOwn(virtualMappings, field);
    if (!isAlignOverride(mode) || !mapped) return undefined;
    alignOverrides.push([field, mode]);
  }
  const printSettings = { ...settings, flattenZip, includeCoverSheet, alignOverrides: Object.fromEntries(alignOverrides) };
  if (data.version === 4) return { version: 4, ...printSettings };
  const watermark = Object.hasOwn(data, 'watermark') && validateWatermarkSettings(data.watermark);
  if (!watermark) return undefined;
  if (data.version === 5) return { version: 5, ...printSettings, watermark };
  if (!virtualMappings) return undefined;
  if (data.version === 6) return { version: 6, ...printSettings, watermark, virtualMappings };
  const qrStamp = Object.hasOwn(data, 'qrStamp') && validateQrStampSettings(data.qrStamp);
  if (!qrStamp || !Object.hasOwn(data, 'coverLanguage') || !isCoverLanguage(data.coverLanguage)) return undefined;
  const settingsWithStamps = { ...printSettings, watermark, virtualMappings, qrStamp, coverLanguage: data.coverLanguage };
  if (data.version === 7) return { version: 7, ...settingsWithStamps };
  const { imposition } = data;
  if (!Object.hasOwn(data, 'imposition') || !isImposition(imposition) || data.version < 12 && imposition === '4-up') return undefined;
  if (data.version === 8) return { version: 8, ...settingsWithStamps, imposition };
  const { groupByColumn } = data;
  if (!Object.hasOwn(data, 'groupByColumn') || (groupByColumn !== null && (typeof groupByColumn !== 'string' || !groupByColumn.trim()))) return undefined;
  const groupedSettings = { ...settingsWithStamps, imposition, groupByColumn } as const;
  if (data.version === 9) return { version: 9, ...groupedSettings };
  const fieldTypography = Object.hasOwn(data, 'fieldTypography') && validateFieldTypography(data.fieldTypography, settings.mapping, virtualMappings);
  if (!fieldTypography || !Object.hasOwn(data, 'approvalSeal')) return undefined;
  const approvalSeal = data.version >= 14 ? null : validateLegacyApprovalSealSettings(data.approvalSeal);
  if (approvalSeal === undefined) return undefined;
  const typographySettings = { ...groupedSettings, fieldTypography, approvalSeal };
  if (data.version === 10) return { version: 10, ...typographySettings };
  const conditionalRules = Object.hasOwn(data, 'conditionalRules') && readConditionalRules(data.conditionalRules);
  if (!conditionalRules) return undefined;
  if (data.version === 11) return { version: 11, ...typographySettings, conditionalRules };
  const fourUp = Object.hasOwn(data, 'fourUpOrder') && Object.hasOwn(data, 'centerCutGuides') && validateFourUpOptions(data);
  if (!fourUp) return undefined;
  const fourUpSettings = { ...typographySettings, conditionalRules, ...fourUp };
  if (data.version === 12) return { version: 12, ...fourUpSettings };
  const schemaRules = Object.hasOwn(data, 'schemaRules') && readRosterSchemaRules(data.schemaRules);
  if (!schemaRules) return undefined;
  if (data.version === 13) return { version: 13, ...fourUpSettings, schemaRules };
  const sealPreset = validateSealPreset(data.approvalSeal);
  if (data.version === 14) return sealPreset ? { version: 14, ...fourUpSettings, schemaRules, approvalSeal: sealPreset } : undefined;
  const seal = sealPreset ?? validateLegacyApprovalSealSettings(data.approvalSeal);
  if (seal === undefined || !Object.hasOwn(data, 'colorMode') || !isColorMode(data.colorMode)) return undefined;
  const coloredSettings = { ...fourUpSettings, schemaRules, approvalSeal: seal, colorMode: data.colorMode };
  if (data.version === 15) return { version: 15, ...coloredSettings };
  const archivePathSettings = Object.hasOwn(data, 'archivePathSettings') && readArchivePathSettings(data.archivePathSettings);
  return groupByColumn === null && archivePathSettings
    ? { version: 16, ...coloredSettings, groupByColumn, archivePathSettings } : undefined;
}
